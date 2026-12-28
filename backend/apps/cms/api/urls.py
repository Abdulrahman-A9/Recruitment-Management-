from django.urls import path

from .views import DashboardBrandingView, OwnerBrandingView, PublicBrandingView

urlpatterns = [
    path("branding", PublicBrandingView.as_view(), name="cms-public-branding"),
    path("dashboard-branding", DashboardBrandingView.as_view(), name="cms-dashboard-branding"),
    path("owner/branding", OwnerBrandingView.as_view(), name="cms-owner-branding"),
]
