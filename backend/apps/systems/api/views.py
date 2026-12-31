from django.db import DatabaseError
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.throttling import AnonRateThrottle
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.systems.models import MaintenanceChange, MaintenanceControl
from apps.systems.services import (
    StaleMaintenanceRevision,
    MaintenanceSnapshot,
    read_maintenance_snapshot,
    update_maintenance,
)
from apps.systems.api.permissions import CanManagePlatformMaintenance, CanViewPlatformSystems

from .serializers import (
    MaintenanceChangeSerializer,
    MaintenanceStateSerializer,
    MaintenanceUpdateSerializer,
    SystemApiErrorSerializer,
    SystemOwnerOverviewSerializer,
)


def _no_store(response):
    response["Cache-Control"] = "no-store, private, max-age=0"
    response["Pragma"] = "no-cache"
    response["Expires"] = "0"
    return response


def _owner_state(control: MaintenanceControl):
    return {
        **MaintenanceSnapshot.from_control(control).as_dict(),
        "updated_at": control.updated_at,
        "updated_by": (
            control.updated_by.get_full_name() or "Company owner"
            if control.updated_by_id
            else None
        ),
    }


def _change_data(change: MaintenanceChange):
    actor_name = None
    if change.actor_id:
        actor_name = change.actor.get_full_name() or "Company owner"
    return {
        "revision": change.revision,
        "previous_mode": change.previous_mode,
        "mode": change.mode,
        "previous_expected_return_at": change.previous_expected_return_at,
        "expected_return_at": change.expected_return_at,
        "actor_name": actor_name,
        "created_at": change.created_at,
    }


class PublicMaintenanceStatusThrottle(AnonRateThrottle):
    scope = "maintenance_status"


@method_decorator(never_cache, name="dispatch")
class PublicMaintenanceStatusView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_classes = (PublicMaintenanceStatusThrottle,)

    @extend_schema(responses={200: MaintenanceStateSerializer}, operation_id="systems_public_maintenance_status")
    def get(self, request):
        snapshot = read_maintenance_snapshot()
        if snapshot is None:
            return _no_store(
                Response(
                    {"code": "system_state_unavailable", "detail": "The service is temporarily unavailable."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        if snapshot.mode not in MaintenanceControl.Mode.values or snapshot.revision < 1:
            return _no_store(
                Response(
                    {"code": "system_state_invalid", "detail": "The service is temporarily unavailable."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        return _no_store(Response(snapshot.as_dict()))


@method_decorator(never_cache, name="dispatch")
class OwnerSystemOverviewView(APIView):
    permission_classes = (CanViewPlatformSystems,)

    @extend_schema(responses={200: SystemOwnerOverviewSerializer}, operation_id="systems_owner_overview")
    def get(self, request):
        try:
            control = MaintenanceControl.objects.select_related("updated_by").get(pk="platform")
            changes = MaintenanceChange.objects.select_related("actor").order_by("-revision")[:20]
            payload = {
                "checked_at": timezone.now(),
                "api_status": "operational",
                "database_status": "ready",
                "maintenance": _owner_state(control),
                "recent_changes": [_change_data(item) for item in changes],
            }
        except (MaintenanceControl.DoesNotExist, DatabaseError):
            return _no_store(
                Response(
                    {"code": "system_state_unavailable", "detail": "The service is temporarily unavailable."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        return _no_store(Response(SystemOwnerOverviewSerializer(payload).data))


@method_decorator(never_cache, name="dispatch")
class OwnerMaintenanceUpdateView(APIView):
    permission_classes = (CanManagePlatformMaintenance,)

    @extend_schema(
        request=MaintenanceUpdateSerializer,
        responses={
            200: MaintenanceStateSerializer,
            409: SystemApiErrorSerializer,
            503: SystemApiErrorSerializer,
        },
        operation_id="systems_owner_maintenance_update",
    )
    def put(self, request):
        serializer = MaintenanceUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        try:
            snapshot = update_maintenance(
                actor=request.user,
                mode=values["mode"],
                expected_return_at=values.get("expected_return_at"),
                expected_revision=values["revision"],
            )
        except StaleMaintenanceRevision as exc:
            return _no_store(
                Response(
                    {
                        "code": "stale_revision",
                        "detail": "The maintenance configuration changed. Refresh and retry.",
                        "current_revision": exc.current_revision,
                    },
                    status=status.HTTP_409_CONFLICT,
                )
            )
        except (MaintenanceControl.DoesNotExist, DatabaseError):
            return _no_store(
                Response(
                    {"code": "system_state_unavailable", "detail": "The service is temporarily unavailable."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            )
        return _no_store(Response(snapshot.as_dict()))
