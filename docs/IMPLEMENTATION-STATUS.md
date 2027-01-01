# Implementation Status

This log records only code and checks that exist. A passing check does not pass a phase gate; every phase still needs its documented acceptance evidence, architecture/security review, and documentation synchronization.

## Current state

| Phase | Status | Evidence and remaining gate |
|---|---|---|
| 01 Foundation | In progress | Python/Django/DRF modular monolith, PostgreSQL settings, health endpoints, migrations, OpenAPI and a Neon development branch exist. Phase review, deployment configuration, monitoring, and the complete foundation gate are not passed. |
| 02 Identity & access | In progress | Customer email/password sessions, CSRF protection, owner-managed staff accounts and specific Django permissions exist in backend-enabled mode. A synthetic development owner was provisioned and an owner login/logout smoke test was previously completed; a full owner-created employee journey still needs verification. MFA, recovery/email verification, private-data scope/retention, broader access review, and production controls remain open. |
| 03 Customers & workforce | In progress | Customer profiles, public service/worker projections and permission-gated management of public profiles exist. No protected worker identity records, assignments, custody, readiness, or operational availability engine exists. |
| 04 Recruitment & rentals | In progress | Customers can submit persistent rental and recruitment review requests; staff can create requests for existing customers and publish append-only progress updates. The rental request now stores an explicit cash-at-office or electronic preference as a request fact, with no payment record or charge. Customer request detail pages show their own saved facts and published updates. Staff queues support server-side status/search filters and pagination beyond the first 24 records. Idempotency and rental interval integrity are implemented. Requests are not bookings or commitments. |
| 05 Contracts & operations | Not started | The delivery receipt policy is approved (six digits, 10-minute expiry, five failed attempts, 60-second reissue cooldown and at most three reissues), but no handover, worker assignment, physical return, verification-code or readiness lifecycle is implemented. |
| 06 Finance & payments | Not started | No price calculation, invoice, payment, refund, settlement, or provider integration is implemented. The owner-only encrypted sandbox credential setup is configuration-only; it does not create payment facts or perform provider calls. |
| 07 Customer website | In progress | Backend-enabled routes connect registration/login, published service discovery and detail, a public worker directory that does not require dates, separate advisory period-scoped worker search, customer-preserved request context, rental/recruitment submission, and account tracking. Account hydration is guarded so a late startup lookup cannot replace a newer sign-in or sign-out. The customer dashboard reads the authenticated profile and request APIs. Rental review requires a saved cash-at-office or electronic preference; electronic payment is not integrated, and neither preference creates a payment or price. Customer request detail shows the scoped record and company-visible updates. The responsive public shell has its own header/footer and website palette. Customer support cases and policy-dependent contract/payment/physical-operation flows remain absent. The public worker directory was smoke-tested against Render and the Vercel proxy after applying the required additive database migrations; the authenticated booking write path remains covered only by the synthetic browser flow. |
| 08 Management portal | In progress | Owner and employee routes remain separate, employee navigation and direct section access follow assigned Django view permissions, and owner-only account APIs reject employees. The owner has a database-derived overview and roster indicators; staff pages show permission-scoped module counts and activity. Recruitment and rental queues now search, filter and paginate against the backend beyond the first 24 records. Internal staff tickets provide participant-only conversations, status changes, owner reassignment and limited demo attachments. The owner/delegated staff integration-follow-up page and its manual-only provider registry have no government connector. The payment sandbox setup is owner-only and configuration-only; its additive migration is applied to the Neon development branch. The dedicated Render key variable was saved without exposing its value. The development API is active; no provider credentials were entered. No credentials or payment facts are stored. |
| 09 CMS & branding | In progress | `company_branding` stores the owner-controlled company identity, twelve validated portal palette tokens and ten validated public website palette tokens. Public pages read only website colors; authenticated staff read only portal colors; only the owner can update either palette. Service descriptions, images, ordering and visibility remain managed through the staff API. Website advertisements support bounded image/text content, same-site or HTTPS links, web-only publication, ordering, enablement and date windows, with an owner/content-staff management page and homepage carousel. The development branch now has synthetic showcase records. Media upload, preview/review, revision history and mobile publication remain absent. |
| 10 Quality assurance | In progress | The latest full backend suite passed all 94 test cases on Neon PostgreSQL using `--keepdb`; the preserved test database was then explicitly removed with `DROP DATABASE ... WITH (FORCE)` and verified absent. Django checks, migration-drift checks, strict OpenAPI validation, frontend lint/typecheck/invariants and the optimized production build pass. No full business acceptance suite, allocation/capacity race suite, accessibility review or production UAT has passed. |
| 11 Production & delivery | Not started | The development API is responding, but no production database or approved production data environment exists. Region, personal-data handling, backup/recovery, operations and release controls remain unapproved. |

## Implemented API subset

