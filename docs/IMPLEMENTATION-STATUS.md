# Implementation Status

This log records only code and checks that exist. A passing check does not pass a phase gate; every phase still needs its documented acceptance evidence, architecture/security review, and documentation synchronization.

## Current state

| Phase | Status | Evidence and remaining gate |
|---|---|---|
| 01 Foundation | In progress | Python/Django/DRF modular monolith, PostgreSQL settings, health endpoints, migrations, OpenAPI and a Neon development branch exist. Phase review, deployment configuration, monitoring, and the complete foundation gate are not passed. |
| 02 Identity & access | In progress | Customer email/password sessions, CSRF protection, owner-managed staff accounts and specific Django permissions exist in backend-enabled mode. A synthetic development owner was provisioned and an owner login/logout smoke test was previously completed; a full owner-created employee journey still needs verification. MFA, recovery/email verification, private-data scope/retention, broader access review, and production controls remain open. |
| 03 Customers & workforce | In progress | Customer profiles, public service/worker projections and permission-gated management of public profiles exist. No protected worker identity records, assignments, custody, readiness, or operational availability engine exists. |
| 04 Recruitment & rentals | In progress | Customers can submit persistent review requests; staff can create requests for existing customers and publish append-only progress updates. Idempotency and interval integrity are implemented. Requests are not bookings or commitments. |
| 05 Contracts & operations | Not started | No contract, worker assignment, handover, physical return, verification-code or readiness lifecycle is implemented. |
| 06 Finance & payments | Not started | No price calculation, invoice, payment, refund, settlement, or provider integration is implemented. |
| 07 Customer website | In progress | Backend-enabled web routes connect registration/login, published services, period-scoped worker search, recruitment/rental requests and account tracking through a same-origin API rewrite. This update restores the public homepage and improves the connected catalog screens; the current main deployment still needs a post-push browser smoke test. Detail journeys beyond the implemented API subset remain absent. |
| 08 Management portal | In progress | Owner and employee routes remain separate, employee navigation follows assigned Django permissions, and owner-only account APIs reject employees. The owner now has a database-derived overview and card/list-based catalog, workforce, request and team screens; create/update forms open only after explicit actions. Reporting covers only implemented records. Contracts, payment operations, assignments, custody, readiness and full operations modules are absent. |
| 09 CMS & branding | In progress | Backend code stores the owner-controlled company name, text mark and twelve validated dashboard palette tokens in `company_branding`, and returns the shared theme to owner and employee portals. Service description, image URL, order and visibility are managed through the staff API. Full public-site branding, campaign, media storage and review workflow are absent. |
| 10 Quality assurance | In progress | The full 21-test backend suite, frontend typecheck, lint, prototype invariants, production build and mocked browser role/responsive checks passed. No full business acceptance suite, allocation/capacity race suite, independent security review, accessibility review or production UAT has passed. |
| 11 Production & delivery | Not started | A Render Free API service now runs against the Neon development branch. No production database or approved production data environment exists. Region, personal-data handling, backup/recovery, operations and release controls remain unapproved. |

## Implemented API subset

- `GET /api/v1/health/live` and `GET /api/v1/health/ready`.
- Public `GET /api/v1/catalog/services` and `/api/v1/catalog/services/{slug}`.
- `GET /api/v1/identity/csrf`, customer `POST /api/v1/identity/register` and `/login`, authenticated `POST /logout`, and `GET/PATCH /identity/me`.
- Owner-only staff account listing/creation, permission choices, permission replacement and account deactivation/reactivation under `/api/v1/staff/accounts`.
- Public `GET /api/v1/cms/branding` returns only company identity, the safe dashboard palette and update time; owner-only `GET/PATCH /api/v1/cms/owner/branding` reads and updates the singleton identity/palette record.
- `GET /api/v1/workforce/workers` requires `service_id`, `starts_at`, and `ends_at`; both timestamps must include an offset, and the interval must be valid and future. Its result is explicitly advisory and says `requires_operational_review`; it does not claim availability.
- Staff-only service and public worker-profile create/update/list endpoints under `/catalog/staff/services` and `/workforce/staff/workers`. Unpublishing preserves records. They do not operate assignment or readiness facts.
- Customer and staff create/list/detail/update APIs for recruitment and rental **requests**. Staff customer lookup requires `customers.view_customerprofile`; staff request actions require the relevant Django permission. Request updates can be internal or customer-visible.
- Request writes require UUID `Idempotency-Key` headers and store a canonical payload fingerprint. Rental requests enforce `ends_at > starts_at` in API validation and PostgreSQL.
- Owner-only `GET /api/v1/reporting/owner-dashboard` returns read-only aggregates and recent request summaries from the currently implemented catalog, workforce, customer, staff and request tables. It returns no financial or unimplemented operational lifecycle metrics and omits customer PII from recent activity.

