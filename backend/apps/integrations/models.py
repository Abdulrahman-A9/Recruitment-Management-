import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q

from .sandbox_models import PaymentSandboxCredential, PaymentSandboxCredentialAudit

PROVIDER_CODES = ("musaned", "qiwa", "mudad")
ACTION_CODES = (
    "manual_follow_up",
    "access_request_submitted",
    "documentation_received",
    "security_review_completed",
    "blocked_pending_authorization",
    "manual_only_confirmed",
)


class IntegrationActivity(models.Model):
    """Append-only internal technical-access follow-up, never an external fact."""

    class Provider(models.TextChoices):
        MUSANED = "musaned", "مساند"
        QIWA = "qiwa", "قوى"
        MUDAD = "mudad", "مدد"

    class Action(models.TextChoices):
        MANUAL_FOLLOW_UP = "manual_follow_up", "متابعة داخلية"
        ACCESS_REQUEST_SUBMITTED = "access_request_submitted", "طلب توثيق أو صلاحية رسمية"
        DOCUMENTATION_RECEIVED = "documentation_received", "استلام توثيق للمراجعة"
        SECURITY_REVIEW_COMPLETED = "security_review_completed", "إكمال مراجعة أمنية داخلية"
        BLOCKED_PENDING_AUTHORIZATION = "blocked_pending_authorization", "متوقف بانتظار اعتماد أو توثيق"
        MANUAL_ONLY_CONFIRMED = "manual_only_confirmed", "تأكيد استمرار الإجراء اليدوي"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(max_length=16, choices=Provider.choices)
    action = models.CharField(max_length=40, choices=Action.choices)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="integration_follow_up_activities",
    )
    idempotency_key = models.UUIDField()
    request_fingerprint = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            models.UniqueConstraint(
                fields=("actor", "idempotency_key"),
                name="int_activity_actor_key_uniq",
            ),
            models.CheckConstraint(
                condition=Q(provider__in=PROVIDER_CODES),
                name="int_activity_provider_valid",
            ),
            models.CheckConstraint(
                condition=Q(action__in=ACTION_CODES),
                name="int_activity_action_valid",
            ),
        ]
        indexes = [models.Index(fields=("provider", "created_at"), name="int_activity_provider_idx")]
        verbose_name = "متابعة وصول تقني داخلي"
        verbose_name_plural = "متابعات الوصول التقني الداخلية"

