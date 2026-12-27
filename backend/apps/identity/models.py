from django.conf import settings
from django.db import models


class StaffPermissionAudit(models.Model):
    class Action(models.TextChoices):
        GRANTED = "granted", "Granted"
        REVOKED = "revoked", "Revoked"
        CREATED = "created", "Created"
        DEACTIVATED = "deactivated", "Deactivated"
        REACTIVATED = "reactivated", "Reactivated"

    staff_user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="permission_audit_events")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="staff_admin_events")
    action = models.CharField(max_length=16, choices=Action.choices)
    permission_code = models.CharField(max_length=150, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("-created_at", "id")
        indexes = [models.Index(fields=("staff_user", "created_at"), name="identity_audit_staff_time")]

    def __str__(self) -> str:
        return f"{self.action}: {self.staff_user_id}"
