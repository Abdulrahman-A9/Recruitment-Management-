from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from apps.recruitment.models import RecruitmentRequest


class RecruitmentRequestCreateSerializer(serializers.Serializer):
    service_id = serializers.UUIDField()
    nationality_preference = serializers.CharField(max_length=80, required=False, allow_blank=True, trim_whitespace=True)
    customer_note = serializers.CharField(max_length=1200, required=False, allow_blank=True, trim_whitespace=True)


class RecruitmentStatusUpdateSerializer(serializers.Serializer):
    status_after = serializers.ChoiceField(choices=RecruitmentRequest.Status.choices, required=False)
    message = serializers.CharField(max_length=1500, required=False, allow_blank=True, trim_whitespace=True)
    customer_visible = serializers.BooleanField(default=False)

    def validate(self, attrs):
        if not attrs.get("status_after") and not attrs.get("message"):
            raise serializers.ValidationError("Provide a status change or a message.")
        if attrs.get("customer_visible") and not attrs.get("message"):
            raise serializers.ValidationError({"message": "A customer-visible update needs a message."})
        return attrs


class RecruitmentUpdateSerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    status_after = serializers.CharField(read_only=True)
    message = serializers.CharField(read_only=True)
    customer_visible = serializers.BooleanField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)


class RecruitmentRequestSerializer(serializers.ModelSerializer):
    service_id = serializers.UUIDField(read_only=True)
    service_name = serializers.CharField(source="service.name", read_only=True)
    updates = serializers.SerializerMethodField()

    class Meta:
        model = RecruitmentRequest
        fields = ("id", "service_id", "service_name", "nationality_preference", "customer_note", "status", "created_at", "updated_at", "updates")
        read_only_fields = fields

    @extend_schema_field(RecruitmentUpdateSerializer(many=True))
    def get_updates(self, obj):
        request = self.context.get("request")
        updates = obj.updates.order_by("created_at", "id")
        if not request or not request.user.is_staff:
            updates = updates.filter(customer_visible=True)
        return RecruitmentUpdateSerializer(updates, many=True).data


class StaffRecruitmentRequestSerializer(RecruitmentRequestSerializer):
    customer_id = serializers.IntegerField(read_only=True)

    class Meta(RecruitmentRequestSerializer.Meta):
        fields = RecruitmentRequestSerializer.Meta.fields + ("customer_id",)
