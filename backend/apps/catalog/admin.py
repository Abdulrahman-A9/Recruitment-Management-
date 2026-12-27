from django.contrib import admin

from .models import ServiceOffering


@admin.register(ServiceOffering)
class ServiceOfferingAdmin(admin.ModelAdmin):
    list_display = ("name", "kind", "is_published", "display_order", "updated_at")
    list_filter = ("kind", "is_published")
    search_fields = ("name", "slug", "summary")
    ordering = ("display_order", "name")
