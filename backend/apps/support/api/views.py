import hashlib
from io import BytesIO

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.idempotency import parse_idempotency_key
from apps.identity.api.permissions import IsOwner
from apps.support.models import StaffTicket, StaffTicketAttachment

from .permissions import IsActiveStaff, can_view_ticket, visible_tickets
from .serializers import (
    StaffColleagueSerializer,
    StaffTicketCreateSerializer,
    StaffTicketDetailSerializer,
    StaffTicketListPageSerializer,
    StaffTicketListSerializer,
    StaffTicketMessageCreateSerializer,
    StaffTicketUpdateSerializer,
    clean_attachment_name,
)
from ..services import (
    IdempotencyConflict,
    TicketAttachmentLimitReached,
    create_staff_ticket,
    create_staff_ticket_message,
    remove_staff_ticket_attachment,
    request_fingerprint,
    update_staff_ticket,
)


class StaffTicketPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 50


def _idempotency_key(request):
    key = parse_idempotency_key(request.headers.get("Idempotency-Key"))
    if key is None:
        return None, Response(
            {"code": "idempotency_key_required", "detail": "أرسل معرف طلب صالحًا لإتاحة إعادة المحاولة دون تكرار."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return key, None


def _read_attachment(request):
    upload = request.FILES.get("attachment")
    if upload is None:
        return None, None
    if not settings.STAFF_TICKET_ATTACHMENTS_ENABLED:
        return None, Response({"code": "ticket_attachments_disabled"}, status=status.HTTP_403_FORBIDDEN)

    maximum = settings.STAFF_TICKET_ATTACHMENT_MAX_BYTES
    content = upload.read(maximum + 1)
    if not content:
        return None, Response({"code": "empty_attachment"}, status=status.HTTP_400_BAD_REQUEST)
    if len(content) > maximum:
        return None, Response({"code": "attachment_too_large", "max_bytes": maximum}, status=status.HTTP_400_BAD_REQUEST)

    name = clean_attachment_name(upload.name or "مرفق")
    extension = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if content.startswith(b"%PDF-") and extension == "pdf":
        mime_type = "application/pdf"
    elif content.startswith(b"\x89PNG\r\n\x1a\n") and extension == "png":
        mime_type = "image/png"
    elif content.startswith(b"\xff\xd8\xff") and extension in ("jpg", "jpeg"):
        mime_type = "image/jpeg"
    else:
        return None, Response(
            {"code": "unsupported_attachment_type", "allowed": ["application/pdf", "image/png", "image/jpeg"]},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return {"name": name, "mime_type": mime_type, "content": content, "sha256": hashlib.sha256(content).hexdigest()}, None


class StaffTicketConfigView(APIView):
    permission_classes = (IsActiveStaff,)

    @extend_schema(operation_id="support_staff_config", responses=OpenApiTypes.OBJECT)
    def get(self, request):
        return Response(
            {
                "attachments_enabled": settings.STAFF_TICKET_ATTACHMENTS_ENABLED,
                "attachment_max_bytes": settings.STAFF_TICKET_ATTACHMENT_MAX_BYTES,
                "attachment_allowed_types": list(settings.STAFF_TICKET_ATTACHMENT_ALLOWED_TYPES),
            }
        )


class StaffColleagueListView(APIView):
    permission_classes = (IsActiveStaff,)

    @extend_schema(responses=StaffColleagueSerializer(many=True), operation_id="support_staff_colleagues")
    def get(self, request):
        User = get_user_model()
        colleagues = User.objects.filter(is_active=True, is_staff=True).order_by("first_name", "last_name", "username")[:101]
        return Response(StaffColleagueSerializer(colleagues, many=True).data)


class StaffTicketListCreateView(APIView):
    permission_classes = (IsActiveStaff,)
    parser_classes = (JSONParser, FormParser, MultiPartParser)

    @extend_schema(responses=StaffTicketListPageSerializer, operation_id="support_staff_ticket_list")
    def get(self, request):
        scope = request.query_params.get("scope", "all" if request.user.is_superuser else "assigned")
        if scope not in ("all", "assigned", "created"):
            return Response({"code": "invalid_ticket_scope"}, status=status.HTTP_400_BAD_REQUEST)
        if scope == "all" and not request.user.is_superuser:
            return Response({"code": "ticket_scope_forbidden"}, status=status.HTTP_403_FORBIDDEN)

        records = visible_tickets(request.user)
        if scope == "assigned":
            records = records.filter(assignee=request.user)
        elif scope == "created":
            records = records.filter(requester=request.user)
        query = request.query_params.get("q", "").strip()
        if len(query) > 100:
            return Response({"code": "search_too_long"}, status=status.HTTP_400_BAD_REQUEST)
        if query:
            from django.db.models import Q

            records = records.filter(
                Q(subject__icontains=query)
                | Q(requester__first_name__icontains=query)
                | Q(requester__last_name__icontains=query)
                | Q(assignee__first_name__icontains=query)
                | Q(assignee__last_name__icontains=query)
            )
        records = records.distinct()
        status_counts = {ticket_status: records.filter(status=ticket_status).count() for ticket_status in StaffTicket.Status.values}
        requested_status = request.query_params.get("status")
        if requested_status:
            if requested_status not in StaffTicket.Status.values:
                return Response({"code": "invalid_ticket_status"}, status=status.HTTP_400_BAD_REQUEST)
            records = records.filter(status=requested_status)
        paginator = StaffTicketPagination()
        page = paginator.paginate_queryset(records, request, view=self)
        response = paginator.get_paginated_response(StaffTicketListSerializer(page, many=True).data)
        response.data["status_counts"] = status_counts
        return response

    @extend_schema(
        request=StaffTicketCreateSerializer,
        responses={201: StaffTicketDetailSerializer, 200: StaffTicketDetailSerializer},
        operation_id="support_staff_ticket_create",
    )
    def post(self, request):
        key, error = _idempotency_key(request)
        if error:
            return error
        upload, error = _read_attachment(request)
        if error:
            return error
        serializer = StaffTicketCreateSerializer(data=request.data, context={"has_attachment": bool(upload)})
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        User = get_user_model()
        assignee = get_object_or_404(User, pk=values["assignee_id"], is_active=True, is_staff=True)
        if assignee.pk == request.user.pk:
            return Response({"code": "ticket_cannot_be_assigned_to_requester"}, status=status.HTTP_400_BAD_REQUEST)
        fingerprint = request_fingerprint(
            {
                "assignee_id": assignee.pk,
                "category": values["category"],
                "subject": values["subject"],
                "body": values.get("body", ""),
                "attachment_sha256": upload["sha256"] if upload else None,
            }
        )
        try:
            ticket, created = create_staff_ticket(
                requester=request.user,
                assignee=assignee,
                category=values["category"],
                subject=values["subject"],
                body=values.get("body", ""),
                idempotency_key=key,
                fingerprint=fingerprint,
                attachment=upload,
            )
        except IdempotencyConflict:
            return Response({"code": "idempotency_conflict"}, status=status.HTTP_409_CONFLICT)
        detail = StaffTicket.objects.select_related("requester", "assignee").prefetch_related("messages__attachments").get(pk=ticket.pk)
        return Response(StaffTicketDetailSerializer(detail).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class StaffTicketDetailView(APIView):
    permission_classes = (IsActiveStaff,)

    @extend_schema(responses=StaffTicketDetailSerializer, operation_id="support_staff_ticket_detail")
    def get(self, request, ticket_id):
        ticket = get_object_or_404(
            visible_tickets(request.user).prefetch_related("messages__author", "messages__attachments"),
            pk=ticket_id,
        )
        return Response(StaffTicketDetailSerializer(ticket).data)


class StaffTicketMessageCreateView(APIView):
    permission_classes = (IsActiveStaff,)
    parser_classes = (JSONParser, FormParser, MultiPartParser)

    @extend_schema(
        request=StaffTicketMessageCreateSerializer,
        responses={201: StaffTicketDetailSerializer, 200: StaffTicketDetailSerializer},
        operation_id="support_staff_ticket_message_create",
    )
    def post(self, request, ticket_id):
        ticket = get_object_or_404(visible_tickets(request.user), pk=ticket_id)
        key, error = _idempotency_key(request)
        if error:
            return error
        upload, error = _read_attachment(request)
        if error:
            return error
        serializer = StaffTicketMessageCreateSerializer(data=request.data, context={"has_attachment": bool(upload)})
        serializer.is_valid(raise_exception=True)
        body = serializer.validated_data.get("body", "")
        fingerprint = request_fingerprint({"body": body, "attachment_sha256": upload["sha256"] if upload else None})
        try:
            ticket, _message, created = create_staff_ticket_message(
                ticket_id=ticket.pk,
                author=request.user,
                body=body,
                idempotency_key=key,
                fingerprint=fingerprint,
                attachment=upload,
            )
        except IdempotencyConflict:
            return Response({"code": "idempotency_conflict"}, status=status.HTTP_409_CONFLICT)
        except TicketAttachmentLimitReached:
            return Response({"code": "ticket_attachment_limit_reached", "max_active_attachments": 10}, status=status.HTTP_409_CONFLICT)
        detail = StaffTicket.objects.select_related("requester", "assignee").prefetch_related("messages__author", "messages__attachments").get(pk=ticket.pk)
        return Response(StaffTicketDetailSerializer(detail).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class StaffTicketUpdateView(APIView):
    permission_classes = (IsActiveStaff,)
    parser_classes = (JSONParser,)

    @extend_schema(request=StaffTicketUpdateSerializer, responses=StaffTicketDetailSerializer, operation_id="support_staff_ticket_update")
    def patch(self, request, ticket_id):
        ticket = get_object_or_404(visible_tickets(request.user), pk=ticket_id)
        serializer = StaffTicketUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        assignee = None
        if "assignee_id" in values:
            User = get_user_model()
            assignee = get_object_or_404(User, pk=values["assignee_id"], is_active=True, is_staff=True)
        try:
            ticket, _changed = update_staff_ticket(
                ticket_id=ticket.pk,
                actor=request.user,
                expected_status=values["expected_status"],
                next_status=values.get("status"),
                next_assignee=assignee,
            )
        except PermissionError as error:
            return Response({"code": str(error)}, status=status.HTTP_403_FORBIDDEN)
        except ValueError as error:
            code = str(error)
            status_code = status.HTTP_409_CONFLICT if code == "stale_status" else status.HTTP_400_BAD_REQUEST
            return Response({"code": code}, status=status_code)
        detail = StaffTicket.objects.select_related("requester", "assignee").prefetch_related("messages__author", "messages__attachments").get(pk=ticket.pk)
        return Response(StaffTicketDetailSerializer(detail).data)


class StaffTicketAttachmentDownloadView(APIView):
    permission_classes = (IsActiveStaff,)

    @extend_schema(responses={200: OpenApiTypes.BINARY}, operation_id="support_staff_attachment_download")
    def get(self, request, attachment_id):
        attachment = get_object_or_404(
            StaffTicketAttachment.objects.select_related("message__ticket"),
            pk=attachment_id,
        )
        if not can_view_ticket(request.user, attachment.message.ticket):
            return Response({"code": "ticket_not_found"}, status=status.HTTP_404_NOT_FOUND)
        if attachment.content is None:
            return Response({"code": "attachment_removed"}, status=status.HTTP_410_GONE)
        response = FileResponse(
            BytesIO(bytes(attachment.content)),
            as_attachment=True,
            filename=attachment.original_name,
            content_type="application/octet-stream",
        )
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store, max-age=0"
        response["Pragma"] = "no-cache"
        return response


class StaffTicketAttachmentDeleteView(APIView):
    permission_classes = (IsOwner,)

    @extend_schema(responses={204: None}, operation_id="support_staff_attachment_remove")
    def delete(self, request, attachment_id):
        with transaction.atomic():
            attachment = get_object_or_404(StaffTicketAttachment.objects.select_related("message"), pk=attachment_id)
            remove_staff_ticket_attachment(attachment_id=attachment.pk, actor=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
