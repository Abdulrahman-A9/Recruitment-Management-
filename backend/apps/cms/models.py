from django.conf import settings
from django.db import models
from django.db.models import Q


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
