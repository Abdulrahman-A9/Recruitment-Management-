from django.db import IntegrityError, transaction

from apps.common.idempotency import IdempotencyConflict, request_fingerprint
from apps.recruitment.models import RecruitmentRequest, RecruitmentUpdate


@transaction.atomic
def create_recruitment_request(*, customer, service, actor, idempotency_key, nationality_preference, customer_note):
    payload = {
        "customer_id": str(customer.pk),
        "service_id": str(service.pk),
        "nationality_preference": nationality_preference,
        "customer_note": customer_note,
    }
    fingerprint = request_fingerprint(payload)
    existing = RecruitmentRequest.objects.filter(created_by=actor, idempotency_key=idempotency_key).first()
    if existing:
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return existing, False
    try:
        with transaction.atomic():
            instance = RecruitmentRequest.objects.create(
                customer=customer,
                service=service,
                created_by=actor,
                idempotency_key=idempotency_key,
                request_fingerprint=fingerprint,
                nationality_preference=nationality_preference,
                customer_note=customer_note,
            )
        return instance, True
    except IntegrityError:
        existing = RecruitmentRequest.objects.filter(created_by=actor, idempotency_key=idempotency_key).first()
        if existing and existing.request_fingerprint == fingerprint:
            return existing, False
        if existing:
            raise IdempotencyConflict
        raise


@transaction.atomic
def record_recruitment_update(*, request_id, actor, idempotency_key, status_after, message, customer_visible):
    request = RecruitmentRequest.objects.select_for_update().get(pk=request_id)
    payload = {"request_id": str(request.pk), "status_after": status_after or "", "message": message, "customer_visible": customer_visible}
    fingerprint = request_fingerprint(payload)
    existing = RecruitmentUpdate.objects.filter(request=request, idempotency_key=idempotency_key).first()
    if existing:
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return request, existing, False
    if status_after and status_after != request.status:
        allowed = {
            RecruitmentRequest.Status.SUBMITTED: {RecruitmentRequest.Status.UNDER_REVIEW, RecruitmentRequest.Status.CLOSED},
            RecruitmentRequest.Status.UNDER_REVIEW: {RecruitmentRequest.Status.CLOSED},
            RecruitmentRequest.Status.CLOSED: set(),
        }
        if status_after not in allowed[request.status]:
            raise ValueError("This recruitment request status transition is not allowed.")
    try:
        with transaction.atomic():
            update = RecruitmentUpdate.objects.create(
                request=request,
                created_by=actor,
                idempotency_key=idempotency_key,
                request_fingerprint=fingerprint,
                status_after=status_after or "",
                message=message,
                customer_visible=customer_visible,
            )
    except IntegrityError:
        existing = RecruitmentUpdate.objects.filter(request=request, idempotency_key=idempotency_key).first()
        if existing and existing.request_fingerprint == fingerprint:
            return request, existing, False
        if existing:
            raise IdempotencyConflict
        raise
    if status_after and status_after != request.status:
        request.status = status_after
        request.save(update_fields=("status", "updated_at"))
    return request, update, True
