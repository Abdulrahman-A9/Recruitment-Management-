from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny

from apps.catalog.models import ServiceOffering

from .serializers import ServiceOfferingSerializer


class PublishedServiceListView(ListAPIView):
    serializer_class = ServiceOfferingSerializer
    permission_classes = (AllowAny,)
    queryset = ServiceOffering.objects.filter(is_published=True).order_by("display_order", "name", "id")


class PublishedServiceDetailView(RetrieveAPIView):
    serializer_class = ServiceOfferingSerializer
    permission_classes = (AllowAny,)
    lookup_field = "slug"
    queryset = ServiceOffering.objects.filter(is_published=True)
