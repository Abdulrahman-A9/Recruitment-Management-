from django.urls import path

from .views import (
    StaffColleagueListView,
    StaffTicketAttachmentDeleteView,
    StaffTicketAttachmentDownloadView,
    StaffTicketConfigView,
    StaffTicketDetailView,
    StaffTicketListCreateView,
    StaffTicketMessageCreateView,
    StaffTicketUpdateView,
)

urlpatterns = [
    path("staff/config", StaffTicketConfigView.as_view(), name="support-staff-config"),
    path("staff/colleagues", StaffColleagueListView.as_view(), name="support-staff-colleagues"),
    path("staff/tickets", StaffTicketListCreateView.as_view(), name="support-staff-ticket-list-create"),
    path("staff/tickets/<uuid:ticket_id>", StaffTicketDetailView.as_view(), name="support-staff-ticket-detail"),
    path("staff/tickets/<uuid:ticket_id>/messages", StaffTicketMessageCreateView.as_view(), name="support-staff-ticket-message-create"),
    path("staff/tickets/<uuid:ticket_id>/manage", StaffTicketUpdateView.as_view(), name="support-staff-ticket-update"),
    path("staff/attachments/<uuid:attachment_id>", StaffTicketAttachmentDownloadView.as_view(), name="support-staff-attachment-download"),
    path("staff/attachments/<uuid:attachment_id>/remove", StaffTicketAttachmentDeleteView.as_view(), name="support-staff-attachment-delete"),
]
