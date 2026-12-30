from django.urls import path

from .views import IntegrationActivityCreateView, IntegrationManagementView

urlpatterns = [
    path("management", IntegrationManagementView.as_view(), name="integration-management"),
    path("activities", IntegrationActivityCreateView.as_view(), name="integration-activity-create"),
]

