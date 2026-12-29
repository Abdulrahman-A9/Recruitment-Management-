from rest_framework.permissions import BasePermission


class IsActiveStaff(BasePermission):
    message = "An active company employee account is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)


def can_view_ticket(user, ticket):
    if not user or not user.is_authenticated or not user.is_active or not user.is_staff:
        return False
    return bool(user.is_superuser or user.pk in (ticket.requester_id, ticket.assignee_id))


def visible_tickets(user):
    from apps.support.models import StaffTicket

    records = StaffTicket.objects.select_related("requester", "assignee")
    if user.is_superuser:
        return records
    return records.filter(requester=user) | records.filter(assignee=user)
