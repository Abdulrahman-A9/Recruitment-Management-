from django.urls import path

from .views import OwnerBrandingView, PublicBrandingView

urlpatterns = [
    path("branding", PublicBrandingView.as_view(), name="cms-public-branding"),
    path("owner/branding", OwnerBrandingView.as_view(), name="cms-owner-branding"),
]
