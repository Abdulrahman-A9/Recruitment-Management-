# Implementation Status

This log records only code and checks that exist. A passing check does not pass a phase gate; every phase still needs its documented acceptance evidence, architecture/security review, and documentation synchronization.

## Current state

| Phase | Status | Evidence and remaining gate |
|---|---|---|
| 01 Foundation | In progress | Python/Django/DRF modular monolith, PostgreSQL settings, health endpoints, migrations, OpenAPI and a Neon development branch exist. Phase review, deployment configuration, monitoring, and the complete foundation gate are not passed. |
| 02 Identity & access | In progress | Customer email/password sessions, CSRF protection, customer profile, owner-managed staff accounts and specific Django permissions exist. MFA, recovery/email verification, private-data scope/retention, broader access review, and production controls remain open. |
| 03 Customers & workforce | In progress | Customer profiles, public service/worker projections and permission-gated management of public profiles exist. No protected worker identity records, assignments, custody, readiness, or operational availability engine exists. |
| 04 Recruitment & rentals | In progress | Customers can submit persistent review requests; staff can create requests for existing customers and publish append-only progress updates. Idempotency and interval integrity are implemented. Requests are not bookings or commitments. |
| 05 Contracts & operations | Not started | No contract, worker assignment, handover, physical return, verification-code or readiness lifecycle is implemented. |
| 06 Finance & payments | Not started | No price calculation, invoice, payment, refund, settlement, or provider integration is implemented. |
| 07 Customer website | In progress | An opt-in backend mode connects customer registration/login, published services, period-scoped worker search, recruitment/rental requests and account tracking through a same-origin API rewrite. It has not been exercised against a deployed Render API. |
| 08 Management portal | In progress | Permission-filtered web pages manage public services and worker profiles, recruitment/rental requests and owner-created staff accounts. Full operational modules are absent. |
| 09 CMS & branding | In progress | Published service description, image URL, order and visibility can be managed. Full branding, campaign, media storage, and review workflow are absent. |
| 10 Quality assurance | In progress | Backend tests ran on Neon PostgreSQL; web checks and prototype invariants passed. A concurrent duplicate-request idempotency race passed. No full acceptance suite, allocation/capacity race suite, independent security review, accessibility review or production UAT has passed. |
| 11 Production & delivery | Not started | No Render backend or production database has been created. Region, personal-data handling, backup/recovery, operations and release controls remain unapproved. |

## Implemented API subset

- `GET /api/v1/health/live` and `GET /api/v1/health/ready`.
- Public `GET /api/v1/catalog/services` and `/api/v1/catalog/services/{slug}`.
- `GET /api/v1/identity/csrf`, customer `POST /api/v1/identity/register` and `/login`, authenticated `POST /logout`, and `GET/PATCH /identity/me`.
- Owner-only staff account listing/creation, permission choices, permission replacement and account deactivation/reactivation under `/api/v1/staff/accounts`.
- `GET /api/v1/workforce/workers` requires `service_id`, `starts_at`, and `ends_at`; both timestamps must include an offset, and the interval must be valid and future. Its result is explicitly advisory and says `requires_operational_review`; it does not claim availability.
- Staff-only service and public worker-profile create/update/list endpoints under `/catalog/staff/services` and `/workforce/staff/workers`. Unpublishing preserves records. They do not operate assignment or readiness facts.
- Customer and staff create/list/detail/update APIs for recruitment and rental **requests**. Staff customer lookup requires `customers.view_customerprofile`; staff request actions require the relevant Django permission. Request updates can be internal or customer-visible.
- Request writes require UUID `Idempotency-Key` headers and store a canonical payload fingerprint. Rental requests enforce `ends_at > starts_at` in API validation and PostgreSQL.

The live UI is enabled at build time with `NEXT_PUBLIC_BACKEND_ENABLED=true` and `BACKEND_API_ORIGIN=<backend origin>`. With the flag false, the existing local prototype remains available. The browser is not given a database credential. Production CSRF trusted origins, secure cookie behavior and the Next.js proxy path must be verified against the actual Render/Vercel topology before use.

