import json
import uuid

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase

from apps.catalog.models import ServiceOffering
from apps.customers.models import CustomerProfile
from apps.rentals.models import RentalRequest, RentalRequestUpdate
from apps.workforce.models import WorkerProfile, WorkerSkill


class RentalRequestApiTests(TestCase):
    def setUp(self):
        self.customer_user = get_user_model().objects.create_user(
            username="customer@example.invalid",
            email="customer@example.invalid",
            password="A9-Private-Customer-Test-Password-489!",
        )
        self.customer = CustomerProfile.objects.create(user=self.customer_user, full_name="Synthetic Customer", phone="+966500000001")
        self.service = ServiceOffering.objects.create(
            slug="rental-test",
            name="Synthetic rental service",
            kind=ServiceOffering.Kind.RENTAL,
            is_published=True,
        )
        self.worker = WorkerProfile.objects.create(
            public_reference="synthetic-worker",
            public_name="Synthetic Worker",
            nationality="Synthetic nationality",
            experience_years=3,
            rental_period_units=["daily", "monthly"],
            is_published=True,
        )
        self.worker.services.add(self.service)
        self.worker.skills.add(WorkerSkill.objects.create(name="Synthetic public skill"))
        self.client = Client()
        self.client.force_login(self.customer_user)
        self.payload = {
            "service_id": str(self.service.id),
            "requested_worker_id": str(self.worker.id),
            "requested_period_unit": "daily",
            "starts_at": "2030-01-12T09:00:00+03:00",
            "ends_at": "2030-01-14T09:00:00+03:00",
            "customer_note": "Synthetic request note",
        }

    def post_json(self, path, data, key):
        return self.client.post(
            path,
            data=json.dumps(data),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=str(key) if key else "",
        )

    def test_customer_request_is_idempotent_and_worker_is_only_a_preference(self):
        key = uuid.uuid4()
        payload = {**self.payload, "payment_method_preference": "cash_at_office"}
        first = self.post_json("/api/v1/rentals/requests", payload, key)
        retry = self.post_json("/api/v1/rentals/requests", payload, key)

        self.assertEqual(first.status_code, 201)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(first.json()["id"], retry.json()["id"])
        self.assertEqual(first.json()["status"], RentalRequest.Status.SUBMITTED)
        self.assertEqual(first.json()["requested_worker_id"], str(self.worker.id))
        self.assertEqual(first.json()["requested_period_unit"], "daily")
        self.assertEqual(first.json()["payment_method_preference"], "cash_at_office")
        self.assertNotIn("payment", first.json())
        self.assertEqual(RentalRequest.objects.count(), 1)
        self.assertFalse(hasattr(RentalRequest.objects.get()._meta.model, "assignment"))

    def test_payment_preference_is_validated_and_part_of_idempotency_fingerprint(self):
        key = uuid.uuid4()
        cash = self.post_json(
            "/api/v1/rentals/requests",
            {**self.payload, "payment_method_preference": "cash_at_office"},
            key,
        )
        same_retry = self.post_json(
            "/api/v1/rentals/requests",
            {**self.payload, "payment_method_preference": "cash_at_office"},
            key,
        )
        changed_retry = self.post_json(
            "/api/v1/rentals/requests",
            {**self.payload, "payment_method_preference": "electronic"},
            key,
        )
        invalid = self.post_json(
            "/api/v1/rentals/requests",
            {**self.payload, "payment_method_preference": "unapproved-provider"},
            uuid.uuid4(),
        )
        self.assertEqual(cash.status_code, 201)
        self.assertEqual(same_retry.status_code, 200)
        self.assertEqual(changed_retry.status_code, 409)
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(RentalRequest.objects.count(), 1)

    def test_selected_worker_must_offer_the_requested_period_unit(self):
        missing = self.post_json("/api/v1/rentals/requests", {**self.payload, "requested_period_unit": ""}, uuid.uuid4())
        unsupported = self.post_json("/api/v1/rentals/requests", {**self.payload, "requested_period_unit": "hourly"}, uuid.uuid4())
        supported = self.post_json("/api/v1/rentals/requests", {**self.payload, "requested_period_unit": "monthly"}, uuid.uuid4())
        self.assertEqual(missing.status_code, 400)
        self.assertEqual(unsupported.status_code, 400)
        self.assertEqual(unsupported.json()["code"], "rental_period_unit_not_offered")
        self.assertEqual(supported.status_code, 201)
        self.assertEqual(supported.json()["requested_period_unit"], "monthly")
        self.assertEqual(RentalRequest.objects.count(), 1)

    def test_invalid_interval_and_missing_offset_are_rejected(self):
        reversed_interval = {**self.payload, "starts_at": "2030-01-15T09:00:00+03:00", "ends_at": "2030-01-14T09:00:00+03:00"}
        no_offset = {**self.payload, "starts_at": "2030-01-12T09:00:00"}
        self.assertEqual(self.post_json("/api/v1/rentals/requests", reversed_interval, uuid.uuid4()).status_code, 400)
        self.assertEqual(self.post_json("/api/v1/rentals/requests", no_offset, uuid.uuid4()).status_code, 400)
        self.assertEqual(RentalRequest.objects.count(), 0)

    def test_availability_requires_service_and_period_and_is_advisory(self):
        missing = self.client.get("/api/v1/workforce/workers")
        query = self.client.get(
            "/api/v1/workforce/workers",
            {"service_id": str(self.service.id), "starts_at": self.payload["starts_at"], "ends_at": self.payload["ends_at"]},
        )
        self.assertEqual(missing.status_code, 400)
        self.assertEqual(query.status_code, 200)
        result = query.json()
        self.assertTrue(result["advisory_only"])
        self.assertEqual(result["results"][0]["availability"]["status"], "requires_operational_review")
        self.assertTrue(result["results"][0]["availability"]["advisory_only"])
        self.assertNotIn("available", result["results"][0]["availability"])

    def test_worker_detail_requires_service_and_period_and_remains_advisory(self):
        path = f"/api/v1/workforce/workers/{self.worker.id}"
        missing_period = self.client.get(path, {"service_id": str(self.service.id)})
        wrong_service = ServiceOffering.objects.create(
            slug="other-rental-test",
            name="Other synthetic rental service",
            kind=ServiceOffering.Kind.RENTAL,
            is_published=True,
        )
        mismatch = self.client.get(
            path,
            {"service_id": str(wrong_service.id), "starts_at": self.payload["starts_at"], "ends_at": self.payload["ends_at"]},
        )
        detail = self.client.get(
            path,
            {"service_id": str(self.service.id), "starts_at": self.payload["starts_at"], "ends_at": self.payload["ends_at"]},
        )
        searched = self.client.get(
            "/api/v1/workforce/workers",
            {"service_id": str(self.service.id), "starts_at": self.payload["starts_at"], "ends_at": self.payload["ends_at"], "q": "Synthetic public skill"},
        )
        self.assertEqual(missing_period.status_code, 400)
        self.assertEqual(mismatch.status_code, 404)
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["id"], str(self.worker.id))
        self.assertTrue(detail.json()["advisory_only"])
        self.assertEqual(detail.json()["availability"]["status"], "requires_operational_review")
        self.assertEqual(detail.json()["period"]["starts_at"], "2030-01-12T09:00:00+03:00")
        self.assertEqual(searched.json()["count"], 1)

    def test_staff_can_create_for_existing_customer_and_publish_progress_by_permission(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        staff = get_user_model().objects.create_user(
            username="staff@example.invalid",
            email="staff@example.invalid",
            password="A9-Private-Staff-Test-Password-489!",
            is_staff=True,
        )
        add_permission = Permission.objects.get(codename="add_rentalrequest", content_type__app_label="rentals")
        change_permission = Permission.objects.get(codename="change_rentalrequest", content_type__app_label="rentals")
        customer_permission = Permission.objects.get(codename="view_customerprofile", content_type__app_label="customers")
        staff.user_permissions.add(add_permission, change_permission, customer_permission)
        self.client.force_login(staff)
        created = self.post_json(
            f"/api/v1/rentals/staff/customers/{self.customer.pk}/requests",
            self.payload,
            uuid.uuid4(),
        )
        self.assertEqual(created.status_code, 201)
        request_id = created.json()["id"]
        updated = self.post_json(
            f"/api/v1/rentals/staff/requests/{request_id}/updates",
            {"status_after": "under_review", "message": "Synthetic customer-visible progress", "customer_visible": True},
            uuid.uuid4(),
        )
        self.assertEqual(updated.status_code, 201)
        self.assertEqual(updated.json()["status"], "under_review")
        self.assertEqual(RentalRequestUpdate.objects.count(), 1)

        self.client.force_login(self.customer_user)
        customer_view = self.client.get(f"/api/v1/rentals/requests/{request_id}")
        self.assertEqual(customer_view.status_code, 200)
        self.assertEqual(customer_view.json()["updates"][0]["message"], "Synthetic customer-visible progress")

    def test_internal_staff_update_is_hidden_from_customer(self):
        owner = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        item = RentalRequest.objects.create(
            customer=self.customer,
            service=self.service,
            starts_at="2030-01-12T09:00:00+03:00",
            ends_at="2030-01-14T09:00:00+03:00",
            created_by=self.customer_user,
            idempotency_key=uuid.uuid4(),
            request_fingerprint="e" * 64,
        )
        RentalRequestUpdate.objects.create(
            request=item,
            created_by=owner,
            idempotency_key=uuid.uuid4(),
            request_fingerprint="f" * 64,
            message="Internal review note",
            customer_visible=False,
        )
        response = self.client.get(f"/api/v1/rentals/requests/{item.id}")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["updates"], [])

    def test_staff_request_queue_searches_and_pages_across_all_records(self):
        staff = get_user_model().objects.create_user(
            username="queue-staff@example.invalid",
            email="queue-staff@example.invalid",
            password="A9-Private-Queue-Test-Password-489!",
            is_staff=True,
        )
        view_permission = Permission.objects.get(codename="view_rentalrequest", content_type__app_label="rentals")
        staff.user_permissions.add(view_permission)
        records = [
            RentalRequest.objects.create(
                customer=self.customer,
                service=self.service,
                starts_at=self.payload["starts_at"],
                ends_at=self.payload["ends_at"],
                created_by=self.customer_user,
                idempotency_key=uuid.uuid4(),
                request_fingerprint=f"{index:064x}",
            )
            for index in range(25)
        ]
        self.client.force_login(staff)

        first_page = self.client.get("/api/v1/rentals/staff/requests?page=1")
        second_page = self.client.get("/api/v1/rentals/staff/requests?page=2")
        searched = self.client.get(f"/api/v1/rentals/staff/requests?q={records[7].id}")

        self.assertEqual(first_page.status_code, 200)
        self.assertEqual(first_page.json()["count"], 25)
        self.assertEqual(len(first_page.json()["results"]), 24)
        self.assertIsNotNone(first_page.json()["next"])
        self.assertEqual(len(second_page.json()["results"]), 1)
        self.assertEqual(searched.json()["count"], 1)
        self.assertEqual(searched.json()["results"][0]["id"], str(records[7].id))
