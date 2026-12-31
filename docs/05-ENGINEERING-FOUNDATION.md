# Recruitment Management Platform
## 05 — Engineering Foundation

| Field | Value |
|---|---|
| Version | 1.0 |
| Status | Proposed engineering baseline; a limited owner-authorized implementation is in progress and tracked in `IMPLEMENTATION-STATUS.md` |
| Upstream | `00-PROJECT-OVERVIEW.md` through `04-DATABASE-AND-API.md` |
| Downstream | `06-IMPLEMENTATION-PLAN.md`, root `AGENTS.md`, implementation repository |
| Architecture | Modular Monolith; explicit domain boundaries; PostgreSQL |
| Delivery | White-label, independent company installations; no multi-tenant SaaS |

## 1. Purpose and engineering constraints

Translate the existing product, domain, architecture and data decisions into a practical development and delivery foundation. This document specifies how the team organizes, builds, verifies, releases and hands over the software. It does not add features, change the nine invariants, approve unresolved commercial policies, authorize real-data processing or claim that any infrastructure has been provisioned.

**Engineering priorities:** protect correctness and worker/customer privacy; keep ownership and dependencies explicit; make ordinary changes easy; verify critical behavior before release; maintain a reproducible, independently operable product. Optimize only against measured bottlenecks. Prefer framework conventions and small modules over architectural ceremony. `AN` is a fictional brand example, not a dependency or a company identifier in core code.

The seven planning documents and root `AGENTS.md` are the baseline. Document 01 owns functional requirements (FR-01–76), quality requirements (NFR-01–12) and acceptance criteria (AC-01–38); document 02 owns domain semantics (INV-01–09); documents 03 and 04 own proposed architecture and database/API design. The current base contract is web-only; mobile is a future extension. This document adds proposed engineering controls without overriding those sources. Conflicts require review and a documented decision, not a silent implementation choice.

## 2. Repository organization

Use one private GitHub monorepository, `Recruitment-Management-Platform`, for the independently deployable web and backend applications. The current base contract is web-only. Keep `mobile/README.md` as a reservation for the future customer application; do not initialize Expo or install mobile dependencies. Create implementation directories only when their authorized stage begins.

```text
Recruitment-Management-Platform/
├── docs/
│   ├── 00-PROJECT-OVERVIEW.md
│   ├── 01-PRODUCT-REQUIREMENTS.md
│   ├── 02-DOMAIN-MODELING.md
│   ├── 03-SYSTEM-ARCHITECTURE.md
│   ├── 04-DATABASE-AND-API.md
│   ├── 05-ENGINEERING-FOUNDATION.md
│   └── 06-IMPLEMENTATION-PLAN.md
├── backend/
│   ├── manage.py
│   ├── config/                  # Settings, URLs, process wiring
│   ├── apps/                    # Twelve domain contexts, added progressively
│   ├── workflows/               # Explicit cross-context use cases only
│   ├── common/                  # Narrow shared technical utilities
│   ├── tests/                   # Cross-context/system tests
│   ├── requirements.in         # Direct runtime dependencies
│   ├── requirements.txt        # Resolved runtime dependencies
│   └── requirements-dev.txt    # Resolved development/test dependencies
├── frontend/
│   ├── src/
│   │   ├── app/                 # Next.js route groups: public, customer, staff
│   │   ├── features/            # Feature-oriented UI, queries and forms
│   │   ├── components/          # Reusable presentation components
│   │   ├── lib/                 # API client and technical helpers
│   │   └── styles/              # Design tokens and RTL-aware styles
│   ├── tests/
│   ├── package.json
│   └── package-lock.json
├── mobile/
│   └── README.md                # Reserved only; future customer app, no framework/dependencies
├── deployment/                 # Local setup, scripts and operational runbook
├── .github/workflows/           # CI checks and approved release automation
├── .gitignore
├── .env.example                 # Safe example or index to per-app templates
├── AGENTS.md                    # Root coding-agent operating contract
└── README.md
```

A root `render.yaml` is optional once the chosen Render deployment is confirmed; keep the equivalent setup reproducible even if the plan or provider changes. A local Compose file may run PostgreSQL; Docker is not mandatory for all clients or hosting services. Do not introduce workspace/package tooling unless sharing becomes useful. Avoid duplicate source repositories for web and backend during core development.

### 2.1 Backend context packages

Preserve the twelve names from document 03: `identity`, `customers`, `workforce`, `recruitment`, `rentals`, `handover`, `contracts`, `finance`, `support`, `notifications`, `cms`, `reporting`.

