import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import close_old_connections
from django.test import Client, TestCase, TransactionTestCase

from apps.catalog.models import ServiceOffering
from apps.customers.models import CustomerProfile
from apps.recruitment.models import RecruitmentRequest, RecruitmentUpdate
from apps.recruitment.services import create_recruitment_request


class RecruitmentRequestApiTests(TestCase):
    def setUp(self):
        self.customer_user = get_user_model().objects.create_user(
            username="customer@example.invalid",
            email="customer@example.invalid",
            password="A9-Private-Customer-Test-Password-489!",
        )
        self.customer = CustomerProfile.objects.create(user=self.customer_user, full_name="Synthetic Customer", phone="+966500000001")
        self.other_user = get_user_model().objects.create_user(
            username="other@example.invalid",
            email="other@example.invalid",
            password="A9-Private-Other-Test-Password-489!",
        )
        self.other_customer = CustomerProfile.objects.create(user=self.other_user, full_name="Other Customer", phone="+966500000002")
        self.service = ServiceOffering.objects.create(
            slug="recruitment-test",
            name="Synthetic recruitment service",
            kind=ServiceOffering.Kind.RECRUITMENT,
            is_published=True,
        )
        self.client = Client()
        self.client.force_login(self.customer_user)

    def post_json(self, path, data, key):
        return self.client.post(
            path,
            data=json.dumps(data),
            content_type="application/json",
            HTTP_IDEMPOTENCY_KEY=str(key) if key else "",
        )

    def test_request_is_idempotent_and_stays_a_request(self):
        key = uuid.uuid4()
        payload = {"service_id": str(self.service.id), "nationality_preference": "Synthetic nationality", "customer_note": "Synthetic note"}
        first = self.post_json("/api/v1/recruitment/requests", payload, key)
        retry = self.post_json("/api/v1/recruitment/requests", payload, key)

        self.assertEqual(first.status_code, 201)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(first.json()["id"], retry.json()["id"])
        self.assertEqual(first.json()["status"], RecruitmentRequest.Status.SUBMITTED)
        self.assertEqual(RecruitmentRequest.objects.count(), 1)
        self.assertNotIn("contract", first.json())
        self.assertNotIn("payment", first.json())

    def test_idempotency_key_reuse_with_changed_payload_is_rejected(self):
        key = uuid.uuid4()
        self.post_json("/api/v1/recruitment/requests", {"service_id": str(self.service.id)}, key)
        response = self.post_json(
            "/api/v1/recruitment/requests",
            {"service_id": str(self.service.id), "nationality_preference": "Different"},
            key,
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(RecruitmentRequest.objects.count(), 1)

    def test_customer_reads_only_own_records_and_customer_visible_updates(self):
        item = RecruitmentRequest.objects.create(
            customer=self.customer,
            service=self.service,
            created_by=self.customer_user,
            idempotency_key=uuid.uuid4(),
            request_fingerprint="a" * 64,
        )
        other_item = RecruitmentRequest.objects.create(
            customer=self.other_customer,
            service=self.service,
            created_by=self.other_user,
            idempotency_key=uuid.uuid4(),
            request_fingerprint="b" * 64,
        )
        author = get_user_model().objects.create_superuser(
            username="owner@example.invalid",
            email="owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        RecruitmentUpdate.objects.create(
            request=item,
            created_by=author,
            idempotency_key=uuid.uuid4(),
            request_fingerprint="c" * 64,
            message="Internal only",
            customer_visible=False,
        )
        RecruitmentUpdate.objects.create(
            request=item,
            created_by=author,
            idempotency_key=uuid.uuid4(),
            request_fingerprint="d" * 64,
            message="Customer-safe update",
            customer_visible=True,
        )

        response = self.client.get(f"/api/v1/recruitment/requests/{item.id}")
        denied = self.client.get(f"/api/v1/recruitment/requests/{other_item.id}")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()["updates"]), 1)
        self.assertEqual(response.json()["updates"][0]["message"], "Customer-safe update")
        self.assertEqual(denied.status_code, 404)

    def test_staff_request_creation_and_update_require_explicit_permissions(self):
        staff = get_user_model().objects.create_user(
            username="staff@example.invalid",
            email="staff@example.invalid",
            password="A9-Private-Staff-Test-Password-489!",
            is_staff=True,
        )
        add_permission = Permission.objects.get(codename="add_recruitmentrequest", content_type__app_label="recruitment")
        change_permission = Permission.objects.get(codename="change_recruitmentrequest", content_type__app_label="recruitment")
        customer_permission = Permission.objects.get(codename="view_customerprofile", content_type__app_label="customers")
        staff.user_permissions.add(add_permission, change_permission, customer_permission)
        self.client.force_login(staff)
        key = uuid.uuid4()
        created = self.post_json(
            f"/api/v1/recruitment/staff/customers/{self.other_customer.pk}/requests",
            {"service_id": str(self.service.id)},
            key,
        )
        self.assertEqual(created.status_code, 201)
        request_id = created.json()["id"]

        updated = self.post_json(
            f"/api/v1/recruitment/staff/requests/{request_id}/updates",
            {"status_after": "under_review", "message": "Synthetic review started", "customer_visible": True},
            uuid.uuid4(),
        )
        self.assertEqual(updated.status_code, 201)
        self.assertEqual(updated.json()["status"], "under_review")
        self.assertEqual(updated.json()["customer_id"], self.other_customer.pk)
        self.assertEqual(RecruitmentUpdate.objects.count(), 1)

    def test_staff_without_view_permission_is_denied(self):
        staff = get_user_model().objects.create_user(
            username="staff@example.invalid",
            email="staff@example.invalid",
            password="A9-Private-Staff-Test-Password-489!",
            is_staff=True,
        )
        self.client.force_login(staff)
        response = self.client.get("/api/v1/recruitment/staff/requests")
        self.assertEqual(response.status_code, 403)

    def test_staff_request_queue_searches_and_pages_across_all_records(self):
        staff = get_user_model().objects.create_user(
            username="queue-staff@example.invalid",
            email="queue-staff@example.invalid",
            password="A9-Private-Queue-Test-Password-489!",
            is_staff=True,
        )
        view_permission = Permission.objects.get(codename="view_recruitmentrequest", content_type__app_label="recruitment")
        staff.user_permissions.add(view_permission)
        records = [
            RecruitmentRequest.objects.create(
                customer=self.customer,
                service=self.service,
                created_by=self.customer_user,
                idempotency_key=uuid.uuid4(),
                request_fingerprint=f"{index:064x}",
            )
            for index in range(25)
        ]
        self.client.force_login(staff)

        first_page = self.client.get("/api/v1/recruitment/staff/requests?page=1")
        second_page = self.client.get("/api/v1/recruitment/staff/requests?page=2")
        searched = self.client.get(f"/api/v1/recruitment/staff/requests?q={records[7].id}")

        self.assertEqual(first_page.status_code, 200)
        self.assertEqual(first_page.json()["count"], 25)
        self.assertEqual(len(first_page.json()["results"]), 24)
        self.assertIsNotNone(first_page.json()["next"])
        self.assertEqual(len(second_page.json()["results"]), 1)
        self.assertEqual(searched.json()["count"], 1)
        self.assertEqual(searched.json()["results"][0]["id"], str(records[7].id))


class RecruitmentIdempotencyConcurrencyTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="concurrent-customer@example.invalid",
            email="concurrent-customer@example.invalid",
            password="A9-Private-Concurrency-Test-Password-489!",
        )
        self.customer = CustomerProfile.objects.create(
            user=self.user,
            full_name="Synthetic Concurrent Customer",
            phone="+966500000009",
        )
        self.service = ServiceOffering.objects.create(
            slug="concurrent-recruitment-test",
            name="Synthetic concurrent recruitment service",
            kind=ServiceOffering.Kind.RECRUITMENT,
            is_published=True,
        )
        self.idempotency_key = uuid.uuid4()
        self.barrier = Barrier(2)

    def _create_request(self):
        close_old_connections()
        try:
            actor = get_user_model().objects.get(pk=self.user.pk)
            customer = CustomerProfile.objects.get(pk=self.customer.pk)
            service = ServiceOffering.objects.get(pk=self.service.pk)
            self.barrier.wait(timeout=10)
            return create_recruitment_request(
                customer=customer,
                service=service,
                actor=actor,
                idempotency_key=self.idempotency_key,
                nationality_preference="Synthetic nationality",
                customer_note="Synthetic concurrent note",
            )
        finally:
            close_old_connections()

    def test_concurrent_duplicate_submission_creates_exactly_one_request(self):
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _index: self._create_request(), (1, 2)))
        self.assertEqual(RecruitmentRequest.objects.filter(created_by=self.user, idempotency_key=self.idempotency_key).count(), 1)
        self.assertEqual(sorted(created for _item, created in results), [False, True])
        self.assertEqual(results[0][0].id, results[1][0].id)
