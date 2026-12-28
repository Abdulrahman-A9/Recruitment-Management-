from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.catalog.models import ServiceOffering
from apps.customers.models import CustomerProfile
from apps.identity.api.permissions import IsOwner
from apps.recruitment.models import RecruitmentRequest
from apps.rentals.models import RentalRequest
from apps.workforce.models import WorkerProfile

from .serializers import OwnerDashboardSummarySerializer


class OwnerDashboardView(APIView):
    """Read-only operational projections for the company owner."""

    permission_classes = (IsOwner,)

    @extend_schema(responses=OwnerDashboardSummarySerializer, operation_id="reporting_owner_dashboard")
    def get(self, request):
        services = ServiceOffering.objects.aggregate(
            total=Count("id"),
            published=Count("id", filter=Q(is_published=True)),
            draft=Count("id", filter=Q(is_published=False)),
            recruitment=Count("id", filter=Q(kind=ServiceOffering.Kind.RECRUITMENT)),
            rental=Count("id", filter=Q(kind=ServiceOffering.Kind.RENTAL)),
        )
        workers = WorkerProfile.objects.aggregate(
            total=Count("id"),
            published=Count("id", filter=Q(is_published=True)),
            draft=Count("id", filter=Q(is_published=False)),
        )
        user_model = get_user_model()
        staff = user_model.objects.filter(is_staff=True, is_superuser=False).aggregate(
            total=Count("id"),
            active=Count("id", filter=Q(is_active=True)),
            inactive=Count("id", filter=Q(is_active=False)),
        )
        recruitment = self._request_counts(RecruitmentRequest)
        rentals = self._request_counts(RentalRequest)
        today = timezone.localdate()
        start_date = today - timedelta(days=6)
        daily = {
            (start_date + timedelta(days=offset)).isoformat(): {"recruitment": 0, "rental": 0}
            for offset in range(7)
        }
        for key, model in (("recruitment", RecruitmentRequest), ("rental", RentalRequest)):
            rows = (
                model.objects.filter(created_at__date__gte=start_date, created_at__date__lte=today)
                .annotate(day=TruncDate("created_at", tzinfo=timezone.get_current_timezone()))
                .values("day")
                .annotate(total=Count("id"))
            )
            for row in rows:
                if row["day"]:
                    daily[row["day"].isoformat()][key] = row["total"]

        recent = []
        for kind, model in (("recruitment", RecruitmentRequest), ("rental", RentalRequest)):
            recent.extend(
                {
                    "id": str(item.pk),
                    "kind": kind,
                    "service_name": item.service.name,
                    "status": item.status,
                    "created_at": item.created_at.isoformat(),
                }
                for item in model.objects.select_related("service").order_by("-created_at", "-id")[:8]
            )
        recent.sort(key=lambda item: item["created_at"], reverse=True)

        return Response(
            {
                "as_of": timezone.now().isoformat(),
                "timezone": timezone.get_current_timezone_name(),
                "catalog": services,
                "workforce": workers,
                "customers": {"total": CustomerProfile.objects.count()},
                "staff": staff,
                "requests": {
                    "recruitment": recruitment,
                    "rental": rentals,
                    "total": recruitment["total"] + rentals["total"],
                    "open": recruitment["open"] + rentals["open"],
                },
                "daily_requests": [
                    {
                        "date": day,
                        "recruitment": counts["recruitment"],
                        "rental": counts["rental"],
                        "total": counts["recruitment"] + counts["rental"],
                    }
                    for day, counts in daily.items()
                ],
                "recent_activity": recent[:8],
            }
        )

    @staticmethod
    def _request_counts(model):
        counts = model.objects.aggregate(
            total=Count("id"),
            submitted=Count("id", filter=Q(status=model.Status.SUBMITTED)),
            under_review=Count("id", filter=Q(status=model.Status.UNDER_REVIEW)),
            closed=Count("id", filter=Q(status=model.Status.CLOSED)),
        )
        counts["open"] = counts["submitted"] + counts["under_review"]
        return counts
