from django.urls import path

from .views import (
    CustomerRecruitmentRequestDetailView,
    CustomerRecruitmentRequestsView,
    StaffCustomerRecruitmentRequestCreateView,
    StaffRecruitmentRequestUpdateView,
    StaffRecruitmentRequestsView,
)

urlpatterns = [
    path("requests", CustomerRecruitmentRequestsView.as_view(), name="customer-recruitment-requests"),
    path("requests/<uuid:request_id>", CustomerRecruitmentRequestDetailView.as_view(), name="customer-recruitment-request-detail"),
    path("staff/requests", StaffRecruitmentRequestsView.as_view(), name="staff-recruitment-requests"),
    path("staff/customers/<int:customer_id>/requests", StaffCustomerRecruitmentRequestCreateView.as_view(), name="staff-create-recruitment-request"),
    path("staff/requests/<uuid:request_id>/updates", StaffRecruitmentRequestUpdateView.as_view(), name="staff-recruitment-request-update"),
]