A representative context can start with `models.py`, `services.py`, `selectors.py` where needed, `api/`, `migrations/`, and `tests/`. Put state-changing commands in owning services, keep HTTP serializers/views thin and expose intentional read selectors. Split large files as needed; a simple lookup does not require a repository, interface and factory. Cross-context tests live under `backend/tests/`; context-specific tests remain beside their context.

Do not place business logic in `config`, shared utilities, generic admin saves or implicit cross-context signals. Django's ORM and framework validation are appropriate tools; use extra layers only if justified. Reporting is read-oriented. Keep public/customer/admin UI routes distinct without treating a route or hidden button as a security boundary.

## 3. Technology baseline and reproducible dependencies

The following are proposed version families and minimal tools for the first scaffold, not an installed or verified lockfile. Resolve supported security patches, confirm compatibility and pin exact versions when the repository is initialized. If hosting cannot support a chosen family, record the rationale and update the baseline before scaffolding.

| Area | Proposed baseline | Engineering control |
|---|---|---|
| Python | 3.12 series | Pin exact supported patch locally, in CI and on backend hosting. |
| Backend | Django 5.2 LTS, compatible DRF, psycopg 3 | Resolve a mutually supported set; lock runtime and dev dependencies. |
| Database | PostgreSQL 16 or later supported major | Use the same major across development, CI and production; confirm `btree_gist` and migration privileges with chosen provider (OPEN-09). |
| Web runtime | Node.js 24 LTS candidate; 26 LTS is also available | Verify Vercel, CI and build-tool support, then pin the supported LTS at foundation setup. |
| Web | Next.js 16, compatible React, TypeScript, Tailwind CSS | Pin compatible releases; commit npm lockfile; use explicit lint/typecheck commands. |
| Mobile | No current runtime or dependencies | Framework and matched versions are future decisions after separate mobile-scope approval; do not install Expo or create a lockfile now. |
| Backend checks | Ruff; Django test runner with real PostgreSQL | Start with framework tests; add test tools only when they solve a demonstrated need. |
| Web checks | ESLint, TypeScript compiler, component tests as useful, Playwright for critical browser paths | Explicit scripts in `package.json`; production build is a separate gate. |
| API schema | OpenAPI 3 using a compatible DRF schema generator, e.g. drf-spectacular | Validate schema and detect breaking changes; keep actual generated API aligned with document 04. |
| CI | GitHub Actions | Least-privilege tokens, pinned action revisions, reproducible installs. |

Choose a simple Python locking workflow (for example `pip-tools` with pinned inputs and generated requirements including transitive dependencies). Use `npm ci` for JS installs in CI. Commit lockfiles and runtime version configuration; never use floating `latest` deployment images or unreviewed dependency upgrades. Keep runtime and development dependencies distinguishable; verify licenses and security advisories. Document the resolved versions and prerequisites in `README.md` before accepting the foundation. No exact dependency pins can honestly be produced without performing the compatibility/install check.

