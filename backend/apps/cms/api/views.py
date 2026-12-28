from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.cms.models import CompanyBranding
from apps.identity.api.permissions import IsOwner

from .serializers import CompanyBrandingSerializer, DashboardBrandingResponseSerializer, PublicBrandingResponseSerializer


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
