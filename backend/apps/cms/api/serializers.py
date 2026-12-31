import re
from urllib.parse import urlsplit

from rest_framework import serializers

from apps.cms.models import CompanyBranding, WebsiteAdvertisement, WebsiteInformation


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


def _safe_content_url(value):
    value = value.strip()
    if not value:
        return value
    if value.startswith("//") or "\\" in value or any(ord(char) < 32 for char in value):
        raise serializers.ValidationError("Use a same-site path or an HTTPS URL.")
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc:
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            raise serializers.ValidationError("Only secure HTTPS content URLs are allowed.")
        return value
    if not value.startswith("/"):
        raise serializers.ValidationError("Internal content URLs must start with one slash.")
    return value


class WebsiteAdvertisementSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebsiteAdvertisement
        fields = (
            "id", "title", "body", "content_type", "image_url", "channel", "call_to_action_label", "target_url",
            "is_published", "is_enabled", "display_order", "starts_at", "ends_at", "created_at", "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_image_url(self, value):
        return _safe_content_url(value)

    def validate_target_url(self, value):
        return _safe_content_url(value)

    def validate(self, attrs):
        current = self.instance
        channel = attrs.get("channel", getattr(current, "channel", WebsiteAdvertisement.Channel.WEB))
        content_type = attrs.get("content_type", getattr(current, "content_type", WebsiteAdvertisement.ContentType.MIXED))
        title = attrs.get("title", getattr(current, "title", ""))
        body = attrs.get("body", getattr(current, "body", ""))
        image_url = attrs.get("image_url", getattr(current, "image_url", ""))
        cta_label = attrs.get("call_to_action_label", getattr(current, "call_to_action_label", ""))
        target_url = attrs.get("target_url", getattr(current, "target_url", ""))
        starts_at = attrs.get("starts_at", getattr(current, "starts_at", None))
        ends_at = attrs.get("ends_at", getattr(current, "ends_at", None))

        if channel != WebsiteAdvertisement.Channel.WEB:
            raise serializers.ValidationError({"channel": "Only website publication is in the current release scope."})
        if content_type == WebsiteAdvertisement.ContentType.IMAGE and (not image_url or title or body):
            raise serializers.ValidationError("Image-only advertisements require an image and no text.")
        if content_type == WebsiteAdvertisement.ContentType.TEXT and (not title or image_url):
            raise serializers.ValidationError("Text advertisements require a title and no image.")
        if content_type == WebsiteAdvertisement.ContentType.MIXED and (not title or not image_url):
            raise serializers.ValidationError("Combined advertisements require a title and an image.")
        if bool(cta_label) != bool(target_url):
            raise serializers.ValidationError("A call-to-action label and its destination must be provided together.")
        if starts_at and ends_at and ends_at <= starts_at:
            raise serializers.ValidationError({"ends_at": "The end time must be later than the start time."})
        return attrs


class PublicWebsiteAdvertisementSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebsiteAdvertisement
        fields = ("id", "title", "body", "content_type", "image_url", "call_to_action_label", "target_url", "display_order")


class FAQEntrySerializer(serializers.Serializer):
    question = serializers.CharField(min_length=2, max_length=120, trim_whitespace=True)
    answer = serializers.CharField(min_length=2, max_length=600, trim_whitespace=True)


class WebsiteInformationSerializer(serializers.ModelSerializer):
    faq_entries = FAQEntrySerializer(many=True, required=False, max_length=8)

    class Meta:
        model = WebsiteInformation
        fields = (
            "about_title", "about_body", "about_published", "contact_phone", "contact_email",
            "contact_address", "contact_hours", "contact_published", "faq_entries", "faq_published",
            "terms_body", "terms_published", "privacy_body", "privacy_published", "updated_at",
        )
        read_only_fields = ("updated_at",)

    def validate(self, attrs):
        current = self.instance

        def value(key):
            return attrs.get(key, getattr(current, key, None))

        for key, maximum in (("about_body", 5000), ("terms_body", 12000), ("privacy_body", 12000)):
            if len(value(key) or "") > maximum:
                raise serializers.ValidationError({key: f"This field is limited to {maximum} characters."})
        if value("about_published") and not (value("about_body") or "").strip():
            raise serializers.ValidationError({"about_published": "Add the approved company overview before publishing it."})
        if value("contact_published") and not any(((value("contact_phone") or "").strip(), (value("contact_email") or "").strip(), (value("contact_address") or "").strip())):
            raise serializers.ValidationError({"contact_published": "Add at least one company contact method before publishing it."})
        entries = value("faq_entries") or []
        if value("faq_published") and not entries:
            raise serializers.ValidationError({"faq_published": "Add approved questions and answers before publishing the FAQ."})
        if value("terms_published") and not (value("terms_body") or "").strip():
            raise serializers.ValidationError({"terms_published": "Add approved terms before publishing this page."})
        if value("privacy_published") and not (value("privacy_body") or "").strip():
            raise serializers.ValidationError({"privacy_published": "Add approved privacy information before publishing this page."})
        if "faq_entries" in attrs:
            questions = [entry["question"].casefold() for entry in attrs["faq_entries"]]
            if len(questions) != len(set(questions)):
                raise serializers.ValidationError({"faq_entries": "Questions must be unique."})
        return attrs


class PublicCompanyInformationSerializer(serializers.Serializer):
    section = serializers.ChoiceField(choices=("about", "contact", "faq", "terms", "privacy"))
    title = serializers.CharField(required=False)
    body = serializers.CharField(required=False)
    contact_phone = serializers.CharField(required=False)
    contact_email = serializers.EmailField(required=False)
    contact_address = serializers.CharField(required=False)
    contact_hours = serializers.CharField(required=False)
    entries = FAQEntrySerializer(many=True, required=False)
