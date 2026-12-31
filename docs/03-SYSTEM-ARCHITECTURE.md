# Recruitment Management Platform
## 03 — System Architecture

| Field | Value |
|---|---|
| Version | 1.0 |
| Status | Proposed architecture baseline — pending review |
| Upstream | `00-PROJECT-OVERVIEW.md`, `01-PRODUCT-REQUIREMENTS.md`, `02-DOMAIN-MODELING.md` |
| Downstream | `04-DATABASE-AND-API.md`, `05-ENGINEERING-FOUNDATION.md`, `06-IMPLEMENTATION-PLAN.md` |
| Architecture | Modular Monolith with practical Strategic DDD |
| Deployment model | White-label; independent single-company installation |

## 1. Architectural objectives and scope

Design a maintainable, responsive, secure business system for recruitment and domestic workforce services. The architecture must protect the nine domain invariants (INV-01–09), preserve historical records, allow independent customer deployments and permit routine branding/content changes without code changes. It must remain practical for a solo developer and understandable to a future maintainer.

The previous documents define scope and proposed domain semantics. This document defines how those responsibilities are organized and coordinated in software. It does not introduce product features, approve legal workflows, settle outstanding business policies, prescribe a final database schema, or authorize implementation. `AN` is a fictional presentation identity; it must never become a hard-coded product dependency.

**Primary quality drivers:** correctness and security before convenience; clear ownership before abstractions; measured performance before optimization; repeatable deployment before customer-specific forks. Keep the architecture small enough to change. Do not substitute visual completeness for operational correctness.

## 2. Architecture style and technology baseline

| Concern | Proposed choice | Reason / constraint |
|---|---|---|
| Backend | Django + Django REST Framework, Python | One authoritative application, transactional workflows and ordinary framework conventions. |
| Architecture | Modular Monolith | In-process calls and local database transactions; no distributed business consistency problem by default. |
| Persistence | PostgreSQL | Relational integrity, transactions, concurrency controls and query performance. |
| Web | Next.js + TypeScript + Tailwind CSS | Public website, authenticated customer area and staff/owner administration; one web project initially. |
| Mobile | Future customer extension only; React Native/Expo are unapproved future options | Outside the current web-only base contract. If separately approved, it will consume the same reusable backend API. Do not scaffold or install now. |
| Integration | HTTPS REST; provider-specific adapters | Explicit API contracts and isolation of external details. |
| Files | Protected object storage; database metadata | Keep private documents separate from public approved media; no dependence on ephemeral application disk. |
| Source control | Private GitHub repositories | One reusable product baseline; independently delivered company repository. |
| Hosting | Vercel for web, Render for backend, suitable managed PostgreSQL and storage | Preliminary choice; validate feasibility, region, transfers, availability and cost against OPEN-09 and compliance requirements. |

Use supported, compatible versions selected and pinned in document 05. Do not add microservices, Kubernetes, a message broker, Redis, an event bus, a separate reporting warehouse or a generic workflow engine by default. Introduce any of these only when an evidenced requirement warrants an ADR and explicit review. The architecture does not depend on them.

## 3. System context and container topology

```mermaid
flowchart LR
    V[Visitor / customer] --> W[Next.js website and customer portal]
    V -.-> M[Future customer mobile client, separately approved]
    S[Employee / company owner] --> W
    W -->|HTTPS API| B[Django REST API and business modules]
    M -.->|HTTPS API, if approved| B
    B --> D[(Company PostgreSQL)]
    B --> F[Company object storage]
    B --> P[Approved payment provider]
    P -->|Authenticated webhook / verified result| B
    B --> N[Approved notification providers]
    B -.->|Only if officially authorized| G[Government services]
    B --> O[Restricted logs and monitoring]
```

The diagram is logical, not a commitment to a specific vendor configuration. The current base contract includes the customer website and staff/owner web portal. The mobile client is a future extension only and is not part of current implementation. The web admin is an authenticated section of the web application, not a privileged alternate backend. Current and future clients must use the same application commands and permissions; no client may mutate business records directly. Private file downloads are mediated by backend authorization (or short-lived scoped access issued by it). An authorized scheduled runner may execute Django commands for due work; it is not a second business service.

## 4. Module map and data ownership