The live UI is enabled at build time with `NEXT_PUBLIC_BACKEND_ENABLED=true` and `BACKEND_API_ORIGIN=<backend origin>`. With the flag false, the local prototype remains available. The browser is not given a database credential. A direct browser audit of `https://recruitment-management-six.vercel.app/` on 2026-12-28 found the local role-preview screen at `/login`; `/manager`, `/workspace` and `/manager/branding` fell through to the prototype's not-found page. That historical finding led to the current source correction: backend-enabled mode now routes the public and owner/staff workspaces through the connected app. The new commit must be checked against the actual Vercel deployment to confirm the build environment flag and rewrite. Production CSRF trusted origins and secure cookie behavior must still be verified against the Render/Vercel topology.

## Dashboard separation and branding slice

The owner-authorized portal work has been delivered in successive narrow slices:

1. **Authority boundary:** `/manager/*` is owner-only, `/workspace/*` is staff-only, and staff-account/permission and branding writes remain protected by backend owner checks. Staff receive only navigation entries allowed by assigned permissions. Existing manager controls create accounts, replace permission sets, suspend and reactivate employee accounts.
2. **Shared control-panel shell:** the manager and staff portals use a persistent header and responsive side navigation. The header shows authenticated identity and live Riyadh-local date/time. Page search routes only to a destination visible to that user.
3. **Branding controls:** the owner can change the company display name, short mark and twelve named dashboard colors. Validated values are saved through the backend and shared with employee sessions; staff can read the theme but cannot edit it. This does not cover full public-site CMS management.
4. **Earlier review and evidence:** backend API, browser, build, lint, type and prototype regression checks covered role boundaries and shared branding. The earlier browser check mocked API identities and did not verify the public Vercel deployment; that gap was found during the 2026-12-28 audit.
5. **Owner overview and record-first management:** added an owner-only read projection and dashboard with database-derived KPIs, daily request volume, status distributions, recent requests and links into management. Service, worker profile, request and employee pages now lead with records, counts, search/filter controls and explicit add/edit actions. The forms are in dialogs and remain closed until requested. No delete behavior, financial projections or missing lifecycle facts were invented.

This is a tested slice of Phases 08 and 09, not a completed management portal or CMS phase. The backend-mode browser journey uses synthetic identities and mocked HTTP responses for UI-only behavior; backend authorization and persistence have separate API evidence. The reporting endpoint was tested with synthetic records on SQLite because the available database role could not create a PostgreSQL test database. Those tests establish response fields and owner/staff access behavior only, not PostgreSQL locking, concurrency or production-scale performance. Vercel deployment verification remains a separate check.

## Neon development resource

- Project: `recruitment-management-dev` (`spring-sky-19698546`).
- Branch: `backend-development` (`br-flat-mode-bge4nhya`), PostgreSQL 17, AWS Frankfurt (`aws-eu-central-1`).
- Database: `neondb`. Django migrations were applied to this development branch. The restricted runtime role was verified as not a superuser and unable to create objects in `public`.
- Only synthetic test data was used. The dedicated `test_neondb_dashboard_verify_20261227` test database is retained by Django's `--keepdb`; an older `test_neondb` database was left untouched after a schema mismatch was detected. The project and Frankfurt region are not approved for production or real personal data.
- Render service `Recruitment-Management-` is deployed on the Free plan at `https://recruitment-management-y8d7.onrender.com`, using the `backend/` root, Python runtime, `main` branch, and existing Neon development branch. No new Render or Neon resources were created. Render is in Oregon and Neon is in Frankfurt; cross-region latency and usage quota remain relevant.

## Checks run

