import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.exceptions import PermissionDenied
from django.db import close_old_connections, connection, connections
from django.test import Client, TestCase, TransactionTestCase
from django.utils import timezone as django_timezone

from apps.systems.models import MaintenanceChange, MaintenanceControl
from apps.systems.services import (
    StaleMaintenanceRevision,
    read_maintenance_snapshot,
    update_maintenance,
)


class SystemsApiTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_superuser(
            username="owner@systems.test",
            email="owner@systems.test",
            password="Test-Owner-Password-928!",
        )
        self.employee = User.objects.create_user(
            username="employee@systems.test",
            email="employee@systems.test",
            password="Test-Employee-Password-928!",
            is_staff=True,
        )
        self.customer = User.objects.create_user(
            username="customer@systems.test",
            email="customer@systems.test",
            password="Test-Customer-Password-928!",
        )
        self.employee.user_permissions.add(
            Permission.objects.get(content_type__app_label="integrations", codename="view_integrationactivity")
        )
        self.control = MaintenanceControl.objects.get(pk="platform")
        self.control.mode = MaintenanceControl.Mode.OFF
        self.control.expected_return_at = None
        self.control.revision = 1
        self.control.updated_by = None
        self.control.save()
        MaintenanceChange.objects.all().delete()
        self.client = Client(enforce_csrf_checks=True)

    def tearDown(self):
        super().tearDown()

    def _csrf_headers(self):
        response = self.client.get("/api/v1/identity/csrf", HTTP_HOST="testserver")
        self.assertEqual(response.status_code, 200)
        return {"HTTP_HOST": "testserver", "HTTP_X_CSRFTOKEN": response.json()["csrfToken"]}

    def _set_mode(self, mode):
        self.control.refresh_from_db()
        self.control.mode = mode
        self.control.expected_return_at = (
            django_timezone.now() + timedelta(hours=2) if mode != MaintenanceControl.Mode.OFF else None
        )
        self.control.revision += 1
        self.control.save()

    def test_public_status_is_minimal_and_never_cached(self):
        response = self.client.get("/api/v1/systems/maintenance", HTTP_HOST="testserver")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            set(response.json()),
            {"mode", "expected_return_at", "revision"},
        )
        self.assertEqual(response.json()["mode"], "off")
        self.assertIn("no-store", response.headers.get("Cache-Control", ""))
        self.assertNotIn("updated_by", response.json())

    def test_system_owner_endpoints_deny_anonymous_customer_and_employee(self):
        for user in (None, self.customer, self.employee):
            if user is None:
                self.client.logout()
            else:
                self.client.force_login(user)
            overview = self.client.get("/api/v1/systems/owner/overview", HTTP_HOST="testserver")
            self.assertEqual(overview.status_code, 403)

            denied = self.client.put(
                "/api/v1/systems/owner/maintenance",
                data='{"mode":"full","revision":1}',
                content_type="application/json",
                **self._csrf_headers(),
            )
            self.assertEqual(denied.status_code, 403)
        self.assertEqual(MaintenanceControl.objects.get(pk="platform").mode, MaintenanceControl.Mode.OFF)

    def test_owner_delegation_separates_system_read_and_maintenance_write(self):
        view_permission = Permission.objects.get(
            content_type__app_label="systems", codename="view_maintenancecontrol"
        )
        change_permission = Permission.objects.get(
            content_type__app_label="systems", codename="change_maintenancecontrol"
        )
        self.client.force_login(self.employee)
        self.assertEqual(self.client.get("/api/v1/systems/owner/overview", HTTP_HOST="testserver").status_code, 403)

        self.employee.user_permissions.add(view_permission)
        overview = self.client.get("/api/v1/systems/owner/overview", HTTP_HOST="testserver")
        self.assertEqual(overview.status_code, 200)
        denied_update = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.CUSTOMERS_ONLY, "revision": 1},
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(denied_update.status_code, 403)

        self.employee.user_permissions.add(change_permission)
        updated = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.CUSTOMERS_ONLY, "revision": 1},
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertEqual(updated.json()["mode"], MaintenanceControl.Mode.CUSTOMERS_ONLY)

        self.control.refresh_from_db()
        full = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.FULL, "revision": self.control.revision},
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(full.status_code, 200, full.content)
        blocked_recovery = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.OFF, "revision": full.json()["revision"]},
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(blocked_recovery.status_code, 503)
        self.assertEqual(MaintenanceControl.objects.get(pk="platform").mode, MaintenanceControl.Mode.FULL)

    def test_customer_cannot_use_delegated_system_permissions(self):
        view_permission = Permission.objects.get(
            content_type__app_label="systems", codename="view_maintenancecontrol"
        )
        change_permission = Permission.objects.get(
            content_type__app_label="systems", codename="change_maintenancecontrol"
        )
        self.customer.user_permissions.add(view_permission, change_permission)
        self.client.force_login(self.customer)

        overview = self.client.get("/api/v1/systems/owner/overview", HTTP_HOST="testserver")
        denied_update = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.CUSTOMERS_ONLY, "revision": 1},
            content_type="application/json",
            **self._csrf_headers(),
        )

        self.assertEqual(overview.status_code, 403)
        self.assertEqual(denied_update.status_code, 403)
        self.assertEqual(MaintenanceControl.objects.get(pk="platform").mode, MaintenanceControl.Mode.OFF)

    def test_owner_update_is_csrf_protected_and_audited(self):
        self.client.force_login(self.owner)
        payload = {
            "mode": MaintenanceControl.Mode.CUSTOMERS_ONLY,
            "expected_return_at": (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat(),
            "revision": 1,
        }
        denied = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data=payload,
            content_type="application/json",
            HTTP_HOST="testserver",
        )
        self.assertEqual(denied.status_code, 403)

        response = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data=payload,
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["mode"], MaintenanceControl.Mode.CUSTOMERS_ONLY)
        self.assertEqual(response.json()["revision"], 2)
        self.assertEqual(MaintenanceChange.objects.count(), 1)
        self.assertEqual(MaintenanceChange.objects.get().actor_id, self.owner.pk)
        self.assertIn("no-store", response.headers.get("Cache-Control", ""))

    def test_stale_revision_returns_conflict_without_overwriting_newer_state(self):
        self.client.force_login(self.owner)
        self._set_mode(MaintenanceControl.Mode.CUSTOMERS_ONLY)
        response = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.FULL, "revision": 1},
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()["code"], "stale_revision")
        self.assertEqual(response.json()["current_revision"], 2)
        self.assertEqual(MaintenanceControl.objects.get(pk="platform").mode, MaintenanceControl.Mode.CUSTOMERS_ONLY)
        self.assertEqual(MaintenanceChange.objects.count(), 0)

    def test_owner_update_rejects_timezone_naive_past_and_unknown_input(self):
        self.client.force_login(self.owner)
        csrf = self._csrf_headers()
        cases = (
            {"mode": "full", "expected_return_at": "2030-01-01T10:00:00", "revision": 1},
            {"mode": "full", "expected_return_at": "2020-01-01T10:00:00Z", "revision": 1},
            {"mode": "full", "revision": 1, "maintenance_secret": "unexpected"},
            {"mode": "off", "expected_return_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(), "revision": 1},
        )
        for payload in cases:
            response = self.client.put(
                "/api/v1/systems/owner/maintenance",
                data=payload,
                content_type="application/json",
                **csrf,
            )
            self.assertEqual(response.status_code, 400, response.content)
        self.assertEqual(MaintenanceChange.objects.count(), 0)

    def test_customer_mode_blocks_customer_and_anonymous_api_but_keeps_staff_working(self):
        self._set_mode(MaintenanceControl.Mode.CUSTOMERS_ONLY)
        anonymous = self.client.get("/api/v1/catalog/services", HTTP_HOST="testserver")
        self.assertEqual(anonymous.status_code, 503)
        self.assertEqual(anonymous.json()["mode"], MaintenanceControl.Mode.CUSTOMERS_ONLY)
        self.client.force_login(self.customer)
        customer = self.client.get("/api/v1/catalog/services", HTTP_HOST="testserver")
        self.assertEqual(customer.status_code, 503)

        self.client.force_login(self.employee)
        staff = self.client.get("/api/v1/integrations/management", HTTP_HOST="testserver")
        self.assertEqual(staff.status_code, 200)
        self.assertIn("no-store", customer.headers.get("Cache-Control", ""))

    def test_full_mode_blocks_customer_and_employee_direct_apis_but_preserves_owner_recovery(self):
        self._set_mode(MaintenanceControl.Mode.FULL)
        self.employee.user_permissions.add(
            Permission.objects.get(content_type__app_label="systems", codename="view_maintenancecontrol"),
            Permission.objects.get(content_type__app_label="systems", codename="change_maintenancecontrol"),
        )
        self.client.force_login(self.employee)
        blocked_staff = self.client.get("/api/v1/integrations/management", HTTP_HOST="testserver")
        self.assertEqual(blocked_staff.status_code, 503)
        self.assertEqual(blocked_staff.json()["mode"], MaintenanceControl.Mode.FULL)
        blocked_staff_reopen = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.OFF, "revision": self.control.revision},
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(blocked_staff_reopen.status_code, 503)
        self.assertEqual(MaintenanceControl.objects.get(pk="platform").mode, MaintenanceControl.Mode.FULL)
        blocked_staff_recovery = self.client.get("/api/v1/systems/owner/overview", HTTP_HOST="testserver")
        self.assertEqual(blocked_staff_recovery.status_code, 503)

        self.client.force_login(self.customer)
        blocked_customer = self.client.get("/api/v1/catalog/services", HTTP_HOST="testserver")
        self.assertEqual(blocked_customer.status_code, 503)

        live = self.client.get("/api/v1/health/live", HTTP_HOST="testserver")
        ready = self.client.get("/api/v1/health/ready", HTTP_HOST="testserver")
        status_response = self.client.get("/api/v1/systems/maintenance", HTTP_HOST="testserver")
        self.assertEqual(live.status_code, 200)
        self.assertEqual(ready.status_code, 200)
        self.assertEqual(status_response.status_code, 200)

        self.client.force_login(self.owner)
        identity = self.client.get("/api/v1/identity/me", HTTP_HOST="testserver")
        branding = self.client.get("/api/v1/cms/dashboard-branding", HTTP_HOST="testserver")
        overview = self.client.get("/api/v1/systems/owner/overview", HTTP_HOST="testserver")
        blocked_owner_work = self.client.get("/api/v1/reporting/owner-dashboard", HTTP_HOST="testserver")
        self.assertEqual(identity.status_code, 200)
        self.assertEqual(branding.status_code, 200)
        self.assertEqual(overview.status_code, 200)
        self.assertEqual(overview.json()["maintenance"]["mode"], MaintenanceControl.Mode.FULL)
        self.assertEqual(blocked_owner_work.status_code, 503)

        self.control.refresh_from_db()
        disabled = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data={"mode": MaintenanceControl.Mode.OFF, "revision": self.control.revision},
            content_type="application/json",
            **self._csrf_headers(),
        )
        self.assertEqual(disabled.status_code, 200, disabled.content)
        self.assertEqual(MaintenanceControl.objects.get(pk="platform").mode, MaintenanceControl.Mode.OFF)

    def test_expected_return_time_is_information_only(self):
        self._set_mode(MaintenanceControl.Mode.FULL)
        self.control.refresh_from_db()
        self.control.expected_return_at = django_timezone.now() - timedelta(seconds=1)
        self.control.save()

        employee = self.client.get("/api/v1/integrations/management", HTTP_HOST="testserver")
        self.assertEqual(employee.status_code, 503)
        self.assertEqual(employee.json()["mode"], MaintenanceControl.Mode.FULL)
        self.assertIsNotNone(employee.json()["expected_return_at"])

    def test_unknown_control_state_fails_closed_on_managed_api(self):
        from unittest.mock import patch
        from django.db import OperationalError

        with patch.object(MaintenanceControl.objects, "get", side_effect=OperationalError("database unavailable")):
            response = self.client.get("/api/v1/catalog/services", HTTP_HOST="testserver")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "system_state_unavailable")

    def test_invalid_control_mode_fails_closed_on_managed_api(self):
        from types import SimpleNamespace
        from unittest.mock import patch

        with patch(
            "config.middleware.read_maintenance_snapshot",
            return_value=SimpleNamespace(mode="unexpected", expected_return_at=None),
        ):
            response = self.client.get("/api/v1/catalog/services", HTTP_HOST="testserver")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "system_state_invalid")
        self.assertIn("no-store", response.headers.get("Cache-Control", ""))

    def test_public_status_returns_503_for_invalid_authoritative_mode(self):
        from types import SimpleNamespace
        from unittest.mock import patch

        with patch(
            "apps.systems.api.views.read_maintenance_snapshot",
            return_value=SimpleNamespace(
                mode="unexpected",
                expected_return_at=None,
                revision=2,
                as_dict=lambda: {"mode": "unexpected", "expected_return_at": None, "revision": 2},
            ),
        ):
            response = self.client.get("/api/v1/systems/maintenance", HTTP_HOST="testserver")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "system_state_invalid")
        self.assertIn("no-store", response.headers.get("Cache-Control", ""))

    def test_snapshot_reads_current_committed_state_without_process_cache(self):
        snapshot = read_maintenance_snapshot()
        self.assertEqual(snapshot.mode, MaintenanceControl.Mode.OFF)
        updated = update_maintenance(
            actor=self.owner,
            mode=MaintenanceControl.Mode.FULL,
            expected_return_at=None,
            expected_revision=snapshot.revision,
        )
        self.assertEqual(read_maintenance_snapshot().revision, updated.revision)
        self.assertEqual(read_maintenance_snapshot().mode, MaintenanceControl.Mode.FULL)

    def test_delegated_employee_cannot_reopen_full_mode_at_service_boundary(self):
        self.employee.user_permissions.add(
            Permission.objects.get(content_type__app_label="systems", codename="view_maintenancecontrol"),
            Permission.objects.get(content_type__app_label="systems", codename="change_maintenancecontrol"),
        )
        self._set_mode(MaintenanceControl.Mode.FULL)
        self.control.refresh_from_db()

        with self.assertRaises(PermissionDenied):
            update_maintenance(
                actor=self.employee,
                mode=MaintenanceControl.Mode.OFF,
                expected_return_at=None,
                expected_revision=self.control.revision,
            )

        self.control.refresh_from_db()
        self.assertEqual(self.control.mode, MaintenanceControl.Mode.FULL)
        self.assertEqual(self.control.revision, 2)


