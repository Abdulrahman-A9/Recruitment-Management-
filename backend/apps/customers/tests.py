from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase

from .models import CustomerProfile


class StaffCustomerListApiTests(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.first_user = user_model.objects.create_user(
            username="first-customer@example.invalid",
            email="first-customer@example.invalid",
            password="Synthetic-Customer-Password-511!",
        )
        self.first_customer = CustomerProfile.objects.create(
            user=self.first_user,
            full_name="First Synthetic Customer",
            phone="+966500000001",
        )
        self.second_user = user_model.objects.create_user(
            username="second-customer@example.invalid",
            email="second-customer@example.invalid",
            password="Synthetic-Customer-Password-512!",
        )
        self.second_customer = CustomerProfile.objects.create(
            user=self.second_user,
            full_name="Second Synthetic Customer",
            phone="+966500000002",
        )
        self.staff = user_model.objects.create_user(
            username="customer-staff@example.invalid",
            email="customer-staff@example.invalid",
            password="Synthetic-Staff-Password-513!",
            is_staff=True,
        )
        permission = Permission.objects.get(
            codename="view_customerprofile",
            content_type__app_label="customers",
        )
        self.staff.user_permissions.add(permission)
        self.client = Client()

    def test_staff_can_search_customer_by_name(self):
        self.client.force_login(self.staff)

        response = self.client.get("/api/v1/staff/customers", {"q": "First Synthetic"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)
        self.assertEqual(response.json()["results"][0]["id"], self.first_customer.pk)

    def test_hash_prefixed_numeric_search_is_an_exact_customer_id(self):
        self.client.force_login(self.staff)

        response = self.client.get(
            "/api/v1/staff/customers",
            {"q": f"#{self.second_customer.pk}"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)
        self.assertEqual(response.json()["results"][0]["id"], self.second_customer.pk)

    def test_customer_account_cannot_read_staff_customer_directory(self):
        self.client.force_login(self.first_user)

        response = self.client.get("/api/v1/staff/customers")

        self.assertEqual(response.status_code, 403)