The following twelve logical contexts preserve document 02. One Django app per context is a reasonable starting point, not a mandate for identical folder structures or separate deployable units. A context can be split internally as complexity warrants; do not combine independent facts merely to simplify UI rendering.

| Context / proposed package | Owns | Public collaboration surface (conceptual) |
|---|---|---|
| Identity & Access / `identity` | Accounts, staff access, permissions, role assignments | Resolve actor, check permission and active account |
| Customers / `customers` | Customer profile and permitted identifying/contact data | Read authorized customer facts; update profile |
| Workforce / `workforce` | Worker profile, documents, readiness, restrictions, Excel import | Read approved public profile projections separately from eligibility facts; apply approved readiness/restriction change; import validated records |
| Recruitment / `recruitment` | Candidate, recruitment case, milestones, official references | Submit/review case; record approved milestone |
| Rental & Scheduling / `rentals` | Rental request, planned commitment, actual assignment, appointment policy/capacity, final availability decision | Submit/review request; confirm allocation; validate availability; activate/release assignment; extend/reschedule |
| Handover & Return / `handover` | Physical transfer evidence, claims, verification attempts, receipts, movement history | Record verified handover; request/reject/verify return; read evidence |
| Contracts / `contracts` | Terms, approved snapshots, amendments, official contract references | Draft/approve under authorized workflow; read approved prerequisites |
| Payments & Finance / `finance` | Obligations, verified payments/refunds, expenses, settlement inputs | Read financial prerequisites; apply verified results; record authorized financial changes |
| Customer Support / `support` | Customer cases/complaints/disputes and a separate internal employee-ticket workflow | Enforce case/ticket object scope and staff-ticket state; request authorized resolution by another owning context without writing its protected records |
| Notifications / `notifications` | Notification and delivery records | Enqueue permitted notification; deliver/retry independently |
| CMS & Site Management / `cms` | Branding, categories, offering configuration, content, hero and promotional carousel | Read effective published configuration; validate/publish/retire content |
| Reporting & Operations Views / `reporting` | Read-oriented worklists and metrics; no transactional truth | Read scoped projections and reports |

**Ownership rule:** only the owning module's command/service may write its protected records. A foreign key or read join does not grant write ownership. Audit records and protected storage are shared infrastructure, not alternative business authorities. Official integration references remain owned by the relevant business context.

## 5. Dependency boundaries and internal structure

### 5.1 Dependency direction

Use explicit application orchestration for cross-context workflows, with direct in-process calls. The orchestration layer coordinates existing domain commands; it must not duplicate their rules or grow into a second business domain. It can start as a small `workflows/` package for multi-context operations; simple single-context actions do not need it. Framework endpoints and scheduled commands call application use cases, never unrestricted model mutations.

```mermaid
flowchart TD
    E[HTTP endpoints / scheduled commands] --> W[Cross-context workflow functions]
    E --> A[Single-context application services]
    W --> A
    A --> R[Owning module rules and models]
    A --> I[Approved internal interfaces / infrastructure adapters]
    R --> DB[(PostgreSQL)]
    I --> X[External providers / storage]
    Q[Reporting and read selectors] --> DB
    E --> Q
```

Arrows represent code/use dependencies, not a literal database schema. Django models may use the ORM directly; no mandatory abstract repository layer is implied. Infrastructure adapters may implement interfaces defined by their consuming module. Domain code must not import the HTTP or UI layer or execute network I/O as an implicit model side effect.

| Caller | Allowed interaction | Prohibited shortcut |
|---|---|---|
| Web/mobile | Versioned backend endpoints; presentation-only validation | Direct database calls, local authority on price/availability/permission |
| Module endpoints | Own application service or explicit workflow | Writing another context's models |
| Cross-context workflow | Public commands/selectors of involved contexts, transaction coordination | Editing protected fields directly or replicating eligibility logic |
| Rental | Workforce facts, CMS supported offering configuration, applicable contract/finance prerequisite reads | Changing physical receipt, readiness, contract or payment facts |
| Handover, Contracts, Finance, Workforce | Own rules; cross-context mutations via workflow | Reciprocal imports and hidden cascading state changes |
| Reporting | Scoped read selectors or explicit read-only query joins | Writing operational states or making final availability decisions |
| Notifications | Committed event/intent data and delivery state | Releasing allocation or approving payments/contracts |
| Common infrastructure | Technical utilities and narrow abstractions | Importing business modules or becoming a dumping ground for rules |

