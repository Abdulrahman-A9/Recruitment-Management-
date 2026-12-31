from django.urls import path

from .views import (
    DashboardBrandingView,
    OwnerBrandingView,
    OwnerWebsiteInformationView,
    PublicBrandingView,
    PublicCompanyInformationView,
    PublicWebsiteAdvertisementListView,
    StaffWebsiteAdvertisementListCreateView,
    StaffWebsiteAdvertisementUpdateView,
)

urlpatterns = [
    path("branding", PublicBrandingView.as_view(), name="cms-public-branding"),
    path("information/<str:section>", PublicCompanyInformationView.as_view(), name="cms-public-company-information"),
    path("owner/information", OwnerWebsiteInformationView.as_view(), name="cms-owner-website-information"),
    path("dashboard-branding", DashboardBrandingView.as_view(), name="cms-dashboard-branding"),
    path("owner/branding", OwnerBrandingView.as_view(), name="cms-owner-branding"),
    path("advertisements", PublicWebsiteAdvertisementListView.as_view(), name="cms-public-website-advertisements"),
    path("staff/advertisements", StaffWebsiteAdvertisementListCreateView.as_view(), name="cms-staff-website-advertisement-list-create"),
    path("staff/advertisements/<uuid:advertisement_id>", StaffWebsiteAdvertisementUpdateView.as_view(), name="cms-staff-website-advertisement-update"),
]
