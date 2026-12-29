import hashlib
import json

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import StaffTicket, StaffTicketAttachment, StaffTicketEvent, StaffTicketMessage


class IdempotencyConflict(Exception):
    pass


class TicketAttachmentLimitReached(Exception):
    pass


def request_fingerprint(payload):
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _save_attachment(message, actor, attachment):
    if attachment is None:
        return None
    return StaffTicketAttachment.objects.create(
        message=message,
        uploaded_by=actor,
        original_name=attachment["name"],
        mime_type=attachment["mime_type"],
        size_bytes=len(attachment["content"]),
        sha256=attachment["sha256"],
        content=attachment["content"],
    )


@transaction.atomic
def create_staff_ticket(*, requester, assignee, category, subject, body, idempotency_key, fingerprint, attachment=None):
    if not (body or "").strip() and attachment is None:
        raise ValueError("ticket_message_required")
    existing = StaffTicket.objects.filter(requester=requester, idempotency_key=idempotency_key).first()
    if existing:
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return existing, False

    try:
        with transaction.atomic():
            ticket = StaffTicket.objects.create(
                requester=requester,
                assignee=assignee,
                category=category,
                subject=subject,
                status=StaffTicket.Status.OPEN,
                idempotency_key=idempotency_key,
                request_fingerprint=fingerprint,
            )
    except IntegrityError:
        existing = StaffTicket.objects.filter(requester=requester, idempotency_key=idempotency_key).first()
        if existing is None:
            raise
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return existing, False

    message = StaffTicketMessage.objects.create(
        ticket=ticket,
        author=requester,
        body=body or "",
        idempotency_key=idempotency_key,
        request_fingerprint=fingerprint,
    )
    _save_attachment(message, requester, attachment)
    StaffTicketEvent.objects.create(ticket=ticket, actor=requester, kind=StaffTicketEvent.Kind.CREATED)
    return ticket, True


@transaction.atomic
def create_staff_ticket_message(*, ticket_id, author, body, idempotency_key, fingerprint, attachment=None):
    if not (body or "").strip() and attachment is None:
        raise ValueError("ticket_message_required")
    ticket = StaffTicket.objects.select_for_update().get(pk=ticket_id)
    existing = StaffTicketMessage.objects.filter(
        ticket=ticket,
        author=author,
        idempotency_key=idempotency_key,
    ).first()
    if existing:
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return ticket, existing, False

    if attachment is not None and ticket.messages.filter(attachments__content__isnull=False).distinct().count() >= 10:
        raise TicketAttachmentLimitReached

    message = StaffTicketMessage.objects.create(
        ticket=ticket,
        author=author,
        body=body or "",
        idempotency_key=idempotency_key,
        request_fingerprint=fingerprint,
    )
    _save_attachment(message, author, attachment)

    previous_status = ticket.status
    if author.pk == ticket.requester_id and ticket.status == StaffTicket.Status.RESOLVED:
        ticket.status = StaffTicket.Status.OPEN
        ticket.save(update_fields=("status", "updated_at"))
        StaffTicketEvent.objects.create(
            ticket=ticket,
            actor=author,
            kind=StaffTicketEvent.Kind.STATUS_CHANGED,
            previous_status=previous_status,
            next_status=ticket.status,
        )
    else:
        ticket.updated_at = timezone.now()
        ticket.save(update_fields=("updated_at",))
    return ticket, message, True


@transaction.atomic
def update_staff_ticket(*, ticket_id, actor, expected_status, next_status=None, next_assignee=None):
    ticket = StaffTicket.objects.select_for_update().get(pk=ticket_id)
    owner = bool(actor.is_active and actor.is_staff and actor.is_superuser)
    is_requester = actor.pk == ticket.requester_id
    is_assignee = actor.pk == ticket.assignee_id

    if ticket.status != expected_status:
        raise ValueError("stale_status")
    if next_assignee is not None and not owner:
        raise PermissionError("reassignment_owner_only")
    if next_assignee is not None and not next_assignee.is_active:
        raise ValueError("inactive_assignee")
    if next_assignee is not None and not next_assignee.is_staff:
        raise ValueError("invalid_assignee")
    if next_assignee is not None and next_assignee.pk == ticket.requester_id:
        raise ValueError("requester_cannot_be_assignee")
    if next_status is not None:
        if owner:
            allowed = next_status in StaffTicket.Status.values
        elif is_assignee:
            allowed = next_status in (
                StaffTicket.Status.IN_PROGRESS,
                StaffTicket.Status.WAITING_REQUESTER,
                StaffTicket.Status.RESOLVED,
            )
        elif is_requester:
            allowed = ticket.status == StaffTicket.Status.RESOLVED and next_status == StaffTicket.Status.OPEN
        else:
            allowed = False
        if not allowed:
            raise PermissionError("ticket_transition_not_allowed")

    changed = False
    if next_status is not None and next_status != ticket.status:
        previous_status = ticket.status
        ticket.status = next_status
        ticket.save(update_fields=("status", "updated_at"))
        StaffTicketEvent.objects.create(
            ticket=ticket,
            actor=actor,
            kind=StaffTicketEvent.Kind.STATUS_CHANGED,
            previous_status=previous_status,
            next_status=next_status,
        )
        changed = True
    if next_assignee is not None and next_assignee.pk != ticket.assignee_id:
        previous_assignee = ticket.assignee
        ticket.assignee = next_assignee
        ticket.save(update_fields=("assignee", "updated_at"))
        StaffTicketEvent.objects.create(
            ticket=ticket,
            actor=actor,
            kind=StaffTicketEvent.Kind.ASSIGNED,
            previous_assignee=previous_assignee,
            next_assignee=next_assignee,
        )
        changed = True
    return ticket, changed


@transaction.atomic
def remove_staff_ticket_attachment(*, attachment_id, actor):
    attachment = StaffTicketAttachment.objects.select_for_update().select_related("message__ticket").get(pk=attachment_id)
    if attachment.content is None:
        return attachment
    ticket = StaffTicket.objects.select_for_update().get(pk=attachment.message.ticket_id)
    attachment.content = None
    attachment.deleted_at = timezone.now()
    attachment.deleted_by = actor
    attachment.save(update_fields=("content", "deleted_at", "deleted_by"))
    StaffTicketEvent.objects.create(
        ticket=ticket,
        actor=actor,
        kind=StaffTicketEvent.Kind.ATTACHMENT_REMOVED,
        attachment_id=attachment.pk,
    )
    return attachment