- `GET /api/v1/health/live` and `GET /api/v1/health/ready`.
- Public `GET /api/v1/catalog/services` and `/api/v1/catalog/services/{slug}`.
- `GET /api/v1/identity/csrf`, customer `POST /api/v1/identity/register` and `/login`, authenticated `POST /logout`, and `GET/PATCH /identity/me`.
- Owner-only staff account listing/creation, permission choices, permission replacement and account deactivation/reactivation under `/api/v1/staff/accounts`.
- Public `GET /api/v1/cms/branding` returns company identity and the public website palette only. Authenticated staff use `GET /api/v1/cms/dashboard-branding` for the separate portal identity/palette. Owner-only `GET/PATCH /api/v1/cms/owner/branding` reads and updates the singleton company identity and both allowlisted palettes.
- Public `GET /api/v1/cms/advertisements` returns only current, published, enabled website ads. Owner or permission-scoped staff can list and create under `/api/v1/cms/staff/advertisements`, then patch existing records by UUID. Current writes reject future mobile/both channels, unsafe URLs, mismatched content, incomplete CTA pairs and invalid schedules; disabling is supported and hard deletion/upload/preview are not.
- Public worker browsing uses `GET /api/v1/workforce/directory` and `/directory/{worker_id}` without service/date parameters. These return only published profiles associated with published rental services and explicitly mark availability `not_assessed`; they are not an availability claim.
- `GET /api/v1/workforce/workers` remains a separate period-scoped query and requires `service_id`, `starts_at`, and `ends_at`; both timestamps must include an offset, and the interval must be valid and future. Its result is explicitly advisory and says `requires_operational_review`; it does not claim availability.
- `GET /api/v1/workforce/workers/{worker_id}` requires the same published rental service and offset-aware future period as search. It returns only the scoped public profile and remains explicitly advisory.
- `POST /api/v1/rentals/requests` accepts and persists the optional `payment_method_preference` values `cash_at_office` and `electronic`; the preference participates in the idempotency fingerprint and is not a payment or charge.
- Staff-only service and public worker-profile create/update/list endpoints under `/catalog/staff/services` and `/workforce/staff/workers`. Unpublishing preserves records. They do not operate assignment or readiness facts.
- Customer and staff create/list/detail/update APIs for recruitment and rental **requests**. Staff customer lookup requires `customers.view_customerprofile`; staff request actions require the relevant Django permission. Request updates can be internal or customer-visible.
- Staff request list endpoints accept optional `status`, `page` and `q`; search matches service name, request UUID, or numeric customer ID and retains server pagination. Customer request detail pages call the existing customer-scoped detail endpoints and show customer-visible updates only.
- Request writes require UUID `Idempotency-Key` headers and store a canonical payload fingerprint. Rental requests enforce `ends_at > starts_at` in API validation and PostgreSQL.
- Owner-only `GET /api/v1/reporting/owner-dashboard` returns read-only aggregates and recent request summaries from the currently implemented catalog, workforce, customer, staff and request tables. It returns no financial or unimplemented operational lifecycle metrics and omits customer PII from recent activity.
- Employee-only `GET /api/v1/reporting/staff-dashboard` returns module metrics only for modules where the employee has the corresponding view permission, seven-day counts from allowed request modules, and recent allowed request summaries without customer PII. It is not available to owners, customers or anonymous sessions.
- Internal staff tickets are available under `/api/v1/support/staff/`: config and colleague listing, paginated list with status counts, create/detail/message/manage, attachment download and owner-only attachment removal. Requester/current assignee and owner access is enforced by the backend; customers and unrelated staff cannot read a ticket. Ticket/message writes use idempotency keys and state changes use ticket-row locking with expected-state checks. Attachments are disabled by default and enabled only in the approved development/demo service; synthetic PDF/PNG/JPEG files are limited to 5 MiB each and ten active attachments per ticket. JSON contains metadata only; participant download is private/no-store/nosniff, and owner removal clears bytes and records an event.
- Internal integration follow-up is available under `GET /api/v1/integrations/management` and `POST /api/v1/integrations/activities`. The three provider cards always report manual-only and access-unverified. Active staff require `integrations.view_integrationactivity`; appending additionally requires `integrations.add_integrationactivity`. Owner account permission management exposes the two permissions in Arabic and rejects add without view. The append-only activity endpoint accepts only a provider and fixed action, requires an idempotency key, and is rate-limited. The follow-up journal itself contains no credentials, transaction references or free text and makes no provider call. Separately, the active owner can use `GET/PUT/DELETE /api/v1/integrations/owner/payment-sandbox-credentials` to inspect metadata, save a bounded credential map encrypted at rest, or clear it. Its key is server-only; responses never contain values, writes fail closed without a valid key, and no provider call, webhook, charge or payment fact can result. `integrations.0002` is applied to Neon `backend-development`; its singleton row is empty. Authenticated provider follow-up still needs an owner/delegated-employee smoke check.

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
- Database: `neondb`. Django migrations, including `rentals.0003_rentalrequest_payment_method_preference`, are applied to this development branch; the new non-null request preference is empty for requests created before the migration.
- The branch contains synthetic showcase data: five customer accounts, two staff accounts, twelve fictional worker profiles, two services, three website advertisements, four recruitment requests, five rental requests, four request updates, and one internal staff ticket with two messages. Repeated seed runs are idempotent and do not reset passwords. Generated credentials are not stored in documentation or source. The project and Frankfurt region are not approved for production or real personal data.
- PostgreSQL concurrency and full-suite tests used isolated test databases. The latest full-suite run used `--keepdb` to avoid Neon pooler teardown races; the test database was then removed with `DROP DATABASE ... WITH (FORCE)` and verified absent. No test database remains on the development branch.
- Render service `Recruitment-Management-` is deployed on the Free plan at `https://recruitment-management-y8d7.onrender.com`, using the `backend/` root, Python runtime, `main` branch, and existing Neon development branch. No new Render or Neon resources were created. Render is in Oregon and Neon is in Frankfurt; cross-region latency and usage quota remain relevant.
- The existing Render development service now has `STAFF_TICKET_ATTACHMENTS_ENABLED=true` saved without triggering a separate deploy; the value applies on its next `main` deploy. The local and general default remains disabled.

## Checks run

