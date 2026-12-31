import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q


class PaymentSandboxCredential(models.Model):
    """Owner-managed encrypted sandbox secrets; never an active payment integration."""

    id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    provider_label = models.CharField(max_length=64, blank=True, default="")
    encrypted_values = models.TextField(blank=True, default="")
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="payment_sandbox_credential_updates",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        app_label = "integrations"
        constraints = [models.CheckConstraint(condition=Q(id=1), name="int_payment_sandbox_singleton")]
        verbose_name = "بيانات الدفع التجريبية المشفرة"
        verbose_name_plural = "بيانات الدفع التجريبية المشفرة"


class PaymentSandboxCredentialAudit(models.Model):
    class Action(models.TextChoices):
        SAVED = "saved", "تم حفظ بيانات تجريبية"
        REPLACED = "replaced", "تم استبدال بيانات تجريبية"
        CLEARED = "cleared", "تم حذف بيانات تجريبية"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    action = models.CharField(max_length=12, choices=Action.choices)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="payment_sandbox_credential_audit",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        app_label = "integrations"
        ordering = ("-created_at", "-id")
        verbose_name = "سجل تعديل بيانات الدفع التجريبية"
        verbose_name_plural = "سجل تعديلات بيانات الدفع التجريبية"
