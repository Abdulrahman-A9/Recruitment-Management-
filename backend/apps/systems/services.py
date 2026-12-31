from dataclasses import dataclass
from datetime import timezone as datetime_timezone

from django.core.exceptions import PermissionDenied
from django.db import DatabaseError, transaction
from .models import MaintenanceChange, MaintenanceControl


@dataclass(frozen=True)
class MaintenanceSnapshot:
    mode: str
    expected_return_at: str | None
    revision: int

    @classmethod
    def from_control(cls, control: MaintenanceControl):
        eta = control.expected_return_at
        if eta is not None:
            eta = eta.astimezone(datetime_timezone.utc).isoformat().replace("+00:00", "Z")
        return cls(mode=control.mode, expected_return_at=eta, revision=control.revision)

    def as_dict(self):
        return {
            "mode": self.mode,
            "expected_return_at": self.expected_return_at,
            "revision": self.revision,
        }


class StaleMaintenanceRevision(Exception):
    def __init__(self, current_revision: int):
        self.current_revision = current_revision
        super().__init__("The maintenance configuration changed before this update.")


def read_maintenance_snapshot() -> MaintenanceSnapshot | None:
    """Return the current authoritative state without a process-local cache.

    Maintenance is an access-control boundary. A worker-local cache can allow
    business requests to slip through after another worker enables full mode.
    """
    try:
        control = MaintenanceControl.objects.get(pk="platform")
    except (MaintenanceControl.DoesNotExist, DatabaseError):
        return None
    return MaintenanceSnapshot.from_control(control)


def update_maintenance(*, actor, mode: str, expected_return_at, expected_revision: int) -> MaintenanceSnapshot:
    """Persist a control change under a row lock and optimistic revision check."""
    with transaction.atomic():
        control = MaintenanceControl.objects.select_for_update().get(pk="platform")
        if control.revision != expected_revision:
            raise StaleMaintenanceRevision(control.revision)
        if control.mode == MaintenanceControl.Mode.FULL and not (
            getattr(actor, "is_authenticated", False)
            and getattr(actor, "is_active", False)
            and getattr(actor, "is_superuser", False)
        ):
            raise PermissionDenied("Only the active owner can recover from full maintenance.")

        next_eta = None if mode == MaintenanceControl.Mode.OFF else expected_return_at
        if control.mode == mode and control.expected_return_at == next_eta:
            snapshot = MaintenanceSnapshot.from_control(control)
        else:
            previous_mode = control.mode
            previous_eta = control.expected_return_at
            control.mode = mode
            control.expected_return_at = next_eta
            control.revision += 1
            control.updated_by = actor
            control.save(update_fields=("mode", "expected_return_at", "revision", "updated_by", "updated_at"))
            MaintenanceChange.objects.create(
                revision=control.revision,
                previous_mode=previous_mode,
                mode=control.mode,
                previous_expected_return_at=previous_eta,
                expected_return_at=next_eta,
                actor=actor,
            )
            snapshot = MaintenanceSnapshot.from_control(control)

    return snapshot
