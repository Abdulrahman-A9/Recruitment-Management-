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


class AdvertisementMetricsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    published = serializers.IntegerField()
    visible_now = serializers.IntegerField()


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
    advertisements = AdvertisementMetricsSerializer()
    requests = RequestTotalsSerializer()
    daily_requests = DailyRequestMetricsSerializer(many=True)
    recent_activity = RecentActivitySerializer(many=True)


class StaffModuleMetricsSerializer(serializers.Serializer):
    catalog = CatalogMetricsSerializer(allow_null=True)
    workforce = WorkforceMetricsSerializer(allow_null=True)
    customers = TotalCountSerializer(allow_null=True)
    recruitment = RequestCountSerializer(allow_null=True)
    rental = RequestCountSerializer(allow_null=True)
    advertisements = AdvertisementMetricsSerializer(allow_null=True)


class StaffDailyRequestMetricsSerializer(serializers.Serializer):
    date = serializers.DateField()
    recruitment = serializers.IntegerField(allow_null=True)
    rental = serializers.IntegerField(allow_null=True)
    total = serializers.IntegerField()


class StaffDashboardSummarySerializer(serializers.Serializer):
    as_of = serializers.DateTimeField()
    timezone = serializers.CharField()
    metrics = StaffModuleMetricsSerializer()
    daily_requests = StaffDailyRequestMetricsSerializer(many=True)
    recent_activity = RecentActivitySerializer(many=True)