## Neon development resource

- Project: `recruitment-management-dev` (`spring-sky-19698546`).
- Branch: `backend-development` (`br-flat-mode-bge4nhya`), PostgreSQL 17, AWS Frankfurt (`aws-eu-central-1`).
- Database: `neondb`. Django migrations were applied to this development branch. The restricted runtime role was verified as not a superuser and unable to create objects in `public`.
- Only synthetic test data was used. The temporary `test_neondb` database was removed after tests. The project and Frankfurt region are not approved for production or real personal data.
- No Render service exists. The owner will create and configure it.

## Checks run

| Check | Result |
|---|---|
| `python manage.py check` | PASS — no issues |
| `python manage.py makemigrations --check --dry-run` | PASS — no uncommitted model changes |
| `python manage.py spectacular --validate --fail-on-warn --file NUL` | PASS — schema generated without warnings/errors |
| `python manage.py migrate --noinput` with the migration role | PASS — applied recruitment, workforce and rental migrations to the Neon development branch |
| `python manage.py test --keepdb apps.identity apps.catalog apps.customers apps.workforce apps.recruitment apps.rentals` | PASS — 17 tests on Neon PostgreSQL 17, including simultaneous requests with the same idempotency key; temporary test database removed afterwards |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS with two advisory `no-img-element` warnings for company-managed remote image URLs |
| `npm run test:invariants` | PASS — existing local-prototype acceptance scenarios |
| `npm run build` | PASS — Next.js production build |
| Local Next rewrite smoke check with backend mode enabled | PASS — health/readiness and paginated catalog passed through the same-origin proxy; CSRF-protected customer registration and authenticated profile read passed; the synthetic account was removed afterwards |

The backend tests cover account access, owner permission boundaries, customer request isolation, sequential and concurrent request idempotency, staff request updates, rental interval validation, advisory availability, and permission-gated service/worker-profile changes. They do **not** prove concurrent allocation safety because no allocation/return/readiness model exists yet.

## Remaining decisions and risks

- **OPEN-01/05:** actual handover/return procedures, authorized physical verification, temporary holds and exceptions.
- **OPEN-02:** supported durations, pricing, buffers, restrictions, extension, replacement and cancellation policies.
- **OPEN-03:** recruitment milestones and candidate/document procedures.
- **OPEN-04/08:** government/contract/e-sign, payment authority/provider, tax, invoices, refunds and accounting definitions.
- **OPEN-06:** real import file, matching key and migration treatment.
- **OPEN-07:** MFA, account recovery/email verification provider, additional staff controls, sensitive fields, encryption/key management, audit retention and deletion/legal holds.
- **OPEN-09:** production region/data residency, PostgreSQL extensions, backup/recovery, availability and performance objectives.
- **OPEN-10:** notification channels and providers remain unresolved; only web-first/mobile-deferred release order is approved.
- Development is in Frankfurt. Do not add real customer or worker data until hosting and data-transfer decisions are approved.
- The web backend mode has not been deployed or browser-tested end to end against Render. The current frontend points to the API only when its build-time flag and server-side origin are configured.
- The Neon development branch currently has schema/migrations but no owner account, published service offerings or worker profiles. Customer screens remain empty until the owner creates the initial superuser and authorized staff populate the catalog and public profiles.
- Application throttling currently uses Django's configured cache; a multi-process production rate-limit store and account lockout/abuse policy have not been approved or implemented.
- No background processing, support messaging, document storage, contracts, payment, custody or assignment operations are live.

## Next authorized work

Continue the backend foundation and end-to-end request path within the owner's authorization. Before calling Phase 01 complete, record the required architecture/security review and production/deployment boundary evidence. Do not mark later phases complete until their open decisions and acceptance criteria are resolved and verified. Do not deploy this development database as production.
