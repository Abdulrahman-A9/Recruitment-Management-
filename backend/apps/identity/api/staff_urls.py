from django.urls import path

from .views import PermissionChoicesView, StaffAccountAuditView, StaffAccountListCreateView, StaffAccountStatusView, StaffPermissionUpdateView

urlpatterns = [
    path("accounts", StaffAccountListCreateView.as_view(), name="staff-account-list-create"),
    path("accounts/permissions", PermissionChoicesView.as_view(), name="staff-permission-choices"),
    path("accounts/audit", StaffAccountAuditView.as_view(), name="staff-account-audit"),
    path("accounts/<int:user_id>/permissions", StaffPermissionUpdateView.as_view(), name="staff-permission-update"),
    path("accounts/<int:user_id>/status", StaffAccountStatusView.as_view(), name="staff-account-status"),
]
