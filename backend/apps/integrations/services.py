from django.db import IntegrityError, transaction

from .models import IntegrationActivity


class IdempotencyConflict(Exception):
    pass


@transaction.atomic
def create_activity(*, actor, provider, action, idempotency_key, fingerprint):
    existing = IntegrationActivity.objects.filter(actor=actor, idempotency_key=idempotency_key).first()
    if existing:
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return existing, False

    try:
        with transaction.atomic():
            activity = IntegrationActivity.objects.create(
                actor=actor,
                provider=provider,
                action=action,
                idempotency_key=idempotency_key,
                request_fingerprint=fingerprint,
            )
    except IntegrityError:
        existing = IntegrationActivity.objects.filter(actor=actor, idempotency_key=idempotency_key).first()
        if existing is None:
            raise
        if existing.request_fingerprint != fingerprint:
            raise IdempotencyConflict
        return existing, False
    return activity, True

