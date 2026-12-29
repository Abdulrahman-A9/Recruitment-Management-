import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import close_old_connections, connection, connections
from django.test import Client, TestCase, TransactionTestCase, override_settings

from apps.support.models import StaffTicket, StaffTicketAttachment, StaffTicketEvent
from apps.support.services import IdempotencyConflict, create_staff_ticket, request_fingerprint, update_staff_ticket


class StaffTicketApiTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.requester = User.objects.create_user(
            username="ticket-requester@example.invalid",
            email="ticket-requester@example.invalid",
            first_name="Synthetic",
            last_name="Requester",
            password="A9-Synthetic-Staff-Password-489!",
            is_staff=True,
        )
        self.assignee = User.objects.create_user(
            username="ticket-assignee@example.invalid",
            email="ticket-assignee@example.invalid",
            first_name="Synthetic",
            last_name="Assignee",
            password="A9-Synthetic-Staff-Password-489!",
            is_staff=True,
        )
        self.other_staff = User.objects.create_user(
            username="ticket-bystander@example.invalid",
            email="ticket-bystander@example.invalid",
            password="A9-Synthetic-Staff-Password-489!",
            is_staff=True,
        )
        self.customer = User.objects.create_user(
            username="ticket-customer@example.invalid",
            email="ticket-customer@example.invalid",
            password="A9-Synthetic-Customer-Password-489!",
        )
        self.owner = User.objects.create_superuser(
            username="ticket-owner@example.invalid",
            email="ticket-owner@example.invalid",
            password="A9-Synthetic-Owner-Password-489!",
        )
        self.client = Client()

    def create_ticket(self, *, key=None, attachment=None, body="Synthetic request details"):
        payload = {
            "assignee_id": self.assignee.pk,
            "category": "information",
            "subject": "Synthetic internal request",
            "body": body,
        }
        if attachment is not None:
            payload["attachment"] = attachment
        return self.client.post(
            "/api/v1/support/staff/tickets",
            data=payload,
            HTTP_IDEMPOTENCY_KEY=str(key or uuid.uuid4()),
        )

    def test_staff_can_create_ticket_and_participants_can_read_it(self):
        self.client.force_login(self.requester)
        created = self.create_ticket()
        self.assertEqual(created.status_code, 201, created.content)
        result = created.json()
        self.assertEqual(result["requester_name"], "Synthetic Requester")
        self.assertEqual(result["assignee_name"], "Synthetic Assignee")
        self.assertEqual(result["status"], StaffTicket.Status.OPEN)
        self.assertEqual(len(result["messages"]), 1)
        self.assertNotIn("email", json.dumps(result).lower())

        inbox = self.client.get("/api/v1/support/staff/tickets?scope=created&page_size=50")
        filtered_inbox = self.client.get("/api/v1/support/staff/tickets?scope=created&status=resolved")
        self.assertEqual(inbox.status_code, 200)
        self.assertEqual(inbox.json()["count"], 1)
        self.assertEqual(inbox.json()["status_counts"]["open"], 1)
        self.assertEqual(filtered_inbox.json()["count"], 0)
        self.assertEqual(filtered_inbox.json()["status_counts"]["open"], 1)

        self.client.force_login(self.assignee)
        detail = self.client.get(f"/api/v1/support/staff/tickets/{result['id']}")
        self.assertEqual(detail.status_code, 200)

        self.client.force_login(self.other_staff)
        hidden = self.client.get(f"/api/v1/support/staff/tickets/{result['id']}")
        self.assertEqual(hidden.status_code, 404)
        self.assertEqual(self.client.get("/api/v1/support/staff/tickets?scope=all").status_code, 403)

        self.client.force_login(self.customer)
        self.assertEqual(self.client.get("/api/v1/support/staff/tickets").status_code, 403)
        self.client.logout()
        self.assertEqual(self.client.get("/api/v1/support/staff/tickets").status_code, 403)

    def test_message_idempotency_prevents_duplicate_replies(self):
        self.client.force_login(self.requester)
        ticket_id = self.create_ticket().json()["id"]
        key = uuid.uuid4()
        url = f"/api/v1/support/staff/tickets/{ticket_id}/messages"
        payload = {"body": "Synthetic follow-up request"}
        self.client.force_login(self.assignee)
        first = self.client.post(url, data=json.dumps(payload), content_type="application/json", HTTP_IDEMPOTENCY_KEY=str(key))
        retry = self.client.post(url, data=json.dumps(payload), content_type="application/json", HTTP_IDEMPOTENCY_KEY=str(key))
        conflict = self.client.post(
            url,
            data=json.dumps({"body": "Changed synthetic follow-up"}),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=str(key),
        )
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(retry.status_code, 200, retry.content)
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(first.json()["messages"][-1]["id"], retry.json()["messages"][-1]["id"])
        self.assertEqual(StaffTicket.objects.get(pk=ticket_id).messages.count(), 2)

    def test_idempotency_retry_is_stable_and_payload_reuse_conflicts(self):
        key = uuid.uuid4()
        self.client.force_login(self.requester)
        payload = {
            "assignee_id": self.assignee.pk,
            "category": "information",
            "subject": "Synthetic internal request",
            "body": "Synthetic request details",
        }
        first = self.client.post(
            "/api/v1/support/staff/tickets",
            data=json.dumps(payload),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=str(key),
        )
        retry = self.client.post(
            "/api/v1/support/staff/tickets",
            data=json.dumps(payload),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=str(key),
        )
        changed = {**payload, "subject": "Different synthetic request"}
        conflict = self.client.post(
            "/api/v1/support/staff/tickets",
            data=json.dumps(changed),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=str(key),
        )
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(retry.status_code, 200, retry.content)
        self.assertEqual(first.json()["id"], retry.json()["id"])
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(StaffTicket.objects.count(), 1)
        self.assertEqual(StaffTicket.objects.first().messages.count(), 1)

    def test_assignee_status_changes_use_expected_status_and_requester_can_reopen(self):
        self.client.force_login(self.requester)
        ticket_id = self.create_ticket().json()["id"]
        update_url = f"/api/v1/support/staff/tickets/{ticket_id}/manage"

        self.client.force_login(self.assignee)
        accepted = self.client.patch(
            update_url,
            data=json.dumps({"expected_status": "open", "status": "in_progress"}),
            content_type="application/json",
        )
        stale = self.client.patch(
            update_url,
            data=json.dumps({"expected_status": "open", "status": "resolved"}),
            content_type="application/json",
        )
        self.assertEqual(accepted.status_code, 200, accepted.content)
        self.assertEqual(stale.status_code, 409)

        resolved = self.client.patch(
            update_url,
            data=json.dumps({"expected_status": "in_progress", "status": "resolved"}),
            content_type="application/json",
        )
        self.assertEqual(resolved.status_code, 200, resolved.content)

        self.client.force_login(self.requester)
        reopened = self.client.post(
            f"/api/v1/support/staff/tickets/{ticket_id}/messages",
            data=json.dumps({"body": "Synthetic follow-up"}),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
        )
        self.assertEqual(reopened.status_code, 201, reopened.content)
        self.assertEqual(reopened.json()["status"], StaffTicket.Status.OPEN)

    def test_only_owner_can_reassign_or_remove_attachment(self):
        attachment = SimpleUploadedFile("synthetic.pdf", b"%PDF-1.7 synthetic", content_type="application/pdf")
        with override_settings(STAFF_TICKET_ATTACHMENTS_ENABLED=True):
            self.client.force_login(self.requester)
            created = self.create_ticket(attachment=attachment, body="")
        self.assertEqual(created.status_code, 201, created.content)
        attachment_id = created.json()["messages"][0]["attachments"][0]["id"]
        ticket_id = created.json()["id"]
        update_url = f"/api/v1/support/staff/tickets/{ticket_id}/manage"

        self.client.force_login(self.assignee)
        forbidden = self.client.patch(
            update_url,
            data=json.dumps({"expected_status": "open", "assignee_id": self.other_staff.pk}),
            content_type="application/json",
        )
        self.assertEqual(forbidden.status_code, 403)
        self.assertEqual(self.client.delete(f"/api/v1/support/staff/attachments/{attachment_id}/remove").status_code, 403)

        self.client.force_login(self.owner)
        reassigned = self.client.patch(
            update_url,
            data=json.dumps({"expected_status": "open", "assignee_id": self.other_staff.pk}),
            content_type="application/json",
        )
        self.assertEqual(reassigned.status_code, 200, reassigned.content)
        self.assertEqual(reassigned.json()["assignee_id"], self.other_staff.pk)
        removed = self.client.delete(f"/api/v1/support/staff/attachments/{attachment_id}/remove")
        self.assertEqual(removed.status_code, 204)
        self.assertIsNone(StaffTicketAttachment.objects.get(pk=attachment_id).content)
        self.assertTrue(StaffTicketEvent.objects.filter(kind=StaffTicketEvent.Kind.ATTACHMENT_REMOVED).exists())
        self.assertEqual(self.client.get(f"/api/v1/support/staff/attachments/{attachment_id}").status_code, 410)

    def test_attachments_are_limited_to_flagged_staff_and_participants(self):
        self.client.force_login(self.requester)
        disabled = self.create_ticket(
            attachment=SimpleUploadedFile("synthetic.pdf", b"%PDF-1.7 synthetic", content_type="application/pdf"),
            body="",
        )
        self.assertEqual(disabled.status_code, 403)

        with override_settings(STAFF_TICKET_ATTACHMENTS_ENABLED=True):
            invalid = self.create_ticket(
                attachment=SimpleUploadedFile("synthetic.pdf", b"not a pdf", content_type="application/pdf"),
                body="",
            )
            oversized = self.create_ticket(
                attachment=SimpleUploadedFile("large.pdf", b"%PDF-1.7" + b"x" * (5 * 1024 * 1024), content_type="application/pdf"),
                body="",
            )
            self.assertEqual(invalid.status_code, 400)
            self.assertEqual(invalid.json()["code"], "unsupported_attachment_type")
            self.assertEqual(oversized.status_code, 400)
            self.assertEqual(oversized.json()["code"], "attachment_too_large")

            created = self.create_ticket(
                attachment=SimpleUploadedFile("synthetic.pdf", b"%PDF-1.7 synthetic", content_type="application/pdf"),
                body="",
            )
            self.assertEqual(created.status_code, 201, created.content)
            self.assertNotIn(b"%PDF-1.7", created.content)
            attachment_id = created.json()["messages"][0]["attachments"][0]["id"]
            self.client.force_login(self.other_staff)
            hidden = self.client.get(f"/api/v1/support/staff/attachments/{attachment_id}")
            self.assertEqual(hidden.status_code, 404)
            self.client.force_login(self.assignee)
            download = self.client.get(f"/api/v1/support/staff/attachments/{attachment_id}")
            self.assertEqual(download.status_code, 200)
            self.assertEqual(download["Content-Type"], "application/octet-stream")
            self.assertEqual(download["X-Content-Type-Options"], "nosniff")
            self.assertIn("no-store", download["Cache-Control"])
            self.assertEqual(b"".join(download.streaming_content), b"%PDF-1.7 synthetic")


class StaffTicketConcurrencyTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        if connection.vendor != "postgresql":
            self.skipTest("Ticket row-lock acceptance requires PostgreSQL.")
        User = get_user_model()
        self.requester = User.objects.create_user(
            username="concurrent-ticket-requester@example.invalid",
            email="concurrent-ticket-requester@example.invalid",
            password="A9-Synthetic-Concurrency-Password-489!",
            is_staff=True,
        )
        self.assignee = User.objects.create_user(
            username="concurrent-ticket-assignee@example.invalid",
            email="concurrent-ticket-assignee@example.invalid",
            password="A9-Synthetic-Concurrency-Password-489!",
            is_staff=True,
        )
        self.ticket, _created = create_staff_ticket(
            requester=self.requester,
            assignee=self.assignee,
            category=StaffTicket.Category.INFORMATION,
            subject="Synthetic concurrent ticket",
            body="Synthetic concurrency scenario",
            idempotency_key=uuid.uuid4(),
            fingerprint=request_fingerprint({"scenario": "concurrent-create"}),
        )
        self.barrier = Barrier(2)

    def _update(self, next_status):
        close_old_connections()
        try:
            actor = get_user_model().objects.get(pk=self.assignee.pk)
            self.barrier.wait(timeout=10)
            try:
                _ticket, changed = update_staff_ticket(
                    ticket_id=self.ticket.pk,
                    actor=actor,
                    expected_status=StaffTicket.Status.OPEN,
                    next_status=next_status,
                )
                return "changed" if changed else "unchanged"
            except ValueError as error:
                return str(error)
        finally:
            connections.close_all()

    def test_concurrent_status_commands_allow_only_one_transition(self):
        with ThreadPoolExecutor(max_workers=2) as executor:
            outcomes = list(executor.map(self._update, (StaffTicket.Status.IN_PROGRESS, StaffTicket.Status.RESOLVED)))
        self.assertEqual(outcomes.count("changed"), 1)
        self.assertEqual(outcomes.count("stale_status"), 1)
        ticket = StaffTicket.objects.get(pk=self.ticket.pk)
        self.assertIn(ticket.status, (StaffTicket.Status.IN_PROGRESS, StaffTicket.Status.RESOLVED))
        self.assertEqual(StaffTicketEvent.objects.filter(ticket=ticket, kind=StaffTicketEvent.Kind.STATUS_CHANGED).count(), 1)

    def test_concurrent_duplicate_create_is_idempotent(self):
        key = uuid.uuid4()
        fingerprint = request_fingerprint({"subject": "Synthetic duplicate"})
        barrier = Barrier(2)

        def create_again(_index):
            close_old_connections()
            try:
                requester = get_user_model().objects.get(pk=self.requester.pk)
                assignee = get_user_model().objects.get(pk=self.assignee.pk)
                barrier.wait(timeout=10)
                return create_staff_ticket(
                    requester=requester,
                    assignee=assignee,
                    category=StaffTicket.Category.INFORMATION,
                    subject="Synthetic duplicate",
                    body="Synthetic concurrency test",
                    idempotency_key=key,
                    fingerprint=fingerprint,
                )
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(create_again, (1, 2)))
        duplicates = StaffTicket.objects.filter(requester=self.requester, idempotency_key=key)
        self.assertEqual(duplicates.count(), 1)
        self.assertEqual(sorted(created for _ticket, created in results), [False, True])
        self.assertEqual(results[0][0].pk, results[1][0].pk)
        with self.assertRaises(IdempotencyConflict):
            create_staff_ticket(
                requester=self.requester,
                assignee=self.assignee,
                category=StaffTicket.Category.INFORMATION,
                subject="Changed synthetic subject",
                body="Synthetic concurrency test",
                idempotency_key=key,
                fingerprint=request_fingerprint({"subject": "changed"}),
            )
