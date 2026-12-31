from django.db.models import Q
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.cms.models import CompanyBranding, WebsiteAdvertisement, WebsiteInformation
from apps.identity.api.permissions import IsOwner

from .serializers import (
    CompanyBrandingSerializer,
    DashboardBrandingResponseSerializer,
    PublicCompanyInformationSerializer,
    PublicBrandingResponseSerializer,
    PublicWebsiteAdvertisementSerializer,
    WebsiteAdvertisementSerializer,
    WebsiteInformationSerializer,
)


def get_company_branding():
    branding, _ = CompanyBranding.objects.get_or_create(singleton_key="company")
    return branding


class PublicBrandingView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    @extend_schema(responses=PublicBrandingResponseSerializer, operation_id="cms_public_branding")
    def get(self, request):
        value = CompanyBrandingSerializer(get_company_branding()).data
        return Response({"company_name": value["company_name"], "brand_mark": value["brand_mark"], "website_colors": value["website_colors"]})


@method_decorator(never_cache, name="dispatch")
class PublicCompanyInformationView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    @extend_schema(responses=PublicCompanyInformationSerializer, operation_id="cms_public_company_information")
    def get(self, request, section):
        info = WebsiteInformation.objects.filter(singleton_key="company").first()
        if not info:
            return Response({"code": "information_not_published"}, status=404)
        if section == "about" and info.about_published:
            data = {"section": section, "title": info.about_title, "body": info.about_body}
        elif section == "contact" and info.contact_published:
            data = {
                "section": section,
                "contact_phone": info.contact_phone,
                "contact_email": info.contact_email,
                "contact_address": info.contact_address,
                "contact_hours": info.contact_hours,
            }
        elif section == "faq" and info.faq_published:
            data = {"section": section, "entries": info.faq_entries}
        elif section == "terms" and info.terms_published:
            data = {"section": section, "body": info.terms_body}
        elif section == "privacy" and info.privacy_published:
            data = {"section": section, "body": info.privacy_body}
        else:
            return Response({"code": "information_not_published"}, status=404)
        return Response(PublicCompanyInformationSerializer(data).data)


@method_decorator(never_cache, name="dispatch")
class OwnerWebsiteInformationView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(responses=WebsiteInformationSerializer, operation_id="cms_owner_website_information_read")
    def get(self, request):
        info, _created = WebsiteInformation.objects.get_or_create(singleton_key="company")
        return Response(WebsiteInformationSerializer(info).data)

    @extend_schema(request=WebsiteInformationSerializer, responses=WebsiteInformationSerializer, operation_id="cms_owner_website_information_update")
    def patch(self, request):
        info, _created = WebsiteInformation.objects.get_or_create(singleton_key="company")
        serializer = WebsiteInformationSerializer(info, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save(updated_by=request.user)
        return Response(WebsiteInformationSerializer(updated).data)


class DashboardBrandingView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(responses=DashboardBrandingResponseSerializer, operation_id="cms_dashboard_branding")
    def get(self, request):
        if not (request.user.is_staff or request.user.is_superuser):
            return Response({"code": "staff_access_required"}, status=403)
        value = CompanyBrandingSerializer(get_company_branding()).data
        return Response({"company_name": value["company_name"], "brand_mark": value["brand_mark"], "colors": value["colors"]})


class OwnerBrandingView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(responses=CompanyBrandingSerializer, operation_id="cms_owner_branding_read")
    def get(self, request):
        return Response(CompanyBrandingSerializer(get_company_branding()).data)

    @extend_schema(request=CompanyBrandingSerializer, responses=CompanyBrandingSerializer, operation_id="cms_owner_branding_update")
    def patch(self, request):
        branding = get_company_branding()
        serializer = CompanyBrandingSerializer(branding, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        updated.updated_by = request.user
        updated.save(update_fields=("updated_by",))
        return Response(CompanyBrandingSerializer(updated).data)


class IsOwnerOrAdvertisementPermission(BasePermission):
    message = "You do not have permission to manage website advertisements."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        if user.is_superuser:
            return True
        permission = getattr(view, "required_permissions", {}).get(request.method)
        return bool(user.is_staff and permission and user.has_perm(permission))


class PublicWebsiteAdvertisementListView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    @extend_schema(responses=PublicWebsiteAdvertisementSerializer(many=True), operation_id="cms_public_website_advertisements")
    def get(self, request):
        now = timezone.now()
        items = WebsiteAdvertisement.objects.filter(
            is_published=True,
            is_enabled=True,
            channel=WebsiteAdvertisement.Channel.WEB,
        ).filter(
            Q(starts_at__isnull=True) | Q(starts_at__lte=now),
            Q(ends_at__isnull=True) | Q(ends_at__gt=now),
        ).order_by("display_order", "created_at", "id")
        response = Response(PublicWebsiteAdvertisementSerializer(items, many=True).data)
        response["Cache-Control"] = "public, max-age=30"
        return response


class StaffWebsiteAdvertisementListCreateView(APIView):
    permission_classes = (IsOwnerOrAdvertisementPermission,)
    required_permissions = {
        "GET": "cms.view_websiteadvertisement",
        "POST": "cms.add_websiteadvertisement",
    }

    @extend_schema(responses=WebsiteAdvertisementSerializer(many=True), operation_id="cms_staff_website_advertisements_list")
    def get(self, request):
        items = WebsiteAdvertisement.objects.order_by("display_order", "created_at", "id")
        return Response(WebsiteAdvertisementSerializer(items, many=True).data)

    @extend_schema(request=WebsiteAdvertisementSerializer, responses={201: WebsiteAdvertisementSerializer}, operation_id="cms_staff_website_advertisement_create")
    def post(self, request):
        serializer = WebsiteAdvertisementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save(updated_by=request.user)
        return Response(WebsiteAdvertisementSerializer(item).data, status=201)


class StaffWebsiteAdvertisementUpdateView(APIView):
    permission_classes = (IsOwnerOrAdvertisementPermission,)
    required_permissions = {
        "PUT": "cms.change_websiteadvertisement",
        "PATCH": "cms.change_websiteadvertisement",
    }

    def _item(self, advertisement_id):
        return WebsiteAdvertisement.objects.filter(pk=advertisement_id).first()

    @extend_schema(request=WebsiteAdvertisementSerializer, responses=WebsiteAdvertisementSerializer, operation_id="cms_staff_website_advertisement_update")
    def put(self, request, advertisement_id):
        return self._update(request, advertisement_id, partial=False)

    @extend_schema(request=WebsiteAdvertisementSerializer, responses=WebsiteAdvertisementSerializer, operation_id="cms_staff_website_advertisement_partial_update")
    def patch(self, request, advertisement_id):
        return self._update(request, advertisement_id, partial=True)

    def _update(self, request, advertisement_id, partial):
        item = self._item(advertisement_id)
        if item is None:
            return Response({"code": "advertisement_not_found"}, status=404)
        serializer = WebsiteAdvertisementSerializer(item, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save(updated_by=request.user)
        return Response(WebsiteAdvertisementSerializer(updated).data)
