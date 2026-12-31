import json
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.cache import cache
from django.db import close_old_connections, connection, connections
from django.test import Client, TestCase, TransactionTestCase
from django.test.utils import override_settings
from cryptography.fernet import Fernet

from .models import IntegrationActivity
from .sandbox_models import PaymentSandboxCredential, PaymentSandboxCredentialAudit
from .services import create_activity, save_payment_sandbox_credentials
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


class OwnerPaymentSandboxCredentialApiTests(TestCase):
    url = "/api/v1/integrations/owner/payment-sandbox-credentials"

    def setUp(self):
        cache.clear()
        User = get_user_model()
        self.owner = User.objects.create_superuser(
            username="sandbox-owner@integration.test",
            email="sandbox-owner@integration.test",
            password="Test-Sandbox-Owner-Password-928!",
        )
        self.employee = User.objects.create_user(
            username="sandbox-employee@integration.test",
            email="sandbox-employee@integration.test",
            password="Test-Sandbox-Employee-Password-928!",
            is_staff=True,
        )
        self.customer = User.objects.create_user(
            username="sandbox-customer@integration.test",
            email="sandbox-customer@integration.test",
            password="Test-Sandbox-Customer-Password-928!",
        )
        self.client = Client(enforce_csrf_checks=True)

    def _headers(self):
        response = self.client.get("/api/v1/identity/csrf", HTTP_HOST="localhost")
        return {"HTTP_HOST": "localhost", "HTTP_X_CSRFTOKEN": response.json()["csrfToken"]}

    def test_owner_can_store_replace_and_clear_only_encrypted_sandbox_values(self):
        key = Fernet.generate_key().decode("ascii")
        secrets = {"api_key": "synthetic-api-secret-123", "webhook_secret": "synthetic-hook-secret-456"}
        self.client.force_login(self.owner)

        with override_settings(PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY=key):
            saved = self.client.put(
                self.url,
                data='{"provider_label":"Synthetic gateway","credential_values":{"api_key":"synthetic-api-secret-123","webhook_secret":"synthetic-hook-secret-456"}}',
                content_type="application/json",
                **self._headers(),
            )
            self.assertEqual(saved.status_code, 200)
            self.assertTrue(saved.json()["configured"])
            self.assertTrue(saved.json()["encryption_ready"])
            self.assertFalse(saved.json()["external_calls_enabled"])
            self.assertNotIn(secrets["api_key"], saved.content.decode())
            self.assertNotIn(secrets["webhook_secret"], saved.content.decode())

            record = PaymentSandboxCredential.objects.get(pk=1)
            self.assertNotIn(secrets["api_key"], record.encrypted_values)
            self.assertNotIn(secrets["webhook_secret"], record.encrypted_values)
            cleartext = Fernet(key.encode("ascii")).decrypt(record.encrypted_values.encode("ascii"))
            self.assertEqual(
                json.loads(cleartext),
                {"api_key": secrets["api_key"], "webhook_secret": secrets["webhook_secret"]},
            )

            readback = self.client.get(self.url, HTTP_HOST="localhost")
            self.assertEqual(readback.status_code, 200)
            self.assertNotIn(secrets["api_key"], readback.content.decode())
            self.assertIn("no-store", readback.headers.get("Cache-Control", ""))

            replacement = self.client.put(
                self.url,
                data='{"provider_label":"Synthetic gateway","credential_values":{"client_id":"synthetic-client-id","client_secret":"synthetic-client-secret"}}',
                content_type="application/json",
                **self._headers(),
            )
            self.assertEqual(replacement.status_code, 200)
            self.assertEqual(PaymentSandboxCredentialAudit.objects.count(), 2)

            cleared = self.client.delete(self.url, **self._headers())
            self.assertEqual(cleared.status_code, 200)
            self.assertFalse(cleared.json()["configured"])
            self.assertFalse(PaymentSandboxCredential.objects.get(pk=1).encrypted_values)
            self.assertEqual(
                list(PaymentSandboxCredentialAudit.objects.order_by("created_at").values_list("action", flat=True)),
                ["saved", "replaced", "cleared"],
            )

    def test_missing_or_invalid_encryption_key_fails_closed_without_persisting_input(self):
        self.client.force_login(self.owner)
        payload = {
            "provider_label": "Synthetic gateway",
            "credential_values": {"api_key": "synthetic-api-secret"},
        }
        for key in ("", "not-a-fernet-key"):
            with self.subTest(key_configured=bool(key)), override_settings(
                PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY=key
            ):
                response = self.client.put(
                    self.url,
                    data=json.dumps(payload),
                    content_type="application/json",
                    **self._headers(),
                )
                self.assertEqual(response.status_code, 503)
                self.assertNotIn("synthetic-api-secret", response.content.decode())
                self.assertFalse(PaymentSandboxCredential.objects.get(pk=1).encrypted_values)
        self.assertEqual(PaymentSandboxCredentialAudit.objects.count(), 0)

    def test_customer_and_staff_are_denied_even_when_staff_has_integration_permissions(self):
        permission = Permission.objects.get(content_type__app_label="integrations", codename="view_integrationactivity")
        self.employee.user_permissions.add(permission)
        for user in (self.customer, self.employee):
            with self.subTest(user=user.username):
                self.client.force_login(user)
                self.assertEqual(self.client.get(self.url, HTTP_HOST="localhost").status_code, 403)
                self.assertEqual(
                    self.client.put(
                        self.url,
                        data='{"provider_label":"Synthetic","credential_values":{"api_key":"synthetic"}}',
                        content_type="application/json",
                        **self._headers(),
                    ).status_code,
                    403,
                )
        self.client.logout()
        self.assertEqual(self.client.get(self.url, HTTP_HOST="localhost").status_code, 403)

    def test_payload_is_allowlisted_bounded_and_requires_csrf(self):
        self.client.force_login(self.owner)
        with override_settings(PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY=Fernet.generate_key().decode("ascii")):
            headers = self._headers()
            unknown = self.client.put(
                self.url,
                data='{"provider_label":"Synthetic","credential_values":{"api_key":"synthetic"},"endpoint":"https://example.invalid"}',
                content_type="application/json",
                **headers,
            )
            bad_key = self.client.put(
                self.url,
                data='{"provider_label":"Synthetic","credential_values":{"../../endpoint":"synthetic"}}',
                content_type="application/json",
                **headers,
            )
            self.assertEqual(unknown.status_code, 400)
            self.assertEqual(bad_key.status_code, 400)
            self.assertFalse(PaymentSandboxCredential.objects.get(pk=1).encrypted_values)

            self.client.logout()
            self.client.force_login(self.owner)
            csrf_missing = self.client.put(
                self.url,
                data='{"provider_label":"Synthetic","credential_values":{"api_key":"synthetic"}}',
                content_type="application/json",
                HTTP_HOST="localhost",
            )
            self.assertEqual(csrf_missing.status_code, 403)

    def test_missing_singleton_fails_closed_without_server_error(self):
        PaymentSandboxCredential.objects.filter(pk=1).delete()
        self.client.force_login(self.owner)
        self.assertEqual(self.client.get(self.url, HTTP_HOST="localhost").status_code, 503)
        key = Fernet.generate_key().decode("ascii")
        with override_settings(PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY=key):
            response = self.client.put(
                self.url,
                data='{"provider_label":"Synthetic","credential_values":{"api_key":"synthetic"}}',
                content_type="application/json",
                **self._headers(),
            )
            self.assertEqual(response.status_code, 503)
            self.assertNotIn("synthetic", response.content.decode())
            self.assertEqual(self.client.delete(self.url, **self._headers()).status_code, 503)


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


