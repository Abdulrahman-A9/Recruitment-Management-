from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import HasDjangoPermission

from ..models import ServiceOffering


class ServiceManagementSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceOffering
        fields = ("id", "slug", "name", "summary", "description", "kind", "image_url", "is_published", "display_order")
        read_only_fields = ("id",)


class StaffServiceListCreateView(APIView):
    def get_permissions(self):
        self.required_permission = "catalog.add_serviceoffering" if self.request.method == "POST" else "catalog.view_serviceoffering"
        return [HasDjangoPermission()]

    @extend_schema(responses=ServiceManagementSerializer(many=True), operation_id="catalog_staff_service_list")
    def get(self, request):
        records = ServiceOffering.objects.all()
        return Response(ServiceManagementSerializer(records, many=True).data)

    @extend_schema(request=ServiceManagementSerializer, responses={201: ServiceManagementSerializer}, operation_id="catalog_staff_service_create")
    def post(self, request):
        serializer = ServiceManagementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        return Response(ServiceManagementSerializer(item).data, status=status.HTTP_201_CREATED)


class StaffServiceUpdateView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "catalog.change_serviceoffering"

    @extend_schema(request=ServiceManagementSerializer, responses=ServiceManagementSerializer, operation_id="catalog_staff_service_update")
    def patch(self, request, service_id):
        item = get_object_or_404(ServiceOffering, pk=service_id)
        serializer = ServiceManagementSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
