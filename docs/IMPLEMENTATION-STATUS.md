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
| 07 Customer website | In progress | Backend-enabled web routes connect registration/login, published services, period-scoped worker search, recruitment/rental requests and account tracking through a same-origin API rewrite. The public shell now has a branded responsive header/footer and an independent website palette. Detail journeys beyond the implemented API subset remain absent. |
| 08 Management portal | In progress | Owner and employee routes remain separate, employee navigation and direct section access follow assigned Django view permissions, and owner-only account APIs reject employees. The owner has a database-derived overview and roster indicators; the staff home has permission-scoped service, worker, customer, request and advertisement counts, seven-day request activity and recent request links with customer PII omitted. Create/update forms open after explicit actions. Contracts, payment operations, assignments, custody, readiness and full operations modules are absent. |
| 09 CMS & branding | In progress | `company_branding` stores the owner-controlled company identity, twelve validated portal palette tokens and ten validated public website palette tokens. Public pages read only website colors; authenticated staff read only portal colors; only the owner can update either palette. Service descriptions, images, ordering and visibility remain managed through the staff API. Website advertisements support bounded image/text content, same-site or HTTPS links, web-only publication, ordering, enablement and date windows, with an owner/content-staff management page and homepage carousel. The development branch now has synthetic showcase records. Media upload, preview/review, revision history and mobile publication remain absent. |
| 10 Quality assurance | In progress | The complete 32-test backend suite passed on an isolated temporary Neon PostgreSQL test database, including permission boundaries and PostgreSQL concurrency coverage for request idempotency. Frontend typecheck, lint, prototype invariants and production build passed for this increment. No full business acceptance suite, allocation/capacity race suite, independent security review, accessibility review or production UAT has passed. |
| 11 Production & delivery | Not started | A Render Free API service now runs against the Neon development branch. No production database or approved production data environment exists. Region, personal-data handling, backup/recovery, operations and release controls remain unapproved. |

## Implemented API subset

- `GET /api/v1/health/live` and `GET /api/v1/health/ready`.
- Public `GET /api/v1/catalog/services` and `/api/v1/catalog/services/{slug}`.
- `GET /api/v1/identity/csrf`, customer `POST /api/v1/identity/register` and `/login`, authenticated `POST /logout`, and `GET/PATCH /identity/me`.
- Owner-only staff account listing/creation, permission choices, permission replacement and account deactivation/reactivation under `/api/v1/staff/accounts`.
- Public `GET /api/v1/cms/branding` returns company identity and the public website palette only. Authenticated staff use `GET /api/v1/cms/dashboard-branding` for the separate portal identity/palette. Owner-only `GET/PATCH /api/v1/cms/owner/branding` reads and updates the singleton company identity and both allowlisted palettes.
- Public `GET /api/v1/cms/advertisements` returns only current, published, enabled website ads. Owner or permission-scoped staff can list and create under `/api/v1/cms/staff/advertisements`, then patch existing records by UUID. Current writes reject future mobile/both channels, unsafe URLs, mismatched content, incomplete CTA pairs and invalid schedules; disabling is supported and hard deletion/upload/preview are not.
- `GET /api/v1/workforce/workers` requires `service_id`, `starts_at`, and `ends_at`; both timestamps must include an offset, and the interval must be valid and future. Its result is explicitly advisory and says `requires_operational_review`; it does not claim availability.
- Staff-only service and public worker-profile create/update/list endpoints under `/catalog/staff/services` and `/workforce/staff/workers`. Unpublishing preserves records. They do not operate assignment or readiness facts.
- Customer and staff create/list/detail/update APIs for recruitment and rental **requests**. Staff customer lookup requires `customers.view_customerprofile`; staff request actions require the relevant Django permission. Request updates can be internal or customer-visible.
- Request writes require UUID `Idempotency-Key` headers and store a canonical payload fingerprint. Rental requests enforce `ends_at > starts_at` in API validation and PostgreSQL.
- Owner-only `GET /api/v1/reporting/owner-dashboard` returns read-only aggregates and recent request summaries from the currently implemented catalog, workforce, customer, staff and request tables. It returns no financial or unimplemented operational lifecycle metrics and omits customer PII from recent activity.
- Employee-only `GET /api/v1/reporting/staff-dashboard` returns module metrics only for modules where the employee has the corresponding view permission, seven-day counts from allowed request modules, and recent allowed request summaries without customer PII. It is not available to owners, customers or anonymous sessions.