Keep imports acyclic: the orchestration package may depend on module public interfaces; modules must not import it back. A module needing facts from another may use a narrow read interface or receive validated facts through the coordinating workflow. Prefer the latter when a direct dependency would form a cycle. Where correctness depends on those facts, acquire the appropriate lock/revalidate inside the transaction, not from an earlier UI read. Cross-module ORM references are permissible for persistence integrity and explicit read projections; they do not authorize bypassing public write operations. Document and test important dependency restrictions in document 05.

### 5.2 Minimal module shape

```text
backend/
  config/                    # Django settings, routing, process wiring
  apps/
    rentals/                 # Representative context, not a universal template
      models.py              # Persistence and local invariants
      services.py            # Authorized commands / use cases
      selectors.py           # Read queries when useful
      api/                   # DRF views and serializers
      tests/                 # Unit and database integration tests
    workforce/
    handover/
    ...                      # Other contexts as implemented
  workflows/                 # Only explicit multi-context coordination
  common/                    # Small shared technical primitives
```

This is illustrative; finalize the repository and tooling in document 05. Split files when justified, not preemptively. Avoid generic base services, duplicated DTO/model hierarchies, automatic cross-context Django signals and patterns introduced purely for architectural appearance. An endpoint validates request shape; the application command checks authorization, policy and invariant guards; the ORM/database protects persistence. All write entry points, including management commands, import and staff tools, must follow this path. Disable or restrict generic model editors for protected state.

## 6. Critical consistency and concurrency architecture

Use PostgreSQL as the authoritative transactional store. An availability response is advisory until a protected command commits a valid allocation. Application validation alone, a cached flag, a frontend check, or a process-local mutex is insufficient when multiple processes accept requests.

### 6.1 Coordination protocol

- For any operation that can affect a worker's commitment, actual assignment, readiness or eligibility, acquire a consistent worker-level database lock inside the transaction, then re-read authoritative facts. A locked persistent worker row is a practical candidate coordination anchor; all competing writers must use the same protocol.
- If the operation consumes appointment capacity, also lock its relevant capacity record(s) and re-evaluate the approved policy. Use a documented deterministic order for locks across workers, capacity records and other affected aggregates. Define this order and persistence constraints in document 04.
- Keep a database uniqueness guard for at most one open actual assignment and an appropriate overlap guard for incompatible planned commitments where the final interval/policy model permits it. An exclusion constraint over committed intervals is a candidate, not a replacement for actual assignment/readiness checks. Expired holds must be explicitly released under the same coordination protocol if holds are approved.
- Perform authorization, state/eligibility revalidation and protected writes in a short `transaction.atomic()` operation. Never hold database locks while waiting for a payment provider, message service, user interaction or file transfer.
- Return a meaningful conflict result for business conflicts. Handle deadlocks/transient serialization failures with bounded whole-transaction retry only when safe; never retry external side effects blindly. Final isolation, locking, constraints and idempotency contracts are specified in document 04 and verified using PostgreSQL integration tests.

### 6.2 Transaction boundaries

| Operation | Atomic business outcome | After commit / outside transaction |
|---|---|---|
| Submit rental request | Create authorized request; no implied commitment | Notify review queue if configured |
| Confirm allocation or approved hold | Revalidate worker, interval, effective commitments, actual assignment, approved prerequisites and capacity; write consistent commitment and applicable appointment reservations | Notify / refresh advisory views |
| Record actual handover | Verify prerequisites and exclusivity; the customer presents the approved six-digit delivery-receipt code and an authorized employee matches it; record one effective handover receipt and activate assignment together | Customer confirmation notification |
| Request or reject return | Record claim, challenge metadata or reason, and accountable audit evidence; no assignment release | Notify relevant party/staff |
| Verify actual return | Validate authorized staff, physical receipt attestation and challenge; consume challenge, create exactly one effective receipt, end actual assignment and apply a non-bypassing readiness gate together | Deliver receipt notification; retry delivery separately |
| Clear readiness or set restriction | Apply approved readiness change under same worker coordination protocol; do not release actual assignment | Update derived view |
| Extend/reschedule/replace | Validate conflicting commitments, applicable agreement and financial prerequisites; atomically update local facts only when approved; preserve prior terms/evidence | External amendment/payment steps separately reconciled where required |
| Approve contract | Fix approved snapshot/version and required approval or official reference | Protected document rendering/delivery if needed; retry without altering approved terms |
| Apply verified payment/refund | Deduplicate trusted financial event/effect; validate reference, amount and currency; update authoritative finance records | Evaluate authorized workflow prerequisites via explicit command; reconcile unexpected outcomes |
| Publish CMS content | Validate content, permissions and supported configuration; commit new published version/fields | Revalidate applicable presentation cache |
| Commit workforce import | Apply previewed authorized changes using normal workforce commands and worker guards; use approved batch/row atomicity | Store outcomes; generate authorized report |