| Check | Result |
|---|---|
| `python manage.py check` | PASS — no issues |
| `python manage.py makemigrations --check --dry-run` | PASS — no uncommitted model changes |
| `python manage.py spectacular --validate --fail-on-warn --file NUL` | PASS — current OpenAPI response serializers and enum names generate without warnings/errors |
| `python manage.py migrate --noinput` with the migration role | PASS — applied `support.0001_initial` and `support.0002_remove_staffticketmessage_support_ticket_message_body_nonempty` to the Neon development branch after the existing CMS and business-request migrations |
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
| Full backend suite for the 2026-12-29 internal employee-ticket slice | PASS — 40 tests against an isolated temporary Neon PostgreSQL database, including requester/assignee/owner authorization, customer/anonymous denial, file signatures and limits, private downloads/removal, stable create/reply idempotency, and concurrent duplicate-create and expected-status updates; the temporary database was removed after the suite passed |
| `python manage.py test apps.support` after the paginated OpenAPI response update | PASS — 8 tests on a new isolated temporary Neon PostgreSQL test database; the temporary database was removed after the suite passed |
| `python manage.py check`, `makemigrations --check --dry-run`, and OpenAPI validation after ticket response-schema changes | PASS — no system issues, model drift or OpenAPI warnings/errors |
| Staff-ticket dashboard regression guards | PASS — source acceptance checks cover authenticated route connection, server-backed status counts, pagination, stable create/reply idempotency keys and the synthetic-only file warning |
| Frontend checks after the latest dashboard ticket changes | PASS — `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:invariants`, and `npm.cmd run build`; see this ticket slice's current final check rows below |
| Playwright with local Next.js and Django servers against Neon development data | PASS — homepage advertisement and both services loaded; period-scoped worker search returned 12 profiles with the operational-review warning; customer login showed stored recruitment/rental requests; operations staff dashboard showed permitted metrics/activity; direct owner and disallowed module routes redirected; content staff saw three ads and opened/cancelled the add form; no page exceptions or HTTP 5xx responses |
| Current `npm.cmd run test:invariants` | PASS — verifies separate website/portal palette paths, public header/footer, Arabic preset and audit UI guards, page layouts and image anchors |
| Current backend-enabled Playwright review with synthetic API responses | PASS — 16 public route/viewport combinations across 1440 px and 390 px; checks cover readable page content, public header/footer and overflow. Also verified the employee roster/form at desktop and mobile, the Riyadh dashboard shell, Arabic role presets with finance unavailable, owner-only navigation, separate public/dashboard palettes using different colors, and no browser exceptions. |
| Production Vercel build and browser smoke after CSS transfer correction | PASS — verified the uploaded `prototype/src/app/globals.css` blob is byte-for-byte UTF-8 and matches the local Git blob hash; Vercel reported successful deployment for commit `b210534e16f96d6b5af1b60f4a2dc5c4027945c7`. Playwright verified eight public routes at 1440 px and 390 px, including header/footer, no horizontal overflow, and no page exceptions or HTTP 5xx responses. |
| Recruitment/rental API tests for request tracking and staff queue query changes | PASS — 12 tests against an isolated SQLite test database, including customer object isolation, internal-update exclusion, staff permission denial, service/request-ID search, and retrieval across the 24-row page boundary. SQLite does not establish PostgreSQL concurrency or lock behavior. |
| Local Playwright request tracking and operations queue review | PASS — with synthetic API responses in installed Microsoft Edge, customer request detail rendered the published timeline and stayed within a 390 px viewport; staff queue rendered 24 rows, requested page 2, sent search to the API, showed the matching result, and stayed within a 390 px viewport. Zero page errors across 15 mocked API calls. |
| `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:invariants`, and `npm.cmd run build` after request-tracking changes | PASS — TypeScript, ESLint, prototype acceptance checks, and optimized Next.js build completed. |
| `python manage.py check`, `makemigrations --check --dry-run`, and OpenAPI validation after staff queue query changes | PASS — no system errors, model drift, or OpenAPI warnings/errors. |

| Customer journey module tests on 2026-12-30 | PASS — 22 identity, catalog, workforce, recruitment-request and rental-request tests on isolated SQLite, covering customer registration, service-scoped profile reads, payment-preference validation/storage and request tracking. The separate recruitment concurrent-submission case was excluded because SQLite is not a valid concurrency backend. |
| Full relevant-app suite attempt on SQLite | LIMITATION — 23 tests ran; one recruitment concurrency test hit SQLite `database table is locked`. The 22-test non-concurrency suite above passes. PostgreSQL is required for that existing race test. |
| Customer journey Playwright on 2026-12-30 | PASS — synthetic API responses exercised service catalog/detail, local date inputs converted to offset-aware timestamps, worker list/detail, registration return context, explicit payment-method choice, request failure and same-key retry, and customer tracking. Zero unexpected API calls or page exceptions; two worker cards per row at 390 px and no overflow at 390/1920 px. This browser run mocks HTTP responses. |
| Migration `rentals.0003_rentalrequest_payment_method_preference` | PASS — applied the exact PostgreSQL SQL generated by Django to Neon `backend-development` only; verified the non-null varchar column and migration record. No production branch was changed. |
| Frontend typecheck, lint, prototype invariants and production build after the customer-journey changes | PASS — all four commands completed with the backend-enabled build configuration. |
| Backend `check`, migration drift and OpenAPI validation after the customer-journey changes | PASS — no system issues, no model drift and no schema warnings/errors. |
| Full backend suite after the customer-journey changes | PASS — 44 tests on a dedicated temporary Neon PostgreSQL test database, including the concurrent request-idempotency cases; the temporary test database was removed after success |
| Full backend suite after manual integration follow-up changes | PASS — 52 tests on a newly created isolated Neon PostgreSQL test database, including the integration permission, strict-input, idempotency and same-key concurrent-write cases. The runner retained its database because Neon pooler sessions blocked automatic teardown; the exact temporary database was then removed with `DROP DATABASE ... WITH (FORCE)`. |
| Focused `apps.integrations` suite | PASS — all 7 tests on isolated Neon PostgreSQL, including exactly-one-row concurrent idempotency acceptance. |
| Integration migration `integrations.0001_initial` | PASS - applied to the existing Neon development branch through the migration role after confirming it was the only pending migration. No production database was changed. |
| Local Playwright integration-management page on 2026-12-30 | PASS - mocked HTTP verified owner visibility and activity submission, CSRF/idempotency headers, view-only employee withholding of write controls, delegated view/add controls, three manual-only provider cards, no browser exceptions, and no horizontal overflow at 390/1440 px. This is UI evidence only; it does not verify provider access or live integrations. |
| Focused `apps.integrations` rerun after response-schema changes | PASS - all 7 tests on an isolated temporary SQLite database; the PostgreSQL-only concurrency test was skipped. Earlier PostgreSQL evidence for all 7 integration tests, including the concurrent idempotency case, remains recorded above. |
| Final Django system and migration-drift checks after response-schema changes | PASS - no system issues and no model changes detected. |
| OpenAPI validation after integration response serializers | PASS - schema generated with zero warnings and zero errors. |
| Main deployment check for integration page, 2026-12-30 | PASS - main points to feature commit `559d4ce0479dfe20dc226e27b4bba90dcab1d16a`; Render reports the deploy live, Vercel reports success, the public page returned HTTP 200, and the API live-health endpoint returned HTTP 200. Authenticated management API access was not tested against production accounts. |
| `python manage.py check` and `makemigrations --check --dry-run` | PASS — no Django system issues or migration drift. |
| Frontend `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test:invariants`, and `npm.cmd run build` | PASS — TypeScript, ESLint, prototype acceptance checks and optimized Next.js production build. |
| Full backend suite attempt on SQLite | LIMITATION — the pre-existing recruitment race test hit `database table is locked`; SQLite is not concurrency evidence. The complete 52-test suite passed on PostgreSQL as required. |
The backend tests cover account access, owner permission boundaries, customer request isolation, sequential and concurrent request idempotency, staff request updates, rental interval validation, advisory availability, permission-gated service/worker-profile changes, staff tickets, and the manual integration-follow-up slice. Tests do **not** prove concurrent allocation safety because no allocation/return/readiness model exists yet.

