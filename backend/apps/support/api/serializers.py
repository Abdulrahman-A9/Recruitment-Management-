from pathlib import PurePosixPath

from django.contrib.auth import get_user_model
from rest_framework import serializers
from drf_spectacular.utils import extend_schema_field

from apps.support.models import StaffTicket, StaffTicketAttachment, StaffTicketMessage


def _staff_name(user):
    full_name = user.get_full_name().strip()
    return full_name or "موظف"


class StaffColleagueSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = get_user_model()
        fields = ("id", "full_name")

    @extend_schema_field(serializers.CharField())
    def get_full_name(self, obj):
        return _staff_name(obj)


class StaffTicketCreateSerializer(serializers.Serializer):
    assignee_id = serializers.IntegerField(min_value=1)
    category = serializers.ChoiceField(choices=StaffTicket.Category.choices)
    subject = serializers.CharField(max_length=140, trim_whitespace=True)
    body = serializers.CharField(max_length=4000, required=False, allow_blank=True, trim_whitespace=True)
    attachment = serializers.FileField(required=False, write_only=True)

    def validate(self, attrs):
        if not attrs["subject"].strip():
            raise serializers.ValidationError({"subject": "اكتب موضوعًا مختصرًا للتذكرة."})
        if not attrs.get("body", "").strip() and not self.context.get("has_attachment"):
            raise serializers.ValidationError({"body": "أضف تفاصيل الطلب أو مرفقًا."})
        return attrs


class StaffTicketMessageCreateSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=4000, required=False, allow_blank=True, trim_whitespace=True)
    attachment = serializers.FileField(required=False, write_only=True)

    def validate(self, attrs):
        if not attrs.get("body", "").strip() and not self.context.get("has_attachment"):
            raise serializers.ValidationError({"body": "اكتب رسالة أو أرفق ملفًا."})
        return attrs


class StaffTicketUpdateSerializer(serializers.Serializer):
    expected_status = serializers.ChoiceField(choices=StaffTicket.Status.choices)
    status = serializers.ChoiceField(choices=StaffTicket.Status.choices, required=False)
    assignee_id = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        if "status" not in attrs and "assignee_id" not in attrs:
            raise serializers.ValidationError("حدد تغيير حالة أو موظفًا مسؤولًا.")
        return attrs


class StaffTicketAttachmentSerializer(serializers.ModelSerializer):
    is_deleted = serializers.SerializerMethodField()

    class Meta:
        model = StaffTicketAttachment
        fields = ("id", "original_name", "mime_type", "size_bytes", "created_at", "is_deleted")
        read_only_fields = fields

    @extend_schema_field(serializers.BooleanField())
    def get_is_deleted(self, obj):
        return obj.content is None


class StaffTicketMessageSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    attachments = StaffTicketAttachmentSerializer(many=True, read_only=True)

    class Meta:
        model = StaffTicketMessage
        fields = ("id", "author_id", "author_name", "body", "created_at", "attachments")
        read_only_fields = fields

    @extend_schema_field(serializers.CharField())
    def get_author_name(self, obj):
        return _staff_name(obj.author)


class StaffTicketListSerializer(serializers.ModelSerializer):
    requester_name = serializers.SerializerMethodField()
    assignee_name = serializers.SerializerMethodField()
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = StaffTicket
        fields = (
            "id",
            "requester_id",
            "requester_name",
            "assignee_id",
            "assignee_name",
            "category",
            "category_label",
            "subject",
            "status",
            "status_label",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    @extend_schema_field(serializers.CharField())
    def get_requester_name(self, obj):
        return _staff_name(obj.requester)

    @extend_schema_field(serializers.CharField())
    def get_assignee_name(self, obj):
        return _staff_name(obj.assignee)


class StaffTicketDetailSerializer(StaffTicketListSerializer):
    messages = serializers.SerializerMethodField()

    class Meta(StaffTicketListSerializer.Meta):
        fields = StaffTicketListSerializer.Meta.fields + ("messages",)

    @extend_schema_field(StaffTicketMessageSerializer(many=True))
    def get_messages(self, obj):
        messages = obj.messages.select_related("author").prefetch_related("attachments").order_by("created_at", "id")
        return StaffTicketMessageSerializer(messages, many=True).data


class StaffTicketListPageSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    next = serializers.URLField(allow_null=True)
    previous = serializers.URLField(allow_null=True)
    results = StaffTicketListSerializer(many=True)
    status_counts = serializers.DictField(
        child=serializers.IntegerField(min_value=0),
        help_text="Counts for each ticket status within the authorized scope and current search, before the status filter.",
    )


def clean_attachment_name(value):
    normalized = value.replace("\\", "/")
    basename = PurePosixPath(normalized).name
    clean = "".join(char for char in basename if char.isprintable() and char not in "\r\n")
    return (clean or "مرفق")[:180]
