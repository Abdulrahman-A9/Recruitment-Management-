from django.urls import path

from .views import OwnerDashboardView, StaffDashboardView

urlpatterns = [
    path("owner-dashboard", OwnerDashboardView.as_view(), name="owner-dashboard"),
    path("staff-dashboard", StaffDashboardView.as_view(), name="staff-dashboard"),
]
