from django.utils import timezone
from rest_framework import serializers

from apps.common.fields import StrictOffsetDateTimeField
from apps.workforce.models import WorkerProfile
from drf_spectacular.utils import extend_schema_field

class WorkerAvailabilityQuerySerializer(serializers.Serializer):
    service_id = serializers.UUIDField()
    starts_at = StrictOffsetDateTimeField()
    ends_at = StrictOffsetDateTimeField()
    q = serializers.CharField(required=False, allow_blank=True, max_length=120, trim_whitespace=True)

    def validate(self, attrs):
        if attrs["ends_at"] <= attrs["starts_at"]:
            raise serializers.ValidationError({"ends_at": "The end of the requested interval must be after its start."})
        if attrs["starts_at"] <= timezone.now():
            raise serializers.ValidationError({"starts_at": "Choose a future interval."})
        return attrs


class PublicWorkerSerializer(serializers.ModelSerializer):
    skills = serializers.SerializerMethodField()
    availability = serializers.SerializerMethodField()

    class Meta:
        model = WorkerProfile
        fields = (
            "id",
            "public_reference",
            "public_name",
            "nationality",
            "languages",
            "experience_years",
            "biography",
            "portrait_url",
            "skills",
            "availability",
        )
        read_only_fields = fields

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_skills(self, obj):
        return list(obj.skills.filter(is_public=True).values_list("name", flat=True))

    @extend_schema_field(serializers.DictField())
    def get_availability(self, _obj):
        return {
            "status": "requires_operational_review",
            "advisory_only": True,
            "reason_codes": ["assignment_and_readiness_records_not_yet_connected"],
        }


class PublicWorkerAvailabilityDetailSerializer(PublicWorkerSerializer):
    service_id = serializers.UUIDField(read_only=True)
    period = serializers.DictField(child=serializers.DateTimeField(), read_only=True)
    advisory_only = serializers.BooleanField(read_only=True)

    class Meta(PublicWorkerSerializer.Meta):
        fields = PublicWorkerSerializer.Meta.fields + ("service_id", "period", "advisory_only")
