from django.urls import path

from .views import OwnerDashboardView

urlpatterns = [
    path("owner-dashboard", OwnerDashboardView.as_view(), name="owner-dashboard"),
]
