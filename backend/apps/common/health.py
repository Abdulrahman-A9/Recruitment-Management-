from django.db import connection
from django.http import JsonResponse


def live(_request):
    return JsonResponse({"status": "live"})


def ready(_request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        return JsonResponse({"status": "not_ready", "dependencies": {"database": "unavailable"}}, status=503)
    return JsonResponse({"status": "ready", "dependencies": {"database": "ready"}})


def csrf_failure(request, reason=""):
    return JsonResponse({"code": "csrf_failed", "detail": "Refresh the security token and retry."}, status=403)
