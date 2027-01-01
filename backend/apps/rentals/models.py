import uuid

from django.conf import settings
from django.db import models

from apps.catalog.models import ServiceOffering
from apps.customers.models import CustomerProfile
from apps.workforce.models import WorkerProfile


class RentalRequest(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under review"
        CLOSED = "closed", "Closed"

    class PaymentMethodPreference(models.TextChoices):
        CASH_AT_OFFICE = "cash_at_office", "Cash at office"
        ELECTRONIC = "electronic", "Electronic"

    class PeriodUnit(models.TextChoices):
        HOURLY = "hourly", "Hourly"
        DAILY = "daily", "Daily"
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer = models.ForeignKey(CustomerProfile, on_delete=models.PROTECT, related_name="rental_requests")
    service = models.ForeignKey(ServiceOffering, on_delete=models.PROTECT, related_name="rental_requests")
    requested_worker = models.ForeignKey(WorkerProfile, null=True, blank=True, on_delete=models.PROTECT, related_name="rental_preferences")
    requested_period_unit = models.CharField(max_length=16, choices=PeriodUnit.choices, blank=True, default="")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    customer_note = models.CharField(max_length=1200, blank=True)
    payment_method_preference = models.CharField(
        max_length=24,
        choices=PaymentMethodPreference.choices,
        blank=True,
        default="",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED, db_index=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_rental_requests")
    idempotency_key = models.UUIDField()
    request_fingerprint = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "id")
        constraints = [
            models.UniqueConstraint(fields=("created_by", "idempotency_key"), name="rental_request_idempotency"),
            models.CheckConstraint(condition=models.Q(ends_at__gt=models.F("starts_at")), name="rental_request_positive_interval"),
        ]
        indexes = [models.Index(fields=("customer", "status", "created_at"), name="rental_cust_status_time")]

    def __str__(self) -> str:
        return f"Rental request {self.id}"


class RentalRequestUpdate(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    request = models.ForeignKey(RentalRequest, on_delete=models.PROTECT, related_name="updates")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="rental_updates")
    status_after = models.CharField(max_length=20, choices=RentalRequest.Status.choices, blank=True)
    message = models.CharField(max_length=1500, blank=True)
    customer_visible = models.BooleanField(default=False)
    idempotency_key = models.UUIDField()
    request_fingerprint = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("created_at", "id")
        constraints = [models.UniqueConstraint(fields=("request", "idempotency_key"), name="rental_update_idempotency")]

