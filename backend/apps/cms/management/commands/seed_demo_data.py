import hashlib
import json
import secrets
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.catalog.models import ServiceOffering
from apps.cms.models import WebsiteAdvertisement
from apps.customers.models import CustomerProfile
from apps.recruitment.models import RecruitmentRequest, RecruitmentUpdate
from apps.rentals.models import RentalRequest, RentalRequestUpdate
from apps.support.models import StaffTicket, StaffTicketEvent, StaffTicketMessage
from apps.workforce.models import WorkerProfile, WorkerSkill


DEMO_NAMESPACE = uuid.UUID("2f3be18c-1f4f-4c7d-bbc5-1a9936940c69")


def deterministic_id(kind: str, key: str) -> uuid.UUID:
    return uuid.uuid5(DEMO_NAMESPACE, f"{kind}:{key}")


def fingerprint(value: dict) -> str:
    serialized = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


class Command(BaseCommand):
    help = "Create idempotent, synthetic showcase records in an explicitly confirmed development database."

    def add_arguments(self, parser):
        parser.add_argument(
            "--confirm-development-only",
            action="store_true",
            help="Confirm that APP_ENV=development and DJANGO_DEBUG=true are intentional for this database.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not options["confirm_development_only"] or settings.APP_ENV != "development" or not settings.DEBUG:
            raise CommandError(
                "Refusing to seed. Require --confirm-development-only, APP_ENV=development, and DJANGO_DEBUG=true."
            )

        User = get_user_model()
        owner = User.objects.filter(is_active=True, is_superuser=True).first()
        if owner is None:
            raise CommandError("An existing active owner account is required; this command never creates an owner.")

        credentials = []
        customer_users = self._ensure_customers(User, credentials)
        staff_users = self._ensure_staff(User, credentials)
        recruitment_service, rental_service = self._ensure_services()
        skills = self._ensure_skills()
        workers = self._ensure_workers(recruitment_service, rental_service, skills)
        advertisements = self._ensure_advertisements()
        recruitment_count, rental_count = self._ensure_requests(
            customer_users,
            staff_users[0],
            recruitment_service,
            rental_service,
            workers,
        )
        ticket_count = self._ensure_staff_tickets(staff_users)

        self.stdout.write(self.style.SUCCESS("Synthetic development showcase data is ready."))
        self.stdout.write(
            f"Customers: {len(customer_users)} · staff accounts: {len(staff_users)} · workers: {len(workers)} · "
            f"services: 2 · advertisements: {len(advertisements)} · recruitment requests: {recruitment_count} · "
            f"rental requests: {rental_count} · internal tickets: {ticket_count}"
        )
        if credentials:
            self.stdout.write(self.style.WARNING("New development-only login credentials (shown once):"))
            for email, password in credentials:
                self.stdout.write(f"{email}  {password}")
        else:
            self.stdout.write("Existing demo account passwords were not reset or displayed.")

    def _ensure_user(self, User, email, full_name, *, staff, password=None):
        parts = full_name.split(maxsplit=1)
        user, created = User.objects.get_or_create(
            username=email,
            defaults={
                "email": email,
                "first_name": parts[0],
                "last_name": parts[1] if len(parts) > 1 else "",
                "is_active": True,
                "is_staff": staff,
                "is_superuser": False,
            },
        )
        if created:
            if password is None:
                user.set_unusable_password()
            else:
                user.set_password(password)
            user.save(update_fields=("password",))
        elif user.is_staff != staff or user.is_superuser:
            raise CommandError(f"The existing {email} account has a different role; no account was changed.")
        return user, created

    def _ensure_customers(self, User, credentials):
        profiles = []
        seed_customers = [
            ("demo.customer@example.test", "خالد العتيبي", "DEMO-CUSTOMER-0001", True),
            ("demo.customer.02@example.test", "نورة الشمري", "DEMO-CUSTOMER-0002", False),
            ("demo.customer.03@example.test", "سالم الحربي", "DEMO-CUSTOMER-0003", False),
            ("demo.customer.04@example.test", "ريم القحطاني", "DEMO-CUSTOMER-0004", False),
            ("demo.customer.05@example.test", "فهد الدوسري", "DEMO-CUSTOMER-0005", False),
        ]
        for email, full_name, phone, can_login in seed_customers:
            password = secrets.token_urlsafe(24) if can_login else None
            user, created = self._ensure_user(User, email, full_name, staff=False, password=password)
            profile, _ = CustomerProfile.objects.get_or_create(
                user=user,
                defaults={"full_name": full_name, "phone": phone},
            )
            profiles.append((user, profile))
            if created and password:
                credentials.append((email, password))
        return profiles

    def _ensure_staff(self, User, credentials):
        staff_specs = [
            (
                "demo.operations@example.test",
                "مريم التشغيل",
                (
                    "catalog.view_serviceoffering",
                    "catalog.add_serviceoffering",
                    "catalog.change_serviceoffering",
                    "customers.view_customerprofile",
                    "recruitment.view_recruitmentrequest",
                    "recruitment.add_recruitmentrequest",
                    "recruitment.change_recruitmentrequest",
                    "rentals.view_rentalrequest",
                    "rentals.add_rentalrequest",
                    "rentals.change_rentalrequest",
                    "workforce.view_workerprofile",
                    "workforce.add_workerprofile",
                    "workforce.change_workerprofile",
                ),
            ),
            (
                "demo.content@example.test",
                "لينا المحتوى",
                (
                    "cms.view_websiteadvertisement",
                    "cms.add_websiteadvertisement",
                    "cms.change_websiteadvertisement",
                ),
            ),
        ]
        users = []
        for email, full_name, codes in staff_specs:
            password = secrets.token_urlsafe(24)
            user, created = self._ensure_user(User, email, full_name, staff=True, password=password)
            if created:
                by_code = {
                    f"{permission.content_type.app_label}.{permission.codename}": permission
                    for permission in Permission.objects.select_related("content_type").filter(
                        content_type__app_label__in={code.split(".", 1)[0] for code in codes}
                    )
                }
                missing = set(codes) - by_code.keys()
                if missing:
                    raise CommandError(f"Required development permissions are unavailable: {', '.join(sorted(missing))}")
                user.user_permissions.set([by_code[code] for code in codes])
                credentials.append((email, password))
            users.append(user)
        return users

    def _ensure_services(self):
        recruitment, _ = ServiceOffering.objects.get_or_create(
            slug="demo-home-recruitment",
            defaults={
                "name": "استقدام عاملة منزلية",
                "summary": "قدّمي طلبك وشاركي احتياج الأسرة ليتم مراجعته من الشركة.",
                "description": "يتيح هذا المسار إرسال طلب استقدام إلى الشركة للمراجعة. تُستكمل المدة والتكلفة والإجراءات بعد مراجعة الشركة وفق سياساتها المعتمدة.",
                "kind": ServiceOffering.Kind.RECRUITMENT,
                "image_url": "/demo-assets/services-hero.jpg",
                "is_published": True,
                "display_order": 1,
            },
        )
        rental, _ = ServiceOffering.objects.get_or_create(
            slug="demo-home-rental",
            defaults={
                "name": "طلب تأجير عاملة منزلية",
                "summary": "حددي الفترة المطلوبة لإرسالها للشركة ومراجعة الإمكانية.",
                "description": "يرسل هذا النموذج طلب فترة إلى الشركة للمراجعة فقط. لا يثبت توافر عاملة ولا ينشئ حجزًا أو عقدًا أو دفعة.",
                "kind": ServiceOffering.Kind.RENTAL,
                "image_url": "/demo-assets/service-scenes.jpg",
                "is_published": True,
                "display_order": 2,
            },
        )
        return recruitment, rental

    def _ensure_staff_tickets(self, staff_users):
        requester, assignee = staff_users
        ticket_key = deterministic_id("staff-ticket-idempotency", "demo-advertisement-review")
        ticket, created = StaffTicket.objects.get_or_create(
            requester=requester,
            idempotency_key=ticket_key,
            defaults={
                "id": deterministic_id("staff-ticket", "demo-advertisement-review"),
                "assignee": assignee,
                "category": StaffTicket.Category.INFORMATION,
                "subject": "مراجعة محتوى إعلان تجريبي",
                "status": StaffTicket.Status.OPEN,
                "request_fingerprint": fingerprint({
                    "scenario": "synthetic-ad-review",
                    "assignee": assignee.pk,
                    "subject": "مراجعة محتوى إعلان تجريبي",
                }),
            },
        )
        if created:
            StaffTicketEvent.objects.create(ticket=ticket, actor=requester, kind=StaffTicketEvent.Kind.CREATED)
        messages = (
            (requester, deterministic_id("staff-ticket-message-key", "demo-ad-review-question"),
             "هل يمكنك مراجعة نص الإعلان التجريبي قبل عرضه في الموقع المحلي؟ لا يتضمن هذا الطلب بيانات حقيقية."),
            (assignee, deterministic_id("staff-ticket-message-key", "demo-ad-review-answer"),
             "راجعت النص التجريبي، ويمكن عرضه في بيئة الاختبار بعد اعتماد المالك."),
        )
        for author, key, body in messages:
            StaffTicketMessage.objects.get_or_create(
                ticket=ticket,
                author=author,
                idempotency_key=key,
                defaults={
                    "id": deterministic_id("staff-ticket-message", str(key)),
                    "body": body,
                    "request_fingerprint": fingerprint({"body": body}),
                },
            )
        return StaffTicket.objects.filter(requester=requester, idempotency_key=ticket_key).count()

    def _ensure_skills(self):
        names = ("تنظيف المنزل", "غسيل وكي الملابس", "إعداد وجبات بسيطة", "رعاية الأطفال", "تنظيم المنزل", "رعاية كبار السن")
        return {name: WorkerSkill.objects.get_or_create(name=name)[0] for name in names}

    def _ensure_workers(self, recruitment, rental, skills):
        profiles = [
            ("amara-ley", "Amara Ley", "Philippines", "رعاية الأطفال", 5, ("تنظيف المنزل", "غسيل وكي الملابس", "رعاية الأطفال")),
            ("ruth-nyambura", "Ruth Nyambura", "Kenya", "مساعدة منزلية", 6, ("تنظيف المنزل", "إعداد وجبات بسيطة", "تنظيم المنزل")),
            ("amina-bekele", "Amina Bekele", "Ethiopia", "رعاية كبار السن", 4, ("تنظيف المنزل", "غسيل وكي الملابس", "رعاية كبار السن")),
            ("sari-wijaya", "Sari Wijaya", "Indonesia", "إعداد وجبات", 7, ("إعداد وجبات بسيطة", "تنظيم المنزل", "رعاية الأطفال")),
            ("lina-santos", "Lina Santos", "Philippines", "تنظيف المنزل", 3, ("تنظيف المنزل", "رعاية الأطفال", "غسيل وكي الملابس")),
            ("grace-otieno", "Grace Otieno", "Kenya", "مساعدة منزلية", 5, ("تنظيف المنزل", "إعداد وجبات بسيطة")),
            ("mariam-tadesse", "Mariam Tadesse", "Ethiopia", "رعاية كبار السن", 8, ("تنظيم المنزل", "رعاية كبار السن", "تنظيف المنزل")),
            ("jane-namukasa", "Jane Namukasa", "Uganda", "تنظيف المنزل", 4, ("غسيل وكي الملابس", "تنظيف المنزل", "إعداد وجبات بسيطة")),
            ("nina-dela-cruz", "Nina Dela Cruz", "Philippines", "رعاية الأطفال", 2, ("رعاية الأطفال", "تنظيف المنزل")),
            ("faith-wanjiku", "Faith Wanjiku", "Kenya", "تنظيم المنزل", 9, ("تنظيم المنزل", "إعداد وجبات بسيطة", "رعاية كبار السن")),
            ("ella-pratama", "Ella Pratama", "Indonesia", "غسيل وكي الملابس", 6, ("غسيل وكي الملابس", "تنظيف المنزل", "رعاية الأطفال")),
            ("selamawit-hailu", "Selamawit Hailu", "Ethiopia", "مساعدة منزلية", 3, ("إعداد وجبات بسيطة", "تنظيف المنزل", "تنظيم المنزل")),
        ]
        workers = []
        legacy_biography = "ملف عرض اصطناعي لا يمثل شخصًا حقيقيًا. يلزم التحقق التشغيلي من الهوية والجاهزية والتوفر قبل أي قرار."
        base_rates = {"hourly": 40, "daily": 180, "weekly": 980, "monthly": 3200, "yearly": 36000}
        rate_steps = {"hourly": 2, "daily": 20, "weekly": 70, "monthly": 125, "yearly": 1000}
        period_options = (
            ("hourly", "daily", "weekly"),
            ("daily", "weekly", "monthly"),
            ("monthly", "yearly"),
            ("hourly", "daily"),
            ("monthly",),
            ("daily", "weekly", "monthly"),
            ("monthly", "yearly"),
            ("hourly", "weekly"),
            ("daily", "monthly", "yearly"),
            ("monthly",),
            ("hourly", "daily", "weekly"),
            ("daily", "monthly", "yearly"),
        )
        for index, (reference, name, nationality, occupation, years, skill_names) in enumerate(profiles, start=1):
            worker, created = WorkerProfile.objects.get_or_create(
                public_reference=f"demo-{reference}",
                defaults={
                    "public_name": name,
                    "nationality": nationality,
                    "occupation": occupation,
                    "languages": ["English"],
                    "experience_years": years,
                    "biography": self._demo_biography(occupation, years, skill_names),
                    "portrait_url": f"/demo-assets/workers/worker-{index:02d}.jpg",
                    "rental_period_units": list(period_options[index - 1]),
                    "is_published": True,
                },
            )
            changed_fields = []
            if not created and not worker.occupation:
                worker.occupation = occupation
                changed_fields.append("occupation")
            if worker.biography == legacy_biography:
                worker.biography = self._demo_biography(occupation, years, skill_names)
                changed_fields.append("biography")
            permitted_units = {value for value, _label in WorkerProfile.RentalPeriodUnit.choices}
            safe_units = [unit for unit in worker.rental_period_units if isinstance(unit, str) and unit in permitted_units]
            if not safe_units:
                safe_units = list(period_options[index - 1])
            if safe_units != worker.rental_period_units:
                worker.rental_period_units = safe_units
                changed_fields.append("rental_period_units")
            if not worker.rental_rates:
                offset = index % 5
                worker.rental_rates = {
                    str(rental.id): {
                        unit: f"{base_rates[unit] + (rate_steps[unit] * offset)}.00"
                        for unit in safe_units
                    }
                }
                changed_fields.append("rental_rates")
            if changed_fields:
                worker.save(update_fields=(*changed_fields, "updated_at"))
            if worker.services.count() == 0:
                worker.services.add(recruitment, rental)
            if worker.skills.count() == 0:
                worker.skills.add(*(skills[name] for name in skill_names))
            workers.append(worker)
        return workers

    @staticmethod
    def _demo_biography(occupation, years, skill_names):
        skills = "، ".join(skill_names[:3])
        return f"ملف تعريفي تجريبي بخبرة {years} سنوات في {occupation}، ومهارات تشمل {skills}."

    def _ensure_advertisements(self):
        specs = [
            {
                "id": deterministic_id("advertisement", "services-intro"),
                "title": "خدمات منزلية بخيارات واضحة",
                "body": "استعرضي الخدمات المتاحة وقدّمي طلبًا لمراجعته من الشركة.",
                "content_type": WebsiteAdvertisement.ContentType.MIXED,
                "image_url": "/demo-assets/services-hero.jpg",
                "call_to_action_label": "استعراض الخدمات",
                "target_url": "/services",
                "display_order": 1,
            },
            {
                "id": deterministic_id("advertisement", "service-visual"),
                "title": "",
                "body": "",
                "content_type": WebsiteAdvertisement.ContentType.IMAGE,
                "image_url": "/demo-assets/campaign-banner-wide.png",
                "call_to_action_label": "",
                "target_url": "",
                "display_order": 2,
            },
            {
                "id": deterministic_id("advertisement", "request-steps"),
                "title": "ابدئي طلبك بخطوات واضحة",
                "body": "اختاري الخدمة، أرسلي التفاصيل، وتابعي رد الشركة من حسابك.",
                "content_type": WebsiteAdvertisement.ContentType.MIXED,
                "image_url": "/demo-assets/hero-interior.jpg",
                "call_to_action_label": "بدء طلب",
                "target_url": "/book",
                "display_order": 3,
            },
        ]
        results = []
        for item in specs:
            values = {**item, "channel": WebsiteAdvertisement.Channel.WEB, "is_published": True, "is_enabled": True}
            advertisement, _ = WebsiteAdvertisement.objects.get_or_create(id=item["id"], defaults=values)
            results.append(advertisement)
        return results

    def _ensure_requests(self, customers, staff, recruitment, rental, workers):
        total_recruitment = 0
        total_rental = 0
        now = timezone.now().replace(second=0, microsecond=0)
        recruitment_specs = [
            (0, RecruitmentRequest.Status.UNDER_REVIEW, "Philippines", "طلب عرض توضيحي قيد مراجعة الشركة."),
            (1, RecruitmentRequest.Status.SUBMITTED, "Kenya", "تم إرسال طلب العرض التوضيحي للمراجعة."),
            (2, RecruitmentRequest.Status.UNDER_REVIEW, "Ethiopia", "طلب العرض التوضيحي ينتظر استكمال المراجعة."),
            (3, RecruitmentRequest.Status.CLOSED, "Indonesia", "أُغلق الطلب التجريبي بعد مراجعته."),
        ]
        for index, (customer_index, status, nationality, note) in enumerate(recruitment_specs, start=1):
            user, customer = customers[customer_index]
            payload = {"customer": customer.pk, "service": str(recruitment.pk), "nationality": nationality, "note": note}
            key = deterministic_id("recruitment-request", str(index))
            request, created = RecruitmentRequest.objects.get_or_create(
                created_by=user,
                idempotency_key=key,
                defaults={
                    "customer": customer,
                    "service": recruitment,
                    "nationality_preference": nationality,
                    "customer_note": note,
                    "status": status,
                    "request_fingerprint": fingerprint(payload),
                },
            )
            if created and status == RecruitmentRequest.Status.UNDER_REVIEW:
                self._ensure_request_update(RecruitmentUpdate, request, staff, status, "استلمت الشركة الطلب، وهو قيد المراجعة.", "recruitment-update")
            total_recruitment += 1

        durations = (1, 7, 30, 180, 730)
        rental_specs = [
            (index % len(customers), duration, status)
            for index, (duration, status) in enumerate(
                (
                    (durations[0], RentalRequest.Status.SUBMITTED),
                    (durations[1], RentalRequest.Status.UNDER_REVIEW),
                    (durations[2], RentalRequest.Status.UNDER_REVIEW),
                    (durations[3], RentalRequest.Status.SUBMITTED),
                    (durations[4], RentalRequest.Status.CLOSED),
                )
            )
        ]
        for index, (customer_index, duration_days, status) in enumerate(rental_specs, start=1):
            user, customer = customers[customer_index]
            starts_at = now + timedelta(days=14 + index)
            ends_at = starts_at + timedelta(days=duration_days)
            note = "طلب فترة تجريبية للمراجعة فقط؛ لا يثبت التوفر أو الحجز."
            payload = {"customer": customer.pk, "service": str(rental.pk), "starts_at": starts_at.isoformat(), "ends_at": ends_at.isoformat()}
            key = deterministic_id("rental-request", str(index))
            request, created = RentalRequest.objects.get_or_create(
                created_by=user,
                idempotency_key=key,
                defaults={
                    "customer": customer,
                    "service": rental,
                    "requested_worker": None,
                    "starts_at": starts_at,
                    "ends_at": ends_at,
                    "customer_note": note,
                    "status": status,
                    "request_fingerprint": fingerprint(payload),
                },
            )
            if created and status == RentalRequest.Status.UNDER_REVIEW:
                self._ensure_request_update(RentalRequestUpdate, request, staff, status, "استلمت الشركة طلب الفترة للمراجعة؛ لا يمثل تأكيدًا أو تخصيصًا.", "rental-update")
            total_rental += 1
        return total_recruitment, total_rental

    @staticmethod
    def _ensure_request_update(Update, request, actor, status, message, prefix):
        key = deterministic_id(prefix, str(request.pk))
        payload = {"request": str(request.pk), "status_after": status, "message": message}
        Update.objects.get_or_create(
            request=request,
            idempotency_key=key,
            defaults={
                "created_by": actor,
                "status_after": status,
                "message": message,
                "customer_visible": True,
                "request_fingerprint": fingerprint(payload),
            },
        )
