from django.urls import path

from .staff import StaffWorkerListCreateView, StaffWorkerUpdateView
from .views import WorkerAvailabilityDetailView, WorkerAvailabilityView, WorkerDirectoryDetailView, WorkerDirectoryView

urlpatterns = [
    path("directory", WorkerDirectoryView.as_view(), name="public-worker-directory"),
    path("directory/<uuid:worker_id>", WorkerDirectoryDetailView.as_view(), name="public-worker-directory-detail"),
    path("workers", WorkerAvailabilityView.as_view(), name="public-worker-availability"),
    path("workers/<uuid:worker_id>", WorkerAvailabilityDetailView.as_view(), name="public-worker-availability-detail"),
    path("staff/workers", StaffWorkerListCreateView.as_view(), name="staff-worker-list-create"),
    path("staff/workers/<uuid:worker_id>", StaffWorkerUpdateView.as_view(), name="staff-worker-update"),
]
