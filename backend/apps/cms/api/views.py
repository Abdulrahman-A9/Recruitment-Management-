from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.cms.models import CompanyBranding
from apps.identity.api.permissions import IsOwner

from .serializers import CompanyBrandingSerializer


def get_company_branding():
    branding, _ = CompanyBranding.objects.get_or_create(singleton_key="company")
    return branding


class PublicBrandingView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    @extend_schema(responses=CompanyBrandingSerializer, operation_id="cms_public_branding")
    def get(self, request):
        return Response(CompanyBrandingSerializer(get_company_branding()).data)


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
