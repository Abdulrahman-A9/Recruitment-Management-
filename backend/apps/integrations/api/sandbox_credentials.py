import json
import re

from django.db import DatabaseError
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.integrations.api.permissions import IsActiveOwner
from apps.integrations.sandbox_models import PaymentSandboxCredential
from apps.integrations.services import (
    CredentialEncryptionUnavailable,
    clear_payment_sandbox_credentials,
    sandbox_encryption_ready,
    save_payment_sandbox_credentials,
)


class PaymentSandboxCredentialWriteSerializer(serializers.Serializer):
    provider_label = serializers.CharField(max_length=64, allow_blank=False, trim_whitespace=True)
    credential_values = serializers.DictField(
        child=serializers.CharField(max_length=4096, allow_blank=False, trim_whitespace=False),
        allow_empty=False,
    )

    def to_internal_value(self, data):
        if not isinstance(data, dict):
            raise serializers.ValidationError("A JSON object is required.")
        if set(data) != {"provider_label", "credential_values"}:
            raise serializers.ValidationError({"code": "unsupported_fields"})
        return super().to_internal_value(data)

    def validate_credential_values(self, values):
        if len(values) > 12:
            raise serializers.ValidationError("At most 12 credential entries are allowed.")
        for name in values:
            if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_.-]{0,63}", name):
                raise serializers.ValidationError("Credential names must use simple ASCII identifiers.")
        encoded = json.dumps(values, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
        if len(encoded) > 16 * 1024:
            raise serializers.ValidationError("The encrypted credential payload is too large.")
        return values


class PaymentSandboxCredentialStateSerializer(serializers.Serializer):
    mode = serializers.ChoiceField(choices=(("sandbox", "Sandbox"),))
    configured = serializers.BooleanField()
    provider_label = serializers.CharField(allow_blank=True)
    external_calls_enabled = serializers.BooleanField()
    encryption_ready = serializers.BooleanField()
    updated_at = serializers.DateTimeField(allow_null=True)


def _state(record):
    return {
        "mode": "sandbox",
        "configured": bool(record.encrypted_values),
        "provider_label": record.provider_label if record.encrypted_values else "",
        "external_calls_enabled": False,
        "encryption_ready": sandbox_encryption_ready(),
        "updated_at": record.updated_at if record.encrypted_values else None,
    }


def _no_store(response):
    response["Cache-Control"] = "no-store, private, max-age=0"
    response["Pragma"] = "no-cache"
    response["Expires"] = "0"
    return response


@method_decorator(never_cache, name="dispatch")
class OwnerPaymentSandboxCredentialView(APIView):
    permission_classes = (IsActiveOwner,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "payment_sandbox_credentials"

    @extend_schema(
        operation_id="integrations_owner_payment_sandbox_credentials_read",
        responses={200: PaymentSandboxCredentialStateSerializer},
    )
    def get(self, request):
        try:
            record = PaymentSandboxCredential.objects.get(pk=1)
        except (DatabaseError, PaymentSandboxCredential.DoesNotExist):
            return _no_store(
                Response(
                    {"code": "sandbox_configuration_unavailable"},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        return _no_store(Response(PaymentSandboxCredentialStateSerializer(_state(record)).data))

    @extend_schema(
        operation_id="integrations_owner_payment_sandbox_credentials_replace",
        request=PaymentSandboxCredentialWriteSerializer,
        responses={200: PaymentSandboxCredentialStateSerializer, 503: dict},
    )
    def put(self, request):
        serializer = PaymentSandboxCredentialWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            record = save_payment_sandbox_credentials(actor=request.user, **serializer.validated_data)
        except CredentialEncryptionUnavailable:
            return _no_store(
                Response(
                    {
                        "code": "sandbox_encryption_unavailable",
                        "detail": "Sandbox credential encryption is not configured.",
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        except (DatabaseError, PaymentSandboxCredential.DoesNotExist):
            return _no_store(
                Response(
                    {"code": "sandbox_configuration_unavailable"},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        return _no_store(Response(PaymentSandboxCredentialStateSerializer(_state(record)).data))

    @extend_schema(
        operation_id="integrations_owner_payment_sandbox_credentials_clear",
        responses={200: PaymentSandboxCredentialStateSerializer},
    )
    def delete(self, request):
        try:
            record, _ = clear_payment_sandbox_credentials(actor=request.user)
        except (DatabaseError, PaymentSandboxCredential.DoesNotExist):
            return _no_store(
                Response(
                    {"code": "sandbox_configuration_unavailable"},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        return _no_store(Response(PaymentSandboxCredentialStateSerializer(_state(record)).data))
