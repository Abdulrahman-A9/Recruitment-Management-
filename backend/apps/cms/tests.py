from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from django.utils import timezone
from datetime import timedelta

from apps.cms.models import CompanyBranding, WebsiteAdvertisement, WebsiteInformation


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
        self.branding, _ = CompanyBranding.objects.get_or_create(singleton_key="company")

    def test_public_branding_contains_only_public_company_settings(self):
        response = self.client.get(self.url, HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["company_name"], "شركة الاستقدام")
        self.assertEqual(response.json()["brand_mark"], "AN")
        self.assertEqual(response.json()["website_colors"]["primary"], "#704A32")
        self.assertEqual(response.json()["website_colors"]["footer_background"], "#35251C")
        self.assertNotIn("colors", response.json())
        self.assertNotIn("updated_by", response.json())

    def test_dashboard_palette_is_available_only_to_authenticated_staff(self):
        self.client.force_login(self.staff)
        response = self.client.get("/api/v1/cms/dashboard-branding", HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["colors"]["sidebar_background"], "#3B291E")
        self.assertNotIn("website_colors", response.json())
        self.client.logout()
        denied = self.client.get("/api/v1/cms/dashboard-branding", HTTP_HOST="localhost")
        self.assertNotEqual(denied.status_code, 200)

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
                "website_colors": {"primary": "#276B5B", "footer_background": "#173E35"},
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
        self.assertEqual(public_response.json()["website_colors"]["primary"], "#276B5B")
        self.assertNotIn("colors", public_response.json())
        dashboard_response = self.client.get("/api/v1/cms/dashboard-branding", HTTP_HOST="localhost")
        self.assertEqual(dashboard_response.json()["colors"]["primary"], "#315A78")
        self.assertNotIn("website_colors", dashboard_response.json())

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
        unknown_website = self.client.patch(
            self.owner_url,
            data={"website_colors": {"custom_css": "#000000"}},
            content_type="application/json",
            HTTP_HOST="localhost",
        )

        self.assertEqual(unsafe.status_code, 400)
        self.assertEqual(unknown.status_code, 400)
        self.assertEqual(unknown_website.status_code, 400)
        self.assertEqual(CompanyBranding.objects.get(pk="company").primary_color, "#704A32")


