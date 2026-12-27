from django.urls import path

from .views import (
    CustomerRentalRequestDetailView,
    CustomerRentalRequestsView,
    StaffCustomerRentalRequestCreateView,
    StaffRentalRequestUpdateView,
    StaffRentalRequestsView,
)

urlpatterns = [
    path("requests", CustomerRentalRequestsView.as_view(), name="customer-rental-requests"),
    path("requests/<uuid:request_id>", CustomerRentalRequestDetailView.as_view(), name="customer-rental-request-detail"),
    path("staff/requests", StaffRentalRequestsView.as_view(), name="staff-rental-requests"),
    path("staff/customers/<int:customer_id>/requests", StaffCustomerRentalRequestCreateView.as_view(), name="staff-create-rental-request"),
    path("staff/requests/<uuid:request_id>/updates", StaffRentalRequestUpdateView.as_view(), name="staff-rental-request-update"),
]
