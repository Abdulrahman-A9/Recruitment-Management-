from django.urls import path

from .views import IntegrationActivityCreateView, IntegrationManagementView
from .sandbox_credentials import OwnerPaymentSandboxCredentialView

urlpatterns = [
    path("management", IntegrationManagementView.as_view(), name="integration-management"),
    path("activities", IntegrationActivityCreateView.as_view(), name="integration-activity-create"),
    path("owner/payment-sandbox-credentials", OwnerPaymentSandboxCredentialView.as_view(), name="payment-sandbox-credentials"),
]

