from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.common.health import live, ready
from apps.customers.api import StaffCustomerListView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/live", live, name="health-live"),
    path("api/v1/health/ready", ready, name="health-ready"),
    path("api/v1/schema", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/v1/docs", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),
    path("api/v1/catalog/", include("apps.catalog.api.urls")),
    path("api/v1/cms/", include("apps.cms.api.urls")),
    path("api/v1/identity/", include("apps.identity.api.urls")),
    path("api/v1/staff/", include("apps.identity.api.staff_urls")),
    path("api/v1/staff/customers", StaffCustomerListView.as_view(), name="staff-customer-list"),
    path("api/v1/workforce/", include("apps.workforce.api.urls")),
    path("api/v1/recruitment/", include("apps.recruitment.api.urls")),
    path("api/v1/rentals/", include("apps.rentals.api.urls")),
    path("api/v1/support/", include("apps.support.api.urls")),
    path("api/v1/integrations/", include("apps.integrations.api.urls")),
    path("api/v1/reporting/", include("apps.reporting.api.urls")),
    path("api/v1/systems/", include("apps.systems.api.urls")),
]