A transaction is local to the business operation, not the entire customer journey. Where payment or an official action cannot share a local transaction, preserve independent pending/verified outcomes and resume only through explicit guarded steps. Never fake a distributed atomic commit.

### 6.3 Return and overdue handling

```mermaid
sequenceDiagram
    participant U as Customer web (future mobile only if approved)
    participant H as Handover API
    participant S as Authorized employee
    participant X as Return workflow
    participant D as PostgreSQL
    U->>H: Request return confirmation
    H->>D: Record claim and protected challenge
    H-->>U: Six-digit code (authorized customer)
    Note over S,H: Staff task does not establish receipt
    U->>S: Physical return and code
    S->>X: Attest receipt and submit verification
    X->>D: Begin transaction; lock; revalidate actor, assignment and challenge
    alt All guards satisfied
        X->>D: Consume challenge; record receipt; release assignment; apply readiness gate; audit
        D-->>X: Commit
        X-->>S: Verified return; availability still conditional
    else Failed verification / physical receipt not confirmed
        X->>D: Record permitted attempt outcome; no release
        X-->>S: Rejected or pending review
    end
```

The approved delivery-receipt code is separate from the return challenge. A matching customer-presented code submitted by an authorized employee confirms the handover receipt for that customer and attempt. The delivery code is six digits, expires after 10 minutes, allows at most 5 failed attempts, requires a 60-second cooldown before reissue and permits at most 3 reissues. Persist attempt/cooldown/reissue state atomically and serialize concurrent verification/reissue so only one effective receipt is created. It cannot prove return or readiness, and it cannot create contract or payment facts. Return remains distinct: its customer code proves possession of that challenge, not physical return or legal liability; staff verify actual receipt. Return-code policy remains open. Do not roll back committed failed-attempt counters when rejecting a code; success retries return the existing effective outcome to an authorized actor. Delivery channel, representatives and exception process remain OPEN-01/04/07.

Availability is calculated from effective policy, actual assignment, readiness/restrictions, planned commitments and appointment constraints. Availability queries require a service/offering and a start/end period, return a scoped advisory result, and never assert unconditional availability. The expected end time is not an actual return. Overdue conditions are derived from committed facts and current time; jobs may surface/notify them but must not release assignments. Under the approved initial-release rule, no new firm commitment may depend on an unverified physical return, before or after its expected time. Preserve prior confirmed future commitments that become at risk, flag them for review and block conflicting physical handover. No ordinary admin control, import, webhook or alternate interface may bypass this protocol.

## 7. API and presentation architecture

Expose a single backend REST API with a versioned namespace (proposed `/api/v1/`). Document 04 defines exact endpoints, schemas, error codes, authorization and idempotency semantics. Prefer intent-specific commands for protected transitions over a generic `PATCH status` endpoint. Resource CRUD is suitable for ordinary permitted profile and CMS changes, not physical receipt, payment truth or allocation release.

- Separate public professional/catalog projections, authenticated customer resources, and staff operations. Authorization must be enforced per action and record on the backend; route prefixes and hidden UI controls are not security boundaries.
- Use paginated and filtered list queries. Return narrowly scoped response fields; never serialize unrestricted worker/customer model objects into public APIs.
- Preserve planned versus actual timestamps and independent statuses in contracts. A combined display label is allowed only as a derived presentation value. Clients should reload authoritative results after conflicts or mutations and show loading/error/empty/pending states without falsely reporting success.
- Keep the API client-independent and reusable for a separately approved future mobile client; use additive changes for compatible versions and deliberate versioning for breaking changes. Business rules remain authoritative in the backend.
- Organize current web interfaces by features and user journeys. Avoid unnecessary cross-platform UI abstraction. Arabic-first RTL and the off-white/beige/brown example are presentation defaults, not fixed company logic.

