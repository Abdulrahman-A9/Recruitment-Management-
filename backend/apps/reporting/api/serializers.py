from rest_framework import serializers


class RequestCountSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    submitted = serializers.IntegerField()
    under_review = serializers.IntegerField()
    closed = serializers.IntegerField()
    open = serializers.IntegerField()


class CatalogMetricsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    published = serializers.IntegerField()
    draft = serializers.IntegerField()
    recruitment = serializers.IntegerField()
    rental = serializers.IntegerField()


class WorkforceMetricsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    published = serializers.IntegerField()
    draft = serializers.IntegerField()


class TotalCountSerializer(serializers.Serializer):
    total = serializers.IntegerField()


class StaffMetricsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    active = serializers.IntegerField()
    inactive = serializers.IntegerField()


class RequestTotalsSerializer(serializers.Serializer):
    recruitment = RequestCountSerializer()
    rental = RequestCountSerializer()
    total = serializers.IntegerField()
    open = serializers.IntegerField()


class DailyRequestMetricsSerializer(serializers.Serializer):
    date = serializers.DateField()
    recruitment = serializers.IntegerField()
    rental = serializers.IntegerField()
    total = serializers.IntegerField()


class RecentActivitySerializer(serializers.Serializer):
    id = serializers.CharField()
    kind = serializers.ChoiceField(choices=("recruitment", "rental"))
    service_name = serializers.CharField()
    status = serializers.ChoiceField(choices=("submitted", "under_review", "closed"))
    created_at = serializers.DateTimeField()


class OwnerDashboardSummarySerializer(serializers.Serializer):
    as_of = serializers.DateTimeField()
    timezone = serializers.CharField()
    catalog = CatalogMetricsSerializer()
    workforce = WorkforceMetricsSerializer()
    customers = TotalCountSerializer()
    staff = StaffMetricsSerializer()
    requests = RequestTotalsSerializer()
    daily_requests = DailyRequestMetricsSerializer(many=True)
    recent_activity = RecentActivitySerializer(many=True)
