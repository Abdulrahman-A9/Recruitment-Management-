from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.catalog.models import ServiceOffering
from apps.workforce.models import WorkerProfile

from .serializers import PublicWorkerAvailabilityDetailSerializer, PublicWorkerSerializer, WorkerAvailabilityQuerySerializer


class WorkerPagePagination(PageNumberPagination):
    page_size = 24
    page_size_query_param = "page_size"
    max_page_size = 48


class WorkerAvailabilityView(ListAPIView):
    serializer_class = PublicWorkerSerializer
    permission_classes = (AllowAny,)
    pagination_class = WorkerPagePagination

    @extend_schema(parameters=[WorkerAvailabilityQuerySerializer], responses=PublicWorkerSerializer(many=True), operation_id="workforce_worker_availability_advisory")
    def list(self, request, *args, **kwargs):
        query = WorkerAvailabilityQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        values = query.validated_data
        service = get_object_or_404(ServiceOffering, pk=values["service_id"], is_published=True)
        if service.kind != ServiceOffering.Kind.RENTAL:
            return Response({"code": "service_not_rentable", "detail": "Worker rental profiles require a rental service."}, status=status.HTTP_400_BAD_REQUEST)
        self.query_period = {"starts_at": values["starts_at"], "ends_at": values["ends_at"]}
        queryset = WorkerProfile.objects.filter(is_published=True, services=service).prefetch_related("skills").distinct()
        search = values.get("q", "")
        if search:
            queryset = queryset.filter(
                Q(public_name__icontains=search)
                | Q(nationality__icontains=search)
                | Q(skills__name__icontains=search, skills__is_public=True)
            ).distinct()
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page, many=True)
        response = self.get_paginated_response(serializer.data)
        response.data["service_id"] = str(service.id)
        response.data["period"] = {key: value.isoformat() for key, value in self.query_period.items()}
        response.data["advisory_only"] = True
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
            WorkerProfile.objects.filter(is_published=True, services=service).prefetch_related("skills"),
            pk=worker_id,
        )
        result = PublicWorkerSerializer(worker).data
        result["service_id"] = str(service.id)
        result["period"] = {
            "starts_at": values["starts_at"].isoformat(),
            "ends_at": values["ends_at"].isoformat(),
        }
        result["advisory_only"] = True
        return Response(result)
