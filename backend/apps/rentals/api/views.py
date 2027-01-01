import uuid

from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import OpenApiParameter, extend_schema

from apps.catalog.models import ServiceOffering
from apps.common.idempotency import IdempotencyConflict, parse_idempotency_key
from apps.common.permissions import HasDjangoPermission, IsCustomer
from apps.customers.models import CustomerProfile
from apps.rentals.models import RentalRequest
from apps.rentals.services import create_rental_request, record_rental_update
from apps.workforce.models import WorkerProfile

from .serializers import RentalRequestCreateSerializer, RentalRequestSerializer, RentalStatusUpdateSerializer, StaffRentalRequestSerializer


def _key_or_error(request):
    key = parse_idempotency_key(request.headers.get("Idempotency-Key"))
    if key is None:
        return None, Response({"code": "idempotency_key_required", "detail": "Send a valid UUID in the Idempotency-Key header."}, status=400)
    return key, None


def _new_request(request, customer, *, staff_created=False):
    key, error = _key_or_error(request)
    if error:
        return error
    serializer = RentalRequestCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    values = serializer.validated_data
    service = get_object_or_404(
        ServiceOffering.objects.filter(kind=ServiceOffering.Kind.RENTAL),
        pk=values["service_id"],
        **({} if staff_created else {"is_published": True}),
    )
    requested_worker = None
    worker_id = values.get("requested_worker_id")
    if worker_id:
        requested_worker = get_object_or_404(WorkerProfile.objects.filter(is_published=True, services=service), pk=worker_id)
        period_unit = values.get("requested_period_unit", "")
        if not period_unit:
            return Response({"code": "rental_period_unit_required", "detail": "Choose a rental period offered by this worker."}, status=400)
        if period_unit not in requested_worker.rental_period_units:
            return Response({"code": "rental_period_unit_not_offered", "detail": "This worker does not offer the selected rental period."}, status=400)
    try:
        item, created = create_rental_request(
            customer=customer,
            service=service,
            requested_worker=requested_worker,
            starts_at=values["starts_at"],
            ends_at=values["ends_at"],
            requested_period_unit=values.get("requested_period_unit", ""),
            actor=request.user,
            idempotency_key=key,
            customer_note=values.get("customer_note", ""),
            payment_method_preference=values.get("payment_method_preference", ""),
        )
    except IdempotencyConflict:
        return Response({"code": "idempotency_conflict", "detail": "This key was already used for a different request."}, status=409)
    response_serializer = StaffRentalRequestSerializer if staff_created else RentalRequestSerializer
    return Response(response_serializer(item, context={"request": request}).data, status=201 if created else 200)


class CustomerRentalRequestsView(APIView):
    permission_classes = (IsCustomer,)

    @extend_schema(responses=RentalRequestSerializer(many=True), operation_id="rentals_customer_list")
    def get(self, request):
        profile = get_object_or_404(CustomerProfile, user=request.user)
        records = RentalRequest.objects.filter(customer=profile).select_related("service", "requested_worker").prefetch_related("updates")
        return Response(RentalRequestSerializer(records, many=True, context={"request": request}).data)

    @extend_schema(request=RentalRequestCreateSerializer, responses={201: RentalRequestSerializer, 200: RentalRequestSerializer}, operation_id="rentals_customer_create")
    def post(self, request):
        profile = get_object_or_404(CustomerProfile, user=request.user)
        return _new_request(request, profile)


class CustomerRentalRequestDetailView(APIView):
    permission_classes = (IsCustomer,)

    @extend_schema(responses=RentalRequestSerializer, operation_id="rentals_customer_retrieve")
    def get(self, request, request_id):
        profile = get_object_or_404(CustomerProfile, user=request.user)
        item = get_object_or_404(RentalRequest.objects.select_related("service", "requested_worker").prefetch_related("updates"), pk=request_id, customer=profile)
        return Response(RentalRequestSerializer(item, context={"request": request}).data)


class StaffRentalRequestsView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "rentals.view_rentalrequest"

    @extend_schema(
        parameters=[
            OpenApiParameter("status", str, enum=RentalRequest.Status.values, required=False),
            OpenApiParameter("q", str, description="Search service name, exact request UUID, or exact numeric customer ID.", required=False),
        ],
        responses=StaffRentalRequestSerializer(many=True),
        operation_id="rentals_staff_list",
    )
    def get(self, request):
        records = RentalRequest.objects.select_related("service", "requested_worker", "customer").prefetch_related("updates")
        requested_status = request.query_params.get("status")
        if requested_status:
            if requested_status not in RentalRequest.Status.values:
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
        return paginator.get_paginated_response(StaffRentalRequestSerializer(page, many=True, context={"request": request}).data)


class StaffCustomerRentalRequestCreateView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "rentals.add_rentalrequest"

    @extend_schema(request=RentalRequestCreateSerializer, responses={201: StaffRentalRequestSerializer, 200: StaffRentalRequestSerializer}, operation_id="rentals_staff_customer_create")
    def post(self, request, customer_id):
        if not request.user.has_perm("customers.view_customerprofile"):
            return Response({"code": "permission_denied"}, status=403)
        customer = get_object_or_404(CustomerProfile, pk=customer_id)
        return _new_request(request, customer, staff_created=True)


class StaffRentalRequestUpdateView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "rentals.change_rentalrequest"

    @extend_schema(request=RentalStatusUpdateSerializer, responses={201: StaffRentalRequestSerializer, 200: StaffRentalRequestSerializer}, operation_id="rentals_staff_update")
    def post(self, request, request_id):
        key, error = _key_or_error(request)
        if error:
            return error
        serializer = RentalStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        try:
            item, _update, created = record_rental_update(
                request_id=request_id,
                actor=request.user,
                idempotency_key=key,
                status_after=values.get("status_after"),
                message=values.get("message", ""),
                customer_visible=values.get("customer_visible", False),
            )
        except RentalRequest.DoesNotExist:
            return Response({"code": "request_not_found"}, status=404)
        except IdempotencyConflict:
            return Response({"code": "idempotency_conflict"}, status=409)
        except ValueError as error:
            return Response({"code": "invalid_transition", "detail": str(error)}, status=409)
        return Response(StaffRentalRequestSerializer(item, context={"request": request}).data, status=201 if created else 200)
