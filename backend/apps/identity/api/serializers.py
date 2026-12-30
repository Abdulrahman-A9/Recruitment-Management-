from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.models import Permission
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from apps.customers.models import CustomerProfile


class CustomerRegistrationSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)
    full_name = serializers.CharField(min_length=2, max_length=150, trim_whitespace=True)
    phone = serializers.CharField(min_length=5, max_length=32, trim_whitespace=True)

    def validate_email(self, value):
        normalized = value.strip().casefold()
        if get_user_model().objects.filter(username=normalized).exists():
            raise serializers.ValidationError("An account already exists for this email address.", code="account_exists")
        return normalized

    def validate_password(self, value):
        email = self.initial_data.get("email", "").strip().casefold()
        account = get_user_model()(username=email, email=email)
        try:
            password_validation.validate_password(value, account)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)

    def validate_email(self, value):
        return value.strip().casefold()


class CustomerProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = CustomerProfile
        fields = ("id", "email", "full_name", "phone", "created_at", "updated_at")
        read_only_fields = ("id", "email", "created_at", "updated_at")


class StaffAccountCreateSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    full_name = serializers.CharField(min_length=2, max_length=150, trim_whitespace=True)
    password = serializers.CharField(write_only=True, min_length=12, max_length=128, trim_whitespace=False)
    permissions = serializers.ListField(child=serializers.CharField(max_length=150), required=False, max_length=100)

    def validate_email(self, value):
        normalized = value.strip().casefold()
        if get_user_model().objects.filter(username=normalized).exists():
            raise serializers.ValidationError("An account already exists for this email address.", code="account_exists")
        return normalized

    def validate_password(self, value):
        email = self.initial_data.get("email", "").strip().casefold()
        account = get_user_model()(username=email, email=email)
        try:
            password_validation.validate_password(value, account)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value

    def validate_permissions(self, values):
        if len(values) != len(set(values)):
            raise serializers.ValidationError("Permission entries must be unique.")
        return values


class PermissionChoiceSerializer(serializers.ModelSerializer):
    code = serializers.SerializerMethodField()
    label = serializers.SerializerMethodField()
    group = serializers.SerializerMethodField()

    class Meta:
        model = Permission
        fields = ("code", "name", "label", "group")

    @extend_schema_field(serializers.CharField())
    def get_code(self, obj):
        return f"{obj.content_type.app_label}.{obj.codename}"

    @extend_schema_field(serializers.CharField())
    def get_group(self, obj):
        return {
            "catalog": "الخدمات",
            "customers": "العملاء",
            "recruitment": "طلبات الاستقدام",
            "rentals": "طلبات التأجير",
            "workforce": "ملفات العاملات",
            "cms": "المحتوى والإعلانات",
            "systems": "أنظمة المنصة",
            "integrations": "متابعة التكاملات الرسمية",
        }.get(obj.content_type.app_label, "عمليات الشركة")

    @extend_schema_field(serializers.CharField())
    def get_label(self, obj):
        targets = {
            "serviceoffering": "الخدمات",
            "customerprofile": "بيانات العملاء",
            "recruitmentrequest": "طلبات الاستقدام",
            "recruitmentupdate": "تحديثات طلبات الاستقدام",
            "rentalrequest": "طلبات التأجير",
            "rentalupdate": "تحديثات طلبات التأجير",
            "workerprofile": "ملفات العاملات",
            "websiteadvertisement": "إعلانات الموقع",
            "maintenancecontrol": "إعدادات الصيانة وحالة الأنظمة",
            "integrationactivity": "سجل متابعة التكاملات الرسمية",
        }
        actions = {"view": "عرض", "add": "إضافة", "change": "تعديل", "delete": "حذف"}
        action, _, target = obj.codename.partition("_")
        return f"{actions.get(action, 'إدارة')} {targets.get(target, 'سجلات الشركة')}"


class StaffPermissionAuditSerializer(serializers.ModelSerializer):
    staff_name = serializers.SerializerMethodField()
    actor_name = serializers.SerializerMethodField()
    action_label = serializers.SerializerMethodField()
    permission_label = serializers.SerializerMethodField()

    class Meta:
        from apps.identity.models import StaffPermissionAudit

        model = StaffPermissionAudit
        fields = ("id", "staff_name", "actor_name", "action", "action_label", "permission_label", "created_at")

    @extend_schema_field(serializers.CharField())
    def get_staff_name(self, obj):
        return obj.staff_user.get_full_name() or obj.staff_user.email

    @extend_schema_field(serializers.CharField())
    def get_actor_name(self, obj):
        return obj.actor.get_full_name() or obj.actor.email

    @extend_schema_field(serializers.CharField())
    def get_action_label(self, obj):
        return {
            "granted": "منح صلاحية",
            "revoked": "سحب صلاحية",
            "created": "إنشاء حساب",
            "deactivated": "إيقاف حساب",
            "reactivated": "إعادة تفعيل حساب",
        }.get(obj.action, "تغيير في الحساب")

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_permission_label(self, obj):
        if not obj.permission_code:
            return None
        app_label, _, codename = obj.permission_code.partition(".")
        permission = Permission.objects.select_related("content_type").filter(
            content_type__app_label=app_label,
            codename=codename,
        ).first()
        return PermissionChoiceSerializer(permission).data["label"] if permission else "صلاحية غير متاحة"


class StaffAccountSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    email = serializers.EmailField(read_only=True)
    full_name = serializers.SerializerMethodField()
    is_active = serializers.BooleanField(read_only=True)
    permissions = serializers.SerializerMethodField()

    @extend_schema_field(serializers.CharField())
    def get_full_name(self, obj):
        return obj.get_full_name() or obj.email

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_permissions(self, obj):
        return sorted(f"{permission.content_type.app_label}.{permission.codename}" for permission in obj.user_permissions.select_related("content_type"))


class ApiErrorSerializer(serializers.Serializer):
    code = serializers.CharField(required=False)
    detail = serializers.CharField(required=False)


class CsrfTokenSerializer(serializers.Serializer):
    csrfToken = serializers.CharField()


class EmptyResponseSerializer(serializers.Serializer):
    pass


class UserSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    email = serializers.EmailField()
    fullName = serializers.CharField()
    role = serializers.ChoiceField(choices=("owner", "staff", "customer"))
    permissions = serializers.ListField(child=serializers.CharField())