Reference checks for version-family selection: [Django 5.2 release notes](https://docs.djangoproject.com/en/6.0/releases/5.2/), [Django REST Framework requirements](https://www.django-rest-framework.org/), [Node.js release schedule](https://nodejs.org/en/about/previous-releases), [Next.js support policy](https://nextjs.org/support-policy), [Next.js 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16), [Expo SDK compatibility reference](https://docs.expo.dev/versions/latest/). Recheck host support and exact patches at initialization. These references support version selection, not a completed build or provider approval.

## 4. Development conventions and dependency discipline

| Rule | Required practice |
|---|---|
| Ownership | Only the owning context's public commands write protected records. Orchestration calls commands, not private models of other contexts. Read joins do not confer write rights. |
| Dependency direction | API/scheduled entry points → workflow or application service → local rules/ORM and narrow adapter interfaces. No domain imports of HTTP/UI; no circular context imports; common infrastructure cannot import business contexts. |
| Code clarity | Use explicit names, small coherent functions and typed public boundaries. Follow framework conventions; avoid speculative base classes, duplicated models or generic workflow frameworks. |
| Validation | Serializer validates shape; service checks permission, policy and current state; PostgreSQL enforces applicable integrity. Do not rely on client validation. |
| Critical transitions | Use explicit commands, not unrestricted `PATCH status`, Django admin field edits, import overrides or bulk updates. All entry points follow identical guards. |
| Errors | Map expected conflicts to stable error codes in document 04; unexpected errors are sanitized and correlated. Never turn a failed action into apparent success. |
| Time and money | Timezone-aware UTC instants and approved company-local display; Saudi operating timezone initially Asia/Riyadh. Date-only fields stay dates; use decimal money and currency, no binary floating arithmetic for settlement. |
| Frontend | Arabic-first RTL, responsive, accessible design; no embedded company-specific rules. API is authoritative for availability, pricing, permissions and statuses. |
| Configuration | Deployment secrets, approved business policy and editable presentation content remain separate. Use validated CMS settings rather than code edits for routine brand/service/advertising changes. |
| Change discipline | Each change references affected FR/INV/AC/NFR IDs; include migrations, tests and documentation where affected. No unrelated refactors or silent contract changes. |

Use formatting/linting consistently (Ruff for Python, ESLint and an agreed formatter for TS). Set TypeScript strict mode. Add a simple import-boundary check (allowlisted inter-context service/selector imports and cycle checks) once modules exist; supplement with review of cross-context ORM writes, raw SQL, admin hooks and migrations. Static analysis alone cannot prove domain correctness. Do not require multiple redundant architecture tools.

### 4.1 Backend consistency protocol (mandatory)

Follow document 04 §6.1, not a separate lock convention. Where applicable, acquire: idempotency/event identity → offering/policy anchors → worker rows in ascending key order → appointment capacity rows → request/case, allocation, appointment rows → handover claims/challenges → contract/version → obligations/payment attempts/refunds. Lock only participating records; re-read after locks. No later-to-earlier lock acquisition; abort/retry with expanded lock set if necessary. Use short `transaction.atomic()` operations, READ COMMITTED plus explicit locking and validated constraints as the initial design. Do not do network I/O while holding business locks.

Implement named conflict handling outside failed transactions and bounded safe retry for transient failures. Test PostgreSQL overlap exclusion constraints and one-open-actual-assignment uniqueness alongside service guards. A planned commitment does not release actual custody when its time ends. Future commitments at risk remain visible; do not silently cancel them or promise incompatible service. Only verified return plus readiness and conflict checks permits new eligibility. Every command, including import, scheduled processing and staff operations, honors the same protocol.

For return verification, generate a secure six-digit customer challenge, protect its verifier, bind it to the correct claim and actor context, bound attempts/expiry/reissue, serialize verification and persist permitted failure counters without releasing assignment. The authorized employee must attest actual receipt; successful receipt, challenge consumption, actual assignment end and readiness gate commit together. A code or rejection alone is not proof of real-world conduct. Exact policies remain OPEN-01/05/07. For finance, follow trusted provider verification, deduplication and reconciliation in document 04. No browser redirect or client flag confirms payment.

## 5. Environments, local setup and configuration

| Environment | Purpose | Data / accounts |
|---|---|---|
| Local | Daily development in VS Code | Local PostgreSQL (native or Compose), synthetic fixtures, sandbox adapters, separate secrets. |
| CI | Repeatable checks | Ephemeral PostgreSQL and isolated fake/sandbox dependencies; no production access. |
| Staging | Representative end-to-end verification, UAT and release rehearsal | Separate database/storage/provider sandbox and credentials; synthetic or lawfully approved minimized data only. |
| Production | Company operations | Company-owned services and credentials; real data only after regulatory, security and recovery approval. |

Developer owns the reusable private development repository and test environment. Each customer owns its production repository and resources. A Vercel preview must target approved test infrastructure, never default to production. Staging can be company-owned for final acceptance. Prevent shared credentials, database URLs or buckets across environments. No real data on personal laptops by default.

### 5.1 Expected setup after planning approval

1. Initialize Git in the existing root; preserve the seven documents. Create `.gitignore` and safe configuration templates before the first commit. Create a private GitHub repository without overwriting local history.
2. Pin runtimes and dependency resolution. Scaffold backend and frontend only after explicit Phase 01 approval. Keep `mobile/README.md` only; do not create mobile application files unless mobile scope is separately approved later.
3. Configure a local PostgreSQL instance with a dedicated application database, user and required extension support; document OS-specific setup if needed. Use migrations, not manual production table edits.
4. Add settings validation, health checks, synthetic fixtures and basic CI. Confirm a clean clone builds and migrates before starting feature slices.

Illustrative backend commands after scaffolding, from `backend/`:

```bash
python -m venv .venv
# Activate the virtual environment using the local operating system's command.
python -m pip install -r requirements-dev.txt
python manage.py migrate
python manage.py check
python manage.py test
python manage.py runserver
```

Illustrative web commands after scaffolding, from `frontend/`:

```bash
npm ci
npm run lint
npm run typecheck
npm run build
npm run dev
```

Define these npm scripts and actual requirements files before using the commands. These are proposed runbook steps, not executed commands. Use Windows-compatible instructions in the final README where necessary.

### 5.2 Configuration contract

Examples of expected names (finalize in actual settings and deployment templates):

| Configuration | Example keys | Scope |
|---|---|---|
| Backend | `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DATABASE_URL` | Server only; environment-specific |
| Browser access | `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | Backend allowlists; exact auth topology OPEN-07 |
| Web | `NEXT_PUBLIC_API_BASE_URL` | Public endpoint only, not a secret |
| Future mobile (if separately approved) | Public API origin only | No current app config or client bundle; never embed private keys |
| Storage | `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY` | Server only; public and private access separated |
| Providers | `PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY` | Backend-only Fernet key for the owner-entered sandbox credential vault; no provider calls or charges. Production provider keys/webhook credentials stay disabled pending OPEN-04/08 approval. |
| Operations | `APP_ENV`, monitoring endpoint and release ID | Per environment; no credentials in logs |

Use explicit environment parsing and fail startup safely if required values are absent. Production must reject debug mode, insecure placeholders and unapproved configuration. Do not put private secrets in `NEXT_PUBLIC_*`, any future mobile bundle, frontend bundles, Docker build args, Git history or AI prompts. `.env.example` contains only safe placeholders and instructions. `.gitignore` covers actual environment files, private exports, logs, signing material, dependencies and build output; explicitly allow committed example templates. If a secret ever enters history, revoke/rotate it and review the history; deleting the file is not enough.

## 6. Security, privacy and compliance engineering

Use OWASP ASVS as a practical review checklist, not a claim of certification. Apply the project's privacy and compliance constraints before real data is imported or affected services are activated.

| Area | Required controls |
|---|---|
| Authentication | Implemented web foundation: framework password hashing, session auth, CSRF and owner-managed specific staff permissions. MFA, recovery/verification provider, broader abuse controls and future mobile auth remain subject to OPEN-07. |
| Authorization | Server-side RBAC and per-object/field scope; deny by default. Check customer ownership, active staff and applicable permission on each action, download, nested object and idempotent replay. |
| Owner/staff boundary | Owner-only account, permission and dashboard-branding APIs; staff navigation and UI controls follow assigned operational permissions. Client route hiding is not a security boundary. |
| Government access coordination | Keep the internal integration journal separate from official provider access. Fixed provider/action allowlists, active staff session, explicit view plus add permissions, no free text/credentials/business references in the journal, no external calls, and no route to edit/delete an event. The journal is not evidence of provider action. A distinct sandbox credential store is owner-only, encrypted at rest with a dedicated server key, no-store, and has no consumer or external side effects. |
| Web transport | HTTPS; secure cookies if used; CSRF and CORS according to actual topology; no wildcard trusted origins with credentials. Validate headers, output encoding and safe CMS content. |
| Personal information | Minimize identifiers; mask public projections; restrict private documents and exports; protect transit and at-rest storage according to risk. Approve retention, access logging and deletion/legal holds (OPEN-07). |
| Files/Excel | Validate size, type and structure; reject unsafe archives/active content, do not evaluate formulas or execute macros, bound resource use, scan files as approved, private object keys and scoped downloads. Import matching must not bypass assignment or readiness rules. |
| Financial actions | Provider-authorized hosted/tokenized payment; no PAN/CVV storage; authenticated and deduplicated webhooks; controlled refunds and reconciliation. Disable unverified payment routes (OPEN-04/08). |
| Return evidence | No raw OTP or identity numbers in logs; attempt limits, replay protection and auditable physical receipt/rejection with reason. Delivery-receipt code limits are approved at 10-minute expiry, 5 failed attempts, 60-second cooldown and 3 reissues maximum; return-code limits remain open. Protect evidence and worker rights; no automatic punitive decision. |
| CMS | Permission-controlled preview/publication/retirement; validate colors, links and media; no arbitrary script/HTML execution; do not change historical terms or executable business logic through content. |
| Infrastructure | Restrict service accounts, database roles and storage access; use managed secrets and controlled key rotation; back up securely. Avoid public DB exposure and unnecessary privileged access. |
| Supply chain | Review dependencies, licenses, vulnerabilities and CI permissions; scan source for secrets; investigate findings before release. |

Use appropriate audit records for sensitive changes: actor, action, reference, timestamps, result and reason where applicable. No ordinary feature edits audit history or approved snapshots. Separate operational diagnostic logging from business audit evidence. Define incident reporting, access revocation and retention ownership before handover. Official Saudi recruitment, temporary service, privacy, contract, identity, payment and data-transfer obligations must be checked with competent parties; this document does not certify compliance. In particular, no unofficial government automation or unapproved direct collection route may be enabled.

## 7. Testing and quality gates

Test observable business guarantees, not merely successful requests or high line coverage. Use synthetic data and a real PostgreSQL instance with the required extensions. SQLite must not be the acceptance database for lock, exclusion or transactional tests. Keep tests deterministic; inject a controlled clock in time-dependent cases. For concurrent tests use separate database connections and committed fixtures (e.g. Django TransactionTestCase where appropriate); synchronize attempts and assert final database facts. Include tests that fail if the protection is removed.

| Test level | Minimum responsibility |
|---|---|
| Unit | Pure period/pricing rules once approved, state transitions, visibility predicates, validation, permission policies, adapter mapping. |
| PostgreSQL integration | Migrations, constraints, transactional rollback, lock ordering, simultaneous allocation/capacity attempts, actual assignment and readiness. |
| API and authorization | Request/response schemas, stable errors, object/field access, role denial, idempotency, conflicts, public projections and file access. |
| Integration coordination | Anonymous/customer/unassigned-staff denial, owner and delegated view/add scopes, extra-field and unknown-choice rejection, missing/invalid key, duplicate and conflicting retries, append-only route shape, and PostgreSQL same-key concurrency. Never describe SQLite as concurrency evidence. |
| Provider contract | Sandbox or controlled fakes for authenticated callbacks, duplicated/late events, timeouts, reconciliation and notification delivery; real sandbox verification before activating providers. |
| Web | Current customer and staff workflows, RTL, dates, loading/error/pending states and responsive behavior. Native mobile device checks are deferred until separately approved. |
| System/UAT | Complete authorized journeys and exceptional cases against a staging release; company users validate operational behavior. |
| Recovery/performance | Representative synthetic load, measured p50/p95/p99/error rate and resource use, restore exercise and rollback rehearsal. Targets require OPEN-09 agreement. |

### 7.1 Minimum traceability matrix

| Acceptance IDs | Required release evidence |
|---|---|
| AC-01–02 | Anonymous discovery, authentication gate, public redaction, cross-customer and unauthorized document access denial. |
| AC-03–04 | Parallel overlapping allocation and last-slot tests; closed/invalid slot refusal; one compatible outcome only. |
| AC-05–06 | Advance clock beyond planned end; actual custody remains open, overdue visible, all channels block incompatible booking; rejected claim cannot release. |
| AC-07–09 | Wrong/expired/reused code, reissue race, duplicate receipt, transactional failure injection, valid receipt plus independent readiness gate. |
| AC-10–11 | Admin/import/scheduled bypass attempts fail; extension or replacement conflicts do not alter approved facts. |
| AC-12–13 | Snapshot remains unchanged after profile/price edits; authenticated payment verification, duplicates, late events, amount/currency mismatch and ambiguous refund handling. |
| AC-14–15 | Direct unauthorized actions rejected; malformed/duplicate Excel rows and stale preview/retry produce explicit safe outcomes. |
| AC-16–18 | CMS changes take effect without deployment; retired service retains history; carousel channel, schedule, ordering and RTL behavior verified. |
| AC-19–20 | Reporting basis and incomplete expenses disclosed; unapproved official/payment path cannot be activated. |
| AC-21 | Clean independent installation with new credentials and no previous company data or developer-account dependency. |
| AC-22–23 | Concurrent firm-commit attempts depending on unverified return are denied; existing confirmed future reservations are preserved, flagged and protected from conflicting handover. |
| AC-24 | Availability queries require a service and offset-aware interval, return scoped advisory outcomes and are revalidated during commitment. Public worker-directory reads are a separate profile-discovery operation and explicitly report availability as not assessed. |
| AC-25–26 | Staff direct calls cannot read or mutate owner controls; owner branding writes persist, validate allowlisted HEX tokens and render in both portals. |
| AC-27 | Browser checks cover role-scoped navigation/search, account identity, Riyadh date/time and responsive shell behavior. |

Maintain the INV-01–09 traceability from document 02 and the persistence checks in document 04. A failure in any mandatory invariant blocks the affected release. Do not waive an invariant because a demo looks complete. Record actual commands, environment, commit SHA, observed results and outstanding issues. Do not claim a skipped or mocked-only check is a passed production integration test.

### 7.2 Definition of done (per feature slice)

- Approved scope and relevant OPEN decisions identified; acceptance conditions and ownership understood.
- UI, backend and database changes integrated; no parallel authoritative business logic in clients.
- Permission, success, invalid input and failure paths tested; concurrency tests added where relevant.
- Migration and API compatibility reviewed; docs, OpenAPI and runbook changed if necessary.
- Required CI passes; no unresolved release-blocking correctness or security issue; code review completed.
- Agent reports exact changed files, tests run, results, known limitations and remaining risks.

### 7.3 Internal staff-ticket slice verification

The approved synthetic-demo file mode is feature-flagged and defaults off. Its allowlist is limited to signature-checked PDF, PNG and JPEG files up to 5 MiB. The browser may offer the upload control only when the authenticated API config says it is enabled; the server remains authoritative. Keep bytes out of JSON, require requester/current-assignee/owner access for every download, set private no-store and `nosniff` headers, and allow only the owner to clear stored bytes. Never log file content, account credentials, private identifiers or challenge values. Current demo uploads are not malware-scanned, do not have a retention/hold policy and must not contain real customer, worker, contract or finance data. Resolve OPEN-07 and choose an approved production file-storage, scanning, retention and incident-response design before enabling real files.

The ticket domain must test anonymous/customer denial, unrelated-staff object denial, participant access, owner-only reassignment/removal, malformed signatures and extension, size bounds, same-key retry and changed-payload conflict, rollback on failed attachment persistence, and stale/concurrent status updates using separate PostgreSQL connections. SQLite can check request behavior but does not prove row-lock acceptance. Do not add external ticket notifications while OPEN-10 is unresolved.

## 8. GitHub workflow and CI/CD

Keep one stable `main` branch with short-lived feature branches and reviewed pull requests (self-review and automated checks are acceptable for a solo developer; seek independent review for sensitive payment, security and concurrency changes). Do not require a permanent `develop` branch unless the release workflow actually needs it. Protect `main` with required checks where account capabilities permit; do not grant agents unrestricted production deploy permissions. Use conventional descriptive commit messages and release tags such as `v1.0.0` only after the appropriate gates.

| CI stage | Required checks |
|---|---|
| Pull request | Locked installs; Python lint/format, Django system checks, migration drift check, PostgreSQL integration tests; web lint/typecheck/unit tests/build. Add mobile checks only after separately approved mobile scope exists. |
| API and boundary checks | Generate/validate OpenAPI; compare compatibility with supported clients; run import-boundary check and review cross-context writes. |
| Security | Secret scan, dependency vulnerability/license checks; actionable remediation and documented review. No production secrets in PR jobs or untrusted code execution. |
| Merge to main | Produce traceable build/release candidate and deploy to authorized staging where configured; run smoke and critical E2E tests. |
| Production release | Explicit company-authorized approval; known commit/tag, migration and recovery assessment, UAT/security gates, controlled deployment and post-release smoke checks. |

Suggested backend checks include `python manage.py check`, `python manage.py makemigrations --check --dry-run`, migrations on a fresh PostgreSQL database, and `python manage.py test`. For production settings also run `python manage.py check --deploy` and review warnings. Frontend checks explicitly run lint, typecheck and build; a successful build is not proof of lint success. Use Playwright for critical browser journeys once implemented. Configure workflows when scaffolding, then document exact executable commands. No pipelines have been created or executed here.

Ensure GitHub Actions uses minimal permissions, reviewed/pinned action versions, protected secrets and trusted release jobs. Separate staging and production deployment targets. Do not allow automatic production releases from arbitrary feature branches or unreviewed agent commits. If the selected hosting plan cannot enforce a desired gate, use an explicit manual release procedure rather than silently weakening it.

## 9. Production performance and operational reliability

Start with one appropriately sized backend service and managed PostgreSQL, not distributed infrastructure. Do not set a concurrency or latency guarantee until the workload and resources are known. Measure critical API read/write paths, p95/p99, error rates, query counts, database connections, lock waits, CPU/memory and storage behavior. Test steady load, bursts and competing operations in staging. Keep pagination bounded, inspect execution plans, avoid N+1 reads and long transactions, and profile before caching or scaling.

Use structured redacted logs and correlation IDs, service health/readiness checks and error monitoring. Record release identifiers so incidents can be traced to a commit. Define actionable alarms for sustained errors, failed jobs, unresolved payment reconciliation, overdue operational exceptions and backup failures. Monitoring must not expose sensitive data or imply that an alert closes a business process.

For required asynchronous effects, use persisted intent/delivery state and a company-authorized scheduled runner with bounded retries, safe claim/lease behavior and duplicate-safe effects. Revalidate current state before acting. Scheduled tasks may notify overdue returns, expire unfulfilled planned holds under the approved protocol, and process due notifications; they must never infer physical return from time. Promotional eligibility must be evaluated at read time even if a scheduled update or cache refresh fails. Prefer direct local operations for ordinary synchronous commands. Add Redis, a broker or additional workers only after evidence and an architecture decision.

Before production agree workload, latency/error budgets, uptime objectives, backup frequency/retention, recovery point objective (RPO), recovery time objective (RTO), alert recipients and support ownership under OPEN-09. All numerical targets remain unset in this planning document.

## 10. Independent delivery, deployment and rollback

The following procedure is the intended handover model, not a claim about current account access or provider transfer features. Confirm provider plans, supported runtimes, regions, commercial use, storage and backup capabilities, extensions and legal data-transfer conditions before creating production resources. If Vercel/Render cannot satisfy an approved requirement, choose an appropriate alternative through an ADR rather than bypassing the requirement.

| Resource | Development | Company production |
|---|---|---|
| GitHub | Developer-owned reusable private repository | Company-owned private repository containing the agreed clean release |
| Vercel | Developer test project if needed | Company-owned web project, `frontend/` root |
| Render | Developer test service if needed | Company-owned backend service, `backend/` root, or documented equivalent |
| PostgreSQL | Local/staging synthetic databases | Independent managed database and credentials; approved region |
| Object storage | Test bucket | Independent public-approved/private storage and access policy |
| External services | Sandbox credentials | Company-owned authorized payment/notification/official accounts |
| Mobile | Out of current scope | Future build/signing/store setup only after separate scope approval |

### 10.1 Repeatable company deployment procedure

1. Obtain written approval of delivered scope, reuse rights, company identity and hosting/data-processing arrangements. Ask the company to create its accounts and grant temporary scoped access; never request its owner password or use the developer's payment credentials.
2. Freeze an approved baseline tag. Copy only agreed source and tracked release assets into a clean staging directory; exclude `.git` history unless expressly included, `.env` secrets, private exports, backups, test customer data, signing keys, caches and developer-only settings. Inspect tracked files too; a `.gitignore` alone cannot remove existing secrets. Scan source and verify clean contents. Initialize a separate repository if delivering a fresh history; push only to the verified company destination with authorized write access. Never alter or force-push the developer baseline. If destination already has history, reconcile with the owner before pushing.
3. Verify company repository ownership, release contents and reproducible builds. Configure new backend service, managed PostgreSQL, storage and authorized scheduler; set environment variables and restricted service roles. Validate migration privileges and required PostgreSQL features. Run the documented build/start commands with a production WSGI server (e.g. Gunicorn on a supported Linux host); never Django's development server. Run migrations as a controlled one-off/pre-deploy step supported by the selected hosting plan, not blindly on every replica startup.
4. Configure company web project from the company repository, correct application root, pinned runtime, locked install and build command. Set company API origin, HTTPS, allowed hosts/origins, authentication configuration and domain/DNS. The base contract verifies customer and staff web against the same API. A future mobile client requires separate scope approval; no private provider credentials belong in any client build.
5. Seed only approved system roles, permissions and neutral defaults. Create the initial company administrator through a secure bootstrap process; no default shared password. Configure logo, colors, service offerings, schedules, footer and promotions through authorized CMS/settings. Never seed prior company records. Validate Excel mapping and existing actual assignments separately before real import; unresolved custody must not become available by default.
6. Configure approved integrations and webhook endpoints, verify their sandbox paths, and enable live routes only after OPEN-04/08 and company authorization. Complete smoke tests, UAT, access tests, monitoring and a restore rehearsal. Confirm backup and operational responsibilities before accepting live traffic.
7. Deliver repository, service inventory, configuration key names (not secret values in documents), deployment/restore instructions, API/schema and known limitations. Transfer operational control, verify the company can deploy without the developer, and revoke unnecessary developer access. Rotate temporary credentials as appropriate. Record acceptance and the contracted defect warranty boundary.

### 10.2 Release and recovery procedure

Every schema change is a reviewed Django migration. Test clean installation and upgrade from supported release snapshots; check data conflicts before adding constraints. Use expand/backfill/validate/contract where compatibility matters. Do not edit applied migration history or execute destructive ad-hoc SQL on production. Before a risky release, confirm a recent recoverable backup and compatible rollback path; use an agreed maintenance window if required.

Record previous known-good application version, database migration state and deployment configuration. If a release fails, stop rollout and assess schema compatibility before rolling back the application. Never assume a code rollback reverses database changes. Prefer a corrective forward migration when appropriate. Restore only under authorized incident procedure, with explicit assessment of lost or duplicated operational/financial events. Reconcile actual worker custody, active commitments, payments and provider outcomes after recovery before reopening affected writes.

Back up PostgreSQL and necessary private objects/metadata under the approved retention/access policy. Restore into an isolated environment, check object references, contracts, active assignments, financial records and authentication; record measured recovery duration and data-loss window. Provider backup existence alone is not a completed restore test.

## 11. Documentation and AI-agent operating rules

`README.md` must explain prerequisites, supported runtime versions, local setup, commands, test data, configuration and how to deploy independently. Keep the seven planning documents focused on their designated responsibilities. Store ADR updates with document 03 (or linked decision records only when justified); revise downstream contracts if decisions change. Generate OpenAPI from implementation and keep it versioned/reviewable. Maintain a concise production runbook in `deployment/` covering onboarding, release, rollback, backup/restore, monitoring and provider setup.

The root `AGENTS.md` is the enforceable agent operating contract and must stay synchronized with these engineering controls. Its mandatory operating principles include:

- Read overview and relevant design sections before each change. Follow the implementation stage; do not build unapproved features or invent an unresolved policy.
- Present intended changes and affected requirements/invariants, preserve module ownership, use existing conventions, avoid unnecessary abstractions and do not duplicate authoritative rules.
- Never bypass tests, constraints or permission checks to make a demo succeed. Do not suppress meaningful failures, silently change acceptance criteria or claim unexecuted tests passed.
- Do not access real personal data, production databases or external live payment services during development without specific authorization. Keep secrets out of logs, prompts, Git and artifacts.
- Do not push to company repositories, deploy, migrate or perform destructive actions without the appropriate authorization and verified target. Preserve the reusable baseline and customer confidentiality.
- After each slice, report actual evidence and blockers. Stop on conflicts between documents or unresolved decisions affecting correctness and obtain a documented resolution.

## 12. Foundation review and outstanding decisions

The foundation is accepted only when the reviewed scaffold, not this document alone, demonstrates the following:

- [ ] Repository structure, clean clone, exact runtime/dependency locks and build commands verified.
- [ ] Local PostgreSQL and CI PostgreSQL can apply required migrations and constraints; real concurrency test harness established.
- [ ] Environment separation, secret handling, restricted access and fail-safe production configuration verified.
- [ ] Module ownership checks, explicit commands and protected-transition test strategy established.
- [ ] CI runs required checks, preserves evidence and cannot deploy arbitrary code to production.
- [ ] Independent delivery and recovery procedure reviewed; final hosting and operational responsibility confirmed before release.

OPEN-01–04, OPEN-06, OPEN-08 and OPEN-09 remain unresolved as in document 01. OPEN-05 is partly resolved: no new firm commitment may rely on unverified physical return; retain/risk-flag existing future reservations and block conflicting handover. Temporary holds and capacity scope remain open. Delivery-code policy is approved (10-minute expiry, 5 failed attempts, 60-second cooldown, 3 reissues maximum); return-code policy remains open. OPEN-10 is resolved to web-only base contract with mobile as a future extension; notification channels/providers remain open. For OPEN-07, customer email/password, owner-created staff accounts and specific server permissions are approved. Sandbox credentials are limited to synthetic values and owner-only encrypted storage; real personal data, production payment credentials, key rotation/recovery, retention and production provider activation remain gated. Development uses synthetic data only. Evidence belongs in `IMPLEMENTATION-STATUS.md`.

**Next:** continue only owner-authorized slices. The dashboard and staff-ticket slices remain partial; do not mark Phase 01 or full Phases 08–09 complete until their documented gates, security review and evidence are recorded. This document remains a proposed engineering baseline; implementation claims belong in `IMPLEMENTATION-STATUS.md`.


## Systems and performance verification addition (2026-12-30)

System-control checks cover allowed and denied roles, including denying a non-staff account even if it has a delegated permission, direct API bypass attempts, CSRF, owner/delegated view and change permissions, view-before-change enforcement, invalid and unavailable maintenance state, stale revision conflicts, audit history, ETA expiry and fail-closed database errors. Test row locks and concurrent revision writes on PostgreSQL; SQLite is not evidence for those guarantees. Verify the owner-only recovery route while full maintenance is enabled and ensure other owner business APIs are blocked.

Measure route-entry and selected dynamic chunks separately for backend-enabled and local-demo builds; then use the same browser/device and synthetic API scenario for navigation timing and transfer comparison. Record raw evidence, device/build/configuration and repeated samples. Do not extrapolate the reduced mode-router entry to the full selected application, and do not claim 5?10? improvement without an agreed and reproducible OPEN-09 test.