## Remaining decisions and risks

- **OPEN-01/05:** actual handover/return procedures, authorized physical verification, temporary holds and exceptions.
- **OPEN-02:** supported durations, pricing, buffers, restrictions, extension, replacement and cancellation policies.
- **OPEN-03:** recruitment milestones and candidate/document procedures.
- **OPEN-04/08:** government/contract/e-sign, payment authority/provider, tax, invoices, refunds and accounting definitions.
- **OPEN-06:** real import file, matching key and migration treatment.
- **OPEN-07:** Demo-only internal ticket attachments are approved under the limits recorded above. MFA, account recovery/email verification provider, additional staff controls, sensitive fields, production storage/encryption/key management, scanning, audit retention and deletion/legal holds remain unresolved.
- **OPEN-09:** production region/data residency, PostgreSQL extensions, backup/recovery, availability and performance objectives.
- **OPEN-10:** notification channels and providers remain unresolved; only web-first/mobile-deferred release order is approved.
- Development is in Frankfurt. Do not add real customer or worker data until hosting and data-transfer decisions are approved.
- Render and Neon are both currently on Free plans. Free-tier quotas and availability limits apply; the Render connector does not expose current workspace build-minute usage or billing spend limits.
- The Neon development branch contains published synthetic showcase data: two services, twelve fictional worker profiles and three advertisements. These are development-only records, not customer commitments or production evidence.
- Application throttling currently uses Django's configured cache; a multi-process production rate-limit store and account lockout/abuse policy have not been approved or implemented.
- An old Neon test database named `test_neondb` was previously observed with a stale schema and was not used as passing evidence. It was subsequently replaced for the full-suite run and force-dropped after verification; no test database remains on the development branch.
- No customer support messaging or general document storage is live. The internal employee ticket slice is limited to synthetic development/demo records. Contracts, payment, custody and assignment operations remain unimplemented.
- The customer request detail page only shows request data from the authenticated customer endpoints. Customer support cases/messages remain unimplemented pending an approved data-scope and retention/deletion/access policy under OPEN-07. Recruitment milestone rules and contract/payment/physical-operation policies remain separately unresolved.

## Next authorized work

Continue only with an explicitly owner-authorized slice. The integration migration and matching web/backend commit are deployed to the development environment. Run an authenticated smoke check with synthetic owner and delegated-employee accounts, then continue the remaining approved phases. Do not claim a live government integration. Before calling Phase 01 complete, record the required architecture/security review and production/deployment boundary evidence. Do not mark full Phases 08–09 complete until all their own scope, acceptance criteria and unresolved decisions are resolved and verified. Do not deploy this development database as production.

## Systems, customer entry and performance review (2026-12-30)

This latest status supersedes the preceding “Next authorized work” note for this slice. The local working tree now contains the owner/staff Systems page, backend-enforced customer-only and full maintenance modes, owner-only full-mode recovery, a minimal customer registration/sign-in surface, and route-level client splitting for customer journey, employee support and integrations. Only active staff can use owner-delegated system permissions. Unavailable or invalid maintenance state fails closed for managed APIs. The return estimate never ends maintenance. No implementation phase is marked complete by this slice.

