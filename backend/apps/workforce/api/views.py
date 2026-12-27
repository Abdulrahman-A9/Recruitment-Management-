from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema

from apps.catalog.models import ServiceOffering
from apps.workforce.models import WorkerProfile

from .serializers import PublicWorkerSerializer, WorkerAvailabilityQuerySerializer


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
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page, many=True)
        response = self.get_paginated_response(serializer.data)
        response.data["service_id"] = str(service.id)
        response.data["period"] = {key: value.isoformat() for key, value in self.query_period.items()}
        response.data["advisory_only"] = True
        return response
