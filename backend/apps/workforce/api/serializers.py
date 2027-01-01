from decimal import Decimal, InvalidOperation

from django.utils import timezone
from rest_framework import serializers

from apps.common.fields import StrictOffsetDateTimeField
from apps.workforce.models import WorkerProfile
from drf_spectacular.utils import extend_schema_field

class WorkerAvailabilityQuerySerializer(serializers.Serializer):
    service_id = serializers.UUIDField()
    starts_at = StrictOffsetDateTimeField()
    ends_at = StrictOffsetDateTimeField()
    period_unit = serializers.ChoiceField(choices=WorkerProfile.RentalPeriodUnit.choices, required=False)
    q = serializers.CharField(required=False, allow_blank=True, max_length=120, trim_whitespace=True)
    nationality = serializers.CharField(required=False, allow_blank=True, max_length=80, trim_whitespace=True)
    occupation = serializers.CharField(required=False, allow_blank=True, max_length=80, trim_whitespace=True)
    skill = serializers.CharField(required=False, allow_blank=True, max_length=80, trim_whitespace=True)
    min_experience = serializers.IntegerField(required=False, min_value=0, max_value=60)
    max_experience = serializers.IntegerField(required=False, min_value=0, max_value=60)

    def validate(self, attrs):
        if attrs["ends_at"] <= attrs["starts_at"]:
            raise serializers.ValidationError({"ends_at": "The end of the requested interval must be after its start."})
        if attrs["starts_at"] <= timezone.now():
            raise serializers.ValidationError({"starts_at": "Choose a future interval."})
        minimum = attrs.get("min_experience")
        maximum = attrs.get("max_experience")
        if minimum is not None and maximum is not None and maximum < minimum:
            raise serializers.ValidationError({"max_experience": "Maximum experience must not be below the minimum."})
        return attrs


class WorkerDirectoryQuerySerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=120, trim_whitespace=True)
    nationality = serializers.CharField(required=False, allow_blank=True, max_length=80, trim_whitespace=True)
    occupation = serializers.CharField(required=False, allow_blank=True, max_length=80, trim_whitespace=True)
    skill = serializers.CharField(required=False, allow_blank=True, max_length=80, trim_whitespace=True)
    min_experience = serializers.IntegerField(required=False, min_value=0, max_value=60)
    max_experience = serializers.IntegerField(required=False, min_value=0, max_value=60)

    def validate(self, attrs):
        minimum = attrs.get("min_experience")
        maximum = attrs.get("max_experience")
        if minimum is not None and maximum is not None and maximum < minimum:
            raise serializers.ValidationError({"max_experience": "Maximum experience must not be below the minimum."})
        return attrs


