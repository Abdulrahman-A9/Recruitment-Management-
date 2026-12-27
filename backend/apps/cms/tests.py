from django.contrib.auth import get_user_model
from django.test import TestCase

from apps.cms.models import CompanyBranding


class CompanyBrandingApiTests(TestCase):
    url = "/api/v1/cms/branding"
    owner_url = "/api/v1/cms/owner/branding"

    def setUp(self):
        self.owner = get_user_model().objects.create_superuser(
            username="branding-owner@example.invalid",
            email="branding-owner@example.invalid",
            password="A9-Private-Owner-Test-Password-489!",
        )
        self.staff = get_user_model().objects.create_user(
            username="branding-staff@example.invalid",
            email="branding-staff@example.invalid",
            password="A9-Private-Staff-Test-Password-489!",
            is_staff=True,
        )

    def test_public_branding_contains_only_public_company_settings(self):
        response = self.client.get(self.url, HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["company_name"], "شركة الاستقدام")
        self.assertEqual(response.json()["brand_mark"], "AN")
        self.assertEqual(response.json()["colors"]["primary"], "#704A32")
        self.assertNotIn("updated_by", response.json())

    def test_staff_cannot_read_or_change_owner_branding(self):
        self.client.force_login(self.staff)
        denied_read = self.client.get(self.owner_url, HTTP_HOST="localhost")
        denied_write = self.client.patch(
            self.owner_url,
            data={"company_name": "Changed by staff"},
            content_type="application/json",
            HTTP_HOST="localhost",
        )

        self.assertEqual(denied_read.status_code, 403)
        self.assertEqual(denied_write.status_code, 403)
        self.assertEqual(CompanyBranding.objects.get(pk="company").company_name, "شركة الاستقدام")

    def test_owner_can_persist_identity_and_allowlisted_colors(self):
        self.client.force_login(self.owner)
        response = self.client.patch(
            self.owner_url,
            data={
                "company_name": "شركة اختبار الاستقدام",
                "brand_mark": "AT",
                "colors": {"primary": "#315A78", "sidebar_background": "#162B3B"},
            },
            content_type="application/json",
            HTTP_HOST="localhost",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["company_name"], "شركة اختبار الاستقدام")
        self.assertEqual(response.json()["colors"]["primary"], "#315A78")
        branding = CompanyBranding.objects.get(pk="company")
        self.assertEqual(branding.updated_by_id, self.owner.pk)
        self.assertEqual(branding.sidebar_background, "#162B3B")
        self.assertEqual(branding.page_background, "#F6F2ED")
        public_response = self.client.get(self.url, HTTP_HOST="localhost")
        self.assertEqual(public_response.json()["company_name"], "شركة اختبار الاستقدام")

    def test_owner_cannot_store_arbitrary_css_or_unknown_color_tokens(self):
        self.client.force_login(self.owner)
        unsafe = self.client.patch(
            self.owner_url,
            data={"colors": {"primary": "url(javascript:alert(1))"}},
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        unknown = self.client.patch(
            self.owner_url,
            data={"colors": {"custom_css": "#000000"}},
            content_type="application/json",
            HTTP_HOST="localhost",
        )

        self.assertEqual(unsafe.status_code, 400)
        self.assertEqual(unknown.status_code, 400)
        self.assertEqual(CompanyBranding.objects.get(pk="company").primary_color, "#704A32")
