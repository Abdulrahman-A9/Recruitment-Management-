import hashlib
import json
import uuid


class IdempotencyConflict(Exception):
    """An idempotency key was reused for a different command."""


def parse_idempotency_key(value):
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError, AttributeError):
        return None


def request_fingerprint(payload):
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False, default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