## 8. External integrations, background work and recovery

Keep provider-specific code behind narrow adapters owned by the consuming module. Finance owns payment truth, Handover owns receipt evidence, Contracts owns approved agreement references, and Notifications owns delivery outcomes. Neither external providers nor shared adapters may bypass these responsibilities.

**Payments:** use provider-approved hosted/tokenized flows where appropriate. Do not store card PAN/CVV. Authenticate callbacks using the selected provider's documented method and verify reference, amount, currency and result against trusted provider facts. Deduplicate events and effective financial operations; handle out-of-order events, timeouts and late verified payments without resurrecting invalid reservations. Use provider idempotency where supported and reconcile ambiguous outcomes before retrying irreversible operations. Browser redirect success is not confirmation. Exact vendor/official payment route remains OPEN-04/08.

**Government:** disabled/deferred until official access, contract/payment routes and permissions are verified. Authorized manual reference recording is possible only where permitted; no unofficial integration or invented confirmation. Adapter seams need not contain placeholder implementations for every possible government system.

**Internal integrations (approved bounded slices):** the `integrations` module owns the fixed-category, append-only technical-access journal for Musaned, Qiwa and Mudad plus a separate owner-only payment-sandbox credential record. The journal makes no external HTTP requests and has no credentials, provider status, free text or transaction references. Cards remain manual-only/access-unverified. The singleton sandbox record encrypts a bounded owner-entered credential map using a dedicated Fernet key from server configuration. It is not returned by the API, never used for network/webhook/charge behavior, and cannot create a payment fact. Missing or invalid key configuration rejects writes. An audit event stores only the action, owner and timestamp. Employee/customer/anonymous access is denied server-side. Future adapters stay with the module that owns the corresponding business fact and require official access and approval under OPEN-04/08.

**Notifications and due work:** initially use explicit committed notification intents with persisted delivery state where reliable delivery is required. Store the intent in the same transaction as the event when losing it would matter, and process it through an authorized scheduled runner with bounded retry and duplicate-safe handling. Use post-commit callbacks for best-effort wake-up only, not as the sole durable delivery mechanism. Avoid an external broker unless measured volume/reliability warrants it. Overdue checks, document expiry reminders and ad eligibility are idempotent and must revalidate current facts. External I/O failures must not roll back already committed valid operational records.

**Files and imports:** authorize upload, validate type/size and permitted contents, keep private objects inaccessible publicly, and use safe file names/object keys. Define scanning and retention policy before real document handling. Excel processing validates mapping, identifiers as strings, dates and duplicates; staff preview before committing. Revalidate affected records at commit, enforce authorized matching/update policy and record row outcomes. Large imports or document rendering may move to bounded background jobs if profiling or hosting limits require it. Never assign all imported workers an available status by default.

## 9. Security, privacy and audit boundaries

| Boundary | Required architectural control |
|---|---|
| Public internet → API | HTTPS, server-side validation, appropriate throttling and resource limits; strict allowed origins for browser access |
| Authentication | Established framework mechanisms; secure session/token handling for current web and any future separately approved mobile client, expiry/revocation and privileged-account protection; exact method OPEN-07 |
| Authorization | Backend RBAC plus object-level access and permitted field scope; deny by default; owner accounts are not exempt from invariants |
| Browser security | CSRF protections for cookie-authenticated writes; secure cookie settings and content/output escaping; no arbitrary CMS HTML/scripts |
| Private records/files | Minimal disclosure, authorized downloads or short-lived scoped URLs, restricted storage and backups, data retention and deletion according to approved policy |
| External callbacks | Authenticate provider, validate payload and deduplicate; do not accept arbitrary client claims as verified events |
| Administrative/audit operations | Actor, action, reference, timestamps, outcome and reason where required; restrict audit write/read access; no silent historical rewrite |
| Secrets | Per-company, per-environment credentials in secure configuration; the payment-sandbox encryption key is server-only, separate from `DJANGO_SECRET_KEY`, absent from source and database, and unavailable/invalid configuration fails closed; never expose backend credentials through public frontend variables |

