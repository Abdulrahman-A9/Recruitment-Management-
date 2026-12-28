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
WEBSITE_COLOR_FIELDS = {
    "primary": "website_primary_color",
    "primary_hover": "website_primary_hover_color",
    "page_background": "website_page_background",
    "surface_background": "website_surface_background",
    "surface_alt": "website_surface_alt",
    "text": "website_text_color",
    "muted": "website_muted_color",
    "border": "website_border_color",
    "accent": "website_accent_color",
    "footer_background": "website_footer_background",
}
HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


class CompanyBrandingSerializer(serializers.Serializer):
    company_name = serializers.CharField(min_length=2, max_length=100, required=False, trim_whitespace=True)
    brand_mark = serializers.RegexField(r"^[\w\u0600-\u06ff]{2,6}$", max_length=6, required=False)
    colors = serializers.DictField(child=serializers.CharField(max_length=7), required=False)
    website_colors = serializers.DictField(child=serializers.CharField(max_length=7), required=False)

    def to_representation(self, instance):
        return {
            "company_name": instance.company_name,
            "brand_mark": instance.brand_mark,
            "colors": {key: getattr(instance, field) for key, field in COLOR_FIELDS.items()},
            "website_colors": {key: getattr(instance, field) for key, field in WEBSITE_COLOR_FIELDS.items()},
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

    def validate_website_colors(self, value):
        unknown = sorted(set(value) - WEBSITE_COLOR_FIELDS.keys())
        invalid = sorted(key for key, color in value.items() if not isinstance(color, str) or not HEX_COLOR.fullmatch(color))
        if unknown or invalid:
            raise serializers.ValidationError({"unknown": unknown, "invalid_hex": invalid})
        if not value:
            raise serializers.ValidationError("Provide at least one supported website color.")
        return {key: color.upper() for key, color in value.items()}

    def update(self, instance, validated_data):
        colors = validated_data.pop("colors", {})
        website_colors = validated_data.pop("website_colors", {})
        for field, value in validated_data.items():
            setattr(instance, field, value)
        for key, value in colors.items():
            setattr(instance, COLOR_FIELDS[key], value)
        for key, value in website_colors.items():
            setattr(instance, WEBSITE_COLOR_FIELDS[key], value)
        instance.save()
        return instance


class PublicBrandingResponseSerializer(serializers.Serializer):
    company_name = serializers.CharField()
    brand_mark = serializers.CharField()
    website_colors = serializers.DictField(child=serializers.CharField())


class DashboardBrandingResponseSerializer(serializers.Serializer):
    company_name = serializers.CharField()
    brand_mark = serializers.CharField()
    colors = serializers.DictField(child=serializers.CharField())
