from django.conf import settings
from django.db import models
from django.db.models import Q


class MaintenanceControl(models.Model):
    class Mode(models.TextChoices):
        OFF = "off", "Off"
        CUSTOMERS_ONLY = "customers_only", "Customers only"
        FULL = "full", "Full maintenance"

    singleton_key = models.CharField(primary_key=True, max_length=16, default="platform", editable=False)
    mode = models.CharField(max_length=20, choices=Mode.choices, default=Mode.OFF)
    expected_return_at = models.DateTimeField(null=True, blank=True)
    revision = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="system_maintenance_changes",
    )

    class Meta:
        db_table = "systems_maintenance_control"
        default_permissions = ("view", "change")
        constraints = [
            models.CheckConstraint(condition=Q(singleton_key="platform"), name="sys_maintenance_singleton"),
            models.CheckConstraint(
                condition=Q(mode__in=("off", "customers_only", "full")),
                name="sys_maintenance_mode_valid",
            ),
            models.CheckConstraint(
                condition=(Q(mode="off", expected_return_at__isnull=True) | Q(mode__in=("customers_only", "full"))),
                name="sys_maintenance_off_has_no_eta",
            ),
        ]


class MaintenanceChange(models.Model):
    revision = models.PositiveIntegerField(unique=True)
    previous_mode = models.CharField(max_length=20, choices=MaintenanceControl.Mode.choices)
    mode = models.CharField(max_length=20, choices=MaintenanceControl.Mode.choices)
    previous_expected_return_at = models.DateTimeField(null=True, blank=True)
    expected_return_at = models.DateTimeField(null=True, blank=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="system_maintenance_audit_events",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "systems_maintenance_change"
        ordering = ("-revision",)
        indexes = [models.Index(fields=("-created_at",), name="sys_maint_change_created_idx")]
        constraints = [
            models.CheckConstraint(
                condition=Q(mode__in=("off", "customers_only", "full")),
                name="sys_maint_change_mode_valid",
            ),
            models.CheckConstraint(
                condition=Q(previous_mode__in=("off", "customers_only", "full")),
                name="sys_m_change_prev_mode",
            ),
            models.CheckConstraint(
                condition=(Q(mode="off", expected_return_at__isnull=True) | Q(mode__in=("customers_only", "full"))),
                name="sys_maint_change_off_no_eta",
            ),
        ]
