import uuid

from django.conf import settings
from django.db import models
from django.db.models import F, Q


class CompanyBranding(models.Model):
    """The independent public-site and staff-portal palettes for one deployment."""

    singleton_key = models.CharField(primary_key=True, max_length=16, default="company", editable=False)
    company_name = models.CharField(max_length=100, default="شركة الاستقدام")
    brand_mark = models.CharField(max_length=6, default="AN")
    primary_color = models.CharField(max_length=7, default="#704A32")
    primary_hover_color = models.CharField(max_length=7, default="#573723")
    sidebar_background = models.CharField(max_length=7, default="#3B291E")
    sidebar_text = models.CharField(max_length=7, default="#F8F2EB")
    header_background = models.CharField(max_length=7, default="#FFFCF8")
    page_background = models.CharField(max_length=7, default="#F6F2ED")
    surface_background = models.CharField(max_length=7, default="#FFFCF8")
    section_background = models.CharField(max_length=7, default="#F0E8DF")
    text_color = models.CharField(max_length=7, default="#2D231C")
    muted_color = models.CharField(max_length=7, default="#776A60")
    border_color = models.CharField(max_length=7, default="#E5DCD2")
    accent_color = models.CharField(max_length=7, default="#B07C52")
    website_primary_color = models.CharField(max_length=7, default="#704A32")
    website_primary_hover_color = models.CharField(max_length=7, default="#573723")
    website_page_background = models.CharField(max_length=7, default="#F8F4EF")
    website_surface_background = models.CharField(max_length=7, default="#FFFCF8")
    website_surface_alt = models.CharField(max_length=7, default="#F0E8DF")
    website_text_color = models.CharField(max_length=7, default="#2D231C")
    website_muted_color = models.CharField(max_length=7, default="#776A60")
    website_border_color = models.CharField(max_length=7, default="#E5DCD2")
    website_accent_color = models.CharField(max_length=7, default="#B07C52")
    website_footer_background = models.CharField(max_length=7, default="#35251C")
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="company_branding_changes",
    )

    class Meta:
        db_table = "company_branding"
        constraints = [
            models.CheckConstraint(condition=Q(singleton_key="company"), name="cms_branding_is_company_singleton"),
        ]

    def __str__(self) -> str:
        return self.company_name


class WebsiteAdvertisement(models.Model):
    """Owner-managed promotional content for the public website carousel."""

    class ContentType(models.TextChoices):
        IMAGE = "image", "Image"
        TEXT = "text", "Text"
        MIXED = "mixed", "Image and text"

    class Channel(models.TextChoices):
        WEB = "web", "Website"
        BOTH = "both", "Website and future mobile"
        MOBILE = "mobile", "Future mobile only"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=100, blank=True)
    body = models.CharField(max_length=260, blank=True)
    content_type = models.CharField(max_length=12, choices=ContentType.choices, default=ContentType.MIXED)
    image_url = models.CharField(max_length=600, blank=True)
    channel = models.CharField(max_length=12, choices=Channel.choices, default=Channel.WEB, db_index=True)
    call_to_action_label = models.CharField(max_length=48, blank=True)
    target_url = models.CharField(max_length=500, blank=True)
    is_published = models.BooleanField(default=False, db_index=True)
    is_enabled = models.BooleanField(default=True, db_index=True)
    display_order = models.PositiveSmallIntegerField(default=0)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="website_advertisement_changes",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("display_order", "created_at", "id")
        indexes = [models.Index(fields=("is_published", "is_enabled", "channel", "display_order"), name="cms_ad_public_order")]
        constraints = [
            models.CheckConstraint(
                condition=Q(starts_at__isnull=True) | Q(ends_at__isnull=True) | Q(ends_at__gt=F("starts_at")),
                name="cms_ad_valid_schedule",
            ),
            models.CheckConstraint(
                condition=(Q(call_to_action_label="", target_url="") | Q(call_to_action_label__gt="", target_url__gt="")),
                name="cms_ad_cta_pair",
            ),
            models.CheckConstraint(
                condition=(
                    Q(content_type="image", image_url__gt="", title="", body="")
                    | Q(content_type="text", title__gt="", image_url="")
                    | Q(content_type="mixed", title__gt="", image_url__gt="")
                ),
                name="cms_ad_content_matches_type",
            ),
        ]

    def __str__(self) -> str:
        return self.title or f"Website advertisement {self.pk}"


class WebsiteInformation(models.Model):
    """Owner-authored public company information and policy text."""

    singleton_key = models.CharField(primary_key=True, max_length=16, default="company", editable=False)
    about_title = models.CharField(max_length=120, default="عن الشركة")
    about_body = models.TextField(blank=True)
    about_published = models.BooleanField(default=False, db_index=True)
    contact_phone = models.CharField(max_length=40, blank=True)
    contact_email = models.EmailField(max_length=254, blank=True)
    contact_address = models.CharField(max_length=250, blank=True)
    contact_hours = models.CharField(max_length=250, blank=True)
    contact_published = models.BooleanField(default=False, db_index=True)
    faq_entries = models.JSONField(default=list, blank=True)
    faq_published = models.BooleanField(default=False, db_index=True)
    terms_body = models.TextField(blank=True)
    terms_published = models.BooleanField(default=False, db_index=True)
    privacy_body = models.TextField(blank=True)
    privacy_published = models.BooleanField(default=False, db_index=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="website_information_changes",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "cms_website_information"
        constraints = [
            models.CheckConstraint(condition=Q(singleton_key="company"), name="cms_info_is_company_singleton"),
        ]

    def __str__(self) -> str:
        return self.about_title
