from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from apps.integrations.models import IntegrationActivity


class IntegrationActivityCreateSerializer(serializers.Serializer):
    provider = serializers.ChoiceField(choices=IntegrationActivity.Provider.choices)
    action = serializers.ChoiceField(choices=IntegrationActivity.Action.choices)

    def to_internal_value(self, data):
        if not isinstance(data, dict):
            raise serializers.ValidationError("A JSON object is required.")
        unknown = sorted(set(data) - set(self.fields))
        if unknown:
            raise serializers.ValidationError({"unknown_fields": unknown})
        return super().to_internal_value(data)


class IntegrationActivitySerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    action_label = serializers.CharField(source="get_action_display", read_only=True)

    class Meta:
        model = IntegrationActivity
        fields = ("id", "provider", "action", "action_label", "actor_name", "created_at")
        read_only_fields = fields

    @extend_schema_field(serializers.CharField())
    def get_actor_name(self, obj) -> str:
        return obj.actor.get_full_name() or "موظف مخول"


class IntegrationProviderSummarySerializer(serializers.Serializer):
    key = serializers.ChoiceField(choices=IntegrationActivity.Provider.choices)
    name = serializers.CharField()
    category = serializers.CharField()
    description = serializers.CharField()
    boundary = serializers.CharField()
    mode = serializers.ChoiceField(choices=(("manual_only", "Manual only"),))
    access_status = serializers.ChoiceField(choices=(("not_verified", "Not verified"),))
    activity_count = serializers.IntegerField(min_value=0)
    activities = IntegrationActivitySerializer(many=True)


class IntegrationManagementSummarySerializer(serializers.Serializer):
    providers = IntegrationProviderSummarySerializer(many=True)
    total_activities = serializers.IntegerField(min_value=0)
    integration_api_enabled = serializers.BooleanField()
    notice = serializers.CharField()

