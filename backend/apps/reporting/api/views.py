from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.catalog.models import ServiceOffering
from apps.cms.models import WebsiteAdvertisement
from apps.customers.models import CustomerProfile
from apps.identity.api.permissions import IsOwner
from apps.recruitment.models import RecruitmentRequest
from apps.rentals.models import RentalRequest
from apps.workforce.models import WorkerProfile

from .serializers import OwnerDashboardSummarySerializer, StaffDashboardSummarySerializer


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
        now = timezone.now()
        visible_now = Q(is_published=True, is_enabled=True, channel=WebsiteAdvertisement.Channel.WEB)
        visible_now &= Q(starts_at__isnull=True) | Q(starts_at__lte=now)
        visible_now &= Q(ends_at__isnull=True) | Q(ends_at__gt=now)
        advertisements = WebsiteAdvertisement.objects.aggregate(
            total=Count("id"),
            published=Count("id", filter=Q(is_published=True)),
            visible_now=Count("id", filter=visible_now),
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
                "advertisements": advertisements,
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


class StaffDashboardView(APIView):
    """Permission-scoped read model for an employee; never includes owner controls."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(responses=StaffDashboardSummarySerializer, operation_id="reporting_staff_dashboard")
    def get(self, request):
        user = request.user
        if not user.is_active or not user.is_staff or user.is_superuser:
            return Response({"code": "staff_access_required"}, status=403)

        now = timezone.now()
        metrics = {"catalog": None, "workforce": None, "customers": None, "recruitment": None, "rental": None}
        can_recruitment = user.has_perm("recruitment.view_recruitmentrequest")
        can_rentals = user.has_perm("rentals.view_rentalrequest")
        can_advertisements = user.has_perm("cms.view_websiteadvertisement")

        if user.has_perm("catalog.view_serviceoffering"):
            metrics["catalog"] = ServiceOffering.objects.aggregate(
                total=Count("id"),
                published=Count("id", filter=Q(is_published=True)),
                draft=Count("id", filter=Q(is_published=False)),
                recruitment=Count("id", filter=Q(kind=ServiceOffering.Kind.RECRUITMENT)),
                rental=Count("id", filter=Q(kind=ServiceOffering.Kind.RENTAL)),
            )
        if user.has_perm("workforce.view_workerprofile"):
            metrics["workforce"] = WorkerProfile.objects.aggregate(
                total=Count("id"),
                published=Count("id", filter=Q(is_published=True)),
                draft=Count("id", filter=Q(is_published=False)),
            )
        if user.has_perm("customers.view_customerprofile"):
            metrics["customers"] = {"total": CustomerProfile.objects.count()}
        if can_recruitment:
            metrics["recruitment"] = OwnerDashboardView._request_counts(RecruitmentRequest)
        if can_rentals:
            metrics["rental"] = OwnerDashboardView._request_counts(RentalRequest)
        if can_advertisements:
            metrics["advertisements"] = {
                "total": WebsiteAdvertisement.objects.count(),
                "published": WebsiteAdvertisement.objects.filter(is_published=True).count(),
                "visible_now": WebsiteAdvertisement.objects.filter(
                    is_published=True,
                    is_enabled=True,
                    channel=WebsiteAdvertisement.Channel.WEB,
                ).filter(
                    Q(starts_at__isnull=True) | Q(starts_at__lte=now),
                    Q(ends_at__isnull=True) | Q(ends_at__gt=now),
                ).count(),
            }
        else:
            metrics["advertisements"] = None

        today = timezone.localdate()
        start_date = today - timedelta(days=6)
        daily = {
            (start_date + timedelta(days=offset)).isoformat(): {"recruitment": None if not can_recruitment else 0, "rental": None if not can_rentals else 0}
            for offset in range(7)
        }
        for key, model, allowed in (("recruitment", RecruitmentRequest, can_recruitment), ("rental", RentalRequest, can_rentals)):
            if not allowed:
                continue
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
        for kind, model, allowed in (("recruitment", RecruitmentRequest, can_recruitment), ("rental", RentalRequest, can_rentals)):
            if allowed:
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

        response = {
            "as_of": now.isoformat(),
            "timezone": timezone.get_current_timezone_name(),
            "metrics": metrics,
            "daily_requests": [
                {
                    "date": day,
                    "recruitment": counts["recruitment"],
                    "rental": counts["rental"],
                    "total": sum(value or 0 for value in counts.values()),
                }
                for day, counts in daily.items()
            ],
            "recent_activity": recent[:8],
        }
        return Response(response)
