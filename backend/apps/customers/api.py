from django.db.models import Q
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from apps.common.permissions import HasDjangoPermission

from .models import CustomerProfile
from .serializers import StaffCustomerSerializer


class StaffCustomerPagination(PageNumberPagination):
    page_size = 24
    page_size_query_param = "page_size"
    max_page_size = 48


class StaffCustomerListView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "customers.view_customerprofile"

    @extend_schema(
        description="Lists customer profiles for authorized staff. Search names, email, and phone with text; use #<id> for an exact profile lookup.",
        responses=StaffCustomerSerializer(many=True),
        operation_id="staff_customers_list",
    )
    def get(self, request):
        records = CustomerProfile.objects.select_related("user").order_by("full_name", "id")
        search = request.query_params.get("q", "").strip()[:100]
        if search.startswith("#") and search[1:].isdecimal():
            records = records.filter(pk=int(search[1:]))
        elif search:
            records = records.filter(
                Q(full_name__icontains=search)
                | Q(user__email__icontains=search)
                | Q(phone__icontains=search)
            )
        paginator = StaffCustomerPagination()
        page = paginator.paginate_queryset(records, request, view=self)
        return paginator.get_paginated_response(StaffCustomerSerializer(page, many=True).data)
