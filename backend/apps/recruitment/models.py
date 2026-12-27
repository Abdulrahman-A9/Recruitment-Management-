import uuid

from django.conf import settings
from django.db import models

from apps.catalog.models import ServiceOffering
from apps.customers.models import CustomerProfile


class RecruitmentRequest(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under review"
        CLOSED = "closed", "Closed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer = models.ForeignKey(CustomerProfile, on_delete=models.PROTECT, related_name="recruitment_requests")
    service = models.ForeignKey(ServiceOffering, on_delete=models.PROTECT, related_name="recruitment_requests")
    nationality_preference = models.CharField(max_length=80, blank=True)
    customer_note = models.CharField(max_length=1200, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED, db_index=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_recruitment_requests")
    idempotency_key = models.UUIDField()
    request_fingerprint = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "id")
        constraints = [models.UniqueConstraint(fields=("created_by", "idempotency_key"), name="recruitment_request_idempotency")]
        indexes = [models.Index(fields=("customer", "status", "created_at"), name="recruit_cust_status_time")]

    def __str__(self) -> str:
        return f"Recruitment request {self.id}"


class RecruitmentUpdate(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    request = models.ForeignKey(RecruitmentRequest, on_delete=models.PROTECT, related_name="updates")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="recruitment_updates")
    status_after = models.CharField(max_length=20, choices=RecruitmentRequest.Status.choices, blank=True)
    message = models.CharField(max_length=1500, blank=True)
    customer_visible = models.BooleanField(default=False)
    idempotency_key = models.UUIDField()
    request_fingerprint = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("created_at", "id")
        constraints = [models.UniqueConstraint(fields=("request", "idempotency_key"), name="recruitment_update_idempotency")]

