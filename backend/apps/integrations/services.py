import json

from cryptography.fernet import Fernet
from django.db import IntegrityError, transaction

from .models import IntegrationActivity
from .sandbox_models import PaymentSandboxCredential, PaymentSandboxCredentialAudit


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


class CredentialEncryptionUnavailable(Exception):
    pass


def _sandbox_fernet():
    from django.conf import settings

    raw_key = getattr(settings, "PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY", "")
    if not raw_key:
        raise CredentialEncryptionUnavailable
    try:
        return Fernet(raw_key.encode("ascii"))
    except (AttributeError, UnicodeEncodeError, TypeError, ValueError):
        raise CredentialEncryptionUnavailable from None


def sandbox_encryption_ready():
    try:
        _sandbox_fernet()
    except CredentialEncryptionUnavailable:
        return False
    return True


def save_payment_sandbox_credentials(*, actor, provider_label, credential_values):
    """Replace sandbox credentials as one encrypted, audited owner operation."""
    try:
        ciphertext = _sandbox_fernet().encrypt(
            json.dumps(credential_values, sort_keys=True, separators=(",", ":")).encode("utf-8")
        ).decode("ascii")
    except CredentialEncryptionUnavailable:
        raise
    except (TypeError, ValueError):
        raise CredentialEncryptionUnavailable from None

    with transaction.atomic():
        record = PaymentSandboxCredential.objects.select_for_update().get(pk=1)
        action = (
            PaymentSandboxCredentialAudit.Action.REPLACED
            if record.encrypted_values
            else PaymentSandboxCredentialAudit.Action.SAVED
        )
        record.provider_label = provider_label
        record.encrypted_values = ciphertext
        record.updated_by = actor
        record.save(update_fields=("provider_label", "encrypted_values", "updated_by", "updated_at"))
        PaymentSandboxCredentialAudit.objects.create(action=action, actor=actor)
        return record


def clear_payment_sandbox_credentials(*, actor):
    with transaction.atomic():
        record = PaymentSandboxCredential.objects.select_for_update().get(pk=1)
        if not record.encrypted_values:
            return record, False
        record.provider_label = ""
        record.encrypted_values = ""
        record.updated_by = actor
        record.save(update_fields=("provider_label", "encrypted_values", "updated_by", "updated_at"))
        PaymentSandboxCredentialAudit.objects.create(
            action=PaymentSandboxCredentialAudit.Action.CLEARED,
            actor=actor,
        )
        return record, True

