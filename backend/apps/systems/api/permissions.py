from rest_framework.permissions import BasePermission


class CanViewPlatformSystems(BasePermission):
    message = "This action requires platform system status access."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (
                user.is_superuser
                or (user.is_staff and user.has_perm("systems.view_maintenancecontrol"))
            )
        )


class CanManagePlatformMaintenance(BasePermission):
    message = "This action requires platform maintenance management access."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (
                user.is_superuser
                or (
                    user.is_staff
                    and user.has_perm("systems.view_maintenancecontrol")
                    and user.has_perm("systems.change_maintenancecontrol")
                )
            )
        )
