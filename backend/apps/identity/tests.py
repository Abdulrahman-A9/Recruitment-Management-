import json

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase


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