@skipUnless(connection.vendor == "postgresql", "Credential replacement lock acceptance requires real PostgreSQL; SQLite is not evidence.")
class PaymentSandboxCredentialRaceTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        # TransactionTestCase flushes migrated rows between tests; model the
        # singleton that integrations.0002 installs in a real deployment.
        PaymentSandboxCredential.objects.get_or_create(pk=1)

    def test_concurrent_owner_replacements_leave_one_complete_encrypted_state_and_audit_each_write(self):
        key = Fernet.generate_key().decode("ascii")
        owner_model = get_user_model()
        owners = [
            owner_model.objects.create_superuser(
                username=f"sandbox-race-owner-{index}@integration.test",
                email=f"sandbox-race-owner-{index}@integration.test",
                password="Race-Sandbox-Owner-Password-928!",
            )
            for index in range(2)
        ]
        inputs = [
            ("synthetic gateway A", {"api_key": "synthetic-race-value-a"}),
            ("synthetic gateway B", {"api_key": "synthetic-race-value-b", "secret": "synthetic-race-secret-b"}),
        ]
        barrier = threading.Barrier(2)

        def run_save(index):
            close_old_connections()
            try:
                owner = owner_model.objects.get(pk=owners[index].pk)
                barrier.wait(timeout=10)
                record = save_payment_sandbox_credentials(
                    actor=owner,
                    provider_label=inputs[index][0],
                    credential_values=inputs[index][1],
                )
                return record.encrypted_values
            finally:
                connections.close_all()

        with override_settings(PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY=key):
            with ThreadPoolExecutor(max_workers=2) as pool:
                ciphertexts = list(pool.map(run_save, range(2)))

        final = PaymentSandboxCredential.objects.get(pk=1)
        cleartext = json.loads(Fernet(key.encode("ascii")).decrypt(final.encrypted_values.encode("ascii")))
        valid_states = [credential_values for _, credential_values in inputs]
        self.assertIn(cleartext, valid_states)
        self.assertEqual(PaymentSandboxCredentialAudit.objects.count(), 2)
        self.assertEqual(len(ciphertexts), 2)
        self.assertNotIn("synthetic-race-value", final.encrypted_values)