| Check | Result |
|---|---|
| Frontend `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run test:invariants` | PASS on the final source tree. |
| Next.js production build with backend mode enabled and user-provided API origin | PASS. |
| Next.js production build with backend mode disabled | PASS. |
| Backend `apps.systems.tests apps.identity.tests` on isolated in-memory SQLite | PASS — 22 tests; one PostgreSQL-only maintenance-revision race test skipped. This does not establish lock or concurrency safety. |
| Django `check`, `makemigrations --check --dry-run`, and OpenAPI validation | PASS — no system findings, model drift or schema warnings. |
| Playwright local production build with intercepted synthetic API responses | PASS — registration form and safe return fallback; owner login while full maintenance is active and owner recovery page; maintenance-only screen without public header at 1920×1080, 390×844, 320×568 and 568×320; no horizontal overflow or page exceptions. This is browser/UI evidence, not a live API or account test. |
| Local cold-load JavaScript transfer at 1440×900, Microsoft Edge headless, synthetic intercepted APIs | `/register`: 136,356 bytes transferred (134,256 encoded body bytes); `/manager/systems`: 137,608 transferred (135,508 encoded). One cold observation per route; these are local artifact measurements, not deployment latency or a verified speedup. |
| Full `manage.py test apps` on in-memory SQLite | NOT PASS — 65 tests ran; the pre-existing recruitment duplicate-request concurrency test failed with SQLite `database table is locked` and four PostgreSQL-only tests were skipped. SQLite cannot validate PostgreSQL races. The focused systems/identity suite passed separately. |

Independent security review reproduced and then verified fixes for two issues: customer accounts with accidentally assigned system permissions are denied, and unknown maintenance modes return a no-store 503. Independent frontend review found no remaining source-level blocker after the responsive short-height, non-modal confirmation and single-flight polling fixes. The full-mode PostgreSQL lock race remains unverified because this run used SQLite. Do not infer PostgreSQL concurrency acceptance from the passing focused suite.

The reviewed additive migrations `systems.0001_initial` and `systems.0002_alter_maintenancecontrol_options` were applied through Django's migration role to Neon project `recruitment-management-dev`, branch `backend-development`, before any application deploy. `showmigrations` showed only these two migrations pending; afterwards both were recorded and the two systems tables were visible on that named development branch. No production database, Render settings or Vercel configuration were changed. Before release, run the maintenance revision race against real PostgreSQL and confirm the frontend/backend deployment ordering. Keep OPEN-09 performance targets unresolved; current measurements do not support a 5–10× improvement claim. Phase completion and production readiness remain unclaimed.

## Approved delivery receipt and sandbox credential setup (2026-12-31)

The owner approved the delivery-receipt code limits recorded in `AGENTS.md`, documents 00/01/02/05/06 and AC-37. The runtime handover, assignment and return lifecycle remains absent, so the limits are documented decisions only and are not an implemented delivery flow. The return-code policy stays open.

The owner-only sandbox credential model, API, encryption service, migration and page are implemented in the existing `integrations` module. `integrations.0002` is applied to the Neon `backend-development` branch; the singleton credential row is empty. A fresh dedicated Fernet key has been saved as `PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY` in the existing Render backend service environment using `deploy=false`; only the variable name was inspected afterwards. The secret value was not read back, printed, placed in Vercel, or committed. Render currently reports the service as suspended by billing, so this saved value has not been loaded by a running deployment. No provider credentials were entered and no provider, webhook, charge or payment operation occurred. The owner should maintain a private recovery copy before entering any sandbox credentials; loss of the key requires clearing and re-entering them.

| Check | Result |
|---|---|
| Full `manage.py test apps` on a uniquely named temporary Neon PostgreSQL test database | All 81 test cases reported `OK`, including the integration credential replacement race. Django's process then returned exit code 1 in teardown because the Neon pooler retained two sessions while dropping the test database. The exact temporary test database was removed with `DROP DATABASE ... WITH (FORCE)`. This teardown issue is recorded; the command itself did not exit 0. |
| Focused PostgreSQL integration credential replacement race | PASS — exactly one coherent encrypted singleton state and audit per accepted owner write. |
| `manage.py check` and `manage.py makemigrations --check --dry-run` | PASS — no system issues and no model drift. |
| `manage.py spectacular --validate` | PASS — exit code 0 with no schema validation errors. |
| `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run test:invariants` | PASS. |
| Next.js production build with backend mode enabled and the supplied API origin | PASS. |
| Next.js production build with backend mode disabled | PASS. |
| Local browser review of owner sandbox controls and staff denial using synthetic intercepted responses | PASS — owner view and CSRF-bound save path, input clearing after save, no secret echoed in the UI, staff receives no owner panel/API call, missing-key write disabled, and no horizontal overflow at 390/1440 px. This is UI/API-mock evidence, not a live authenticated Render smoke test. |

The latest whole-suite run does not test delivery codes or allocation/return/readiness concurrency because those operations do not exist yet. The current Render service suspension blocks a live backend deployment and authenticated smoke check; no billing or plan change was attempted. Phase 05/06, Phase 10, and production readiness remain unaccepted.

## Main publication and deployment check (2026-12-31)

- Repository: `Abdulrahman-A9/Recruitment-Management-`, branch `main`. Commit `a1c83f14debec8699ed6f3a21640b0c92a176aaf` was created from the reviewed main head with a non-force compare-and-swap update; GitHub now reports this commit as the main head.
- Vercel's commit check reports `success`, and `https://recruitment-management-six.vercel.app/` returned HTTP 200 after the push. This verifies the public web deployment response, not authenticated application flows or backend reachability.
- Render still reports service `Recruitment-Management-` suspended by billing. Its latest deployment remains on the previous commit `a4b5cf1a4b1b2887bc97ecb6a02da5f702084b4e`; no deploy of `a1c83f14debec8699ed6f3a21640b0c92a176aaf` occurred. The backend key environment value was saved with deployment disabled and is not active in a running service. No resume, plan change or paid resource creation was attempted.
- The public web build is therefore deployed independently of the current backend state. Customer operations that need the backend cannot be claimed live until the service is available and the new backend commit is deployed and smoke-tested.

## Owner, employee and customer workflow audit (2027-01-01)

This later read-only check supersedes the earlier Render suspension note: the backend is currently not suspended, and commit `26f5f7e07a5179dd5bf99d4b37d8ee8758404892` is reported live. This does not establish that every deployed API operation is healthy.

