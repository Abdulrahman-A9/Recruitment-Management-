import uuid

from django.contrib.auth import get_user_model
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import OpenApiParameter, extend_schema

from apps.catalog.models import ServiceOffering
from apps.common.idempotency import IdempotencyConflict, parse_idempotency_key
from apps.common.permissions import HasDjangoPermission, IsCustomer
from apps.customers.models import CustomerProfile
from apps.recruitment.models import RecruitmentRequest
from apps.recruitment.services import create_recruitment_request, record_recruitment_update

from .serializers import (
    RecruitmentRequestCreateSerializer,
    RecruitmentRequestSerializer,
    RecruitmentStatusUpdateSerializer,
    StaffRecruitmentRequestSerializer,
)


def _key_or_error(request):
    key = parse_idempotency_key(request.headers.get("Idempotency-Key"))
    if key is None:
        return None, Response({"code": "idempotency_key_required", "detail": "Send a valid UUID in the Idempotency-Key header."}, status=400)
    return key, None


def _new_request(request, customer, *, staff_created=False):
    key, error = _key_or_error(request)
    if error:
        return error
    serializer = RecruitmentRequestCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    service = get_object_or_404(
        ServiceOffering.objects.filter(kind=ServiceOffering.Kind.RECRUITMENT),
        pk=serializer.validated_data["service_id"],
        **({} if staff_created else {"is_published": True}),
    )
    values = serializer.validated_data
    try:
        item, created = create_recruitment_request(
            customer=customer,
            service=service,
            actor=request.user,
            idempotency_key=key,
            nationality_preference=values.get("nationality_preference", ""),
            customer_note=values.get("customer_note", ""),
        )
    except IdempotencyConflict:
        return Response({"code": "idempotency_conflict", "detail": "This key was already used for a different request."}, status=409)
    response_serializer = StaffRecruitmentRequestSerializer if staff_created else RecruitmentRequestSerializer
    return Response(response_serializer(item, context={"request": request}).data, status=201 if created else 200)


class CustomerRecruitmentRequestsView(APIView):
    permission_classes = (IsCustomer,)

    @extend_schema(responses=RecruitmentRequestSerializer(many=True), operation_id="recruitment_customer_list")
    def get(self, request):
        profile = get_object_or_404(CustomerProfile, user=request.user)
        records = RecruitmentRequest.objects.filter(customer=profile).select_related("service").prefetch_related("updates")
        return Response(RecruitmentRequestSerializer(records, many=True, context={"request": request}).data)

    @extend_schema(request=RecruitmentRequestCreateSerializer, responses={201: RecruitmentRequestSerializer, 200: RecruitmentRequestSerializer}, operation_id="recruitment_customer_create")
    def post(self, request):
        profile = get_object_or_404(CustomerProfile, user=request.user)
        return _new_request(request, profile)


class CustomerRecruitmentRequestDetailView(APIView):
    permission_classes = (IsCustomer,)

    @extend_schema(responses=RecruitmentRequestSerializer, operation_id="recruitment_customer_retrieve")
    def get(self, request, request_id):
        profile = get_object_or_404(CustomerProfile, user=request.user)
        item = get_object_or_404(RecruitmentRequest.objects.select_related("service").prefetch_related("updates"), pk=request_id, customer=profile)
        return Response(RecruitmentRequestSerializer(item, context={"request": request}).data)


class StaffRecruitmentRequestsView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "recruitment.view_recruitmentrequest"

    @extend_schema(
        parameters=[
            OpenApiParameter("status", str, enum=RecruitmentRequest.Status.values, required=False),
            OpenApiParameter("q", str, description="Search service name, exact request UUID, or exact numeric customer ID.", required=False),
        ],
        responses=StaffRecruitmentRequestSerializer(many=True),
        operation_id="recruitment_staff_list",
    )
    def get(self, request):
        records = RecruitmentRequest.objects.select_related("service", "customer").prefetch_related("updates")
        requested_status = request.query_params.get("status")
        if requested_status:
            if requested_status not in RecruitmentRequest.Status.values:
                return Response({"code": "invalid_status"}, status=400)
            records = records.filter(status=requested_status)
        query = request.query_params.get("q", "").strip()[:150]
        if query:
            search = Q(service__name__icontains=query)
            if query.isdecimal():
                search |= Q(customer_id=int(query))
            try:
                search |= Q(pk=uuid.UUID(query))
            except (ValueError, AttributeError):
                pass
            records = records.filter(search)
        paginator = PageNumberPagination()
        paginator.page_size = 24
        page = paginator.paginate_queryset(records, request, view=self)
        return paginator.get_paginated_response(StaffRecruitmentRequestSerializer(page, many=True, context={"request": request}).data)


class StaffCustomerRecruitmentRequestCreateView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "recruitment.add_recruitmentrequest"

    @extend_schema(request=RecruitmentRequestCreateSerializer, responses={201: StaffRecruitmentRequestSerializer, 200: StaffRecruitmentRequestSerializer}, operation_id="recruitment_staff_customer_create")
    def post(self, request, customer_id):
        if not request.user.has_perm("customers.view_customerprofile"):
            return Response({"code": "permission_denied"}, status=403)
        customer = get_object_or_404(CustomerProfile, pk=customer_id)
        return _new_request(request, customer, staff_created=True)


class StaffRecruitmentRequestUpdateView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "recruitment.change_recruitmentrequest"

    @extend_schema(request=RecruitmentStatusUpdateSerializer, responses={201: StaffRecruitmentRequestSerializer, 200: StaffRecruitmentRequestSerializer}, operation_id="recruitment_staff_update")
    def post(self, request, request_id):
        key, error = _key_or_error(request)
        if error:
            return error
        serializer = RecruitmentStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        try:
            item, _update, created = record_recruitment_update(
                request_id=request_id,
                actor=request.user,
                idempotency_key=key,
                status_after=values.get("status_after"),
                message=values.get("message", ""),
                customer_visible=values.get("customer_visible", False),
            )
        except RecruitmentRequest.DoesNotExist:
            return Response({"code": "request_not_found"}, status=404)
        except IdempotencyConflict:
            return Response({"code": "idempotency_conflict"}, status=409)
        except ValueError as error:
            return Response({"code": "invalid_transition", "detail": str(error)}, status=409)
        return Response(StaffRecruitmentRequestSerializer(item, context={"request": request}).data, status=201 if created else 200)
