import re

from rest_framework import serializers

from apps.cms.models import CompanyBranding


COLOR_FIELDS = {
    "primary": "primary_color",
    "primary_hover": "primary_hover_color",
    "sidebar_background": "sidebar_background",
    "sidebar_text": "sidebar_text",
    "header_background": "header_background",
    "page_background": "page_background",
    "surface_background": "surface_background",
    "section_background": "section_background",
    "text": "text_color",
    "muted": "muted_color",
    "border": "border_color",
    "accent": "accent_color",
}
HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


class CompanyBrandingSerializer(serializers.Serializer):
    company_name = serializers.CharField(min_length=2, max_length=100, required=False, trim_whitespace=True)
    brand_mark = serializers.RegexField(r"^[\w\u0600-\u06ff]{2,6}$", max_length=6, required=False)
    colors = serializers.DictField(child=serializers.CharField(max_length=7), required=False)

    def to_representation(self, instance):
        return {
            "company_name": instance.company_name,
            "brand_mark": instance.brand_mark,
            "colors": {key: getattr(instance, field) for key, field in COLOR_FIELDS.items()},
            "updated_at": instance.updated_at,
        }

    def validate_colors(self, value):
        unknown = sorted(set(value) - COLOR_FIELDS.keys())
        invalid = sorted(key for key, color in value.items() if not isinstance(color, str) or not HEX_COLOR.fullmatch(color))
        if unknown or invalid:
            raise serializers.ValidationError({"unknown": unknown, "invalid_hex": invalid})
        if not value:
            raise serializers.ValidationError("Provide at least one supported color.")
        return {key: color.upper() for key, color in value.items()}

    def update(self, instance, validated_data):
        colors = validated_data.pop("colors", {})
        for field, value in validated_data.items():
            setattr(instance, field, value)
        for key, value in colors.items():
            setattr(instance, COLOR_FIELDS[key], value)
        instance.save()
        return instance
