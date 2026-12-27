from django.contrib import admin

from .models import StaffPermissionAudit


@admin.register(StaffPermissionAudit)
class StaffPermissionAuditAdmin(admin.ModelAdmin):
    list_display = ("staff_user", "action", "permission_code", "actor", "created_at")
    list_filter = ("action", "created_at")
    search_fields = ("staff_user__username", "actor__username", "permission_code")
    readonly_fields = tuple(field.name for field in StaffPermissionAudit._meta.fields)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