class WebsiteAdvertisementApiTests(TestCase):
    public_url = "/api/v1/cms/advertisements"
    staff_url = "/api/v1/cms/staff/advertisements"

    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_superuser(
            username="advertisement-owner@example.invalid",
            email="advertisement-owner@example.invalid",
            password="A9-Private-Owner-Test-Password-753!",
        )
        self.staff = User.objects.create_user(
            username="advertisement-staff@example.invalid",
            email="advertisement-staff@example.invalid",
            password="A9-Private-Staff-Test-Password-753!",
            is_staff=True,
        )
        self.writer = User.objects.create_user(
            username="advertisement-writer@example.invalid",
            email="advertisement-writer@example.invalid",
            password="A9-Private-Writer-Test-Password-753!",
            is_staff=True,
        )
        self.writer.user_permissions.set(
            Permission.objects.filter(
                content_type__app_label="cms",
                codename__in=("view_websiteadvertisement", "add_websiteadvertisement", "change_websiteadvertisement"),
            )
        )

    @staticmethod
    def payload(**overrides):
        value = {
            "title": "خدمة منزلية",
            "body": "راجعي الخدمات المنشورة وقدمي طلبًا للمراجعة.",
            "content_type": "mixed",
            "image_url": "/demo-assets/services-hero.jpg",
            "channel": "web",
            "call_to_action_label": "استعراض الخدمات",
            "target_url": "/services",
            "is_published": True,
            "is_enabled": True,
            "display_order": 1,
            "starts_at": None,
            "ends_at": None,
        }
        return {**value, **overrides}

    def create_advertisement(self, **overrides):
        values = {
            "title": "خدمة منزلية",
            "body": "راجعي الخدمات المنشورة.",
            "content_type": WebsiteAdvertisement.ContentType.MIXED,
            "image_url": "/demo-assets/services-hero.jpg",
            "channel": WebsiteAdvertisement.Channel.WEB,
            "is_published": True,
            "is_enabled": True,
        }
        values.update(overrides)
        return WebsiteAdvertisement.objects.create(**values)

    def test_public_projection_filters_channel_publication_enablement_and_schedule(self):
        now = timezone.now()
        visible = self.create_advertisement(display_order=2)
        both_channel = self.create_advertisement(
            title="قناة الويب والتوسع",
            display_order=1,
            channel=WebsiteAdvertisement.Channel.BOTH,
        )
        self.create_advertisement(title="مسودة", is_published=False)
        self.create_advertisement(title="متوقف", is_enabled=False)
        self.create_advertisement(title="مستقبلي", starts_at=now + timedelta(days=1))
        self.create_advertisement(title="منتهي", ends_at=now - timedelta(seconds=1))
        self.create_advertisement(title="قناة مستقبلية", channel=WebsiteAdvertisement.Channel.MOBILE)

        response = self.client.get(self.public_url, HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["id"] for item in response.json()], [str(visible.pk)])
        self.assertNotIn("is_published", response.json()[0])
        self.assertNotIn("channel", response.json()[0])

    def test_staff_permissions_and_owner_access_are_enforced_at_api(self):
        self.client.force_login(self.staff)
        self.assertEqual(self.client.get(self.staff_url, HTTP_HOST="localhost").status_code, 403)
        self.assertEqual(
            self.client.post(self.staff_url, data=self.payload(), content_type="application/json", HTTP_HOST="localhost").status_code,
            403,
        )

        self.client.force_login(self.writer)
        created = self.client.post(self.staff_url, data=self.payload(), content_type="application/json", HTTP_HOST="localhost")
        self.assertEqual(created.status_code, 201)
        self.assertEqual(self.client.get(self.staff_url, HTTP_HOST="localhost").status_code, 200)
        updated = self.client.patch(
            f"{self.staff_url}/{created.json()['id']}",
            data={"body": "نص محدث"},
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        self.assertEqual(updated.status_code, 200)

        self.client.force_login(self.owner)
        self.assertEqual(self.client.get(self.staff_url, HTTP_HOST="localhost").status_code, 200)

    def test_unsafe_links_invalid_content_and_bad_schedule_are_rejected(self):
        self.client.force_login(self.owner)
        bad_payloads = (
            self.payload(image_url="javascript:alert(1)"),
            self.payload(target_url="//external.example"),
            self.payload(target_url="http://external.example"),
            self.payload(starts_at="2027-03-02T10:00:00Z", ends_at="2027-03-01T10:00:00Z"),
            self.payload(content_type="image", title="عنوان", body="نص"),
            self.payload(channel="both"),
            self.payload(channel="mobile"),
        )
        for payload in bad_payloads:
            response = self.client.post(self.staff_url, data=payload, content_type="application/json", HTTP_HOST="localhost")
            self.assertEqual(response.status_code, 400, response.content)
        self.assertEqual(WebsiteAdvertisement.objects.count(), 0)


class WebsiteInformationApiTests(TestCase):
    owner_url = "/api/v1/cms/owner/information"

    def setUp(self):
        User = get_user_model()
        self.owner = User.objects.create_superuser(
            username="website-information-owner@example.invalid",
            email="website-information-owner@example.invalid",
            password="A9-Private-Owner-Test-Password-901!",
        )
        self.employee = User.objects.create_user(
            username="website-information-staff@example.invalid",
            email="website-information-staff@example.invalid",
            password="A9-Private-Staff-Test-Password-901!",
            is_staff=True,
        )

    def test_public_endpoint_hides_unpublished_sections_and_returns_only_published_scope(self):
        WebsiteInformation.objects.create(
            about_body="Approved synthetic company overview.",
            about_published=True,
            terms_body="Draft terms must remain private.",
            terms_published=False,
        )
        about = self.client.get("/api/v1/cms/information/about", HTTP_HOST="localhost")
        terms = self.client.get("/api/v1/cms/information/terms", HTTP_HOST="localhost")

        self.assertEqual(about.status_code, 200)
        self.assertEqual(about.json(), {"section": "about", "title": "عن الشركة", "body": "Approved synthetic company overview."})
        self.assertIn("no-store", about.headers.get("Cache-Control", ""))
        self.assertEqual(terms.status_code, 404)
        self.assertNotIn("Draft terms", terms.content.decode("utf-8"))

    def test_only_owner_can_read_or_publish_company_information(self):
        self.client.force_login(self.employee)
        denied_read = self.client.get(self.owner_url, HTTP_HOST="localhost")
        denied_write = self.client.patch(
            self.owner_url,
            data={"about_body": "Employee supplied text.", "about_published": True},
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        self.assertEqual(denied_read.status_code, 403)
        self.assertEqual(denied_write.status_code, 403)
        self.assertFalse(WebsiteInformation.objects.exists())

        self.client.force_login(self.owner)
        saved = self.client.patch(
            self.owner_url,
            data={"contact_phone": "+966 11 555 0100", "contact_email": "contact@example.test", "contact_published": True},
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        self.assertEqual(saved.status_code, 200, saved.content)
        self.assertIn("no-store", saved.headers.get("Cache-Control", ""))
        public = self.client.get("/api/v1/cms/information/contact", HTTP_HOST="localhost")
        self.assertEqual(public.status_code, 200)
        self.assertEqual(public.json()["contact_email"], "contact@example.test")
        self.assertNotIn("updated_by", public.json())

    def test_publication_requires_approved_content_and_faq_is_bounded_and_unique(self):
        self.client.force_login(self.owner)
        empty_publication = self.client.patch(
            self.owner_url,
            data={"terms_published": True},
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        duplicate_faq = self.client.patch(
            self.owner_url,
            data={
                "faq_entries": [
                    {"question": "Same question", "answer": "First answer"},
                    {"question": "same question", "answer": "Second answer"},
                ],
                "faq_published": True,
            },
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        too_many_faqs = self.client.patch(
            self.owner_url,
            data={"faq_entries": [{"question": f"Question {i}", "answer": "Synthetic answer"} for i in range(9)]},
            content_type="application/json",
            HTTP_HOST="localhost",
        )
        self.assertEqual(empty_publication.status_code, 400)
        self.assertEqual(duplicate_faq.status_code, 400)
        self.assertEqual(too_many_faqs.status_code, 400)
        self.assertFalse(WebsiteInformation.objects.filter(terms_published=True).exists())
