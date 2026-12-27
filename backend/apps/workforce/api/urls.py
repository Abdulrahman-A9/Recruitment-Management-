from django.urls import path

from .staff import StaffWorkerListCreateView, StaffWorkerUpdateView
from .views import WorkerAvailabilityView

urlpatterns = [
    path("workers", WorkerAvailabilityView.as_view(), name="public-worker-availability"),
    path("staff/workers", StaffWorkerListCreateView.as_view(), name="staff-worker-list-create"),
    path("staff/workers/<uuid:worker_id>", StaffWorkerUpdateView.as_view(), name="staff-worker-update"),
]
