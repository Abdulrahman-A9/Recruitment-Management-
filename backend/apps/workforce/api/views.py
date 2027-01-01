from django.db import connection
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.catalog.models import ServiceOffering
from apps.workforce.models import WorkerProfile, WorkerSkill

from .serializers import (
    PublicWorkerAvailabilityDetailSerializer,
    PublicWorkerDirectorySerializer,
    PublicWorkerSerializer,
    WorkerAvailabilityPageSerializer,
    WorkerAvailabilityQuerySerializer,
    WorkerDirectoryQuerySerializer,
    WorkerDirectoryPageSerializer,
)


class WorkerPagePagination(PageNumberPagination):
    page_size = 24
    page_size_query_param = "page_size"
    max_page_size = 48


def public_worker_relations(queryset):
    return queryset.prefetch_related(
        Prefetch(
            "skills",
            queryset=WorkerSkill.objects.filter(is_public=True).only("id", "name", "is_public").order_by("name", "id"),
            to_attr="public_skills",
        ),
        Prefetch(
            "services",
            queryset=ServiceOffering.objects.filter(
                kind=ServiceOffering.Kind.RENTAL,
                is_published=True,
            ).only("id", "slug", "name", "summary", "kind", "is_published", "display_order").order_by("display_order", "name", "id"),
            to_attr="public_rental_services",
        ),
    )


def public_rental_service_options():
    return [
        {**service, "id": str(service["id"])}
        for service in ServiceOffering.objects.filter(
            kind=ServiceOffering.Kind.RENTAL,
            is_published=True,
        ).order_by("display_order", "name", "id").values("id", "slug", "name", "summary")
    ]


def filter_period_unit(queryset, period_unit):
    if not period_unit:
        return queryset
    if connection.features.supports_json_field_contains:
        return queryset.filter(rental_period_units__contains=[period_unit])
    # SQLite is used for isolated API validation only; production PostgreSQL
    # performs the bounded JSONB containment filter in the database.
    return [worker for worker in queryset if period_unit in worker.rental_period_units]


class WorkerAvailabilityView(ListAPIView):
    serializer_class = PublicWorkerSerializer
    permission_classes = (AllowAny,)
    pagination_class = WorkerPagePagination

    @extend_schema(parameters=[WorkerAvailabilityQuerySerializer], responses=WorkerAvailabilityPageSerializer, operation_id="workforce_worker_availability_advisory")
    def list(self, request, *args, **kwargs):
        query = WorkerAvailabilityQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        values = query.validated_data
        service = get_object_or_404(ServiceOffering, pk=values["service_id"], is_published=True)
        if service.kind != ServiceOffering.Kind.RENTAL:
            return Response({"code": "service_not_rentable", "detail": "Worker rental profiles require a rental service."}, status=status.HTTP_400_BAD_REQUEST)
        self.query_period = {"starts_at": values["starts_at"], "ends_at": values["ends_at"]}
        queryset = public_worker_relations(WorkerProfile.objects.filter(is_published=True, services=service).distinct())
        filter_options = {
            "nationalities": list(queryset.order_by().values_list("nationality", flat=True).distinct().order_by("nationality")),
            "occupations": list(queryset.exclude(occupation="").order_by().values_list("occupation", flat=True).distinct().order_by("occupation")),
            "skills": list(
                queryset.filter(skills__is_public=True).order_by()
                .values_list("skills__name", flat=True)
                .distinct()
                .order_by("skills__name")
            ),
        }
        search = values.get("q", "")
        if search:
            queryset = queryset.filter(
                Q(public_name__icontains=search)
                | Q(nationality__icontains=search)
                | Q(occupation__icontains=search)
                | Q(skills__name__icontains=search, skills__is_public=True)
            ).distinct()
        for field in ("nationality", "occupation"):
            if values.get(field):
                queryset = queryset.filter(**{f"{field}__iexact": values[field]})
        if values.get("skill"):
            queryset = queryset.filter(skills__name__iexact=values["skill"], skills__is_public=True)
        if values.get("min_experience") is not None:
            queryset = queryset.filter(experience_years__gte=values["min_experience"])
        if values.get("max_experience") is not None:
            queryset = queryset.filter(experience_years__lte=values["max_experience"])
        queryset = filter_period_unit(queryset, values.get("period_unit"))
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page, many=True)
        response = self.get_paginated_response(serializer.data)
        response.data["service_id"] = str(service.id)
        response.data["period"] = {key: value.isoformat() for key, value in self.query_period.items()}
        response.data["period_unit"] = values.get("period_unit", "")
        response.data["rental_services"] = public_rental_service_options()
        response.data["advisory_only"] = True
        response.data["filter_options"] = filter_options
        return response