The live UI is enabled at build time with `NEXT_PUBLIC_BACKEND_ENABLED=true` and `BACKEND_API_ORIGIN=<backend origin>`. With the flag false, the local prototype remains available. The browser is not given a database credential. A direct browser audit of `https://recruitment-management-six.vercel.app/` on 2026-12-28 found the local role-preview screen at `/login`; `/manager`, `/workspace` and `/manager/branding` fell through to the prototype's not-found page. That historical finding led to the current source correction: backend-enabled mode now routes the public and owner/staff workspaces through the connected app. Vercel deployed the corrected UTF-8 CSS at commit `b210534e16f96d6b5af1b60f4a2dc5c4027945c7`; production route and responsive smoke checks passed. Production CSRF trusted origins and secure cookie behavior must still be verified against the Render/Vercel topology.

## Dashboard separation and branding slice

The owner-authorized portal work has been delivered in successive narrow slices:

1. **Authority boundary:** `/manager/*` is owner-only, `/workspace/*` is staff-only, and staff-account/permission and branding writes remain protected by backend owner checks. Staff receive only navigation entries allowed by assigned permissions. Existing manager controls create accounts, replace permission sets, suspend and reactivate employee accounts.
2. **Shared control-panel shell:** the manager and staff portals use a persistent header and responsive side navigation. The header shows authenticated identity and live Riyadh-local date/time. Page search routes only to a destination visible to that user.
3. **Branding controls:** the owner can change the company display name and short mark, then edit ten named public website colors separately from twelve named portal colors. Validated values persist through the backend; public routes consume only the website palette, while owner and employee portals consume the portal palette. Staff can read portal colors but cannot change either palette. This does not add public campaign, media or review management.
4. **Earlier review and evidence:** backend API, browser, build, lint, type and prototype regression checks covered role boundaries and shared branding. The earlier browser check mocked API identities and did not verify the public Vercel deployment; that gap was found during the 2026-12-28 audit.
5. **Owner overview and record-first management:** added an owner-only read projection and dashboard with database-derived KPIs, daily request volume, status distributions, recent requests and links into management. Service, worker profile, request and employee pages now lead with records, counts, search/filter controls and explicit add/edit actions. The forms are in dialogs and remain closed until requested. No delete behavior, financial projections or missing lifecycle facts were invented.

This is a tested slice of Phases 07–09, not completed management portal or CMS phases. The backend-mode browser journey uses synthetic identities and mocked HTTP responses for UI-only behavior; backend authorization and persistence have separate API evidence. The full current backend suite passed against the dedicated synthetic Neon PostgreSQL test database; SQLite remains useful for isolated API tests but is not used to claim PostgreSQL locking or concurrency behavior. Production-scale performance, allocation concurrency and Vercel deployment verification remain separate checks.

## Neon development resource

- Project: `recruitment-management-dev` (`spring-sky-19698546`).
- Branch: `backend-development` (`br-flat-mode-bge4nhya`), PostgreSQL 17, AWS Frankfurt (`aws-eu-central-1`).
- Database: `neondb`. Django migrations, including `cms.0003_websiteadvertisement`, were applied to this development branch. The restricted runtime role was verified as not a superuser and unable to create objects in `public`.
- The branch contains synthetic showcase data: five customer accounts, two staff accounts, twelve fictional worker profiles, two services, three website advertisements, four recruitment requests, five rental requests, and four request updates. Repeated seed runs left all record counts unchanged and did not reset passwords. Generated credentials are not stored in documentation or source. The project and Frankfurt region are not approved for production or real personal data.
- PostgreSQL concurrency and full-suite tests used the uniquely named temporary databases `test_neondb_codex_20261229` and `test_neondb_codex_full_20261229`; both were removed after the respective runs. The pre-existing `test_neondb` database was left untouched.
- Render service `Recruitment-Management-` is deployed on the Free plan at `https://recruitment-management-y8d7.onrender.com`, using the `backend/` root, Python runtime, `main` branch, and existing Neon development branch. No new Render or Neon resources were created. Render is in Oregon and Neon is in Frankfurt; cross-region latency and usage quota remain relevant.

## Checks run