class PublicWorkerSerializer(serializers.ModelSerializer):
    skills = serializers.SerializerMethodField()
    rental_services = serializers.SerializerMethodField()
    rental_period_units = serializers.SerializerMethodField()
    availability = serializers.SerializerMethodField()

    class Meta:
        model = WorkerProfile
        fields = (
            "id",
            "public_reference",
            "public_name",
            "nationality",
            "occupation",
            "languages",
            "experience_years",
            "biography",
            "portrait_url",
            "skills",
            "rental_services",
            "rental_period_units",
            "availability",
        )
        read_only_fields = fields

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_skills(self, obj):
        skills = getattr(obj, "public_skills", None)
        if skills is None:
            skills = obj.skills.filter(is_public=True).only("name").order_by("name")
        return [skill.name for skill in skills]

    @extend_schema_field(serializers.ListField(child=serializers.DictField()))
    def get_rental_services(self, obj):
        services = getattr(obj, "public_rental_services", None)
        if services is None:
            services = obj.services.filter(
                kind="rental",
                is_published=True,
            ).only("id", "slug", "name", "summary").order_by("display_order", "name", "id")
        units = set(self.get_rental_period_units(obj))
        configured = obj.rental_rates if isinstance(obj.rental_rates, dict) else {}
        result = []
        for service in services:
            rates = configured.get(str(service.id), {})
            safe_rates = {}
            if isinstance(rates, dict):
                for unit, amount in rates.items():
                    if unit not in units or isinstance(amount, bool) or not isinstance(amount, (str, int, float)):
                        continue
                    try:
                        price = Decimal(str(amount))
                    except (InvalidOperation, ValueError):
                        continue
                    if price.is_finite() and Decimal("0") < price <= Decimal("999999.99") and price.as_tuple().exponent >= -2:
                        safe_rates[unit] = format(price.quantize(Decimal("0.01")), "f")
            result.append({
                "id": str(service.id),
                "slug": service.slug,
                "name": service.name,
                "summary": service.summary,
                "rates": safe_rates,
            })
        return result

    @extend_schema_field(serializers.ListField(child=serializers.ChoiceField(choices=WorkerProfile.RentalPeriodUnit.choices)))
    def get_rental_period_units(self, obj):
        allowed = {value for value, _label in WorkerProfile.RentalPeriodUnit.choices}
        if not isinstance(obj.rental_period_units, list):
            return []
        return [unit for unit in obj.rental_period_units if isinstance(unit, str) and unit in allowed]

    @extend_schema_field(serializers.DictField())
    def get_availability(self, _obj):
        return {
            "status": "requires_operational_review",
            "advisory_only": True,
            "reason_codes": ["assignment_and_readiness_records_not_yet_connected"],
        }


class PublicWorkerDirectorySerializer(PublicWorkerSerializer):
    @extend_schema_field(serializers.DictField())
    def get_availability(self, _obj):
        return {
            "status": "not_assessed",
            "advisory_only": True,
            "reason_codes": ["service_and_period_not_selected"],
        }


class PublicWorkerAvailabilityDetailSerializer(PublicWorkerSerializer):
    service_id = serializers.UUIDField(read_only=True)
    period = serializers.DictField(child=serializers.DateTimeField(), read_only=True)
    period_unit = serializers.ChoiceField(choices=WorkerProfile.RentalPeriodUnit.choices, allow_blank=True, read_only=True)
    advisory_only = serializers.BooleanField(read_only=True)

    class Meta(PublicWorkerSerializer.Meta):
        fields = PublicWorkerSerializer.Meta.fields + ("service_id", "period", "period_unit", "advisory_only")


class WorkerFilterOptionsSerializer(serializers.Serializer):
    nationalities = serializers.ListField(child=serializers.CharField())
    occupations = serializers.ListField(child=serializers.CharField())
    skills = serializers.ListField(child=serializers.CharField())


class PublicRentalServiceSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.CharField()
    name = serializers.CharField()
    summary = serializers.CharField(allow_blank=True)
    rates = serializers.DictField(child=serializers.CharField(), required=False)


class WorkerAvailabilityPageSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    next = serializers.URLField(allow_null=True)
    previous = serializers.URLField(allow_null=True)
    results = PublicWorkerSerializer(many=True)
    rental_services = PublicRentalServiceSerializer(many=True)
    service_id = serializers.UUIDField()
    period = serializers.DictField(child=serializers.DateTimeField())
    period_unit = serializers.ChoiceField(choices=WorkerProfile.RentalPeriodUnit.choices, required=False)
    advisory_only = serializers.BooleanField()
    filter_options = WorkerFilterOptionsSerializer()


class WorkerDirectoryPageSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    next = serializers.URLField(allow_null=True)
    previous = serializers.URLField(allow_null=True)
    results = PublicWorkerDirectorySerializer(many=True)
    rental_services = PublicRentalServiceSerializer(many=True)
    advisory_only = serializers.BooleanField()
    availability_scope = serializers.ChoiceField(choices=("not_assessed",))
    filter_options = WorkerFilterOptionsSerializer()
