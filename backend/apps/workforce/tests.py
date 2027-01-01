import json
import uuid

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import connection
from django.test import Client, TestCase
from django.test.utils import CaptureQueriesContext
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
            "rental_period_units": ["hourly", "daily", "monthly"],
            "skill_names": ["Synthetic skill"],
            "is_published": True,
        }
        denied = self.client.post("/api/v1/workforce/staff/workers", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(denied.status_code, 403)
        self.grant("add_workerprofile")
        created = self.client.post("/api/v1/workforce/staff/workers", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["skill_names"], ["Synthetic skill"])
        self.assertEqual(created.json()["rental_period_units"], ["hourly", "daily", "monthly"])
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
        self.assertEqual(worker.rental_period_units, ["hourly", "daily", "monthly"])

    def test_worker_period_unit_values_are_allowlisted(self):
        self.grant("add_workerprofile")
        payload = {
            "public_reference": "synthetic-worker-invalid-period",
            "public_name": "Synthetic Worker",
            "nationality": "Synthetic nationality",
            "services": [str(self.service.id)],
            "rental_period_units": ["hourly", "unapproved"],
        }
        response = self.client.post("/api/v1/workforce/staff/workers", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(WorkerProfile.objects.count(), 0)

    def test_demo_rates_are_editable_scoped_to_enabled_rental_units_and_publicly_visible(self):
        self.grant("add_workerprofile")
        rates = {str(self.service.id): {"daily": "190.50", "weekly": "995.00"}}
        payload = {
            "public_reference": "synthetic-worker-priced",
            "public_name": "Synthetic Worker Priced",
            "nationality": "Synthetic nationality",
            "services": [str(self.service.id)],
            "rental_period_units": ["daily", "weekly"],
            "rental_rates": rates,
            "is_published": True,
        }
        created = self.client.post("/api/v1/workforce/staff/workers", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(created.json()["rental_rates"], rates)

        self.grant("change_workerprofile")
        updated_rates = {str(self.service.id): {"daily": "205.00"}}
        updated = self.client.patch(
            f"/api/v1/workforce/staff/workers/{created.json()['id']}",
            data=json.dumps({"rental_rates": updated_rates}),
            content_type="application/json",
        )
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertEqual(updated.json()["rental_rates"], updated_rates)
        self.service.is_published = True
        self.service.save(update_fields=["is_published"])

        public = self.client.get(
            "/api/v1/workforce/workers",
            {
                "service_id": str(self.service.id),
                "starts_at": "2030-01-12T09:00:00+03:00",
                "ends_at": "2030-01-14T09:00:00+03:00",
                "period_unit": "daily",
            },
            HTTP_HOST="testserver",
        )
        self.assertEqual(public.status_code, 200, public.content)
        self.assertTrue(public.json()["advisory_only"])
        self.assertEqual(public.json()["results"][0]["rental_services"][0]["rates"], updated_rates[str(self.service.id)])

        invalid_cases = (
            {str(self.service.id): {"hourly": "40.00"}},
            {str(uuid.uuid4()): {"daily": "190.00"}},
            {str(self.service.id): {"weekly": "12.345"}},
            {str(self.service.id): {"daily": "-10.00"}},
        )
        for invalid in invalid_cases:
            rejected = self.client.patch(
                f"/api/v1/workforce/staff/workers/{created.json()['id']}",
                data=json.dumps({"rental_rates": invalid}),
                content_type="application/json",
            )
            self.assertEqual(rejected.status_code, 400, rejected.content)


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

    def create_worker(self, *, reference, nationality, occupation, experience, service=None, published=True, skills=(), periods=None):
        worker = WorkerProfile.objects.create(
            public_reference=reference,
            public_name=f"Synthetic {reference}",
            nationality=nationality,
            occupation=occupation,
            experience_years=experience,
            rental_period_units=periods or ["hourly", "daily", "monthly"],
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
        self.assertEqual(data["results"][0]["rental_period_units"], ["hourly", "daily", "monthly"])
        self.assertEqual(data["results"][0]["rental_services"][0]["id"], str(self.service.id))
        self.assertEqual(
            {service["id"] for service in data["rental_services"]},
            {str(self.service.id), str(self.other_service.id)},
        )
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

    def test_availability_filters_by_worker_period_unit_and_returns_advisory_scope(self):
        self.create_worker(
            reference="filter-hourly-only",
            nationality="Synthetic Country A",
            occupation="Home support",
            experience=2,
            periods=["hourly"],
        )
        weekly = self.create_worker(
            reference="filter-weekly-only",
            nationality="Synthetic Country B",
            occupation="Home support",
            experience=4,
            periods=["weekly", "monthly"],
        )

        response = self.query(period_unit="weekly")

        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["period_unit"], "weekly")
        self.assertTrue(data["advisory_only"])
        self.assertEqual([item["id"] for item in data["results"]], [str(weekly.id)])

        unsupported_detail = self.client.get(
            f"/api/v1/workforce/workers/{weekly.id}",
            {"service_id": str(self.service.id), "starts_at": self.starts_at, "ends_at": self.ends_at, "period_unit": "hourly"},
            HTTP_HOST="testserver",
        )
        self.assertEqual(unsupported_detail.status_code, 404)
        self.assertEqual(unsupported_detail.json()["code"], "rental_period_unit_not_offered")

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
        self.assertEqual(data["period_unit"], "")
        self.assertNotIn("passport", data)
        self.assertNotIn("assignment", data)

    def test_public_profile_filters_invalid_legacy_period_values(self):
        worker = self.create_worker(
            reference="legacy-period-values",
            nationality="Synthetic Country",
            occupation="Home support",
            experience=3,
        )
        worker.rental_period_units = ["daily", "unapproved", 4]
        worker.save(update_fields=["rental_period_units"])

        response = self.client.get(
            f"/api/v1/workforce/workers/{worker.pk}",
            {"service_id": str(self.service.id), "starts_at": self.starts_at, "ends_at": self.ends_at},
            HTTP_HOST="testserver",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["rental_period_units"], ["daily"])


class PublicWorkerDirectoryTests(TestCase):
    def setUp(self):
        self.rental_service = ServiceOffering.objects.create(
            slug="directory-published-rental",
            name="Directory published rental",
            kind=ServiceOffering.Kind.RENTAL,
            is_published=True,
        )
        self.hidden_service = ServiceOffering.objects.create(
            slug="directory-hidden-rental",
            name="Directory hidden rental",
            kind=ServiceOffering.Kind.RENTAL,
            is_published=False,
        )
        self.recruitment_service = ServiceOffering.objects.create(
            slug="directory-published-recruitment",
            name="Directory published recruitment",
            kind=ServiceOffering.Kind.RECRUITMENT,
            is_published=True,
        )

    def create_worker(self, reference, *, published=True, service=None, skills=()):
        worker = WorkerProfile.objects.create(
            public_reference=reference,
            public_name=f"Synthetic {reference}",
            nationality="Synthetic Country",
            occupation="Home support",
            languages=["Synthetic language"],
            experience_years=4,
            biography="Synthetic public biography",
            is_published=published,
        )
        if service is not None:
            worker.services.add(service)
        worker.skills.set([WorkerSkill.objects.get_or_create(name=name)[0] for name in skills])
        return worker

    def test_directory_needs_no_service_or_period_and_marks_availability_unassessed(self):
        selected = self.create_worker("directory-visible", service=self.rental_service, skills=("Synthetic cooking",))
        self.create_worker("directory-hidden-service", service=self.hidden_service)
        self.create_worker("directory-unpublished-profile", service=self.rental_service, published=False)
        self.create_worker("directory-no-rental-service")

        response = self.client.get("/api/v1/workforce/directory", HTTP_HOST="testserver")

        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual([item["id"] for item in data["results"]], [str(selected.id)])
        self.assertTrue(data["advisory_only"])
        self.assertEqual(data["availability_scope"], "not_assessed")
        self.assertEqual(data["results"][0]["availability"]["status"], "not_assessed")
        self.assertEqual(data["results"][0]["availability"]["reason_codes"], ["service_and_period_not_selected"])
        self.assertEqual(data["results"][0]["skills"], ["Synthetic cooking"])
        self.assertEqual(data["rental_services"], [{
            "id": str(self.rental_service.id),
            "slug": "directory-published-rental",
            "name": "Directory published rental",
            "summary": "",
        }])
        self.assertNotIn("service_id", data)
        self.assertNotIn("period", data)
        self.assertNotIn("assignment", data["results"][0])

    def test_directory_filters_apply_and_invalid_experience_range_is_rejected(self):
        selected = self.create_worker("directory-filter-match", service=self.rental_service, skills=("Synthetic cooking",))
        self.create_worker("directory-filter-other", service=self.rental_service, skills=("Synthetic cleaning",))

        response = self.client.get(
            "/api/v1/workforce/directory",
            {"q": "directory-filter-match", "skill": "Synthetic cooking", "min_experience": "3", "max_experience": "5"},
            HTTP_HOST="testserver",
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual([item["id"] for item in response.json()["results"]], [str(selected.id)])

        invalid = self.client.get(
            "/api/v1/workforce/directory",
            {"min_experience": "8", "max_experience": "3"},
            HTTP_HOST="testserver",
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertIn("max_experience", invalid.json())

    def test_unscoped_detail_returns_only_a_published_directory_profile(self):
        visible = self.create_worker("directory-detail-visible", service=self.rental_service)
        hidden = self.create_worker("directory-detail-hidden", service=self.hidden_service)

        response = self.client.get(f"/api/v1/workforce/directory/{visible.pk}", HTTP_HOST="testserver")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["availability"]["status"], "not_assessed")
        self.assertNotIn("service_id", response.json())
        self.assertEqual(self.client.get(f"/api/v1/workforce/directory/{hidden.pk}", HTTP_HOST="testserver").status_code, 404)

    def test_directory_prefetches_public_relations_without_per_worker_queries(self):
        for index in range(12):
            worker = self.create_worker(f"directory-query-budget-{index}", service=self.rental_service)
            worker.skills.add(
                WorkerSkill.objects.create(name=f"Public synthetic skill {index}"),
                WorkerSkill.objects.create(name=f"Private synthetic skill {index}", is_public=False),
            )

        with CaptureQueriesContext(connection) as queries:
            response = self.client.get("/api/v1/workforce/directory", HTTP_HOST="testserver")

        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["count"], 12)
        self.assertTrue(all(len(item["skills"]) == 1 for item in data["results"]))
        self.assertTrue(all("Private synthetic skill" not in str(item["skills"]) for item in data["results"]))
        skill_queries = [
            query["sql"].lower()
            for query in queries.captured_queries
            if "workforce_workerprofile_skills" in query["sql"].lower()
            and "workforce_workerskill" in query["sql"].lower()
        ]
        self.assertLessEqual(len(skill_queries), 2, f"Expected a fixed number of public-skill queries, got {len(skill_queries)}.")
        service_queries = [
            query["sql"].lower()
            for query in queries.captured_queries
            if "workforce_workerprofile_services" in query["sql"].lower()
            and "catalog_serviceoffering" in query["sql"].lower()
            and "_prefetch_related_val_workerprofile_id" in query["sql"].lower()
        ]
        self.assertLessEqual(len(service_queries), 1, f"Expected one public-service prefetch, got {len(service_queries)}.")