This audit adds an authorized-staff customer registry with name/email/phone search and exact `#ID` lookup, role-scoped dashboard links, request deep links, and request details that separate customer preferences from payment and worker preferences from assignment or availability. Customer login now preserves the role confirmed by the login response and accepts only a customer profile from the follow-up profile endpoint, preventing a stale staff-shaped account response from replacing a successful customer login. Staff can start an existing-customer request only when the corresponding backend add permission is present. Customer records remain read-only in this slice. No contract, payment, assignment, handover, return, or readiness lifecycle was added. No migration was introduced.

### Verification

| Check | Result |
|---|---|
| Frontend `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run test:invariants` | PASS on the audited source tree. |
| Frontend production build with `NEXT_PUBLIC_BACKEND_ENABLED=true` and the supplied `BACKEND_API_ORIGIN` | PASS. |
| Frontend production build with backend mode disabled | PASS. |
| Backend `manage.py test apps.identity apps.customers apps.workforce` on in-memory SQLite | PASS — 19 tests, including customer authentication/account reads, staff permission denial, exact `#ID` search, worker directory filtering and public worker detail. SQLite did not exercise PostgreSQL races. |
| Local Playwright with intercepted synthetic API responses | PASS — owner and employee dashboard/customer navigation, customer exact-ID search, existing-customer request entry, request deep link, and 375 px mobile overflow check. A login simulation returned a customer login response followed by a conflicting staff account response; the customer still opened the booking journey. The login path now makes no follow-up `/identity/me` request, removing one request from that flow. No page exceptions. The booking session check used a synthetic customer profile; the owner's reported authenticated session was not available. |
| Public Render health and readiness | PASS — both returned HTTP 200; readiness reported the database ready. |
| Public Render catalog services | PASS — HTTP 200. |
| Public Render worker directory and period-scoped workers | FAIL — both returned HTTP 500 (generic 145-byte Django error page); no worker list could be verified in the deployed service. |
| Read-only Neon schema check | The Render-used `backend-development` branch has 12 published worker profiles, but `workforce_workerprofile.occupation` is absent and `workforce.0002_workerprofile_occupation` is not recorded in `django_migrations`. The migration already exists in source and adds only this blankable text field; this schema mismatch explains the worker endpoint failure. |
| Public response timing sample (curl, three requests per endpoint) | Render: live health 17.75 s cold, then 0.59/0.52 s; services 3.62/2.52/2.49 s; worker directory 2.00/2.61/2.01 s with HTTP 500. Vercel proxy: health 1.56/1.19/0.50 s; services 2.67/2.02/2.02 s; worker directory 2.26/1.97/2.08 s with HTTP 500. These are current observations, not before/after evidence or a speedup claim. |

The local tree does not contain Git metadata, so no commit or publication was made. The existing additive workforce migration was not applied during this audit, and no Render deployment was triggered. Apply the migration to the confirmed development branch and repeat the public worker endpoint smoke test before claiming worker discovery is operational. The requested real-account reproduction of the customer's “use a customer account” message remains unverified because no customer credentials/session were provided; the synthetic browser check accepts a customer profile and blocks staff as intended. No phase or production-readiness gate is marked complete.
## Worker discovery schema mismatch resolution (2027-01-01)

The existing `workforce.0002_workerprofile_occupation` migration was applied transactionally to the Neon `backend-development` branch after verifying the column and migration record were absent. It adds the public occupation field only; the migration is now recorded by Django. Post-migration verification found 12 worker profiles and zero null occupation values. No production database was modified.

| Check | Result |
|---|---|
| Render public worker directory | PASS — HTTP 200; 12 published profiles returned. |
| Vercel worker-directory proxy | PASS — HTTP 200; 12 published profiles returned. |
| Service- and future-interval-scoped worker query through Render | PASS — HTTP 200; 12 profiles returned and `advisory_only` is true. |
| Same scoped worker query through Vercel | PASS — HTTP 200; 12 profiles returned and `advisory_only` is true. |
| Migration record and schema | PASS — `workforce_workerprofile.occupation` exists and `workforce.0002_workerprofile_occupation` is recorded on the development branch. |

These smoke checks use published synthetic development profiles. They do not establish real worker availability, readiness, assignment, customer authentication, or a confirmed booking. The request and payment boundaries remain unchanged.
## Main publication and deployment follow-up (2027-01-01)

- GitHub `main` was updated to commit `292586ab35fd8b9ab22c2e4dfa000d7ada1ee19f` after the source checks and development schema repair.
- Render service `Recruitment-Management-` reports that commit live. The worker directory and service/date-scoped worker query return HTTP 200 from both Render and the Vercel backend proxy.
- A fresh local Next.js production build with backend mode enabled and the supplied Render API origin passed after publication.
- Vercel's GitHub check for the commit reports `failure`; its deployment did not publish this commit. The public Vercel root and `/workers` URLs return HTTP 200, but those responses alone do not prove they serve the new commit. No Vercel deployment logs were available to this session, so the remote build failure cause remains unverified.

The GitHub source publication and Render backend deployment are complete. Do not describe the new frontend as deployed until Vercel reports a successful deployment for the current `main` commit.
## Vercel missing-module fix (2027-01-01)

The deployment log for the latest main build identified `Module not found: Can't resolve '@/components/PublicWorkerCard'`. The local source contained `prototype/src/components/PublicWorkerCard.tsx`, and both `CustomerJourney.tsx` and `PlatformApp.tsx` import it; repository-tree comparison confirmed the component had been omitted from GitHub `main`. This update adds the missing component and records the result.