| Check | Result |
|---|---|
| `python manage.py check` | PASS — no issues |
| `python manage.py makemigrations --check --dry-run` | PASS — no uncommitted model changes |
| `python manage.py spectacular --validate --fail-on-warn --file NUL` | PASS — schema generated without warnings/errors |
| `python manage.py migrate --noinput` with the migration role | PASS — applied recruitment, workforce and rental migrations to the Neon development branch |
| `python manage.py test --keepdb apps.identity apps.catalog apps.customers apps.workforce apps.recruitment apps.rentals` | PASS — 17 tests on Neon PostgreSQL 17, including simultaneous requests with the same idempotency key; temporary test database removed afterwards |
| Full backend suite on an isolated Neon PostgreSQL test database | PASS — 21 tests, including four CMS API tests and the concurrent duplicate-request scenario; dedicated test database retained |
| Render Free first deploy from `main` | PASS — service deployed successfully after production settings and the restricted Neon runtime connection were configured |
| Live Render `GET /api/v1/health/live`, `/api/v1/health/ready`, and `/api/v1/catalog/services` | PASS — all returned HTTP 200; database readiness returned `ready`; catalog currently has zero published services |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS with two advisory `no-img-element` warnings for company-managed remote image URLs |
| `npm run test:invariants` | PASS — existing local-prototype acceptance scenarios |
| `npm run build` | PASS — Next.js production build |
| Owner reporting API test on isolated SQLite | PASS — 2 synthetic tests for database-derived counts, recent-summary privacy, owner access and staff/anonymous denial; not PostgreSQL concurrency evidence |
| Playwright local production build with backend mode enabled | PASS — synthetic API responses verified owner KPI/analytics, service/worker/request/team forms staying closed until clicked and closing on cancel, one account bootstrap across client navigation, no console/runtime errors, and no horizontal overflow at 1920/1440/390 px |
| Playwright with installed Microsoft Edge | PASS — manager/staff route separation, owner-only links, owner staff-account creation and permission grant, header identity/date, dashboard search, palette save, mobile drawer interaction, and no horizontal overflow at 375/768/1024/1440/1920 px; client API responses mocked with synthetic identities |
| Playwright against public Vercel deployment | PASS — confirmed `/login` is local role-preview UI and `/manager`, `/workspace`, `/manager/branding` are not backend-enabled routes; this is evidence that real backend login is not active in that deployment |
| Historical Vercel deployment for main commit `9e592e50033a070aee19a21ba953f260d5aeab8b` | FAIL — remote files were truncated during the first upload. Corrected by the subsequent full-blob commit below |
| Vercel deployment and production rewrite smoke for main commit `1e1c6d54bf107ad5def783a1d047085d7c6d823f` | PASS — Vercel status is successful; `/backend-api/health/live`, `/backend-api/health/ready`, and `/backend-api/catalog/services` reached Render and returned HTTP 200; database readiness was `ready` |
| Playwright against local production build after 2026-12-28 changes | PASS — employee-preview owner-route denial, owner-only navigation and branding editor, color application/persistence after reload, no console errors, edge-to-edge header/sidebar and no horizontal overflow at 390/768/1024/1440/1920 px |
| Local Playwright owner-to-employee theme handoff | PASS — owner saved `#123456`; employee preview loaded the same dashboard palette, did not expose the branding link, and was redirected from a direct owner-branding URL |
| Local Next rewrite smoke check with backend mode enabled | PASS — health/readiness and paginated catalog passed through the same-origin proxy; CSRF-protected customer registration and authenticated profile read passed; the synthetic account was removed afterwards |
| Isolated SQLite identity and CMS test run after the 2026-12-28 dashboard changes | PASS — 8 tests and Django system checks; this confirms basic API permission behavior only and is not PostgreSQL constraint, locking, or concurrency evidence |
| Current Neon identity/CMS test retry after the 2026-12-28 dashboard changes | BLOCKED — the default test setup could not create a database; retrying against the retained dedicated test database failed because the configured role lacked permission on `django_migrations`. No current Neon result is claimed by this retry |

The backend tests cover account access, owner permission boundaries, customer request isolation, sequential and concurrent request idempotency, staff request updates, rental interval validation, advisory availability, and permission-gated service/worker-profile changes. The initial full-suite attempt encountered a stale pre-existing `test_neondb` schema; the suite passed on a separate isolated test database, and the old database was left untouched. Tests do **not** prove concurrent allocation safety because no allocation/return/readiness model exists yet.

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
- The Render backend is live and Vercel's same-origin rewrite previously reached it. A synthetic development owner exists. The current main deployment still needs a smoke test after this source upload. The Neon development branch has no published services or worker profiles, so customer catalog cards remain empty until authorized staff add them.
- Render and Neon are both currently on Free plans. Free-tier quotas and availability limits apply; the Render connector does not expose current workspace build-minute usage or billing spend limits.
- The Neon development branch has schema/migrations and a synthetic owner account but no published service offerings or worker profiles. Customer service/worker catalogs therefore have honest empty states until the owner and authorized staff populate approved public records.
- Application throttling currently uses Django's configured cache; a multi-process production rate-limit store and account lockout/abuse policy have not been approved or implemented.
- No background processing, support messaging, document storage, contracts, payment, custody or assignment operations are live.

## Next authorized work

Continue only with an explicitly owner-authorized slice. Before calling Phase 01 complete, record the required architecture/security review and production/deployment boundary evidence. Do not mark full Phases 08–09 complete until all their own scope, acceptance criteria and unresolved decisions are resolved and verified. Do not deploy this development database as production.
