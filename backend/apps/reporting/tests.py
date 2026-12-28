from django.contrib.auth import get_user_model
from django.test import TestCase

from apps.catalog.models import ServiceOffering
from apps.customers.models import CustomerProfile
from apps.recruitment.models import RecruitmentRequest
from apps.rentals.models import RentalRequest


class OwnerDashboardApiTests(TestCase):
    url = "/api/v1/reporting/owner-dashboard"

    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_superuser(
            username="reporting-owner@example.invalid",
            email="reporting-owner@example.invalid",
            password="A9-Owner-Reporting-Password-645!",
        )
        self.staff = user_model.objects.create_user(
            username="reporting-staff@example.invalid",
            email="reporting-staff@example.invalid",
            password="A9-Staff-Reporting-Password-645!",
            is_staff=True,
        )

    def test_owner_receives_database_derived_dashboard_projection(self):
        recruitment_service = ServiceOffering.objects.create(
            slug="recruitment-service",
            name="Recruitment service",
            kind=ServiceOffering.Kind.RECRUITMENT,
            is_published=True,
        )
        rental_service = ServiceOffering.objects.create(
            slug="rental-service",
            name="Rental service",
            kind=ServiceOffering.Kind.RENTAL,
        )
        customer_user = get_user_model().objects.create_user(
            username="reporting-customer@example.invalid",
            email="reporting-customer@example.invalid",
            password="A9-Customer-Reporting-Password-645!",
        )
        customer = CustomerProfile.objects.create(
            user=customer_user,
            full_name="Synthetic reporting customer",
            phone="0500000000",
        )
        RecruitmentRequest.objects.create(
            customer=customer,
            service=recruitment_service,
            created_by=customer_user,
            idempotency_key="48c81912-5080-4af7-aa3a-536bbef917c3",
            request_fingerprint="a" * 64,
        )
        RentalRequest.objects.create(
            customer=customer,
            service=rental_service,
            starts_at="2027-01-01T09:00:00+00:00",
            ends_at="2027-01-02T09:00:00+00:00",
            created_by=customer_user,
            idempotency_key="5919e770-7426-43d6-af83-e52fa306f46f",
            request_fingerprint="b" * 64,
        )

        self.client.force_login(self.owner)
        response = self.client.get(self.url, HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["catalog"]["total"], 2)
        self.assertEqual(body["catalog"]["published"], 1)
        self.assertEqual(body["workforce"]["total"], 0)
        self.assertEqual(body["customers"]["total"], 1)
        self.assertEqual(body["requests"]["total"], 2)
        self.assertEqual(body["requests"]["open"], 2)
        self.assertEqual(len(body["daily_requests"]), 7)
        self.assertEqual(body["daily_requests"][-1]["total"], 2)
        self.assertEqual(len(body["recent_activity"]), 2)
        self.assertNotIn("customer", body["recent_activity"][0])
        self.assertNotIn("phone", body["recent_activity"][0])

    def test_employee_and_anonymous_cannot_read_owner_metrics(self):
        self.client.force_login(self.staff)
        denied_staff = self.client.get(self.url, HTTP_HOST="localhost")
        self.client.logout()
        denied_anonymous = self.client.get(self.url, HTTP_HOST="localhost")

        self.assertEqual(denied_staff.status_code, 403)
        self.assertEqual(denied_anonymous.status_code, 403)