| Check | Result |
|---|---|
| `npm ci` using the committed lockfile | PASS, exit code 0. npm emits peer-range warnings because ESLint 10 is newer than the peer ranges declared by several plugins bundled in `eslint-config-next`; these warnings did not stop installation. |
| `npm run lint` | PASS. |
| `npm run typecheck` | PASS. |
| `npm run test:invariants` | PASS. |
| `npm run build` with backend mode enabled and the Render API origin | PASS locally after a clean install. |

The Vercel deployment for the corrected commit must be checked independently after this update. The earlier failed deployment remains failed; only the new commit's Vercel result can establish whether the public web build is fixed.
## Vercel post-fix verification (2027-01-01)

The GitHub Vercel status for corrected commit `8511bf5ba2af9162edd5580db35b634f7bc31994` is `success` (`Deployment has completed`). The deployed public root and `/workers` route both returned HTTP 200. This confirms the missing-component build failure is resolved for the corrected commit.

## Worker profile, scoped rental request and workforce operations (2027-01-01)

The customer worker journey now uses the published worker file as the source of eligible rental services and period units. The public profile links to a worker-specific request step; that step only presents the units configured for the worker, accepts a future start/end interval, reuses the signed-in customer account details, and opens a review dialog with the worker, service, interval, pending price and payment preference. Submitting creates a nonbinding rental request. Cash or electronic is stored only as a preference; the UI and API do not create a price, payment, contract, confirmed reservation, assignment or availability fact.

The staff workforce page now includes worker file management, publication and service/period controls, operational summary cards, request-linked records and a date-based request view. The date view represents customer requests awaiting company review only. Staff without service-catalog permission do not fetch catalog data, and staff without rental-request permission do not fetch request data. Existing protected worker and assignment facts remain outside this interface.

Worker-specific hourly, daily, monthly and yearly period allowlists and request-period units are represented by Django migrations `workforce.0003_workerprofile_rental_period_units` and `rentals.0004_rentalrequest_requested_period_unit`. On 2027-01-01, their PostgreSQL-equivalent DDL and matching `django_migrations` records were applied together in one transaction to Neon project `recruitment-management-dev`, branch `backend-development`. `rental_period_units` is `jsonb NOT NULL`; `requested_period_unit` is `varchar(16) NOT NULL`; both have no database default after migration. Existing 12 worker rows contain `[]`, and all 5 existing rental requests contain the blank unit.

| Check | Result |
|---|---|
| Frontend `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run test:invariants` | PASS. |
| Next.js production build with backend mode enabled and the configured local API origin | PASS. |
| Focused Django `apps.workforce` and `apps.rentals` test suites on isolated in-memory SQLite | PASS — 18 tests. This does not establish PostgreSQL lock or concurrency behavior. |
| Playwright browser flow using intercepted synthetic API responses | PASS — public worker profile, only the worker's hourly/monthly choices, future interval selection, review dialog, electronic preference, request payload without duplicate contact data, customer request tracking, owner workforce view, and restricted staff view. Checked at desktop and 390 px mobile widths; no uncaught client errors or document-width overflow. This remains synthetic UI evidence. |
| Neon migration verification | PASS — both columns have the expected PostgreSQL types and are `NOT NULL` with no default; both migration records exist; existing rows have the expected initial values. |
| Public worker directory via Render and the Vercel proxy | PASS — both returned HTTP 200 and 12 synthetic worker records after the migration. This verifies directory reads, not authenticated booking submission. |

Open pricing and rental policy decisions remain open. Price text therefore says the company sets the price after reviewing the request, and payment choices remain nonbinding preferences. The migration is verified on the development branch and the public worker directory responds through Render and Vercel. No production database was modified. The focused Django test run used SQLite and does not establish PostgreSQL lock or concurrency acceptance.


## Customer worker-directory performance pass (2027-01-01)

Commit `739d7ab2431434713c86cd03071599202361a503` reduces worker-directory query fan-out and the number of first-load requests. Public skill and rental-service relations are prefetched once per page, and the directory/period response includes the published rental-service options needed by the customer filter. The frontend now gets workers and service choices in one request, with a fallback to the catalog endpoint for rolling deployments that still return the previous response shape.

The Render service is still on its existing Free plan with one instance. Its default `gunicorn.conf.py` was loaded after deployment; Render startup logs report `Using worker: gthread`. The configuration uses one process and four request threads. No instance, plan, database or paid resource was added.

| Check | Result |
|---|---|
| Django `apps.workforce apps.rentals` on isolated in-memory SQLite | PASS — 19 tests. The query-budget case verifies public skill and service prefetches remain fixed as the worker list grows. SQLite does not establish PostgreSQL concurrency behavior. |
| Django `check` and Gunicorn config parse | PASS — no Django system findings; one gthread worker with four threads. |
| OpenAPI `spectacular --validate` | PASS — zero schema errors; one duplicate `RequestedPeriodUnitEnum` naming warning remains. |
| Frontend `typecheck`, `lint`, `test:invariants`, and production `build` | PASS with backend mode enabled and the existing Render API origin. |
| Local Playwright API-contract check with synthetic responses | PASS — new response shape renders two worker cards and service choices with one directory request and no catalog request; previous response shape falls back to one catalog request. No browser exceptions. |
| Render and Vercel directory endpoints | PASS — HTTP 200, 12 published synthetic workers, one published rental-service option, and `advisory_only=true`. |
| Render startup | PASS — logs for this deployment report `Using worker: gthread`. |
| Public routes in Playwright | PASS — `/`, `/services`, `/workers` and `/account` returned HTTP 200 with expected page content and no page exceptions. |
| Same Playwright worker-page measurement before/after, 1440×900 | Before: 40,210, 11,678 and 11,854 ms to first worker card (median 11,854 ms). After: 6,960, 5,812 and 5,587 ms (median 5,812 ms), a 51% reduction in this three-run sample. Worker-directory API duration median decreased from 4,446 ms to 2,668 ms. Each after-run rendered all 12 workers. |

