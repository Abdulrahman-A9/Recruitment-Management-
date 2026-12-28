from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from django.utils import timezone
from datetime import timedelta

from apps.catalog.models import ServiceOffering
from apps.cms.models import WebsiteAdvertisement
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
        WebsiteAdvertisement.objects.create(
            title="خدمات منزلية",
            body="استعرضي الخدمات.",
            content_type=WebsiteAdvertisement.ContentType.MIXED,
            image_url="/demo-assets/services-hero.jpg",
            channel=WebsiteAdvertisement.Channel.WEB,
            is_published=True,
            is_enabled=True,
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
        self.assertEqual(body["advertisements"]["total"], 1)
        self.assertEqual(body["advertisements"]["visible_now"], 1)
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


class StaffDashboardApiTests(TestCase):
    url = "/api/v1/reporting/staff-dashboard"

    def setUp(self):
        User = get_user_model()
        self.staff = User.objects.create_user(
            username="scoped-staff@example.invalid",
            email="scoped-staff@example.invalid",
            password="A9-Private-Staff-Test-Password-861!",
            is_staff=True,
        )
        self.customer_user = User.objects.create_user(
            username="scoped-customer@example.invalid",
            email="scoped-customer@example.invalid",
            password="A9-Private-Customer-Test-Password-861!",
        )
        self.customer = CustomerProfile.objects.create(
            user=self.customer_user,
            full_name="Synthetic customer",
            phone="DEMO-CLIENT-861",
        )
        self.recruitment = ServiceOffering.objects.create(
            slug="scoped-recruitment",
            name="Recruitment service",
            kind=ServiceOffering.Kind.RECRUITMENT,
            is_published=True,
        )
        self.rental = ServiceOffering.objects.create(
            slug="scoped-rental",
            name="Rental service",
            kind=ServiceOffering.Kind.RENTAL,
            is_published=True,
        )

    def grant(self, *codes):
        app_labels = {code.split(".", 1)[0] for code in codes}
        permissions = Permission.objects.select_related("content_type").filter(content_type__app_label__in=app_labels)
        by_code = {f"{permission.content_type.app_label}.{permission.codename}": permission for permission in permissions}
        self.staff.user_permissions.set([by_code[code] for code in codes])

    def test_staff_projection_contains_only_permitted_request_scope_and_omits_customer_data(self):
        recruitment = RecruitmentRequest.objects.create(
            customer=self.customer,
            service=self.recruitment,
            created_by=self.customer_user,
            nationality_preference="Philippines",
            customer_note="Synthetic private note",
            idempotency_key="92f5f0dd-363d-4e75-92a8-227f7a2f9c11",
            request_fingerprint="a" * 64,
        )
        RentalRequest.objects.create(
            customer=self.customer,
            service=self.rental,
            starts_at=timezone.now() + timedelta(days=10),
            ends_at=timezone.now() + timedelta(days=17),
            created_by=self.customer_user,
            customer_note="Synthetic rental note",
            idempotency_key="9cd58c56-9fe5-44d8-8c04-5609dfe9ad63",
            request_fingerprint="b" * 64,
        )
        self.grant("recruitment.view_recruitmentrequest")
        self.client.force_login(self.staff)

        response = self.client.get(self.url, HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["metrics"]["recruitment"]["total"], 1)
        self.assertIsNone(body["metrics"]["rental"])
        self.assertIsNone(body["metrics"]["customers"])
        self.assertIsNone(body["metrics"]["advertisements"])
        self.assertEqual(len(body["recent_activity"]), 1)
        self.assertEqual(body["recent_activity"][0]["id"], str(recruitment.pk))
        self.assertNotIn("customer", body["recent_activity"][0])
        self.assertNotIn("customer_note", body["recent_activity"][0])
        self.assertNotIn("phone", body["recent_activity"][0])

    def test_content_staff_gets_advertisement_metrics_but_no_operational_metrics(self):
        WebsiteAdvertisement.objects.create(
            title="إعلان للموقع",
            body="محتوى تجريبي.",
            content_type=WebsiteAdvertisement.ContentType.MIXED,
            image_url="/demo-assets/services-hero.jpg",
            channel=WebsiteAdvertisement.Channel.WEB,
            is_published=True,
            is_enabled=True,
        )
        self.grant("cms.view_websiteadvertisement")
        self.client.force_login(self.staff)

        response = self.client.get(self.url, HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["metrics"]["advertisements"]["total"], 1)
        self.assertEqual(body["metrics"]["advertisements"]["visible_now"], 1)
        self.assertIsNone(body["metrics"]["recruitment"])
        self.assertIsNone(body["metrics"]["rental"])
        self.assertEqual(body["recent_activity"], [])

    def test_customer_owner_and_anonymous_cannot_read_staff_projection(self):
        owner = get_user_model().objects.create_superuser(
            username="staff-dashboard-owner@example.invalid",
            email="staff-dashboard-owner@example.invalid",
            password="A9-Private-Owner-Test-Password-861!",
        )
        self.client.force_login(self.customer_user)
        customer_response = self.client.get(self.url, HTTP_HOST="localhost")
        self.client.force_login(owner)
        owner_response = self.client.get(self.url, HTTP_HOST="localhost")
        self.client.logout()
        anonymous_response = self.client.get(self.url, HTTP_HOST="localhost")

        self.assertEqual(customer_response.status_code, 403)
        self.assertEqual(owner_response.status_code, 403)
        self.assertEqual(anonymous_response.status_code, 403)