Log correlation identifiers and actionable errors without raw verification codes, credentials, full identity numbers or unnecessary personal data. Audit integrity and retention requirements must be approved before production. An audit log is not a substitute for correct authorization or legally sufficient evidence. Preserve worker safety and approved dispute procedures; no automated punitive conclusion. Verify applicable privacy, recruitment, payment, hosting and cross-border transfer requirements before real-data processing; this document grants no regulatory approval.

## 10. White-label configuration and CMS boundary

A single installation represents one company. No tenant routing, tenant ID requirement, shared customer database, central developer account, SaaS billing or cross-company administration. Company identity, feature/service configuration, allowed layout choices, public text/media, footer, categories and filter visibility are editable through permission-controlled CMS/settings. Do not hard-code AN branding or assume multiple operational locations; add a multi-location model only after real requirements are confirmed.

Keep three distinct configuration categories:

| Category | Examples | Change mechanism |
|---|---|---|
| Deployment configuration | Database URL, storage, provider credentials, origins | Restricted environment settings; documented deployment process |
| Business policy | Supported service type, operating hours, duration/pricing policy, appointment capacity | Validated authorized settings; guarded commands and approved rules |
| Presentation content | Logo, display name, palette, hero, footer, promotions, service discovery | CMS preview/publication/retirement without code deployment |

Service offerings may be created only from supported executable service types. Adding a display category cannot invent a new operational workflow. A price or content update cannot rewrite accepted terms. Used offerings are retired rather than destructively removed from historical references. The hero and promotional carousel are independent; current release ads support website visibility, ordering and start/end windows. Mobile or both-channel publication and consumption are future scope after separate approval. Validate safe links and media. Public reads filter by current eligibility and channel; cache cannot extend expired advertisements. Do not implement arbitrary page builders or dynamic executable code.

## 11. Performance, availability and observability

The selected architecture removes unnecessary inter-service network hops but does not guarantee latency or throughput. Establish measurable targets for representative customer browsing, booking, staff operations and import workloads under OPEN-09. No performance result is claimed here.

- Start with appropriate query indexes, bounded pagination, ORM `select_related`/`prefetch_related` where warranted, and explicit read projections. Profile queries and check execution plans before optimizing.
- Keep critical transactions short and avoid network calls or broad locks. Measure contention on worker/capacity coordination under concurrent booking and return tests. Scale stateless application instances only after measuring CPU, memory, database connections and bottlenecks.
- Cache public content only when needed; use bounded freshness and invalidate after publication. Never use cached availability, authorization or payment results as final write authority. Avoid stale scheduled visibility. Reporting starts with scoped queries on authoritative records; introduce heavier projections only with a demonstrated need.
- Define structured logs, request correlation, health checks, latency/error metrics, database/query and queue/job visibility where applicable. Alert on sustained failures, blocked operational exceptions and backup/restore failures according to approved operating responsibility.
- Define performance acceptance, load levels, p95/error-rate targets, retention, RPO/RTO and monitoring ownership in documents 05–06 after agreement. Test staging with representative synthetic data, never uncontrolled load on production.

## 12. Deployment and independent handover

```mermaid
flowchart TB
    T[Developer private reusable baseline] -->|Approved clean release copy| R[Company-owned private GitHub repository]
    R --> W[Company Vercel web project]
    R --> B[Company Render backend]
    B --> D[(Company production PostgreSQL)]
    B --> F[Company storage and provider accounts]
    W -->|Configured API origin| B
    R -.-> M[Future mobile build / store release only after separate approval]
```

Maintain separate local development, staging and production configuration and data. Every customer deployment uses its own repository, environment secrets, database, storage, domains and integrations. The developer retains a reusable baseline only subject to agreed intellectual property/licensing terms. Do not fork customer data, secrets or confidential customizations into the baseline. The company must not need access to the developer's account to build, deploy or operate the delivered release.

Provision production in the customer's accounts rather than relying on provider project-transfer behavior. Use versioned build/deployment configuration, reproducible dependencies, database migrations and `.env.example` with placeholders. Document required environment values and setup in document 05; confirm actual host and vendor permissions/limits, region, costs and compliance before production. Company-owned signing credentials/store accounts apply only to a separately approved future mobile release. Backups must include necessary database and file references/objects, with tested restoration, appropriate access and retention. A release rollback must account for schema compatibility; database changes cannot be blindly undone. No production credentials, test customer data or live payment requests are required during planning.

## 13. Architecture decision records (initial)

