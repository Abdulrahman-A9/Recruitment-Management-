from django.contrib.auth import authenticate, get_user_model, login as auth_login, logout as auth_logout
from django.contrib.auth.models import Permission
from django.db.models import Q
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema, inline_serializer

from apps.customers.models import CustomerProfile
from apps.identity.models import StaffPermissionAudit
from workflows.customer_registration import register_customer

from .permissions import IsOwner
from .serializers import (
    CustomerProfileSerializer,
    CustomerRegistrationSerializer,
    LoginSerializer,
    PermissionChoiceSerializer,
    StaffAccountCreateSerializer,
    StaffAccountSerializer,
    StaffPermissionAuditSerializer,
    ApiErrorSerializer,
    CsrfTokenSerializer,
    EmptyResponseSerializer,
    UserSummarySerializer,
)


class CsrfTokenView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    serializer_class = CsrfTokenSerializer

    @method_decorator(ensure_csrf_cookie)
    def get(self, request):
        return Response({"csrfToken": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
class RegisterCustomerView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "auth"

    @extend_schema(request=CustomerRegistrationSerializer, responses={201: CustomerProfileSerializer, 409: ApiErrorSerializer}, operation_id="identity_register_customer")
    def post(self, request):
        serializer = CustomerRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user, profile = register_customer(**serializer.validated_data)
        except IntegrityError:
            return Response({"code": "account_exists", "detail": "An account already exists for this email address."}, status=409)
        auth_login(request._request, user)
        return Response(CustomerProfileSerializer(profile).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "auth"

    @extend_schema(request=LoginSerializer, responses={200: UserSummarySerializer, 400: ApiErrorSerializer}, operation_id="identity_login")
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, username=serializer.validated_data["email"], password=serializer.validated_data["password"])
        if user is None or not user.is_active:
            return Response({"code": "invalid_credentials", "detail": "Email or password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        auth_login(request._request, user)
        return Response({"user": _user_summary(user)})


class LogoutView(APIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = EmptyResponseSerializer

    @extend_schema(responses={204: None}, operation_id="identity_logout")
    def post(self, request):
        auth_logout(request._request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CurrentAccountView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(responses={200: UserSummarySerializer}, operation_id="identity_current_account")
    def get(self, request):
        user = request.user
        if user.is_superuser or user.is_staff:
            return Response(_user_summary(user))
        try:
            profile = user.customer_profile
        except CustomerProfile.DoesNotExist:
            return Response({"code": "account_profile_missing", "detail": "The account profile is unavailable."}, status=409)
        return Response(CustomerProfileSerializer(profile).data)

    @extend_schema(request=CustomerProfileSerializer, responses={200: CustomerProfileSerializer, 403: ApiErrorSerializer}, operation_id="identity_update_customer_profile")
    def patch(self, request):
        if request.user.is_staff or request.user.is_superuser:
            return Response({"code": "operation_not_allowed", "detail": "Staff profile changes are owner-managed."}, status=403)
        try:
            profile = request.user.customer_profile
        except CustomerProfile.DoesNotExist:
            return Response({"code": "account_profile_missing", "detail": "The account profile is unavailable."}, status=409)
        serializer = CustomerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


def _user_summary(user):
    role = "owner" if user.is_superuser else "staff" if user.is_staff else "customer"
    return {
        "id": user.pk,
        "email": user.email,
        "fullName": user.get_full_name() or user.email,
        "role": role,
        "permissions": sorted(user.get_all_permissions()) if role == "staff" else [],
    }


class StaffAccountListCreateView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(responses=StaffAccountSerializer(many=True), operation_id="staff_accounts_list")
    def get(self, request):
        users = get_user_model().objects.filter(is_staff=True, is_superuser=False).order_by("email")
        return Response(StaffAccountSerializer(users, many=True).data)

    @extend_schema(request=StaffAccountCreateSerializer, responses={201: StaffAccountSerializer, 400: ApiErrorSerializer, 409: ApiErrorSerializer}, operation_id="staff_accounts_create")
    @transaction.atomic
    def post(self, request):
        serializer = StaffAccountCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        requested_codes = set(values.get("permissions", []))
        if "integrations.add_integrationactivity" in requested_codes and "integrations.view_integrationactivity" not in requested_codes:
            return Response({"code": "integration_add_requires_view"}, status=400)
        if "systems.change_maintenancecontrol" in requested_codes and "systems.view_maintenancecontrol" not in requested_codes:
            return Response({"code": "systems_change_requires_view"}, status=400)
        permissions = list(_assignable_permissions())
        permission_by_code = {f"{permission.content_type.app_label}.{permission.codename}": permission for permission in permissions}
        unknown = sorted(requested_codes - permission_by_code.keys())
        if unknown:
            return Response({"code": "unknown_permissions", "permissions": unknown}, status=400)
        full_name = values["full_name"].strip()
        name_parts = full_name.split(maxsplit=1)
        try:
            with transaction.atomic():
                user = get_user_model().objects.create_user(
                    username=values["email"],
                    email=values["email"],
                    password=values["password"],
                    first_name=name_parts[0],
                    last_name=name_parts[1] if len(name_parts) > 1 else "",
                    is_active=True,
                    is_staff=True,
                    is_superuser=False,
                )
        except IntegrityError:
            return Response({"code": "account_exists", "detail": "An account already exists for this email address."}, status=409)
        granted = [permission_by_code[code] for code in sorted(requested_codes)]
        user.user_permissions.set(granted)
        StaffPermissionAudit.objects.create(staff_user=user, actor=request.user, action=StaffPermissionAudit.Action.CREATED)
        StaffPermissionAudit.objects.bulk_create(
            StaffPermissionAudit(staff_user=user, actor=request.user, action=StaffPermissionAudit.Action.GRANTED, permission_code=code)
            for code in sorted(requested_codes)
        )
        return Response(StaffAccountSerializer(user).data, status=201)


def _assignable_permissions():
    return Permission.objects.select_related("content_type").filter(
        Q(content_type__app_label__in=("catalog", "customers", "recruitment", "rentals", "workforce"))
        | Q(
            content_type__app_label="cms",
            codename__in=("view_websiteadvertisement", "add_websiteadvertisement", "change_websiteadvertisement"),
        )
        | Q(
            content_type__app_label="integrations",
            codename__in=("view_integrationactivity", "add_integrationactivity"),
        )
        | Q(
            content_type__app_label="systems",
            codename__in=("view_maintenancecontrol", "change_maintenancecontrol"),
        )
    )


class PermissionChoicesView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(responses=PermissionChoiceSerializer(many=True), operation_id="staff_permission_choices")
    def get(self, request):
        permissions = _assignable_permissions().order_by("content_type__app_label", "codename")
        return Response(PermissionChoiceSerializer(permissions, many=True).data)


class StaffAccountAuditView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(responses=StaffPermissionAuditSerializer(many=True), operation_id="staff_accounts_audit")
    def get(self, request):
        events = StaffPermissionAudit.objects.select_related("staff_user", "actor").order_by("-created_at", "-id")[:40]
        return Response(StaffPermissionAuditSerializer(events, many=True).data)


class StaffPermissionUpdateView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(request=inline_serializer(name="StaffPermissionUpdate", fields={"permissions": serializers.ListField(child=serializers.CharField())}), responses=StaffAccountSerializer, operation_id="staff_account_permissions_update")
    @transaction.atomic
    def put(self, request, user_id):
        requested = request.data.get("permissions")
        if not isinstance(requested, list) or any(not isinstance(value, str) for value in requested):
            return Response({"code": "invalid_permissions", "detail": "permissions must be a list of permission codes."}, status=400)
        if len(requested) > 100 or len(requested) != len(set(requested)):
            return Response({"code": "invalid_permissions", "detail": "Permission entries must be unique and bounded."}, status=400)
        try:
            staff = get_user_model().objects.select_for_update().get(pk=user_id, is_staff=True, is_superuser=False)
        except get_user_model().DoesNotExist:
            return Response({"code": "staff_not_found"}, status=404)
        by_code = {f"{permission.content_type.app_label}.{permission.codename}": permission for permission in _assignable_permissions()}
        unknown = sorted(set(requested) - by_code.keys())
        if unknown:
            return Response({"code": "unknown_permissions", "permissions": unknown}, status=400)
        old_codes = {f"{permission.content_type.app_label}.{permission.codename}" for permission in staff.user_permissions.select_related("content_type")}
        new_codes = set(requested)
        if "integrations.add_integrationactivity" in new_codes and "integrations.view_integrationactivity" not in new_codes:
            return Response({"code": "integration_add_requires_view"}, status=400)
        if "systems.change_maintenancecontrol" in new_codes and "systems.view_maintenancecontrol" not in new_codes:
            return Response({"code": "systems_change_requires_view"}, status=400)
        staff.user_permissions.set([by_code[code] for code in sorted(new_codes)])
        events = [
            StaffPermissionAudit(staff_user=staff, actor=request.user, action=StaffPermissionAudit.Action.GRANTED, permission_code=code)
            for code in sorted(new_codes - old_codes)
        ] + [
            StaffPermissionAudit(staff_user=staff, actor=request.user, action=StaffPermissionAudit.Action.REVOKED, permission_code=code)
            for code in sorted(old_codes - new_codes)
        ]
        if events:
            StaffPermissionAudit.objects.bulk_create(events)
        return Response(StaffAccountSerializer(staff).data)


class StaffAccountStatusView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(request=inline_serializer(name="StaffAccountStatusUpdate", fields={"is_active": serializers.BooleanField()}), responses=StaffAccountSerializer, operation_id="staff_account_status_update")
    @transaction.atomic
    def patch(self, request, user_id):
        active = request.data.get("is_active")
        if not isinstance(active, bool):
            return Response({"code": "invalid_status", "detail": "is_active must be a boolean."}, status=400)
        try:
            staff = get_user_model().objects.select_for_update().get(pk=user_id, is_staff=True, is_superuser=False)
        except get_user_model().DoesNotExist:
            return Response({"code": "staff_not_found"}, status=404)
        if staff.is_active != active:
            staff.is_active = active
            staff.save(update_fields=("is_active",))
            StaffPermissionAudit.objects.create(
                staff_user=staff,
                actor=request.user,
                action=StaffPermissionAudit.Action.REACTIVATED if active else StaffPermissionAudit.Action.DEACTIVATED,
            )
        return Response(StaffAccountSerializer(staff).data)
