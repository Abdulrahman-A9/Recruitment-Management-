from django.db import IntegrityError, transaction

from apps.common.idempotency import IdempotencyConflict, request_fingerprint
from apps.rentals.models import RentalRequest, RentalRequestUpdate


@transaction.atomic
def create_rental_request(*, customer, service, requested_worker, starts_at, ends_at, actor, idempotency_key, customer_note, payment_method_preference="", requested_period_unit=""):
    payload = {
        "customer_id": str(customer.pk),
        "service_id": str(service.pk),
        "requested_worker_id": str(requested_worker.pk) if requested_worker else None,
        "requested_period_unit": requested_period_unit,
        "starts_at": starts_at.isoformat(),
        "ends_at": ends_at.isoformat(),
        "customer_note": customer_note,
        "payment_method_preference": payment_method_preference,
    }
    fingerprint = request_fingerprint(payload)
    existing = RentalRequest.objects.filter(created_by=actor, idempotency_key=idempotency_key).first()
    if existing:
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return existing, False
    try:
        with transaction.atomic():
            instance = RentalRequest.objects.create(
                customer=customer,
                service=service,
                requested_worker=requested_worker,
                requested_period_unit=requested_period_unit,
                starts_at=starts_at,
                ends_at=ends_at,
                created_by=actor,
                idempotency_key=idempotency_key,
                request_fingerprint=fingerprint,
                customer_note=customer_note,
                payment_method_preference=payment_method_preference,
            )
        return instance, True
    except IntegrityError:
        existing = RentalRequest.objects.filter(created_by=actor, idempotency_key=idempotency_key).first()
        if existing and existing.request_fingerprint == fingerprint:
            return existing, False
        if existing:
            raise IdempotencyConflict
        raise


@transaction.atomic
def record_rental_update(*, request_id, actor, idempotency_key, status_after, message, customer_visible):
    request = RentalRequest.objects.select_for_update().get(pk=request_id)
    payload = {"request_id": str(request.pk), "status_after": status_after or "", "message": message, "customer_visible": customer_visible}
    fingerprint = request_fingerprint(payload)
    existing = RentalRequestUpdate.objects.filter(request=request, idempotency_key=idempotency_key).first()
    if existing:
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return request, existing, False
    if status_after and status_after != request.status:
        allowed = {
            RentalRequest.Status.SUBMITTED: {RentalRequest.Status.UNDER_REVIEW, RentalRequest.Status.CLOSED},
            RentalRequest.Status.UNDER_REVIEW: {RentalRequest.Status.CLOSED},
            RentalRequest.Status.CLOSED: set(),
        }
        if status_after not in allowed[request.status]:
            raise ValueError("This rental request status transition is not allowed.")
    try:
        with transaction.atomic():
            update = RentalRequestUpdate.objects.create(
                request=request,
                created_by=actor,
                idempotency_key=idempotency_key,
                request_fingerprint=fingerprint,
                status_after=status_after or "",
                message=message,
                customer_visible=customer_visible,
            )
    except IntegrityError:
        existing = RentalRequestUpdate.objects.filter(request=request, idempotency_key=idempotency_key).first()
        if existing and existing.request_fingerprint == fingerprint:
            return request, existing, False
        if existing:
            raise IdempotencyConflict
        raise
    if status_after and status_after != request.status:
        request.status = status_after
        request.save(update_fields=("status", "updated_at"))
    return request, update, True