These records capture the baseline for review, not proof that alternatives have been benchmarked. If a decision changes, record rationale and update dependent documents before affected implementation.

| ADR | Context / alternatives | Proposed decision | Trade-off / consequence |
|---|---|---|---|
| ADR-001 | Solo developer; modular monolith vs distributed services vs unstructured monolith | One modular backend | Simpler consistency and deployment; enforce internal boundaries; modules not independently deployed |
| ADR-002 | Independent company sales vs SaaS tenancy | Single-company deployment from reusable white-label baseline | Separate resources, credentials and releases; repeatable provisioning required; no central tenant infrastructure |
| ADR-003 | Direct arbitrary model access vs explicit services/workflows vs event-driven orchestration | Owning module commands and explicit in-process coordination | Clearer write ownership and local atomicity; define narrow interfaces and prevent cycles |
| ADR-004 | App-only checks vs DB-backed consistency | PostgreSQL transactions, consistent worker locking and persistence guards | Requires concurrency tests, lock ordering and conflict handling; final schema in 04 |
| ADR-005 | Single status vs independent lifecycle facts | Separate operational, contractual, financial and evidence facts | More explicit UI/read composition; prevents false release and false confirmation |
| ADR-006 | Synchronous side effects vs durable intent processing vs external broker | Direct local business commands; persisted intents for required asynchronous delivery | Minimal infrastructure initially; retries and monitoring required; add broker only when justified |
| ADR-007 | Hard-coded branding vs arbitrary builder vs bounded CMS | Validated configuration/content with stable business logic | Routine self-management without code; unsupported workflows/layouts require explicit development |
| ADR-008 | Separate client logic vs shared API | Current Next.js web/admin uses the Django API; API remains client-independent for a future separately approved mobile client | Reusable contract; current mobile implementation is out of scope |
| ADR-009 | Internal-only claims vs verified provider/official facts | Isolated adapters and guarded integration activation | Provider approval and legal workflow can block affected operations; pending states and reconciliation required |
| ADR-010 | Personal production accounts vs company-owned environment | Independent clean deployment and documented handover | Additional setup per company; no developer-owned runtime dependency |

## 14. Validation and traceability

| Architecture safeguard | Upstream acceptance / invariant coverage | Verification required before release |
|---|---|---|
| Independent lifecycle ownership and transaction protocol | INV-01–07, 09; AC-03–11, AC-22–23 | Concurrent PostgreSQL tests, guarded future commitments, overdue/return/readiness and capacity scenarios, cross-channel conflict tests |
| Scoped availability reads | AC-24; FR-11–16 | Missing service or period rejected; response echoes requested scope and is advisory; commit revalidates |
| Immutable approved snapshots and auditable corrections | INV-08; AC-12, AC-17 | Snapshot/version, retirement and correction history tests |
| Verified provider results and idempotent effects | AC-13 | Authentic/invalid, duplicate, late and out-of-order callback tests; reconciliation failure cases |
| Server authorization and restricted projections | AC-01–02, AC-14; NFR-01–02 | Direct API permission, object access, private file and secret exposure tests |
| Owner/staff boundary, team administration and separate palettes | AC-25–29; FR-49–50, FR-61–62 | Owner-only account/audit/write APIs; role-scoped navigation; Arabic permission bundles derived from server allowlists; independent public and portal palettes; responsive public shell |
| Import command boundary | AC-10, AC-15 | Invalid/duplicate/assigned worker import and concurrent updates |
| CMS settings and effective publication | AC-16–18 | Branding/filter updates, historic references, ad ordering/schedule/channel/RTL tests |
| Financial reporting semantics | AC-19 | Defined metrics and incomplete expense data cases |
| Compliance gating | AC-20; NFR-12 | Verified policy and integration access before enabling affected actions |
| Independent deployment | AC-21; NFR-09–11 | Clean installation, no previous secrets/data, restore and rollback exercise, monitoring checks |
| Performance and maintainability | NFR-03–08, 10–11 | Measured representative workload, review of dependency cycles, queries and failure handling |

Testing strategy, automation tooling and release criteria belong in 05–06. These are required verifications; no implementation, tests, benchmarks or deployments have been performed by writing this document.

### Approved internal staff-ticket slice (2026-12-29)

