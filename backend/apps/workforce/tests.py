import json

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase
from datetime import datetime, timedelta, timezone

from apps.catalog.models import ServiceOffering
from apps.workforce.models import WorkerProfile, WorkerSkill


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
            "occupation": "Home support",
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
        self.assertEqual(worker.occupation, "Home support")


class PublicWorkerSearchTests(TestCase):
    def setUp(self):
        self.service = ServiceOffering.objects.create(
            slug="public-worker-search-service",
            name="Public worker search service",
            kind=ServiceOffering.Kind.RENTAL,
            is_published=True,
        )
        self.other_service = ServiceOffering.objects.create(
            slug="other-worker-search-service",
            name="Other worker search service",
            kind=ServiceOffering.Kind.RENTAL,
            is_published=True,
        )
        self.starts_at = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
        self.ends_at = (datetime.now(timezone.utc) + timedelta(days=8)).isoformat()

    def create_worker(self, *, reference, nationality, occupation, experience, service=None, published=True, skills=()):
        worker = WorkerProfile.objects.create(
            public_reference=reference,
            public_name=f"Synthetic {reference}",
            nationality=nationality,
            occupation=occupation,
            experience_years=experience,
            is_published=published,
        )
        worker.services.add(service or self.service)
        worker.skills.set([WorkerSkill.objects.get_or_create(name=name)[0] for name in skills])
        return worker

    def query(self, **params):
        values = {
            "service_id": str(self.service.id),
            "starts_at": self.starts_at,
            "ends_at": self.ends_at,
            **params,
        }
        return self.client.get("/api/v1/workforce/workers", values, HTTP_HOST="testserver")

    def test_filters_are_intersected_and_scoped_to_published_workers_for_service(self):
        selected = self.create_worker(
            reference="filter-match",
            nationality="Synthetic Country A",
            occupation="Home support",
            experience=7,
            skills=("Synthetic child care",),
        )
        self.create_worker(
            reference="filter-wrong-nationality",
            nationality="Synthetic Country B",
            occupation="Home support",
            experience=9,
            skills=("Synthetic child care",),
        )
        self.create_worker(
            reference="filter-wrong-skill",
            nationality="Synthetic Country A",
            occupation="Home support",
            experience=9,
            skills=("Synthetic cooking",),
        )
        self.create_worker(
            reference="filter-other-service",
            nationality="Synthetic Country C",
            occupation="Other occupation",
            experience=10,
            service=self.other_service,
            skills=("Synthetic other skill",),
        )
        self.create_worker(
            reference="filter-unpublished",
            nationality="Synthetic Hidden Country",
            occupation="Hidden occupation",
            experience=12,
            published=False,
            skills=("Synthetic hidden skill",),
        )

        response = self.query(
            nationality="Synthetic Country A",
            occupation="Home support",
            skill="Synthetic child care",
            min_experience="6",
            max_experience="8",
        )

        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual([item["id"] for item in data["results"]], [str(selected.id)])
        self.assertEqual(data["service_id"], str(self.service.id))
        self.assertEqual(data["advisory_only"], True)
        self.assertEqual(data["results"][0]["availability"]["status"], "requires_operational_review")
        self.assertEqual(data["filter_options"]["nationalities"], ["Synthetic Country A", "Synthetic Country B"])
        self.assertEqual(data["filter_options"]["occupations"], ["Home support"])
        self.assertNotIn("Synthetic Country C", data["filter_options"]["nationalities"])
        self.assertNotIn("Synthetic Hidden Country", data["filter_options"]["nationalities"])

    def test_experience_range_and_period_validation_fail_closed(self):
        response = self.query(min_experience="8", max_experience="3")
        self.assertEqual(response.status_code, 400)
        self.assertIn("max_experience", response.json())

        response = self.client.get(
            "/api/v1/workforce/workers",
            {"service_id": str(self.service.id), "starts_at": self.starts_at},
            HTTP_HOST="testserver",
        )
        self.assertEqual(response.status_code, 400)

    def test_public_profile_contains_only_approved_profile_fields_and_advisory_period(self):
        worker = self.create_worker(
            reference="filter-public-field",
            nationality="Synthetic Country A",
            occupation="Home support",
            experience=3,
        )
        response = self.client.get(
            f"/api/v1/workforce/workers/{worker.pk}",
            {"service_id": str(self.service.id), "starts_at": self.starts_at, "ends_at": self.ends_at},
            HTTP_HOST="testserver",
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["occupation"], "Home support")
        self.assertTrue(data["advisory_only"])
        self.assertEqual(data["service_id"], str(self.service.id))
        self.assertNotIn("passport", data)
        self.assertNotIn("assignment", data)