@skipUnless(connection.vendor == "postgresql", "Concurrency acceptance requires real PostgreSQL, not SQLite.")
class MaintenanceRevisionConcurrencyTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        control, _ = MaintenanceControl.objects.get_or_create(
            singleton_key="platform",
            defaults={"mode": MaintenanceControl.Mode.OFF, "revision": 1},
        )
        control.mode = MaintenanceControl.Mode.OFF
        control.expected_return_at = None
        control.revision = 1
        control.updated_by = None
        control.save()
        MaintenanceChange.objects.all().delete()
        self.owner = get_user_model().objects.create_superuser(
            username="owner-race@systems.test",
            email="owner-race@systems.test",
            password="Test-Owner-Password-928!",
        )

    def tearDown(self):
        super().tearDown()

    def test_two_concurrent_updates_from_same_revision_have_one_winner(self):
        expected_revision = MaintenanceControl.objects.get(pk="platform").revision
        barrier = threading.Barrier(2)

        def update(mode):
            close_old_connections()
            try:
                actor = get_user_model().objects.get(pk=self.owner.pk)
                barrier.wait(timeout=10)
                return update_maintenance(
                    actor=actor,
                    mode=mode,
                    expected_return_at=None,
                    expected_revision=expected_revision,
                ).mode
            except StaleMaintenanceRevision as exc:
                return f"stale:{exc.current_revision}"
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(
                pool.map(
                    update,
                    (MaintenanceControl.Mode.CUSTOMERS_ONLY, MaintenanceControl.Mode.FULL),
                )
            )

        self.assertEqual(sum(isinstance(value, str) and value.startswith("stale:") for value in results), 1)
        self.assertEqual(MaintenanceChange.objects.count(), 1)
        self.assertEqual(MaintenanceControl.objects.get(pk="platform").revision, expected_revision + 1)
