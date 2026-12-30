from datetime import datetime

from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import serializers

from apps.systems.models import MaintenanceControl


class OffsetAwareDateTimeField(serializers.DateTimeField):
    default_error_messages = {
        **serializers.DateTimeField.default_error_messages,
        "offset_required": "An explicit UTC offset is required.",
    }

    def to_internal_value(self, value):
        try:
            parsed = parse_datetime(value) if isinstance(value, str) else value
        except (TypeError, ValueError):
            parsed = None
        if not isinstance(parsed, datetime) or parsed.utcoffset() is None:
            self.fail("offset_required")
        return super().to_internal_value(value)


class MaintenanceStateSerializer(serializers.Serializer):
    mode = serializers.ChoiceField(choices=MaintenanceControl.Mode.choices, read_only=True)
    expected_return_at = serializers.DateTimeField(read_only=True, allow_null=True)
    revision = serializers.IntegerField(read_only=True, min_value=1)
    updated_at = serializers.DateTimeField(read_only=True, required=False)
    updated_by = serializers.CharField(read_only=True, required=False, allow_null=True)


class MaintenanceUpdateSerializer(serializers.Serializer):
    mode = serializers.ChoiceField(choices=MaintenanceControl.Mode.choices)
    expected_return_at = OffsetAwareDateTimeField(required=False, allow_null=True)
    revision = serializers.IntegerField(min_value=1)

    def to_internal_value(self, data):
        allowed = {"mode", "expected_return_at", "revision"}
        unknown = set(data) - allowed if hasattr(data, "keys") else set()
        if unknown:
            raise serializers.ValidationError({"unknown_fields": sorted(unknown)})
        return super().to_internal_value(data)

    def validate(self, attrs):
        if attrs["mode"] == MaintenanceControl.Mode.OFF and attrs.get("expected_return_at") is not None:
            raise serializers.ValidationError({"expected_return_at": "Clear the expected return time when maintenance is off."})
        eta = attrs.get("expected_return_at")
        if eta is not None and eta <= timezone.now():
            raise serializers.ValidationError({"expected_return_at": "The expected return time must be in the future."})
        return attrs


class MaintenanceChangeSerializer(serializers.Serializer):
    revision = serializers.IntegerField()
    previous_mode = serializers.ChoiceField(choices=MaintenanceControl.Mode.choices)
    mode = serializers.ChoiceField(choices=MaintenanceControl.Mode.choices)
    previous_expected_return_at = serializers.DateTimeField(allow_null=True)
    expected_return_at = serializers.DateTimeField(allow_null=True)
    actor_name = serializers.CharField(allow_null=True)
    created_at = serializers.DateTimeField()


class SystemOwnerOverviewSerializer(serializers.Serializer):
    checked_at = serializers.DateTimeField()
    api_status = serializers.ChoiceField(choices=("operational",))
    database_status = serializers.ChoiceField(choices=("ready",))
    maintenance = MaintenanceStateSerializer()
    recent_changes = MaintenanceChangeSerializer(many=True)


class SystemApiErrorSerializer(serializers.Serializer):
    code = serializers.CharField()
    detail = serializers.CharField()
    current_revision = serializers.IntegerField(required=False)