| Check | Result |
|---|---|
| `python manage.py check` | PASS — no issues |
| `python manage.py makemigrations --check --dry-run` | PASS — no uncommitted model changes |
| `python manage.py spectacular --validate --fail-on-warn --file NUL` | PASS — current OpenAPI response serializers and enum names generate without warnings/errors |
| `python manage.py migrate --noinput` with the migration role | PASS — applied `cms.0003_websiteadvertisement` to the Neon development branch after the CMS, customer, request, workforce, rental and separate website-palette migrations |
| `python manage.py test --keepdb apps.identity apps.catalog apps.customers apps.workforce apps.recruitment apps.rentals` | PASS — 17 tests on Neon PostgreSQL 17, including simultaneous requests with the same idempotency key; temporary test database removed afterwards |
| Full backend suite on an isolated Neon PostgreSQL test database | PASS — 21 tests, including four CMS API tests and the concurrent duplicate-request scenario; dedicated test database retained |
| Render Free first deploy from `main` | PASS — service deployed successfully after production settings and the restricted Neon runtime connection were configured |
| Earlier live Render `GET /api/v1/health/live`, `/api/v1/health/ready`, and `/api/v1/catalog/services` | PASS at the time — all returned HTTP 200 and database readiness returned `ready`; this check preceded the development showcase seed below |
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
| Current full backend suite after the website palette, staff permission labels and account audit changes | PASS — 26 tests on the dedicated synthetic Neon PostgreSQL test database; includes the concurrent idempotency case. The first attempt exposed a test fixture dependency on persisted branding state; the test setup now creates its fixture explicitly and the full suite passes. |
| Full backend suite for the 2026-12-29 staff dashboard and website advertisements increment | PASS — 32 tests on temporary Neon PostgreSQL database `test_neondb_codex_full_20261229`; included the duplicate-request concurrency test; temporary database removed afterwards |
| `python manage.py seed_demo_data --confirm-development-only` on the Neon development branch | PASS — created the synthetic counts listed above; a second run returned the same counts and did not reset existing passwords |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run test:invariants`, and `npm.cmd run build` | PASS — ESLint, TypeScript, prototype acceptance scenarios, and optimized Next.js production build |
| Playwright with local Next.js and Django servers against Neon development data | PASS — homepage advertisement and both services loaded; period-scoped worker search returned 12 profiles with the operational-review warning; customer login showed stored recruitment/rental requests; operations staff dashboard showed permitted metrics/activity; direct owner and disallowed module routes redirected; content staff saw three ads and opened/cancelled the add form; no page exceptions or HTTP 5xx responses |
| Current `npm.cmd run test:invariants` | PASS — verifies separate website/portal palette paths, public header/footer, Arabic preset and audit UI guards, page layouts and image anchors |
| Current backend-enabled Playwright review with synthetic API responses | PASS — 16 public route/viewport combinations across 1440 px and 390 px; checks cover readable page content, public header/footer and overflow. Also verified the employee roster/form at desktop and mobile, the Riyadh dashboard shell, Arabic role presets with finance unavailable, owner-only navigation, separate public/dashboard palettes using different colors, and no browser exceptions. |
| Production Vercel build and browser smoke after CSS transfer correction | PASS — verified the uploaded `prototype/src/app/globals.css` blob is byte-for-byte UTF-8 and matches the local Git blob hash; Vercel reported successful deployment for commit `b210534e16f96d6b5af1b60f4a2dc5c4027945c7`. Playwright verified eight public routes at 1440 px and 390 px, including header/footer, no horizontal overflow, and no page exceptions or HTTP 5xx responses. |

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
- The Render backend is live and Vercel's same-origin rewrite previously reached it. A synthetic development owner exists. The main deployment must be smoke-tested against this commit after upload. The Neon development branch has no published services or worker profiles, so customer catalog cards remain empty until authorized staff add them.
- Render and Neon are both currently on Free plans. Free-tier quotas and availability limits apply; the Render connector does not expose current workspace build-minute usage or billing spend limits.
- The Neon development branch has schema/migrations and a synthetic owner account but no published service offerings or worker profiles. Customer service/worker catalogs therefore have honest empty states until the owner and authorized staff populate approved public records.
- Application throttling currently uses Django's configured cache; a multi-process production rate-limit store and account lockout/abuse policy have not been approved or implemented.
- No background processing, support messaging, document storage, contracts, payment, custody or assignment operations are live.

## Next authorized work

Continue only with an explicitly owner-authorized slice. Before calling Phase 01 complete, record the required architecture/security review and production/deployment boundary evidence. Do not mark full Phases 08–09 complete until all their own scope, acceptance criteria and unresolved decisions are resolved and verified. Do not deploy this development database as production.
