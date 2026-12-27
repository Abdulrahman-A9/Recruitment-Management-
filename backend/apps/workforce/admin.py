from django.contrib import admin

from .models import WorkerProfile, WorkerSkill


@admin.register(WorkerSkill)
class WorkerSkillAdmin(admin.ModelAdmin):
    list_display = ("name", "is_public")
    list_filter = ("is_public",)
    search_fields = ("name",)


@admin.register(WorkerProfile)
class WorkerProfileAdmin(admin.ModelAdmin):
    list_display = ("public_reference", "public_name", "nationality", "experience_years", "is_published", "updated_at")
    list_filter = ("nationality", "is_published", "services")
    search_fields = ("public_reference", "public_name", "nationality", "biography")
    filter_horizontal = ("skills", "services")
