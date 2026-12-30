from django.db.models import Count
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.idempotency import parse_idempotency_key, request_fingerprint
from apps.integrations.api.permissions import CanAddIntegrationActivity, CanViewIntegrationManagement, IsActiveStaff
from apps.integrations.api.serializers import (
    IntegrationActivityCreateSerializer,
    IntegrationActivitySerializer,
    IntegrationManagementSummarySerializer,
)
from apps.integrations.models import IntegrationActivity
from apps.integrations.services import IdempotencyConflict, create_activity


PROVIDERS = (
    {
        "key": IntegrationActivity.Provider.MUSANED,
        "name": "مساند",
        "category": "استقدام العمالة المنزلية",
        "description": "المرجع الرسمي لمسار الاستقدام المنظم للعمالة المنزلية والعقود ذات الصلة.",
        "boundary": "لا تُعرض معاملة أو دفعة رسمية مكتملة من هذه المنصة.",
    },
    {
        "key": IntegrationActivity.Provider.QIWA,
        "name": "قوى",
        "category": "عمليات منشأة القطاع الخاص",
        "description": "متابعة داخلية لخدمات المنشأة وعقود موظفي الشركة؛ عقد العامل المنزلي له مسار منفصل.",
        "boundary": "لا تُنشأ أو تُوثّق عقود موظفي الشركة عبر هذه الصفحة.",
    },
    {
        "key": IntegrationActivity.Provider.MUDAD,
        "name": "مدد",
        "category": "رواتب موظفي المنشأة وحماية الأجور",
        "description": "متابعة داخلية لإجراءات أجور موظفي الشركة وملفات حماية الأجور.",
        "boundary": "لا تُخلط رواتب موظفي الشركة بمسار أجور العمالة المنزلية عبر القنوات المعتمدة.",
    },
)


@method_decorator(never_cache, name="dispatch")
class IntegrationManagementView(APIView):
    permission_classes = (IsActiveStaff, CanViewIntegrationManagement)

    @extend_schema(
        operation_id="integrations_management_overview",
        responses={status.HTTP_200_OK: IntegrationManagementSummarySerializer},
    )
    def get(self, request):
        counts = dict(
            IntegrationActivity.objects.values("provider")
            .annotate(total=Count("id"))
            .values_list("provider", "total")
        )
        by_provider = {
            provider["key"]: IntegrationActivitySerializer(
                IntegrationActivity.objects.filter(provider=provider["key"])
                .select_related("actor")
                .order_by("-created_at", "-id")[:10],
                many=True,
            ).data
            for provider in PROVIDERS
        }
        response_data = {
            "providers": [
                {
                    **provider,
                    "mode": "manual_only",
                    "access_status": "not_verified",
                    "activity_count": counts.get(provider["key"], 0),
                    "activities": by_provider[provider["key"]],
                }
                for provider in PROVIDERS
            ],
            "total_activities": sum(counts.values()),
            "integration_api_enabled": False,
            "notice": "هذه الصفحة تسجل المتابعة الداخلية فقط. لا ترسل معاملات إلى جهة رسمية ولا تثبت وجود اتصال أو اعتماد.",
        }
        return Response(IntegrationManagementSummarySerializer(response_data).data)


@method_decorator(never_cache, name="dispatch")
class IntegrationActivityCreateView(APIView):
    permission_classes = (IsActiveStaff, CanViewIntegrationManagement, CanAddIntegrationActivity)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "integration_activity"

    @extend_schema(operation_id="integrations_activity_create", request=IntegrationActivityCreateSerializer, responses={201: IntegrationActivitySerializer, 200: IntegrationActivitySerializer})
    def post(self, request):
        key = parse_idempotency_key(request.headers.get("Idempotency-Key"))
        if key is None:
            raise ValidationError({"code": "idempotency_key_required"})
        serializer = IntegrationActivityCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        fingerprint = request_fingerprint(values)
        try:
            activity, created = create_activity(
                actor=request.user,
                provider=values["provider"],
                action=values["action"],
                idempotency_key=key,
                fingerprint=fingerprint,
            )
        except IdempotencyConflict:
            return Response({"code": "idempotency_conflict"}, status=status.HTTP_409_CONFLICT)
        return Response(
            IntegrationActivitySerializer(activity).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

