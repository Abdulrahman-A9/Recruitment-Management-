from django.urls import path

from .staff import StaffServiceListCreateView, StaffServiceUpdateView
from .views import PublishedServiceDetailView, PublishedServiceListView

urlpatterns = [
    path("services", PublishedServiceListView.as_view(), name="service-list"),
    path("services/<slug:slug>", PublishedServiceDetailView.as_view(), name="service-detail"),
    path("staff/services", StaffServiceListCreateView.as_view(), name="staff-service-list-create"),
    path("staff/services/<uuid:service_id>", StaffServiceUpdateView.as_view(), name="staff-service-update"),
]