The `support` module owns internal staff tickets, messages, attachment metadata and ticket status/reassignment operations. It is a bounded addition to the existing Modular Monolith, not a separate service or a customer-support implementation. The module reads active staff identities through the shared identity model, returns only names needed by the colleague selector, and never mutates customer, workforce, contract or finance records. API object authorization is requester/current-assignee/owner scoped; only the owner may reassign and remove attachment contents. UI navigation does not grant access.

For the synthetic web demo, the approved file subset uses the existing PostgreSQL database for private bounded attachment bytes; no object-storage service, external notification provider, malware-scanning service or new paid infrastructure is introduced. This is a demo choice only. Production storage classification, scanning, retention, legal holds and operational response remain unresolved under OPEN-07/09. The feature flag defaults to disabled and must be enabled only in the approved development/demo environment.

## 15. Outstanding decisions and next handoff

OPEN-01–09 remain governed by the PRD. OPEN-05 is partially resolved: block new firm commitments relying on unverified physical return, preserve/risk-flag existing confirmed future reservations and block conflicting handover. Delivery-code policy is approved at 10-minute expiry, 5 failed attempts, 60-second reissue cooldown and 3 reissues maximum; return-code limits, holds, capacity and exception procedure remain open. OPEN-10 resolves the release sequence to web-only with mobile as a future extension; notification channels/providers remain open. Other regulatory and operational decisions must be resolved before affected activation. Exact lock ordering, interval boundaries and broader API designs in document 04 remain proposals except implemented slices recorded in the implementation-status log.

Review before proceeding:

- [ ] Confirm the twelve context responsibilities and explicit workflow dependency rules against the domain document.
- [ ] Confirm worker-level concurrency protocol, effective return and readiness gate, and preservation of at-risk future commitments.
- [ ] Confirm architecture stays independent of unapproved integrations and protects sensitive records.
- [ ] Confirm company ownership of production resources and bounded self-management of content.
- [ ] Confirm ADRs and identify unresolved blockers without adding product scope or unnecessary infrastructure.

**Next:** review the actual Django module boundaries and API subset against this proposed architecture as Phase 01 evidence. The owner has authorized the backend foundation; production provisioning and unresolved domain workflows remain gated. Document 04's full-product constraints and contracts remain proposed unless implementation evidence identifies a specific subset.

### Authorized management and branding slices (2026-12-28)

Owner and employee routes are separated as `/manager/*` and `/workspace/*`; login routes by the server-returned role. The employee UI receives only role-allowed navigation. `identity` owns employee accounts, grants and bounded owner-only audit reads. Permission presets are UI bundles derived from the current server allowlist, not new backend roles. A finance preset remains unavailable because the finance module and assignable financial permissions are not implemented.

`cms` owns one `company_branding` row with separate public-website and staff-portal palettes. Public `GET /api/v1/cms/branding` returns only company identity and website colors; authenticated staff read only the portal palette through `GET /api/v1/cms/dashboard-branding`; the owner alone updates either palette through `PATCH /api/v1/cms/owner/branding`. These are bounded settings in the existing Next.js web client and Django Modular Monolith; no new deployable, dependency or tenant boundary is introduced. The public header/footer and team views consume existing routes and data. Owner-only company information management covers bounded about, contact, FAQ, terms and privacy sections; company-authored legal text is not generated or validated as legally sufficient. This does not establish financial workflows or the rest of the full CMS.


## Platform maintenance enforcement addition (2026-12-30)

The modular-monolith `systems` context owns the maintenance control and audit history; it has no cross-context business writes. Django middleware is the authoritative API gate and runs after session authentication. It reads the authoritative maintenance row on each managed request; no process-local maintenance snapshot cache is used. It permits only the narrow public status/health/auth bootstrap routes, permits active staff for customer-only mode, and blocks every non-recovery application API during full mode. Only an active owner passes the exact full-mode recovery allowlist. An unavailable or invalid control mode returns 503 on managed APIs rather than inferring that maintenance is off. The expected return timestamp does not schedule a transition.

The Next.js maintenance gate is presentation and polling only; it is not an authorization boundary. Public status is minimal and non-cacheable. The owner or explicitly permitted active staff member sees the management page, while server permissions protect each API operation. Code splitting separates the local demonstration application from the backend application and defers route-specific customer, support and integration surfaces; bundle measurements remain artifact-specific and do not prove a numerical end-user speedup. OPEN-09 workload, latency, reliability, recovery and resource targets remain unset.
