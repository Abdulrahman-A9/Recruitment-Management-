import json

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase

from apps.catalog.models import ServiceOffering


class ServiceManagementApiTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="catalog-staff@example.invalid",
            email="catalog-staff@example.invalid",
            password="A9-Private-Catalog-Test-Password-489!",
            is_staff=True,
        )
        self.client = Client()
        self.client.force_login(self.user)

    def grant(self, codename):
        permission = Permission.objects.get(codename=codename, content_type__app_label="catalog")
        self.user.user_permissions.add(permission)

    def test_service_write_requires_permission_and_unpublish_preserves_record(self):
        payload = {
            "slug": "synthetic-rental-service",
            "name": "Synthetic rental service",
            "summary": "Synthetic public summary",
            "description": "Synthetic details",
            "kind": "rental",
            "image_url": "",
            "is_published": True,
            "display_order": 1,
        }
        denied = self.client.post("/api/v1/catalog/staff/services", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(denied.status_code, 403)
        self.grant("add_serviceoffering")
        created = self.client.post("/api/v1/catalog/staff/services", data=json.dumps(payload), content_type="application/json")
        self.assertEqual(created.status_code, 201)
        self.grant("change_serviceoffering")
        item = ServiceOffering.objects.get(slug=payload["slug"])
        hidden = self.client.patch(
            f"/api/v1/catalog/staff/services/{item.id}",
            data=json.dumps({"is_published": False}),
            content_type="application/json",
        )
        self.assertEqual(hidden.status_code, 200)
        item.refresh_from_db()
        self.assertFalse(item.is_published)
        self.assertEqual(ServiceOffering.objects.count(), 1)
