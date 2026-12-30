from django.http import JsonResponse

from apps.systems.models import MaintenanceControl
from apps.systems.services import read_maintenance_snapshot


class PlatformMaintenanceMiddleware:
    """Fail-closed API boundary for owner-controlled maintenance modes.

    This middleware runs after AuthenticationMiddleware so it can distinguish
    active employees, customers, anonymous requests, and the company owner.
    """

    _ALWAYS_AVAILABLE = {
        ("GET", "/api/v1/health/live"),
        ("GET", "/api/v1/health/ready"),
        ("GET", "/api/v1/systems/maintenance"),
        ("GET", "/api/v1/identity/csrf"),
        ("POST", "/api/v1/identity/login"),
        ("POST", "/api/v1/identity/logout"),
    }
    _OWNER_RECOVERY = {
        ("GET", "/api/v1/identity/me"),
        ("GET", "/api/v1/cms/dashboard-branding"),
        ("GET", "/api/v1/systems/owner/overview"),
        ("PUT", "/api/v1/systems/owner/maintenance"),
    }

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not self._is_managed_request(request):
            return self.get_response(request)

        method_path = (request.method.upper(), request.path_info.rstrip("/") or "/")
        if method_path in self._ALWAYS_AVAILABLE:
            return self.get_response(request)

        user = getattr(request, "user", None)
        is_active_owner = bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_superuser
        )
        if method_path in self._OWNER_RECOVERY and is_active_owner:
            return self.get_response(request)

        snapshot = read_maintenance_snapshot()
        if snapshot is None:
            return self._unavailable_response("system_state_unavailable")

        if snapshot.mode not in MaintenanceControl.Mode.values:
            return self._unavailable_response("system_state_invalid")

        if snapshot.mode == "full":
            return self._maintenance_response(snapshot.mode, snapshot.expected_return_at)

        if snapshot.mode == "customers_only":
            is_active_staff = bool(
                user
                and user.is_authenticated
                and user.is_active
                and (user.is_staff or user.is_superuser)
            )
            if not is_active_staff:
                return self._maintenance_response(snapshot.mode, snapshot.expected_return_at)

        return self.get_response(request)

    @staticmethod
    def _is_managed_request(request):
        path = request.path_info
        return path.startswith("/api/v1/") or path == "/admin" or path.startswith("/admin/")

    @staticmethod
    def _unavailable_response(code):
        response = JsonResponse(
            {
                "code": code,
                "detail": "The service is temporarily unavailable.",
            },
            status=503,
        )
        response["Retry-After"] = "1"
        response["Cache-Control"] = "no-store, private, max-age=0"
        return response

    @staticmethod
    def _maintenance_response(mode, expected_return_at):
        response = JsonResponse(
            {
                "code": "maintenance_active",
                "mode": mode,
                "expected_return_at": expected_return_at,
            },
            status=503,
        )
        response["Retry-After"] = "1"
        response["Cache-Control"] = "no-store, private, max-age=0"
        return response
