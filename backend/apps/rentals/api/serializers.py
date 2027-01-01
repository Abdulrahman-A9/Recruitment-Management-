from django.utils import timezone
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from apps.common.fields import StrictOffsetDateTimeField
from apps.rentals.models import RentalRequest


class RentalRequestCreateSerializer(serializers.Serializer):
    service_id = serializers.UUIDField()
    requested_worker_id = serializers.UUIDField(required=False, allow_null=True)
    requested_period_unit = serializers.ChoiceField(choices=RentalRequest.PeriodUnit.choices, required=False, allow_blank=True, default="")
    starts_at = StrictOffsetDateTimeField()
    ends_at = StrictOffsetDateTimeField()
    customer_note = serializers.CharField(max_length=1200, required=False, allow_blank=True, trim_whitespace=True)
    payment_method_preference = serializers.ChoiceField(
        choices=RentalRequest.PaymentMethodPreference.choices,
        required=False,
        allow_blank=True,
        default="",
    )

    def validate(self, attrs):
        if attrs["ends_at"] <= attrs["starts_at"]:
            raise serializers.ValidationError({"ends_at": "The end of the requested interval must be after its start."})
        if attrs["starts_at"] <= timezone.now():
            raise serializers.ValidationError({"starts_at": "Choose a future interval."})
        return attrs


class RentalStatusUpdateSerializer(serializers.Serializer):
    status_after = serializers.ChoiceField(choices=RentalRequest.Status.choices, required=False)
    message = serializers.CharField(max_length=1500, required=False, allow_blank=True, trim_whitespace=True)
    customer_visible = serializers.BooleanField(default=False)

    def validate(self, attrs):
        if not attrs.get("status_after") and not attrs.get("message"):
            raise serializers.ValidationError("Provide a status change or a message.")
        if attrs.get("customer_visible") and not attrs.get("message"):
            raise serializers.ValidationError({"message": "A customer-visible update needs a message."})
        return attrs


class RentalUpdateSerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    status_after = serializers.CharField(read_only=True)
    message = serializers.CharField(read_only=True)
    customer_visible = serializers.BooleanField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)


class RentalRequestSerializer(serializers.ModelSerializer):
    service_id = serializers.UUIDField(read_only=True)
    requested_worker_id = serializers.UUIDField(read_only=True, allow_null=True)
    service_name = serializers.CharField(source="service.name", read_only=True)
    requested_worker_name = serializers.CharField(source="requested_worker.public_name", read_only=True, allow_null=True)
    updates = serializers.SerializerMethodField()

    class Meta:
        model = RentalRequest
        fields = (
            "id",
            "service_id",
            "service_name",
            "requested_worker_id",
            "requested_worker_name",
            "requested_period_unit",
            "starts_at",
            "ends_at",
            "customer_note",
            "payment_method_preference",
            "status",
            "created_at",
            "updated_at",
            "updates",
        )
        read_only_fields = fields

    @extend_schema_field(RentalUpdateSerializer(many=True))
    def get_updates(self, obj):
        request = self.context.get("request")
        updates = obj.updates.order_by("created_at", "id")
        if not request or not request.user.is_staff:
            updates = updates.filter(customer_visible=True)
        return RentalUpdateSerializer(updates, many=True).data


class StaffRentalRequestSerializer(RentalRequestSerializer):
    customer_id = serializers.IntegerField(read_only=True)

    class Meta(RentalRequestSerializer.Meta):
        fields = RentalRequestSerializer.Meta.fields + ("customer_id",)