These measurements cover the public worker-directory route on a synthetic development deployment. They do not prove that every page is 2× faster, that JavaScript transfer size decreased, or that the platform meets a production performance target. The before sample included a 40-second outlier during which 15-second maintenance polls were also visible; the exact cause of that outlier is not established. OPEN-09 targets remain unresolved, and no implementation phase or production-readiness gate is marked complete.

## Worker rental pricing and customer/staff request completion slice (2027-01-01)

The public worker profile's period action now opens the worker-specific request route. The request view offers only the selected worker's linked rental services and configured period units, reuses signed-in customer contact details, validates the future interval, and provides a review step. Editable worker/service/unit rates are labeled as test estimates and explicitly unapproved. Quote display is presentation-only and never writes a payment or approved price.

Authorized staff can create a nonbinding rental request for an existing customer. The form scopes its candidate search to the published rental service and selected period unit, requests a future interval, discards stale search results and rechecks the selected worker before submission. Candidate results remain advisory; they do not establish physical availability, readiness, allocation or commitment. The customer dashboard now has a responsive sidebar linking to requests, workers, services and account details.

Neon project `recruitment-management-dev`, branch `backend-development` was confirmed as the development target. Additive migration `workforce.0004_workerprofile_rental_rates` and weekly-choice migration `rentals.0005_alter_rentalrequest_requested_period_unit` are recorded there. No production branch was changed. The idempotent worker seed operation updated only synthetic worker records: all 12 synthetic profiles now have editable demo estimates, five include a weekly option, and zero retain the old confusing biography sentence. Commercial rate, duration, cancellation, extension and payment decisions remain open.

| Check | Result |
|---|---|
| Worker and rental Django tests on isolated SQLite | PASS — 21 tests. |
| Broader isolated SQLite suite, excluding the PostgreSQL-only recruitment race test | PASS — 93 tests, 5 skipped. |
| Full SQLite suite attempt | SQLite table-lock error in the existing concurrent duplicate recruitment submission test. SQLite is not valid evidence for the PostgreSQL race gate; no PostgreSQL race result is claimed by this slice. |
| Django system check | PASS — no findings. |
| `makemigrations --check --dry-run` | PASS — no model/migration drift. |
| OpenAPI validation | PASS — zero errors, one existing duplicate enum-name warning. |
| Frontend lint, typecheck and demo invariants | PASS. |
| Frontend production build with backend mode and configured API origin | PASS. |
| Development database verification | PASS — all 12 worker rows have demo rates, five include a weekly rate, both new migration records exist, and the old biography text is absent. |

This is an incremental demo workflow, not production readiness or a completed implementation phase. No browser interaction was run in this session because the local browser host was unavailable. Deployment status must be verified separately after the main-branch update.

### Staff rental candidate search follow-up (2027-01-01)

The existing-customer rental form now starts a debounced candidate search automatically once a published service, period unit, and valid future interval are selected. Changing any of those inputs clears the previous selection and invalidates in-flight results. Staff can still refresh the candidate list manually. Results remain advisory and the selected profile is rechecked before request creation.

Frontend lint, typecheck, demo invariants, and production build passed after the change. Live smoke checks returned HTTP 200 for the worker directory, worker profile, staff booking route, backend readiness, service catalogue, directory, and period-scoped availability queries for all five period units. The availability API returned `advisory_only: true`. Vercel and Render both deployed commit `dde6a4a2b45783bd6d45eb9fe11967d75a9ec76d` successfully. No authenticated employee submission was performed in the live smoke check.

## Comprehensive verification follow-up (2027-01-01)

The OpenAPI schema had a duplicate period-unit enum name. An explicit enum-name override now stabilizes the generated schema; strict validation passes without warnings. This does not change API behavior or database schema.

| Check | Result |
|---|---|
| Full backend suite with `manage.py test --keepdb --noinput -v 1` | PASS — all 94 tests on Neon PostgreSQL 17; process exited successfully. |
| Neon test-database cleanup | PASS — `test_neondb` was removed with `DROP DATABASE ... WITH (FORCE)` and a follow-up catalog query confirmed it was absent. |
| `manage.py check` | PASS — no system issues. |
| `manage.py makemigrations --check --dry-run` | PASS — no model or migration drift. |
| `manage.py spectacular --validate --fail-on-warn --file NUL` | PASS — strict OpenAPI schema validation with no warnings. |
| Frontend `npm run lint`, `npm run typecheck`, and `npm run test:invariants` | PASS. |
| Frontend optimized production build | PASS with the configured backend mode and API origin. |

The full suite passed with `--keepdb`; a prior default teardown attempt returned nonzero after Neon retained pooled sessions. The preserved test database was explicitly removed after the successful run. These checks do not establish production readiness, delivery/return/readiness concurrency, live authenticated employee submission, or completion of the open business and regulatory decisions. Phase 10 and all implementation phase gates remain unaccepted.

### Deployment verification (2027-01-01)

Commit `ea04c9e9ee1bed9c1f59cb877c65fe50db80fc9e` is live on Render, and Vercel reports a successful deployment for the same main commit. The API health/live and health/ready endpoints, public web root, and `/workers` returned HTTP 200 after deployment. These are public availability checks; they do not verify an authenticated employee write or every protected route.

### Staff rental candidate browser verification (2027-01-01)

Playwright tested the deployed staff rental page with intercepted synthetic API responses and no live account or write. After selecting a service, a supported period unit, and a valid future interval, the page automatically requested workers with the selected service and period and rendered the matching synthetic worker. A delayed daily-search response was then raced against a newer monthly search; the monthly worker remained visible and the stale daily result stayed hidden. Both browser runs had no uncaught page errors. This verifies the deployed frontend interaction and stale-response guard, not authenticated backend writes or operational availability.
