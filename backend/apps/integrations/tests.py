import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import close_old_connections, connection, connections
from django.test import Client, TestCase, TransactionTestCase

from .models import IntegrationActivity
from .services import create_activity
from apps.common.idempotency import request_fingerprint


class IntegrationManagementApiTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_superuser(
            username="owner@integration.test", email="owner@integration.test", password="Test-Owner-Password-928!"
        )
        self.employee = User.objects.create_user(
            username="employee@integration.test", email="employee@integration.test", password="Test-Employee-Password-928!", is_staff=True
        )
        self.customer = User.objects.create_user(
            username="customer@integration.test", email="customer@integration.test", password="Test-Customer-Password-928!"
        )
        self.view_permission = Permission.objects.get(
            content_type__app_label="integrations", codename="view_integrationactivity"
        )
        self.add_permission = Permission.objects.get(
            content_type__app_label="integrations", codename="add_integrationactivity"
        )
        self.client = Client(enforce_csrf_checks=True)

    def _csrf_headers(self):
        response = self.client.get("/api/v1/identity/csrf", HTTP_HOST="localhost")
        self.assertEqual(response.status_code, 200)
        return {"HTTP_HOST": "localhost", "HTTP_X_CSRFTOKEN": response.json()["csrfToken"]}

    def _idempotency_headers(self, key=None):
        return {**self._csrf_headers(), "HTTP_IDEMPOTENCY_KEY": str(key or uuid.uuid4())}

    def test_owner_sees_fixed_manual_only_systems_and_clear_non_connection_notice(self):
        self.client.force_login(self.owner)
        response = self.client.get("/api/v1/integrations/management")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual({item["key"] for item in body["providers"]}, {"musaned", "qiwa", "mudad"})
        self.assertTrue(all(item["mode"] == "manual_only" for item in body["providers"]))
        self.assertTrue(all(item["access_status"] == "not_verified" for item in body["providers"]))
        self.assertFalse(body["integration_api_enabled"])
        self.assertIn("لا ترسل", body["notice"])
        self.assertIn("no-store", response.headers.get("Cache-Control", ""))

    def test_owner_records_internal_activity_without_free_text_or_external_side_effect(self):
        self.client.force_login(self.owner)
        response = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"musaned","action":"access_request_submitted"}',
            content_type="application/json",
            **self._idempotency_headers(),
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(IntegrationActivity.objects.count(), 1)
        self.assertEqual(response.json()["provider"], "musaned")
        self.assertNotIn("credential", str(response.json()).lower())
        self.assertFalse(hasattr(IntegrationActivity.objects.first(), "external_reference"))

    def test_same_key_retry_is_idempotent_and_changed_payload_conflicts(self):
        self.client.force_login(self.owner)
        key = uuid.uuid4()
        first = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"qiwa","action":"manual_follow_up"}',
            content_type="application/json",
            **self._idempotency_headers(key),
        )
        retry = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"qiwa","action":"manual_follow_up"}',
            content_type="application/json",
            **self._idempotency_headers(key),
        )
        conflict = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"qiwa","action":"security_review_completed"}',
            content_type="application/json",
            **self._idempotency_headers(key),
        )

        self.assertEqual(first.status_code, 201)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(first.json()["id"], retry.json()["id"])
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(IntegrationActivity.objects.count(), 1)

    def test_permission_scopes_deny_customers_and_unassigned_employees(self):
        anonymous = self.client.get("/api/v1/integrations/management")
        self.assertEqual(anonymous.status_code, 403)
        anonymous_write = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"mudad","action":"manual_follow_up"}',
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        self.assertEqual(anonymous_write.status_code, 403)
        self.client.force_login(self.customer)
        customer = self.client.get("/api/v1/integrations/management")
        self.assertEqual(customer.status_code, 403)
        self.client.force_login(self.employee)
        no_permission = self.client.get("/api/v1/integrations/management")
        self.assertEqual(no_permission.status_code, 403)
        cannot_write = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"mudad","action":"manual_follow_up"}',
            content_type="application/json",
            **self._idempotency_headers(),
        )
        self.assertEqual(cannot_write.status_code, 403)

    def test_delegated_view_and_add_permissions_are_enforced_separately(self):
        self.client.force_login(self.employee)
        self.employee.user_permissions.add(self.view_permission)
        visible = self.client.get("/api/v1/integrations/management")
        self.assertEqual(visible.status_code, 200)
        denied_create = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"mudad","action":"manual_follow_up"}',
            content_type="application/json",
            **self._idempotency_headers(),
        )
        self.assertEqual(denied_create.status_code, 403)

        self.employee.user_permissions.add(self.add_permission)
        created = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"mudad","action":"manual_follow_up"}',
            content_type="application/json",
            **self._idempotency_headers(),
        )
        self.assertEqual(created.status_code, 201)

    def test_strict_payload_rejects_credentials_notes_references_and_state_changes(self):
        self.client.force_login(self.owner)
        extra_field = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"musaned","action":"manual_follow_up","api_key":"secret","external_reference":"123"}',
            content_type="application/json",
            **self._idempotency_headers(),
        )
        self.assertEqual(extra_field.status_code, 400)
        invalid_provider = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"unknown","action":"manual_follow_up"}',
            content_type="application/json",
            **self._idempotency_headers(),
        )
        self.assertEqual(invalid_provider.status_code, 400)
        missing_key = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"musaned","action":"manual_follow_up"}',
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(missing_key.status_code, 400)
        malformed_key = self.client.post(
            "/api/v1/integrations/activities",
            data='{"provider":"musaned","action":"manual_follow_up"}',
            content_type="application/json",
            **{**self._csrf_headers(), "HTTP_IDEMPOTENCY_KEY": "not-a-uuid"},
        )
        self.assertEqual(malformed_key.status_code, 400)
        self.assertEqual(IntegrationActivity.objects.count(), 0)
        csrf = self._csrf_headers()
        self.assertEqual(self.client.patch("/api/v1/integrations/activities", data="{}", content_type="application/json", **csrf).status_code, 405)
        self.assertEqual(self.client.delete("/api/v1/integrations/activities", **csrf).status_code, 405)


@skipUnless(connection.vendor == "postgresql", "Race acceptance requires real PostgreSQL; SQLite is not evidence.")
class IntegrationIdempotencyRaceTests(TransactionTestCase):
    reset_sequences = True

    def test_concurrent_same_key_requests_create_exactly_one_activity(self):
        actor = get_user_model().objects.create_user(
            username="race@integration.test", email="race@integration.test", password="Race-User-Password-928!", is_staff=True
        )
        key = uuid.uuid4()
        payload = {"provider": "mudad", "action": "manual_follow_up"}
        fingerprint = request_fingerprint(payload)
        barrier = threading.Barrier(2)

        def run_create():
            close_old_connections()
            try:
                worker = get_user_model().objects.get(pk=actor.pk)
                barrier.wait(timeout=10)
                result = create_activity(
                    actor=worker,
                    provider=payload["provider"],
                    action=payload["action"],
                    idempotency_key=key,
                    fingerprint=fingerprint,
                )
                return result[0].pk, result[1]
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: run_create(), range(2)))

        self.assertEqual(len({activity_id for activity_id, _ in results}), 1)
        self.assertEqual(sorted(created for _, created in results), [False, True])
        self.assertEqual(IntegrationActivity.objects.filter(actor=actor, idempotency_key=key).count(), 1)

