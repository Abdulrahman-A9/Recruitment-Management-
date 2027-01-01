from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.models import ServiceOffering
from apps.common.permissions import HasDjangoPermission
from apps.workforce.models import WorkerProfile, WorkerSkill


class WorkerManagementSerializer(serializers.ModelSerializer):
    services = serializers.PrimaryKeyRelatedField(queryset=ServiceOffering.objects.all(), many=True, required=False)
    skill_names = serializers.ListField(child=serializers.CharField(max_length=80, trim_whitespace=True), required=False)
    rental_period_units = serializers.ListField(
        child=serializers.ChoiceField(choices=WorkerProfile.RentalPeriodUnit.choices),
        required=False,
    )

    class Meta:
        model = WorkerProfile
        fields = (
            "id",
            "public_reference",
            "public_name",
            "nationality",
            "occupation",
            "languages",
            "experience_years",
            "biography",
            "portrait_url",
            "services",
            "rental_period_units",
            "skill_names",
            "is_published",
        )
        read_only_fields = ("id",)

    def _save_skills(self, instance, names):
        skills = []
        for name in names:
            cleaned = name.strip()
            if cleaned:
                skill, _created = WorkerSkill.objects.get_or_create(name=cleaned)
                skills.append(skill)
        instance.skills.set(skills)

    def create(self, validated_data):
        names = validated_data.pop("skill_names", [])
        instance = super().create(validated_data)
        self._save_skills(instance, names)
        return instance

    def update(self, instance, validated_data):
        names = validated_data.pop("skill_names", None)
        instance = super().update(instance, validated_data)
        if names is not None:
            self._save_skills(instance, names)
        return instance

    def to_representation(self, instance):
        result = super().to_representation(instance)
        result["skill_names"] = list(instance.skills.values_list("name", flat=True))
        return result


class StaffWorkerListCreateView(APIView):
    def get_permissions(self):
        self.required_permission = "workforce.add_workerprofile" if self.request.method == "POST" else "workforce.view_workerprofile"
        return [HasDjangoPermission()]

    @extend_schema(responses=WorkerManagementSerializer(many=True), operation_id="workforce_staff_worker_list")
    def get(self, request):
        records = WorkerProfile.objects.prefetch_related("services", "skills")
        return Response(WorkerManagementSerializer(records, many=True).data)

    @extend_schema(request=WorkerManagementSerializer, responses={201: WorkerManagementSerializer}, operation_id="workforce_staff_worker_create")
    def post(self, request):
        serializer = WorkerManagementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        return Response(WorkerManagementSerializer(item).data, status=status.HTTP_201_CREATED)


class StaffWorkerUpdateView(APIView):
    permission_classes = (HasDjangoPermission,)
    required_permission = "workforce.change_workerprofile"

    @extend_schema(request=WorkerManagementSerializer, responses=WorkerManagementSerializer, operation_id="workforce_staff_worker_update")
    def patch(self, request, worker_id):
        item = get_object_or_404(WorkerProfile, pk=worker_id)
        serializer = WorkerManagementSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(WorkerManagementSerializer(item).data)
