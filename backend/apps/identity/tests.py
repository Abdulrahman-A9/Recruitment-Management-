import json

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase

from apps.customers.models import CustomerProfile


class IdentityApiTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.host = {"HTTP_HOST": "localhost"}

    def csrf_headers(self):
        response = self.client.get("/api/v1/identity/csrf", **self.host)
        self.assertEqual(response.status_code, 200)
        return {**self.host, "HTTP_X_CSRFTOKEN": response.json()["csrfToken"]}

    def post_json(self, path, payload, headers=None):
        return self.client.post(
            path,
            data=json.dumps(payload),
            content_type="application/json",
            **(headers or self.host),
        )

    def test_registration_requires_csrf_and_creates_customer_atomically(self):
        payload = {
            "email": "customer@example.invalid",
            "password": "A9-Private-Test-Password-489!",
            "full_name": "Synthetic Customer",
            "phone": "+966500000001",
        }

        denied = self.post_json("/api/v1/identity/register", payload)
        self.assertEqual(denied.status_code, 403)

        response = self.post_json("/api/v1/identity/register", payload, self.csrf_headers())
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["email"], payload["email"])
        self.assertTrue(self.client.session.get("_auth_user_id"))

        customer = get_user_model().objects.get(username=payload["email"])
        self.assertFalse(customer.is_staff)
        self.assertEqual(customer.customer_profile.phone, payload["phone"])
        self.assertTrue(customer.check_password(payload["password"]))

    def test_invalid_login_does_not_create_session(self):
        get_user_model().objects.create_user(
            username="customer@example.invalid",
            email="customer@example.invalid",
            password="A9-Private-Test-Password-489!",
        )
        self.csrf_headers()
        response = self.post_json(
            "/api/v1/identity/login",
            {"email": "customer@example.invalid", "password": "incorrect-password"},
            self.csrf_headers(),
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["code"], "invalid_credentials")
        self.assertNotIn("_auth_user_id", self.client.session)

    def test_customer_login_session_resolves_customer_profile(self):
        customer = get_user_model().objects.create_user(
            username="customer@example.invalid",
            email="customer@example.invalid",
            password="A9-Private-Test-Password-489!",
        )
        CustomerProfile.objects.create(user=customer, full_name="Synthetic Customer", phone="+966500000001")
        headers = self.csrf_headers()

        login = self.post_json(
            "/api/v1/identity/login",
            {"email": "customer@example.invalid", "password": "A9-Private-Test-Password-489!"},
            headers,
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["user"]["role"], "customer")

        profile = self.client.get("/api/v1/identity/me", **self.host)
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["full_name"], "Synthetic Customer")
        self.assertEqual(profile.json()["phone"], "+966500000001")

    def test_staff_account_and_permissions_are_owner_managed(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        view_catalog = Permission.objects.get(codename="view_serviceoffering", content_type__app_label="catalog")
        self.client.force_login(owner)

        response = self.post_json(
            "/api/v1/staff/accounts",
            {
                "email": "staff@example.invalid",
                "full_name": "Synthetic Staff",
                "password": "A9-Private-Staff-Test-Password-489!",
                "permissions": [f"catalog.{view_catalog.codename}"],
            },
            self.csrf_headers(),
        )
        self.assertEqual(response.status_code, 201)
        self.assertIn(f"catalog.{view_catalog.codename}", response.json()["permissions"])

        staff = get_user_model().objects.get(username="staff@example.invalid")
        self.assertTrue(staff.is_staff)
        self.assertFalse(staff.is_superuser)
        self.assertTrue(staff.has_perm(f"catalog.{view_catalog.codename}"))

        self.client.force_login(staff)
        denied = self.client.get("/api/v1/staff/accounts", **self.host)
        self.assertEqual(denied.status_code, 403)

    def test_unknown_or_privileged_permissions_are_rejected(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        self.client.force_login(owner)
        response = self.post_json(
            "/api/v1/staff/accounts",
            {
                "email": "staff@example.invalid",
                "full_name": "Synthetic Staff",
                "password": "A9-Private-Staff-Test-Password-489!",
                "permissions": ["auth.add_user"],
            },
            self.csrf_headers(),
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["code"], "unknown_permissions")
        self.assertFalse(get_user_model().objects.filter(username="staff@example.invalid").exists())

    def test_permission_choices_are_arabic_and_exclude_owner_only_finance_and_identity(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        self.client.force_login(owner)
        response = self.client.get("/api/v1/staff/accounts/permissions", **self.host)

        self.assertEqual(response.status_code, 200)
        choices = response.json()
        self.assertTrue(choices)
        self.assertTrue(all(item["label"] and item["group"] for item in choices))
        cms_codes = {item["code"] for item in choices if item["code"].startswith("cms.")}
        self.assertEqual(
            cms_codes,
            {
                "cms.view_websiteadvertisement",
                "cms.add_websiteadvertisement",
                "cms.change_websiteadvertisement",
            },
        )
        self.assertTrue(all(not item["code"].startswith(("identity.", "auth.")) for item in choices))
        self.assertTrue(any(item["group"] == "طلبات الاستقدام" for item in choices))
        self.assertTrue(any(item["label"] == "عرض إعلانات الموقع" for item in choices))
        self.assertFalse(any(item["code"].startswith("finance.") for item in choices))
        system_codes = {item["code"] for item in choices if item["code"].startswith("systems.")}
        self.assertEqual(system_codes, {"systems.view_maintenancecontrol", "systems.change_maintenancecontrol"})
        integration_codes = {item["code"] for item in choices if item["code"].startswith("integrations.")}
        self.assertEqual(
            integration_codes,
            {"integrations.view_integrationactivity", "integrations.add_integrationactivity"},
        )
        self.assertTrue(any(item["group"] == "متابعة التكاملات الرسمية" for item in choices))

    def test_system_maintenance_permission_requires_view_and_can_be_delegated(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        self.client.force_login(owner)
        invalid = self.post_json(
            "/api/v1/staff/accounts",
            {
                "email": "systems-staff@example.invalid",
                "full_name": "Synthetic Systems Staff",
                "password": "A9-Private-Staff-Test-Password-489!",
                "permissions": ["systems.change_maintenancecontrol"],
            },
            self.csrf_headers(),
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(invalid.json()["code"], "systems_change_requires_view")

        created = self.post_json(
            "/api/v1/staff/accounts",
            {
                "email": "systems-staff@example.invalid",
                "full_name": "Synthetic Systems Staff",
                "password": "A9-Private-Staff-Test-Password-489!",
                "permissions": [
                    "systems.view_maintenancecontrol",
                    "systems.change_maintenancecontrol",
                ],
            },
            self.csrf_headers(),
        )
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(
            set(created.json()["permissions"]),
            {"systems.view_maintenancecontrol", "systems.change_maintenancecontrol"},
        )

        employee = get_user_model().objects.get(username="systems-staff@example.invalid")
        self.client.force_login(employee)
        overview = self.client.get("/api/v1/systems/owner/overview", **self.host)
        self.assertEqual(overview.status_code, 200)
        updated = self.client.put(
            "/api/v1/systems/owner/maintenance",
            data=json.dumps({"mode": "customers_only", "revision": 1}),
            content_type="application/json",
            **self.csrf_headers(),
        )
        self.assertEqual(updated.status_code, 200, updated.content)

    def test_integration_activity_permission_requires_view_and_is_owner_delegated(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        self.client.force_login(owner)
        invalid = self.post_json(
            "/api/v1/staff/accounts",
            {
                "email": "integration-staff@example.invalid",
                "full_name": "Synthetic Integration Staff",
                "password": "A9-Private-Staff-Test-Password-489!",
                "permissions": ["integrations.add_integrationactivity"],
            },
            self.csrf_headers(),
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(invalid.json()["code"], "integration_add_requires_view")
        self.assertFalse(get_user_model().objects.filter(username="integration-staff@example.invalid").exists())

        valid = self.post_json(
            "/api/v1/staff/accounts",
            {
                "email": "integration-staff@example.invalid",
                "full_name": "Synthetic Integration Staff",
                "password": "A9-Private-Staff-Test-Password-489!",
                "permissions": [
                    "integrations.view_integrationactivity",
                    "integrations.add_integrationactivity",
                ],
            },
            self.csrf_headers(),
        )
        self.assertEqual(valid.status_code, 201)
        self.assertEqual(
            set(valid.json()["permissions"]),
            {"integrations.view_integrationactivity", "integrations.add_integrationactivity"},
        )

    def test_owner_audit_lists_account_changes_but_staff_cannot_read_it(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        view_catalog = Permission.objects.get(codename="view_serviceoffering", content_type__app_label="catalog")
        self.client.force_login(owner)
        created = self.post_json(
            "/api/v1/staff/accounts",
            {
                "email": "audited-staff@example.invalid",
                "full_name": "Synthetic Audited Staff",
                "password": "A9-Private-Staff-Test-Password-489!",
                "permissions": [f"catalog.{view_catalog.codename}"],
            },
            self.csrf_headers(),
        )
        self.assertEqual(created.status_code, 201)
        audit = self.client.get("/api/v1/staff/accounts/audit", **self.host)

        self.assertEqual(audit.status_code, 200)
        self.assertGreaterEqual(len(audit.json()), 2)
        self.assertEqual(audit.json()[0]["staff_name"], "Synthetic Audited Staff")
        self.assertEqual(audit.json()[0]["actor_name"], "owner@example.invalid")
        self.assertTrue(audit.json()[0]["action_label"])
        self.assertTrue(audit.json()[0]["permission_label"])
        self.assertNotIn("catalog.view_serviceoffering", str(audit.json()))

        staff = get_user_model().objects.get(username="audited-staff@example.invalid")
        self.client.force_login(staff)
        denied = self.client.get("/api/v1/staff/accounts/audit", **self.host)
        self.assertEqual(denied.status_code, 403)
