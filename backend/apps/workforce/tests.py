import json

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase

from apps.catalog.models import ServiceOffering
from apps.workforce.models import WorkerProfile


class WorkerProfileManagementApiTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="workforce-staff@example.invalid",
            email="workforce-staff@example.invalid",
            password="A9-Private-Workforce-Test-Password-489!",
            is_staff=True,
        )
        self.client = Client()
        self.client.force_login(self.user)
        self.service = ServiceOffering.objects.create(
            slug="synthetic-workforce-rental",
            name="Synthetic workforce rental",
            kind=ServiceOffering.Kind.RENTAL,
        )

    def grant(self, codename):
        permission = Permission.objects.get(codename=codename, content_type__app_label="workforce")
        self.user.user_permissions.add(permission)

    def test_worker_create_and_update_are_permission_gated_and_public_fields_only(self):
        payload = {
            "public_reference": "synthetic-worker-a",
            "public_name": "Synthetic Worker A",
            "nationality": "Synthetic nationality",
            "languages": ["Synthetic language"],
            "experience_years": 2,
            "biography": "Synthetic public biography",
            "portrait_url": "",
            "services": [str(self.service.id)],
            "skill_names": ["Synthetic skill"],
            "is_published": True,
        }
        denied = self.client.post("/api/v1/workforce/staff/workers", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(denied.status_code, 403)
        self.grant("add_workerprofile")
        created = self.client.post("/api/v1/workforce/staff/workers", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["skill_names"], ["Synthetic skill"])
        self.grant("change_workerprofile")
        worker_id = created.json()["id"]
        hidden = self.client.patch(
            f"/api/v1/workforce/staff/workers/{worker_id}",
            data=json.dumps({"is_published": False}),
            content_type="application/json",
        )
        self.assertEqual(hidden.status_code, 200)
        worker = WorkerProfile.objects.get(pk=worker_id)
        self.assertFalse(worker.is_published)
        self.assertEqual(worker.skills.count(), 1)
        self.assertFalse(hasattr(worker, "assignment"))
