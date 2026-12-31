from rest_framework.permissions import BasePermission


class IsActiveStaff(BasePermission):
    message = "An active company employee account is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)


class IsActiveOwner(BasePermission):
    message = "Only the active company owner can manage sandbox payment credentials."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and user.is_superuser
        )


class CanViewIntegrationManagement(BasePermission):
    message = "Integration-management view permission is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_superuser or user and user.has_perm("integrations.view_integrationactivity"))


class CanAddIntegrationActivity(BasePermission):
    message = "Integration follow-up permission is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_superuser or user and user.has_perm("integrations.add_integrationactivity"))

