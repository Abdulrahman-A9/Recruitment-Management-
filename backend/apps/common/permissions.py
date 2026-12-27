from rest_framework.permissions import BasePermission


class IsCustomer(BasePermission):
    message = "A customer account is required for this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and not user.is_staff and not user.is_superuser)


class HasDjangoPermission(BasePermission):
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view):
        user = request.user
        required = getattr(view, "required_permission", None)
        return bool(user and user.is_authenticated and required and user.has_perm(required))
