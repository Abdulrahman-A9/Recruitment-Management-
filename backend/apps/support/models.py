import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q


class StaffTicket(models.Model):
    class Category(models.TextChoices):
        INFORMATION = "information", "طلب معلومات"
        DOCUMENT = "document", "مستند أو عقد"
        OPERATIONS = "operations", "متابعة إجراء"
        OTHER = "other", "أخرى"

    class Status(models.TextChoices):
        OPEN = "open", "مفتوحة"
        IN_PROGRESS = "in_progress", "قيد المعالجة"
        WAITING_REQUESTER = "waiting_requester", "بانتظار مقدم الطلب"
        RESOLVED = "resolved", "تمت المعالجة"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_tickets_created",
    )
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_tickets_assigned",
    )
    category = models.CharField(max_length=24, choices=Category.choices)
    subject = models.CharField(max_length=140)
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.OPEN)
    idempotency_key = models.UUIDField()
    request_fingerprint = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-updated_at", "-id")
        constraints = [
            models.UniqueConstraint(
                fields=("requester", "idempotency_key"),
                name="support_ticket_request_key_unique",
            ),
            models.CheckConstraint(
                condition=~Q(requester=models.F("assignee")),
                name="support_ticket_not_self_assigned",
            ),
        ]
        indexes = [
            models.Index(fields=("assignee", "status", "updated_at"), name="support_ticket_assignee_idx"),
            models.Index(fields=("requester", "status", "updated_at"), name="support_ticket_requester_idx"),
        ]
        verbose_name = "تذكرة موظف"
        verbose_name_plural = "تذاكر الموظفين"


class StaffTicketMessage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    ticket = models.ForeignKey(StaffTicket, on_delete=models.PROTECT, related_name="messages")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_ticket_messages",
    )
    body = models.TextField(max_length=4000, blank=True)
    idempotency_key = models.UUIDField()
    request_fingerprint = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("created_at", "id")
        constraints = [
            models.UniqueConstraint(
                fields=("ticket", "author", "idempotency_key"),
                name="support_ticket_message_key_unique",
            ),
        ]
        indexes = [models.Index(fields=("ticket", "created_at"), name="support_ticket_message_idx")]
        verbose_name = "رسالة تذكرة موظف"
        verbose_name_plural = "رسائل تذاكر الموظفين"


class StaffTicketAttachment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    message = models.ForeignKey(StaffTicketMessage, on_delete=models.PROTECT, related_name="attachments")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_ticket_attachments",
    )
    original_name = models.CharField(max_length=180)
    mime_type = models.CharField(max_length=80)
    size_bytes = models.PositiveIntegerField()
    sha256 = models.CharField(max_length=64)
    content = models.BinaryField(null=True, editable=False)
    deleted_at = models.DateTimeField(null=True, blank=True)
    deleted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_ticket_attachments_deleted",
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("created_at", "id")
        constraints = [
            models.CheckConstraint(condition=Q(size_bytes__gt=0), name="support_ticket_attachment_size_positive"),
            models.CheckConstraint(
                condition=(Q(content__isnull=False, deleted_at__isnull=True, deleted_by__isnull=True)
                           | Q(content__isnull=True, deleted_at__isnull=False, deleted_by__isnull=False)),
                name="support_ticket_attachment_delete_state_consistent",
            ),
        ]
        verbose_name = "مرفق تذكرة موظف"
        verbose_name_plural = "مرفقات تذاكر الموظفين"


class StaffTicketEvent(models.Model):
    class Kind(models.TextChoices):
        CREATED = "created", "إنشاء التذكرة"
        STATUS_CHANGED = "status_changed", "تغيير الحالة"
        ASSIGNED = "assigned", "تحويل المسؤول"
        ATTACHMENT_REMOVED = "attachment_removed", "حذف محتوى مرفق"

    id = models.BigAutoField(primary_key=True)
    ticket = models.ForeignKey(StaffTicket, on_delete=models.PROTECT, related_name="events")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_ticket_events",
    )
    kind = models.CharField(max_length=24, choices=Kind.choices)
    previous_status = models.CharField(max_length=24, blank=True)
    next_status = models.CharField(max_length=24, blank=True)
    previous_assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_ticket_events_previous_assignee",
        null=True,
        blank=True,
    )
    next_assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="staff_ticket_events_next_assignee",
        null=True,
        blank=True,
    )
    attachment_id = models.UUIDField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("created_at", "id")
        indexes = [models.Index(fields=("ticket", "created_at"), name="support_ticket_event_idx")]
        verbose_name = "أثر تذكرة موظف"
        verbose_name_plural = "آثار تذاكر الموظفين"
