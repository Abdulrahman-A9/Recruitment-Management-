from rest_framework import serializers

from apps.catalog.models import ServiceOffering


class ServiceOfferingSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceOffering
        fields = ("id", "slug", "name", "summary", "description", "kind", "image_url")
        read_only_fields = fields