class WorkerDirectoryView(ListAPIView):
    serializer_class = PublicWorkerDirectorySerializer
    permission_classes = (AllowAny,)
    pagination_class = WorkerPagePagination

    @extend_schema(parameters=[WorkerDirectoryQuerySerializer], responses=WorkerDirectoryPageSerializer, operation_id="workforce_public_worker_directory")
    def list(self, request, *args, **kwargs):
        query = WorkerDirectoryQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        values = query.validated_data
        queryset = public_worker_relations(WorkerProfile.objects.filter(
            is_published=True,
            services__kind=ServiceOffering.Kind.RENTAL,
            services__is_published=True,
        ).distinct())
        filter_options = {
            "nationalities": list(queryset.order_by().values_list("nationality", flat=True).distinct().order_by("nationality")),
            "occupations": list(queryset.exclude(occupation="").order_by().values_list("occupation", flat=True).distinct().order_by("occupation")),
            "skills": list(
                queryset.filter(skills__is_public=True).order_by()
                .values_list("skills__name", flat=True)
                .distinct()
                .order_by("skills__name")
            ),
        }
        search = values.get("q", "")
        if search:
            queryset = queryset.filter(
                Q(public_name__icontains=search)
                | Q(nationality__icontains=search)
                | Q(occupation__icontains=search)
                | Q(skills__name__icontains=search, skills__is_public=True)
            ).distinct()
        for field in ("nationality", "occupation"):
            if values.get(field):
                queryset = queryset.filter(**{f"{field}__iexact": values[field]})
        if values.get("skill"):
            queryset = queryset.filter(skills__name__iexact=values["skill"], skills__is_public=True)
        if values.get("min_experience") is not None:
            queryset = queryset.filter(experience_years__gte=values["min_experience"])
        if values.get("max_experience") is not None:
            queryset = queryset.filter(experience_years__lte=values["max_experience"])
        page = self.paginate_queryset(queryset)
        response = self.get_paginated_response(self.get_serializer(page, many=True).data)
        response.data["rental_services"] = public_rental_service_options()
        response.data["advisory_only"] = True
        response.data["availability_scope"] = "not_assessed"
        response.data["filter_options"] = filter_options
        return response


class WorkerAvailabilityDetailView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        parameters=[WorkerAvailabilityQuerySerializer],
        responses=PublicWorkerAvailabilityDetailSerializer,
        operation_id="workforce_worker_availability_advisory_detail",
    )
    def get(self, request, worker_id):
        query = WorkerAvailabilityQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        values = query.validated_data
        service = get_object_or_404(
            ServiceOffering,
            pk=values["service_id"],
            is_published=True,
            kind=ServiceOffering.Kind.RENTAL,
        )
        worker = get_object_or_404(
            public_worker_relations(WorkerProfile.objects.filter(is_published=True, services=service)),
            pk=worker_id,
        )
        if values.get("period_unit") and values["period_unit"] not in worker.rental_period_units:
            return Response({"code": "rental_period_unit_not_offered", "detail": "This worker does not offer the selected period."}, status=status.HTTP_404_NOT_FOUND)
        result = PublicWorkerSerializer(worker).data
        result["service_id"] = str(service.id)
        result["period"] = {
            "starts_at": values["starts_at"].isoformat(),
            "ends_at": values["ends_at"].isoformat(),
        }
        result["period_unit"] = values.get("period_unit", "")
        result["advisory_only"] = True
        return Response(result)


class WorkerDirectoryDetailView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(responses=PublicWorkerDirectorySerializer, operation_id="workforce_public_worker_directory_detail")
    def get(self, request, worker_id):
        worker = get_object_or_404(
            public_worker_relations(WorkerProfile.objects.filter(
                is_published=True,
                services__kind=ServiceOffering.Kind.RENTAL,
                services__is_published=True,
            )),
            pk=worker_id,
        )
        return Response(PublicWorkerDirectorySerializer(worker).data)
