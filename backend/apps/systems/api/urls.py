from django.urls import path

from .views import OwnerMaintenanceUpdateView, OwnerSystemOverviewView, PublicMaintenanceStatusView


urlpatterns = [
    path("maintenance", PublicMaintenanceStatusView.as_view(), name="systems-public-maintenance"),
    path("owner/overview", OwnerSystemOverviewView.as_view(), name="systems-owner-overview"),
    path("owner/maintenance", OwnerMaintenanceUpdateView.as_view(), name="systems-owner-maintenance-update"),
]
