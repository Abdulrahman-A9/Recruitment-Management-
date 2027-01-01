# Recruitment Management Platform
## 04 — Database & API Design

| Field | Value |
|---|---|
| Version | 1.0 |
| Status | Proposed full-product technical design — pending review; implemented subsets are explicitly identified with evidence |
| Upstream | `00-PROJECT-OVERVIEW.md`, `01-PRODUCT-REQUIREMENTS.md`, `02-DOMAIN-MODELING.md`, `03-SYSTEM-ARCHITECTURE.md` |
| Downstream | `05-ENGINEERING-FOUNDATION.md`, `06-IMPLEMENTATION-PLAN.md` |
| Persistence | PostgreSQL, Django ORM and reviewed migrations |
| Interface | Versioned REST API, Django REST Framework, OpenAPI contract |
| Deployment | Independent database and storage per company; no SaaS tenancy |

## 1. Purpose and design boundaries

Translate the established scope, FR-01–76, INV-01–09, AC-01–38 and ADR-001–010 into a relational design and API contract that a developer can later implement and verify. The current base contract is web-only; keep APIs reusable for a separately approved future mobile client. The central objective is to preserve business integrity under concurrent requests, retries, delayed physical returns, provider failures and privileged user actions.

This document remains the proposed full-product logical schema and persistence protocol. A limited, explicitly owner-authorized backend subset now exists under `backend/`; its exact routes and evidence are listed in `docs/IMPLEMENTATION-STATUS.md`. Names and implementation details may be refined without weakening guarantees. OPEN-01–09 and unresolved parts of OPEN-05/10 remain as indicated. No real data, government integration or payment route is approved by describing its schema. The proposed SQL constraints and full-product API behavior below have not been implemented or tested unless an implemented subset is explicitly identified. `AN` is a fictional design identity, not a database or code constant.

## 2. Relational conventions

| Concern | Proposed rule |
|---|---|
| Database ownership | One PostgreSQL database per independent company installation. One logical schema using ordinary Django app table namespaces initially. No `tenant_id`, cross-company data or central production database. |
| Primary keys | UUID for externally addressed business records and accounts; ordinary generated integer keys may be used for internal-only rows. Public reference numbers are separate, unique, non-secret identifiers. UUIDs do not replace authorization. |
| Foreign keys | Real database foreign keys for core relations, with explicit deletion behavior. Prefer protection/restriction for referenced historical entities. Cascading deletes only for disposable dependent data with reviewed lifecycle. |
| Time | Timezone-aware timestamps (`timestamptz`), stored as instants; interpret scheduling using configured company timezone (initial Saudi deployment: Asia/Riyadh). Dates for document expiry and other calendar-only facts. |
| Intervals | Proposed half-open `[start, end)` intervals for time-based occupancy; end must exceed start. Calendar months/years, local-date semantics, rest and buffers need approved policy (OPEN-02/05). |
| Money | Exact numeric amounts, e.g. `numeric(18,2)` for SAR and ISO currency code; no binary floats. Validate currency and rounding rules; tax and invoice semantics remain OPEN-08. |
| Identifiers | Identity, residency and phone identifiers are text, never spreadsheet numbers. Normalize only according to an approved format. Preserve leading zeros. |
| Status | Explicit enumerations/check constraints for approved lifecycle states. No generic writable `status` or `available` field that conflates unrelated facts. |
| Metadata | `created_at`, `updated_at` for mutable records; responsible actor and effective/recorded timestamps for protected transitions. Use JSONB for bounded presentation settings or fixed snapshots, not as a substitute for relational keys and constraints. |
| Nullability | Required fields enforced at the appropriate lifecycle stage; unknown official references or evidence remain unknown, not fabricated defaults. |
| Audit/retention | Preserve historical facts with authorized, auditable corrections and verified retention/deletion rules. No promise of unlimited personal-data retention. |

## 3. Logical table catalog and ownership

The catalog below defines business records, minimum relationships and critical fields. `id` and ordinary timestamps are implicit. It is not a requirement to create every table before its feature is implemented. Django auth tables can supply role/group/permission relations; do not build a parallel permission framework without a reason. All protected writes pass through their owning module's commands.

### 3.1 Identity, Customers and Workforce

| Owner / proposed table | Principal fields and relationships | Integrity / behavior |
|---|---|---|
| Identity `accounts` | login identifier, password hash or approved auth binding, account type, active flag | Unique normalized login according to OPEN-07; secure framework authentication; never store plaintext passwords. |
| Identity `staff_profiles` | account FK unique, employee display/reference data | Deactivation does not erase prior attribution. |
| Identity roles and assignments | roles, permissions, account-role and role-permission links | Unique pairs; server-enforced grants, revocation and scoped access; no arbitrary bypass. |
| Customers `customers` | account FK unique where present, name, contact details, required protected identity reference | Permit authorized staff-created profiles if approved; account linkage and identity matching policy OPEN-07. |
| Workforce `workers` | internal reference, professional name/display data, nationality, occupation, experience, protected identity/residency references, operational participation status | Unique internal reference; lawful identifier matching after OPEN-06/07; persistent row used as coordination anchor, not a writable availability flag. |
| Workforce `worker_skills`, `worker_languages` | worker FK, controlled attribute/value | Unique applicable combinations; support approved search facets. |
| Workforce `worker_documents` | worker FK, document type, protected identifier/reference, expiry date, file FK | Restricted access, expiry query, verified document policy. |
| Workforce `worker_readiness` | worker FK unique, current clearance outcome, effective time, authorized actor, reason/policy reference | Unknown or required clearance missing means not cleared. Changes use worker lock; no direct edit grants availability. |
| Workforce `worker_restrictions` | worker FK, reason/category, start/end or active marker, clearance actor/time | Preserve history; restrictions and required rest are independently evaluated. |
| Workforce `import_batches` | source file FK, mapping definition, source digest, status, preview/approval actors, outcome counts | Approved import policy; preview does not mutate workforce. |
| Workforce `import_rows` | batch FK, source row number, permitted mapped values or restricted reference, validation outcome, matched worker FK, commit result | Unique batch/row; redact unnecessary identifiers from reports; retention-limited staging. |

### 3.2 Recruitment and Rental & Scheduling

| Owner / proposed table | Principal fields and relationships | Integrity / behavior |
|---|---|---|
| Recruitment `candidates` | internal reference, authorized profile fields, protected document refs, participation/publication state | Separate from rental worker eligibility. |
| Recruitment `recruitment_cases` | customer FK, offering FK, optional candidate FK, submitted requirements, administrative status, responsible employee, reference | Workflow-specific milestone policy OPEN-03/04; no implicit onboarding into rentals. |
| Recruitment `recruitment_milestones` | case FK, approved milestone key, effective/recorded time, actor, evidence/official ref | Keep milestone history; only verified facts marked as such. |
| Rentals `rental_requests` | customer FK, offering FK, optional requested worker FK, requested start/end, requested appointment preferences, administrative status, reference, commercial quote snapshot | Request submission is not allocation confirmation. Approved price and terms remain historically stable. |
| Rentals `allocations` | rental request FK, worker FK, planned start/end, protected occupancy interval including approved buffers, lifecycle state, hold expiry if enabled, actual start/end fields | Planned commitments and actual exclusivity independently protected (section 5). One request can retain historical replacement allocations; exact replacement policy OPEN-02. |
| Rentals `schedule_policies` | service/location scope if applicable, local operating days/windows, exceptions, policy version | Validate timezone and interval rules; no silent mutation of historical appointments. |
| Rentals `appointment_slots` | approved capacity scope, transfer kind, start/end, capacity, policy ref | Unique canonical slot key, nonnegative capacity. Generate/persist capacity anchors before commitment. |
| Rentals `appointments` | allocation FK, slot FK, kind (handover/return), planned window, reservation state | Appointment is not physical evidence. Capacity consumption checked under lock; preserve rescheduled/cancelled history. |
| Rentals `allocation_changes` | allocation/request FK, requested/approved old and new period or assignment reference, reason, actor/time, outcome | Explicit extension, replacement or reschedule decision; never silently rewrite approved contract. |

A planned appointment or proposed allocation does not mean the worker is at the company or at the customer. Actual start/end are effective coordination markers owned by Rentals, set only alongside authoritative Handover records. Any location/branch scope and capacity model must match the approved delivery method rather than invent a logistics system.

### 3.3 Handover & Return, Contracts

| Owner / proposed table | Principal fields and relationships | Integrity / behavior |
|---|---|---|
| Handover `handover_receipts` | allocation FK, applicable contract version FK, authorized employee, actual and recorded time, verification outcome, permitted evidence | At most one effective verified handover per allocation; preserve failed/corrected evidence separately. |
| Handover `return_claims` | allocation FK, requesting customer/authorized actor, requested time, claim status, review/rejection reason and actor | Claim/rejection alone cannot change allocation state; new attempts retain history. |
| Handover `return_challenges` | claim FK, allocation/customer binding via verified relation, keyed verifier, issued/expires times, failed-attempt counter, consumed/revoked times | One effective challenge per attempt according to issuance policy; no plaintext code in database/logs; locked single-use verification. |
| Handover `return_receipts` | allocation FK, claim/challenge FK, employee FK, actual/recorded return time, outcome, evidence reference | At most one effective verified receipt; challenge cannot authorize another allocation. |
| Handover `transfer_evidence` | receipt/claim reference, permitted file reference, evidence type, recorded actor/time | Protected, retention-limited; evidence correction preserves prior outcome and authorization. |
| Contracts `contracts` | rental request FK OR recruitment case FK, contract reference, contractual lifecycle, current approved version pointer if applicable | Exactly one source; pointer must belong to same contract. Never infer physical return from contractual expiry. |
| Contracts `contract_versions` | contract FK, version number, state, structured terms/party snapshot, agreed amounts, period, approved file FK, approval/official reference and timestamps | Unique `(contract_id, version_number)`; approved payload frozen. Amendment = new authorized version or linked record. |

Movement history is a scoped read view over effective handover/return evidence, allocation history and authorized corrections, rather than a second mutable worker-location status. Use observed actual times separately from system-recorded times; reject impossible ordering or route to approved evidence correction. A worker's return confirmation establishes physical receipt as verified by staff, not legal conclusiveness or automatic fault. Contract snapshots include only lawfully necessary identifying information. PDF document generation and storage must preserve the approved version and provenance.

### 3.4 Finance, Support and Notifications

| Owner / proposed table | Principal fields and relationships | Integrity / behavior |
|---|---|---|
| Finance `obligations` | rental request FK OR recruitment case FK, contract version ref when applicable, amount, currency, due basis, lifecycle | Exactly one business source; approved amount adjustments recorded, not overwritten. |
| Finance `payment_attempts` | obligation FK, provider/collection route, internal reference, external transaction reference, requested amount/currency, outcome, verified time | Unique provider transaction reference within applicable provider account/route. Direct payment disabled unless authorized. |
| Finance `provider_events` | provider/route, external event ID or approved deduplication key, received/processed timestamps, outcome, minimized verified metadata | Unique provider event key; avoid storing raw sensitive payloads unnecessarily. |
| Finance `financial_entries` | obligation FK where applicable, source transaction/refund/adjustment, entry kind, signed amount, currency, recorded/effective time | Unique effective source-operation key; append authorized adjustments rather than silently changing prior entries. Operational subledger, not a full general ledger. |
| Finance `refunds` | original payment FK, amount, currency, provider reference, status, actor/reason | Bound cumulative verified plus reserved refunds to refundable amount under lock; partial/refund rules OPEN-08. |
| Finance `expenses` | approved expense category, amount/currency, date, evidence FK, status | Restricted finance access; audit changes. |
| Finance `settlement_records` | provider reference, period, amount/currency, reconciliation status | Operational reconciliation, not assumption of bank settlement upon payment authorization. |
| Support `support_cases` | customer FK, optional linked request/allocation/contract refs, type, status, assigned employee | Validate linked records belong to same customer; worker safety cases restricted appropriately. |
| Support `support_messages` | case FK, author, body, visibility, timestamp, permitted attachments | Internal notes not exposed to customers. |
| Support `staff_tickets` (approved incremental slice) | UUID, requester and current-assignee account FKs, category, subject, status, create/update times, idempotency key and request digest | Active staff only; unique requester/key; requester != assignee; requester/current assignee/owner object scope; expected-status compare under ticket row lock. Separate from customer cases. |
| Support `staff_ticket_messages` / `staff_ticket_attachments` / `staff_ticket_events` | Ticket FK, staff author, bounded body, per-author idempotency key/digest; private file metadata and nullable PostgreSQL bytes; append-oriented status/reassignment/removal facts | Keep attachment bytes out of JSON, participant-check each download, PDF/PNG/JPEG signature and extension checks, 5 MiB per file, owner-only content removal. This database-backed limited-file choice is for synthetic demo data only; it is not the production file design. |
| Notifications `notifications` | recipient FK, type, permitted payload/reference, read time | Object-scoped visibility, no challenge secrets. |
| Notifications `delivery_intents` | event/operation key, recipient/channel, status, retry count, next attempt, provider reference | Unique logical delivery key; persist required intents with originating transaction; retries do not modify business truth. |

### 3.5 CMS, files, audit and technical coordination

| Owner / proposed table | Principal fields and relationships | Integrity / behavior |
|---|---|---|
| CMS `company_settings` | singleton key, display name, logo/media refs, approved color/design tokens, contact settings, configuration revision | Validated fields; not arbitrary executable layout/code. |
| CMS `company_branding` (implemented identity/palette subset) | fixed singleton key, company name, short text mark, 12 named portal colors, 10 named public-website colors, update time and optional owner actor | Check-constrained to one company key per independent deployment; each color is six-digit HEX; no arbitrary CSS, script or private data in the public projection. |
| CMS `service_categories` | name, slug, display order, publication state, visibility flags | Unique slug; retire used categories safely. |
| CMS `service_offerings` | category FK, supported workflow type, name/slug, approved commercial and duration configuration, visibility, lifecycle | Supported types only; publication is not permission to operate an unapproved service. Protect references; snapshot historical price/terms. |
| CMS `page_sections` | stable section key, channel, approved section type, bounded content, publication state, revision | Safe structured content; no arbitrary scripts. Footer and hero use supported section types/keys. |
| CMS `advertisements` | content type, heading/text/media FK, CTA/destination, display channel, order, published/enabled flags, start/end, revision | Validate content by type, start/end ordering and destination; effective visibility from current server time. |
| Infrastructure `files` | storage object key, classification, MIME/size/digest, upload actor, verification state | Unique object key; private by default; owner module grants access to protected attachments. |
| Infrastructure `audit_records` | actor or system identity, action, record reference, operation/correlation ID, time, outcome, redacted changes/reason | Append-oriented and restricted; audit not a mechanism to restore arbitrary prior state. |
| Infrastructure `idempotency_records` | actor/client scope, operation, key, canonical request digest, effective result/reference, expiry | Unique `(scope, operation, key)`; reject same key/different payload; retention must not remove permanent business uniqueness guards. |
| Integrations `IntegrationActivity` (implemented incremental slice) | UUID, fixed provider/action, active staff actor FK, timestamp, UUID idempotency key and request fingerprint | Provider/action PostgreSQL checks; unique `(actor, idempotency_key)`; no free text, secret, transaction reference or external-call result. Insert-only API surface. |

Reporting initially owns read selectors and metric definitions, not mutable copies of operational truth. No separate warehouse, arbitrary entity-attribute-value system, or event-sourced architecture is required. Optional history/event rows are ordinary records, not an event replay system.

## 4. Core ERD and state relationships

```mermaid
erDiagram
    ACCOUNT ||--o| CUSTOMER : links
    CUSTOMER ||--o{ RENTAL_REQUEST : submits
    CUSTOMER ||--o{ RECRUITMENT_CASE : submits
    SERVICE_OFFERING ||--o{ RENTAL_REQUEST : selected
    SERVICE_OFFERING ||--o{ RECRUITMENT_CASE : selected
    CANDIDATE o|--o{ RECRUITMENT_CASE : considered
    RENTAL_REQUEST ||--o{ ALLOCATION : retains
    WORKER ||--o{ ALLOCATION : assigned
    WORKER ||--o| WORKER_READINESS : assessed
    WORKER ||--o{ WORKER_RESTRICTION : restricted
    ALLOCATION ||--o{ APPOINTMENT : schedules
    APPOINTMENT_SLOT ||--o{ APPOINTMENT : consumes
    ALLOCATION ||--o{ HANDOVER_RECEIPT : documents
    ALLOCATION ||--o{ RETURN_CLAIM : receives
    RETURN_CLAIM ||--o{ RETURN_CHALLENGE : verifies
    ALLOCATION ||--o{ RETURN_RECEIPT : documents
    RENTAL_REQUEST o|--o{ CONTRACT : source
    RECRUITMENT_CASE o|--o{ CONTRACT : source
    CONTRACT ||--o{ CONTRACT_VERSION : versions
    RENTAL_REQUEST o|--o{ OBLIGATION : source
    RECRUITMENT_CASE o|--o{ OBLIGATION : source
    OBLIGATION ||--o{ PAYMENT_ATTEMPT : paid_by
    PAYMENT_ATTEMPT ||--o{ REFUND : refunded_by
```

The optional source links for contract/obligation represent an XOR enforced with database checks, not permission to attach both or neither. Receipt history may contain more than one record only for authorized corrections; the effective successful record is unique. Use protected FKs and consistency checks for cross-record worker, customer, contract and request identity. Do not rely on a generic polymorphic string reference for critical business relationships. Audit and notifications may use narrow typed references because they are not the source of financial or allocation truth.

### 4.1 Independent state fields and derived facts

| Concept | Stored authority | Never infer from |
|---|---|---|
| Request progress | `rental_requests.status` / recruitment lifecycle | Payment or appointment alone |
| Planned commitment | `allocations.state`, occupancy interval | Customer selecting a worker in UI |
| Physical custody/actual assignment | Effective handover/return evidence + coordinated actual start/end | Planned end, contract expiry, claim, challenge |
| Contract validity | Contract/version and official verification | Actual worker location |
| Financial result | Verified transactions and financial entries | Client success redirect |
| Readiness | Workforce clearance and restrictions | Return receipt alone |
| Bookability | Rental eligibility decision using current facts for requested period | Single boolean, cached calendar, latest date |
| Overdue | Actual assignment still open and approved expected return deadline passed | Request cancellation or payment status |

## 5. PostgreSQL consistency constraints and indexes

### 5.1 Planned commitments versus open actual assignments

Two separate guards are essential. A worker may have planned non-overlapping intervals under approved future-booking rules, but never more than one open actual assignment. A planned interval is bounded; an actual assignment remains open until verified physical return. Neither guard replaces worker-level serialization or readiness checks.

Illustrative PostgreSQL DDL for migration design (table/column names and approved enum values must be aligned with Django models; not executed):

```sql
-- Confirm extension availability and privileges on target PostgreSQL first.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE rentals_allocation
  ADD CONSTRAINT allocation_planned_period_valid
    CHECK (planned_start < planned_end),
  ADD CONSTRAINT allocation_occupancy_period_valid
    CHECK (NOT isempty(occupancy_period)
       AND NOT lower_inf(occupancy_period)
       AND NOT upper_inf(occupancy_period)
       AND lower_inc(occupancy_period)
       AND NOT upper_inc(occupancy_period)
       AND lower(occupancy_period) <= planned_start
       AND upper(occupancy_period) >= planned_end),
  ADD CONSTRAINT allocation_actual_period_valid
    CHECK (actual_end IS NULL OR
      (actual_start IS NOT NULL AND actual_end >= actual_start)),
  ADD CONSTRAINT allocation_actual_state_consistent
    CHECK ((state = 'in_service' AND actual_start IS NOT NULL AND actual_end IS NULL)
        OR (state = 'returned' AND actual_start IS NOT NULL AND actual_end IS NOT NULL)
        OR (state IN ('proposed','held','confirmed','cancelled')
            AND actual_start IS NULL AND actual_end IS NULL)),
  ADD CONSTRAINT allocation_no_planned_overlap
    EXCLUDE USING gist (worker_id WITH =, occupancy_period WITH &&)
    WHERE (state IN ('held', 'confirmed', 'in_service'));

CREATE UNIQUE INDEX allocation_one_open_actual_per_worker
ON rentals_allocation (worker_id)
WHERE actual_start IS NOT NULL AND actual_end IS NULL;
```

All participating columns (`worker_id`, `state`, `planned_start`, `planned_end`, `occupancy_period`) must be NOT NULL. `occupancy_period` is a `tstzrange` constructed from approved service period and buffers. Expired holds remain blocking until explicitly transitioned under the shared lock protocol; do not use `now()` in partial constraint predicates. If holds are not approved, omit their state. Expired holds may share the `cancelled` terminal state with a recorded expiry reason.

The exclusion constraint is proposed for incompatible committed intervals. A future reservation that was valid when created may become at risk when the previous physical return is late. Preserve both records and block actual handover of the future allocation. Do not extend the earlier planned interval automatically to infinity (that would rewrite the planning history or conflict with already accepted reservations). The open-actual guard and authoritative decision prevent the new physical assignment. If deployment cannot support the required exclusion constraint, document an approved equivalent serialized persistence design and verify it under concurrency before release; never silently remove protection.

### 5.2 Other database guards

| Guard | Persistence design |
|---|---|
| Receipt uniqueness | Partial unique index on allocation for effective verified handover; separate index for effective verified return. Challenge consumption unique to its effective receipt. Authorized correction cannot create two effective records. |
| Return challenge integrity | Nonnegative attempt count; valid issued/expiry interval; unique active issuance marker per claim if approved; verifier/revocation/consumption transitions guarded by locked command. Time-based expiry evaluated at use, not in an index predicate. |
| Contract and obligation source | Exactly one of rental/recruitment FK non-null. Use checked commands or composite relationship constraints for correct related parties/versions. |
| Approved versions | Unique version number per contract; immutable approved content via restricted commands and a narrow persistence guard (e.g. reviewed trigger for protected payload fields). Lifecycle metadata can change only through authorized transitions. |
| Payment deduplication | Unique provider event identity, provider transaction reference (when present), financial effect key and refund reference; separate distinct legitimate partial payments. |
| Schedule | Unique canonical capacity key; capacity >= 0; committed use counted under slot lock, with capacity changes following the same protocol. |
| CMS | Unique stable identifiers; valid color/layout/channel/enum values; schedule end after start; referenced offerings cannot be hard-deleted. |
| Import | Unique batch/source row; verified matching key where approved. Never treat identity as a numeric field or silently merge on name alone. |

Database checks enforce local facts. Cross-table guards (actual receipt, eligibility, customer identity, aggregate sums) are enforced with coordinated transactional commands and restricted writes; a CHECK constraint cannot safely inspect another changing table. Do not claim a relational constraint proves physical receipt. Where an invariant spans rows, use both appropriate persistence constraints and concurrency tests.

### 5.3 Query and index baseline

| Access path | Initial index candidate |
|---|---|
| Customer request history | `(customer_id, created_at DESC)` on each request table |
| Staff work queues | `(status, created_at)`; responsible employee/date as workload requires |
| Planned overlap | GiST exclusion index; worker/date B-tree for timeline listing if useful |
| Open assignments / overdue | Partial index on expected return field for open actual assignments; worker unique partial index |
| Appointment calendar | `(slot_id, state)` and `(allocation_id, kind)` |
| Document expiry | `(expiry_date)` or `(document_type, expiry_date)` based on query |
| Return review | `(status, requested_at)`; allocation FK |
| Financial operations | obligation FK, `(status, verified_at)` and provider uniqueness |
| Ads and offering discovery | publication/channel/order; start/end and supported search attributes as measured |
| Audit and support | record reference/time, actor/time, case/message creation time |

Django FKs normally create supporting indexes; avoid redundant indexes. Use query plans and representative measurements before adding specialized full-text/trigram/covering indexes. Select related records efficiently, paginate, and avoid per-row eligibility queries. A public discovery query may offer a safe projection; final booking still revalidates inside a transaction.

## 6. Transaction and locking protocol

### 6.1 One consistent coordination order

Use short Django `transaction.atomic()` blocks and PostgreSQL row locks (`select_for_update()`) for protected mutations. The initial isolation assumption is PostgreSQL READ COMMITTED with explicit locking, database constraints and fresh reads after acquiring locks. Do not assume a previous read remains valid. Stronger isolation may be adopted through review if necessary; it does not replace coherent retry semantics.

All write paths (customer, employee, scheduled commands, imports and verified external events) must follow the same lock order for the records they need. Proposed global order:

1. Claim/check the scoped idempotency key or provider event identity, if used for this operation. Do not acquire it midway through a business transaction.
2. Lock relevant service offering/schedule policy coordination records, in stable key order, where changing policy could invalidate the operation. Policy publication commands must coordinate with these same records. Avoid locking a global singleton for unrelated requests.
3. Lock affected worker rows in ascending primary-key order. For replacement, lock both original and replacement workers before modifying either.
4. Lock affected appointment-capacity rows in ascending primary-key order (old and new slots for rescheduling). Pre-create canonical slot anchors safely; concurrent creation uses a unique constraint and a transaction retry if required.
5. Lock affected request/case, allocation and appointment rows, in that table order and ascending primary-key order within each table.
6. Lock related handover/return claims and challenges, then contract/version records, then financial obligations, payment attempts and refunds, each in stable key order when applicable.
7. Persist authorized facts, audit evidence and required notification intents; commit. Notify external systems only after commit.

This order applies only to participating records, not every table on every operation. A simple financial or CMS command need not lock workers unless it changes eligibility, allocation or other protected worker-related prerequisites. A command that starts at a later lock class must not subsequently acquire an earlier one. If newly discovered affected records require earlier locks, abort and retry with the expanded lock set. Discover candidate IDs before locking, then verify their relationships and versions after locking. Readiness and restriction updates lock the same worker anchor even when initiated from import or an administrative screen. Do not lock related tables implicitly through broad ORM joins; explicitly control lock scope.

When modifying an eligibility-affecting service/policy or reducing slot capacity, do not invalidate confirmed historical terms silently. Serialize against commitments; reject unsafe capacity reductions or route affected records to authorized review. Policies changing only presentation need not contend with rental commitments. The final policy version strategy is part of OPEN-02/05.

Treat constraint violations as business conflicts when the relevant named constraint matches. Roll back the failing transaction before re-querying. Map deadlocks/serialization failures to bounded retries with jitter where safe; if retries are exhausted, return a retryable error. Never retry irreversible provider calls blindly. Do not catch a database error inside a broken atomic block and continue writing. Concurrency tests must exercise real PostgreSQL with separate connections and committed fixtures, not SQLite or a test wrapper that masks row-lock behavior.

### 6.2 Confirm a rental allocation

```text
confirm_allocation(actor, request_id, selection, idempotency_key):
    authorize operation + record scope
    begin transaction; claim idempotency key if required
    acquire policy, worker, slot and request/allocation locks in global order
    reload authoritative facts and re-check authorization/scope
    validate request state, enabled approved service, interval and quote/version
    validate worker restrictions, documents, readiness and actual assignment
    validate planned commitments, effective holds, buffers and slot capacity
    validate applicable contract/payment prerequisites under approved policy
    if any check fails: return conflict or policy error without commitment
    create/confirm allocation and reserve required appointment capacity
    append audit record and durable notification intent when required
    store effective idempotency outcome; commit
    return authoritative allocation and request summary
```

Until future-reservation policy is approved, use the conservative proposal: reject firm new commitments that depend on an unverified return. An existing future commitment is retained but becomes at risk when earlier actual custody remains unresolved. Do not present it as currently available. No payment success callback may revive an expired hold, canceled request or invalid assignment by bypassing this command. An approved financial result may need reconciliation/refund rather than operational confirmation.

### 6.3 Handover, return and readiness

| Command | Atomic facts / guards |
|---|---|
| Verify actual handover | Worker + allocation locks; match customer/worker/appointment and required approvals; reject prior open actual assignment; write effective handover receipt, set allocation `in_service` and actual start, audit and intent in one transaction. Duplicate confirmation returns existing authorized result. |
| Request return | Verify authenticated actor and active allocation; record claim and staff task/notification; create challenge according to approved issuance policy. Never release custody. |
| Reject claim | Lock applicable worker/allocation/claim and challenge; record reason and actor, invalidate applicable challenge under policy. No change to actual assignment or availability. |
| Verify actual return | Worker + allocation + claim/challenge locks; verify authorized employee, linked identities, actual physical receipt assertion, valid unconsumed challenge and evidence; write one effective receipt, consume challenge, close actual assignment, apply required readiness gate, record audit and intent in one transaction. |
| Clear readiness | Worker lock; authorized review; verify effective return where required, no incompatible open actual assignment, applicable rest/restrictions/documents and readiness policy. Final availability still belongs to Rentals. |
| Detect overdue | Query open actual assignments past expected return; re-read under lock before durable follow-up; deduplicate notice/task. Never set actual end or release. |
| Extend/replace/cancel | Revalidate protected allocation, capacity and relevant contractual/financial consequences. Pre-handover cancellation may release planned commitment; in-service termination cannot release physical custody without verified return. |

A failed return verification must not accidentally roll back its failed-attempt counter: record a bounded failure outcome and audit in a transaction that commits without receipt/release, then return the appropriate API error. An unrelated or unauthorized actor cannot consume another customer's challenge budget. Rate-limit both issuance and verification. Generate six digits with a cryptographically secure random generator; store a keyed verifier bound to challenge ID/claim/allocation/customer, using a server-held secret and constant-time comparison. A simple unkeyed hash is insufficient for a low-entropy six-digit code. Deliver/show plaintext only to the authorized customer through the approved secure flow; do not store or expose it to staff, analytics, logs or a general notification payload. A lost code requires controlled reissue; an issuance retry must not silently create multiple valid codes. Reissue and confirmation serialize on the same claim. Exact TTL, attempts, reissue and representative policy remain OPEN-01/05/07.

A successful code is only one verification input. Staff must explicitly assert and record actual receipt after physical checking. The API cannot prove that a real-world event occurred solely from a code. Corrections and disputes are auditable and require approved policy; do not automate punishment or erase original evidence.

```mermaid
sequenceDiagram
    participant C as Customer web (future mobile only if approved)
    participant H as Handover command
    participant S as Authorized employee
    participant DB as PostgreSQL
    C->>H: Request return
    H->>DB: Persist claim + challenge verifier + staff intent
    H-->>C: Claim reference + secure code delivery
    Note over C,S: Actual worker receipt must be checked in person as approved
    C->>S: Present code
    S->>H: Verify receipt and code
    H->>DB: Lock worker, allocation, claim, challenge
    alt Valid challenge and verified physical receipt
        H->>DB: Receipt + consume + release actual assignment + readiness gate + audit (atomic)
        DB-->>H: Commit
        H-->>S: Effective receipt / not necessarily bookable
    else Invalid or not physically received
        H->>DB: Record applicable attempt/review outcome, no release
        H-->>S: Verification failed or review required
    end
```

### 6.4 Appointment capacity and expiry

Count capacity-consuming reservations only for the approved effective reservation states. Hold/reservation creation, cancellation, reschedule and capacity changes lock the same canonical capacity anchor; validate capacity again inside the transaction. If policy permits distinct time intervals that compete for shared capacity, define common capacity buckets or another serialized interval-capacity model before activation; locking independent overlapping slots is insufficient. Planned return appointments do not close custody. An expired hold only releases its unfulfilled planned commitment, not a handed-over worker.

### 6.5 Payments, refunds and asynchronous effects

Verify provider notifications according to approved provider documentation; do network verification outside business row-lock transactions where practical. Validate trusted identifiers, expected amount/currency, source and allowed transition, then lock and revalidate the obligation and payment records. Persist event deduplication, financial effect, audit and required intents atomically. Acknowledgment is sent only after durable acceptance/processing according to the provider contract. If an event is accepted before verification, keep it pending; do not mark payment successful.

For outbound charge/refund operations, persist an internal operation reference and pending outcome before external I/O. Use provider idempotency keys where available. On timeout, reconcile provider state using the same reference before any repeat charge/refund; do not assume failure. Separate verified payment truth from later rental confirmation. Refund reservations under obligation/payment locks prevent concurrent over-refunds; reconcile failed or ambiguous reservations through approved policy. Distinct partial payments must retain distinct transaction identities. No card PAN/CVV is stored. Government or direct-payment activation requires OPEN-04/08 resolution.

External notifications run after commit using persisted intents where required. A provider failure must not roll back already valid handover/return evidence. Use bounded retries, actionable failure state and reconciliation; do not promise exactly-once network delivery. Deduplicate effective business operations permanently even if short-lived HTTP idempotency records are later removed.

## 7. API contract conventions

Base path: `/api/v1/`. Current web surfaces use the same authoritative backend; a future separately approved mobile client may use this reusable API. Prefixes below organize routing and permissions; they do not represent separate deployed services. Endpoint tables in this section are proposed designs except for the company-branding API subset identified below and in `IMPLEMENTATION-STATUS.md`. The generated and validated OpenAPI schema describes the current implemented subset; extend it during authorized work. Use serializers with explicit allowlisted writable/readable fields and per-action authorization.

| Concern | Convention |
|---|---|
| Transport | HTTPS and JSON; multipart or authorized storage upload for permitted files; no secrets in URLs. |
| Authentication | The implemented web subset uses Django sessions, CSRF protection, customer email/password and server-side specific staff permissions. The owner creates staff accounts. MFA, recovery/verification delivery, remaining privacy controls and future mobile auth remain OPEN-07. Staff-only access is enforced by the API, not inferred from a frontend route. |
| Object access | Check customer ownership and employee permission/scope on every request and referenced object, including downloads, nested relations and idempotent replay. |
| Commands | Use explicit POST actions for state transitions; PATCH only allowlisted profile/content fields. No generic PATCH of protected lifecycle, financial truth or availability. |
| Dates | ISO 8601 offset-aware timestamps; local calendar dates for date-only fields; return planned and actual fields separately. |
| Money | Decimal strings plus currency, e.g. `{ "amount": "150.00", "currency": "SAR" }`; server derives approved price. |
| Lists | Consistent bounded pagination, allowlisted filters/sorts and stable tie-breaker. Cursor or page pagination selected by query needs. Never accept arbitrary ORM lookups. |
| Validation | Validate syntax, business rules and permissions separately. Re-check transaction-dependent conditions under lock. |
| Idempotency | `Idempotency-Key` on retry-sensitive create/confirm/refund actions. Scope by authenticated actor/client and operation; digest normalized payload. Same key/different payload = conflict; replay returns original effective result if still authorized. |
| Compatibility | Keep the versioned API client-independent and reusable for a future separately approved mobile client; deliberate version change/deprecation for breaking contracts. Clients cannot bypass updated backend safety rules. |
| Observability | Safe request/correlation ID; no identity numbers, raw code, payment secret or private document content in diagnostic errors. |

### 7.1 Standard error envelope

```json
{
  "error": {
    "code": "WORKER_UNAVAILABLE",
    "message": "The selected worker cannot be reserved for this period.",
    "field_errors": {},
    "request_id": "req_example_001"
  }
}
```

| HTTP | Use |
|---|---|
| 200 / 201 | Successful operation or created resource; replay returns documented effective result. |
| 202 | Accepted for authorized review/processing, not evidence of completed physical or financial action. |
| 400 | Invalid input, malformed timestamps, wrong/expired challenge where appropriate; safe generic challenge error. |
| 401 / 403 | Missing authentication / denied action; avoid revealing unrelated record existence. |
| 404 | Missing or concealed out-of-scope record. |
| 409 | Current state/availability conflict, stale version, duplicate key with different payload, exhausted slot. |
| 429 | Rate-limited action or verification attempts where appropriate. |
| 503 | Temporary dependency or coordination failure; safe retry/reconciliation guidance. |

Use stable machine-readable codes such as `WORKER_UNAVAILABLE`, `ALLOCATION_CONFLICT`, `RETURN_NOT_VERIFIED`, `SLOT_FULL`, `INVALID_STATE_TRANSITION`, `CHALLENGE_INVALID`, `CONTRACT_PREREQUISITE_REQUIRED`, `SERVICE_NOT_AUTHORIZED`, `IDEMPOTENCY_CONFLICT`, `STALE_VERSION`. Localize display messages in clients or approved translation layer. Do not expose another client's identity or private reason for worker unavailability.

## 8. Endpoint inventory by module

`{id}` refers to an authorized resource ID. Customer and staff views may use separate response serializers; a shared command remains the only authority for mutations. Read routes and actions below represent existing PRD capabilities, not additional scope.

| Context | Proposed endpoints (relative to `/api/v1/`) | Access / guard |
|---|---|---|
| Public discovery | `GET /public/site`, `/public/services`, `/public/workers`, `/public/candidates`, `/public/advertisements` | Published projection only; filters, channel/time eligibility, no private identifiers. |
| Public worker directory | Implemented `GET /api/v1/workforce/directory` and `GET /api/v1/workforce/directory/{worker_id}` | No service or period is required. Returns only published profiles associated with a published rental service and approved public fields. Availability is `not_assessed` and advisory; profile discovery is not an availability decision. |
| Availability | Proposed full contract: `GET /api/v1/public/workers/{id}/availability?offering_id={uuid}&service_start={ISO8601}&service_end={ISO8601}`. Implemented subset: `GET /api/v1/workforce/workers?service_id={uuid}&starts_at={offset ISO8601}&ends_at={offset ISO8601}` | `service_id`, `starts_at` and `ends_at` are required; timestamps need offsets and a valid future interval. The implemented list additionally accepts `q`, `nationality`, `occupation`, `skill`, `min_experience` and `max_experience`; these filters intersect with the published service-scoped profile set. `filter_options` are also service-scoped. Every profile's availability value is `requires_operational_review` with `advisory_only: true`; the endpoint never asserts unconditional availability. No authoritative availability calculation or final commit check is implemented yet. |
| Identity | Implemented: `POST /api/v1/identity/register`, `/login`, `/logout`; `GET/PATCH /api/v1/identity/me`; `GET /api/v1/identity/csrf`. Refresh/recovery and verification delivery are not implemented. | Customer email/password and owner-created specific-permission staff accounts are approved. MFA, recovery/verification provider and remaining privacy/security controls stay open under OPEN-07. |
| Owner reporting | Implemented read-only `GET /api/v1/reporting/owner-dashboard`. | Active owner session only. Aggregates the currently implemented service catalog, public worker profiles, customer accounts, employee accounts, recruitment/rental requests and seven-day request activity. It does not report financial, contract, delivery, assignment, return or readiness facts. |
| Customers | `GET/PATCH /me/profile`; `GET /me/requests`; `GET /staff/customers`, `/staff/customers/{id}` | Own profile and history; scoped staff access. |
| Workforce | `GET/POST /staff/workers`; `GET/PATCH /staff/workers/{id}`; document management; `POST /staff/workers/{id}/readiness-review`, `/restrictions` | Explicit Workforce commands; cannot edit actual assignment or bookability. |
| Recruitment | `POST /recruitment/requests`; `GET /recruitment/requests/{id}`; `GET /staff/recruitment`; `POST /staff/recruitment/{id}/review`, `/milestones`, `/cancel` | Approved recruitment procedure and scoped records; official refs only when verified or labeled pending. |
| Rentals | `POST /rentals/quotes`, `/rentals/requests`; `GET /rentals/requests/{id}`; `GET /staff/rentals`; `POST /staff/rentals/{id}/review`, `/confirm-allocation` | Price/eligibility computed by server; idempotent creation/confirmation; request != commitment. |
| Rental changes | `POST /rentals/requests/{id}/change-requests`; `POST /staff/rentals/{id}/apply-change`, `/cancel`, `/complete` | Policy-approved changes only; conflict, contract and financial checks; no custody release on simple cancellation. |
| Scheduling | `GET /rentals/appointment-slots`; `GET /staff/schedule`; policy/slot management under `/staff/scheduling/` | Advisory slot reads; capacity locked at mutation; protected policy changes. |
| Handover | `POST /staff/allocations/{id}/handover`; `GET /allocations/{id}/handover-receipt` | Authorized employee matches the customer-presented six-digit code bound to that customer and handover attempt. Delivery-code limits are approved: 10-minute expiry, 5 failed attempts, 60-second cooldown before reissue, at most 3 reissues. Code confirms receipt only, not a contract, payment, return or readiness. Delivery channel and authorized representatives remain OPEN-01/04. |
| Return | `POST /allocations/{id}/return-claims`; `POST /return-claims/{id}/reissue`; `GET /return-claims/{id}`; `POST /staff/return-claims/{id}/verify`, `/reject`; `GET /allocations/{id}/return-receipt` | Customer claim does not release; secure code flow; staff verification/rejection and audited receipts. |
| Contracts | `GET /contracts`, `/contracts/{id}`, `/contracts/{id}/versions`; authorized document download; `POST /staff/contracts/{id}/approve`, `/amendments` | Only applicable approved legal flow; immutable versions, scoped access. Contract creation/recording through approved workflow or authorized command. |
| Finance | `POST /obligations/{id}/payment-attempts`; `GET /payments/{id}`; `POST /integrations/payments/{provider}/webhook`; staff obligations, payments, expenses, settlement and refund routes | Authorized collection route, trusted callback authentication, reconciliation, dedicated refund permission. |
| Import | `POST /staff/workforce-imports`; `POST /staff/workforce-imports/{id}/validate`, `/commit`; `GET /staff/workforce-imports/{id}`, `/rows` | Protected upload/mapping/preview, explicit approval and commit-time revalidation. |
| Support | `GET/POST /support/cases`; `GET/POST /support/cases/{id}/messages`; `POST /staff/support/{id}/resolve` | Customer visibility separate from internal notes; no support state overrides custody. |
| Internal staff tickets (implemented incremental slice) | `/api/v1/support/staff/config`, `/colleagues`, `/tickets`, `/tickets/{uuid}`, `/tickets/{uuid}/messages`, `/tickets/{uuid}/manage`, `/attachments/{uuid}`, `/attachments/{uuid}/remove` | Active staff sessions; requester/current-assignee/owner object scope; owner-only reassignment/removal. List is server-paginated and returns status totals for the current search/scope. `Idempotency-Key` is required for ticket and message creation. Attachment download is private and no-store. No customer route, external notifications or cross-module record mutation. |
| Internal integration follow-up (implemented incremental slice) | `GET /api/v1/integrations/management`; `POST /api/v1/integrations/activities` | Active staff plus owner or `integrations.view_integrationactivity`; append additionally requires `integrations.add_integrationactivity`. Fixed Musaned/Qiwa/Mudad registry, manual-only/access-unverified, fixed activity categories and idempotent append. No provider calls or credential storage in this journal. |
| Owner payment sandbox credentials (implemented bounded setup) | `GET/PUT/DELETE /api/v1/integrations/owner/payment-sandbox-credentials` | Active owner only, session/CSRF protected, no-store and rate-limited writes. Fixed sandbox mode; no provider calls, webhooks, charge, live mode, or payment fact. Values are bounded and encrypted at rest using a dedicated server-only Fernet key. API exposes configuration metadata only and never returns values/ciphertext. |
| Notifications | `GET /me/notifications`; `POST /me/notifications/{id}/read` | Own recipient; channel delivery independent of business outcomes. |
| CMS | Staff site settings, service categories/offerings, sections, hero, advertisements; explicit preview/publish/retire actions | Dedicated permission; safe structured content, version checks, retention of used records. |
| Owner / RBAC | `GET/POST /staff/employees`; `POST /staff/employees/{id}/deactivate`, `/roles`; scoped role/permission and audit routes | Owner/delegated permissions; grant boundaries; revoked access cannot perform subsequent protected commands. |
| Reporting | `GET /staff/operations`, `/staff/reports/workforce`, `/staff/reports/finance`, `/staff/reports/recruitment`, `/staff/reports/rentals` | Scoped read-only projections with metric basis/date range and completeness indicators. |

Where an operation is not yet legally or operationally approved, keep its production command disabled or omit its route until approval. Never implement an endpoint that fabricates a government confirmation. Final endpoint naming may change during OpenAPI review; preserve behavior and traceability.

### 8.0 Availability query example (proposed contract)

`GET /api/v1/public/workers/{worker_id}/availability?offering_id={uuid}&service_start=2027-02-01T09:00:00%2B03:00&service_end=2027-03-01T09:00:00%2B03:00` requires the service offering and both offset-aware period boundaries. Missing, malformed or reversed values are rejected. A response is scoped to the exact request and can only describe that period:

```json
{
  "worker_id": "22222222-2222-4222-8222-222222222222",
  "offering_id": "11111111-1111-4111-8111-111111111111",
  "requested_period": {
    "start": "2027-02-01T09:00:00+03:00",
    "end": "2027-03-01T09:00:00+03:00"
  },
  "evaluated_at": "2027-01-15T12:00:00+03:00",
  "decision": "review_required",
  "advisory": true
}
```

`decision` is limited to a period-scoped outcome such as `eligible_for_requested_period`, `unavailable_for_requested_period` or `review_required`; there is no unconditional `available`/`bookable_now` field. Even an eligible advisory result does not reserve the worker. The commit command must re-check service eligibility, return receipt, readiness, conflicts and capacity under the shared transaction/locking protocol.

### 8.1 Example: rental request and independent statuses

Illustrative payloads use fictional IDs/times, not real operational data or approved prices.

`POST /api/v1/rentals/requests` — authenticated, with `Idempotency-Key`.

```json
{
  "offering_id": "11111111-1111-4111-8111-111111111111",
  "requested_worker_id": "22222222-2222-4222-8222-222222222222",
  "service_start": "2027-02-01T09:00:00+03:00",
  "service_end": "2027-03-01T09:00:00+03:00",
  "handover_slot_id": "33333333-3333-4333-8333-333333333333",
  "return_slot_id": "44444444-4444-4444-8444-444444444444",
  "quote_reference": "quote_example_001"
}
```

`201 Created` (request only):

```json
{
  "id": "55555555-5555-4555-8555-555555555555",
  "reference": "R-EXAMPLE-001",
  "request_status": "submitted",
  "allocation": null,
  "contract": null,
  "payment_summary": null,
  "handover": null,
  "return": null,
  "service_period": {
    "start": "2027-02-01T09:00:00+03:00",
    "end": "2027-03-01T09:00:00+03:00"
  }
}
```

The response must not present a submitted request as a confirmed allocation. Quote references, if used, identify a server-issued quote/terms revision; the client cannot set the price. The final quote validity and commitment sequence require OPEN-02/04/05/08. Customer identity comes from the authenticated actor rather than a freely supplied customer ID.

### 8.2 Example: overdue allocation view

```json
{
  "request_status": "approved",
  "allocation_status": "in_service",
  "contract_status": "ended",
  "planned_service_end": "2027-03-01T09:00:00+03:00",
  "actual_handover_at": "2027-02-01T09:05:00+03:00",
  "actual_return_at": null,
  "return_claim_status": "requested",
  "operational_conditions": ["RETURN_OVERDUE"]
}
```

These independent facts are valid together. This operational view deliberately makes no unconditional availability claim. A separate availability query must supply an offering and period and return an advisory decision scoped to them; the commit operation re-evaluates authoritative facts under lock. Staff views can include restricted actionable details; public views only show the permitted availability summary. A UI display label cannot replace these underlying facts.

### 8.3 Example: verify return

`POST /api/v1/staff/return-claims/{id}/verify` — authorized employee and idempotency key.

```json
{
  "verification_code": "012345",
  "physical_receipt_confirmed": true,
  "observed_return_at": "2027-03-02T10:15:00+03:00",
  "notes": "Physical receipt checked at the approved location."
}
```

The code is a string to preserve leading zeros. Employee ID, allocation, customer and worker are loaded from authenticated/locked records; never trust those values from the body. The server records its own timestamp in addition to any permitted observed time, validates time plausibility and required evidence. Return `receipt_id`, effective verified outcome, assignment release and readiness-review state; do not return `available=true` merely because receipt succeeded. If physical confirmation is false or the code is invalid, no receipt or release occurs. A separate rejection command records a reason and remains subject to dispute review.

## 9. CMS, imports and reporting data contracts

### 9.1 Effective publication and pricing

CMS write serializers allow supported tokens and section fields only. Keep draft and published revisions distinct where preview/publishing is required; customer responses read the effective published revision. Ads require matching channel, enabled/published state and `start_at <= now < end_at` (or only an explicitly approved optional end). Sort by display order with a stable tie-breaker. Enforce scheduling at read time; cache lifetime/invalidation must not allow future or expired campaigns to appear. Updating branding or ad content must not require deploys. Service retirement hides the offering from new requests and filters while preserving FK references, historical terms and existing authorized operations. A category/price edit cannot create unsupported business logic or mutate contract snapshots.

### 9.2 Import commit design

Upload and validate the actual spreadsheet format after OPEN-06. Validate file size/type, scan as required and parse in bounded fashion; avoid executing formulas/macros or trusting external links. Preserve source row number, raw-text identifiers where necessary and explicit parsed dates. Display row-level errors in restricted preview and protect exported error reports from spreadsheet formula injection. A digest and batch revision bind approval to the exact reviewed content/mapping. No workforce mutations during preview. Commit through Workforce commands, re-check duplicate/matching policy and worker locks for affected existing records. Avoid giant cross-worker transactions; choose approved atomic-batch or partial-success policy explicitly and document row outcomes. Unknown existing custody/readiness must remain unverified, not default available. Retry a completed batch by returning its recorded outcome rather than re-inserting workers. The actual matching key, create/update policy and handling of existing rentals cannot be finalized without a representative company file.

### 9.3 Operational and financial reads

Use authoritative relational reads and clear definitions. No materialized views required initially. Proposed definitions, pending OPEN-08/09: active actual assignments = allocations with actual start and no effective actual end; overdue returns = open actual assignments past approved expected return; planned occupancy and actual utilization are separate metrics with explicitly defined denominator and period; outstanding obligations derive from approved charges and verified applied amounts/adjustments/refunds. Recorded revenue, verified collections and settlement totals must not be conflated. Profit must be labeled an estimate based on defined recorded revenue/costs and completeness, not exact net profit with missing expenses. Reports return date basis, currency, period, calculation definition and completeness indicators as appropriate. All customer/employee queries enforce scope.

## 10. Security, privacy and data lifecycle

- Apply least-privilege database/service credentials, TLS, restricted environment secrets and protected object storage. Only the application and authorized migrations/operational access may modify production data; do not give ordinary staff raw database access.
- Keep identity/residency/contact data private; collect only approved fields. Use suitable encryption and controlled keys based on approved risk/retention policy. If equality matching on protected identifiers is required, design a keyed normalized lookup or other reviewed method; do not use unkeyed hashes of low-entropy identifiers as protection. Do not prescribe a final national-ID format without verification.
- Public serializers use allowlists; never return private worker files or unrestricted model serialization. For permitted private downloads, authorize every request or issue short-lived scoped URLs. Validate uploads before publication. Store private and public media separately with explicit publication rules.
- Audit sensitive mutations (allocation, verification, readiness, contract approval, financial effects, permissions, imports and publishing) with actor, record ID, operation ID, timestamps, outcome and safe change summary. Avoid raw challenge codes, credentials, full identifiers or payment card data in audit/logs. Limit audit access and protect its integrity.
- A deletion request or expiry policy must be handled under approved legal retention, contractual evidence and privacy rules. Use controlled anonymization/deletion as appropriate; do not erase history through a casual CMS or staff delete action. Preserve only the lawful minimum in historical snapshots.
- Establish account/session revocation, staff additional authentication and access rules before real data (OPEN-07); every mutation checks current authority. The physical verification staff role is an operational role, not a database privilege.
- Real data must remain within the company's approved production boundaries. Do not copy it to personal GitHub, AI prompts, local fixtures or another deployment. Use synthetic seeds and redacted test data.

## 11. Migration, independent delivery and recovery

Use versioned Django migrations reviewed with the schema and API changes. Define constraints and indexes in migrations; use a narrow reviewed SQL migration for PostgreSQL features when ordinary ORM declarations are inadequate. Validate existing data before enabling exclusion/unique constraints; do not drop conflicting records automatically. Test a fresh installation and upgrade from each supported release. For breaking or large data changes, use expand/backfill/validate/contract steps where appropriate, with a rollback/recovery plan. Separate application rollback from irreversible schema/data changes. Establish supported PostgreSQL version and extension feasibility on the company's chosen hosting before provisioning.

Each company receives a fresh database, storage and credentials, its own repository and deployment configuration. Seed only supported roles, permissions, configuration defaults and synthetic development fixtures where explicitly enabled. No hard-coded company name, previous customer's data or live provider secrets in migrations/seeds. Initial production Excel import is a separate authorized process with custody reconciliation. Back up PostgreSQL and necessary private objects together under a documented recovery strategy; test restoration in isolation, including references, active assignments and financial reconciliation. Agreed RPO/RTO and backup retention remain OPEN-09. Detailed CI/CD and operational steps belong in document 05.

## 12. Verification and traceability matrix

These are required tests, not results. Use real PostgreSQL for transaction/constraint tests and separate concurrent connections. Tests must assert stored facts and absence of unauthorized side effects, not just HTTP status or UI appearance.

| Reference | Minimum persistence / API verification |
|---|---|
| INV-01 / AC-05,08,12,13 | Independent request, allocation, contract, payment, handover and return states; approved contract expiry does not close actual assignment. |
| INV-02–03 / AC-05 | Advance time past planned end while worker remains with customer; no actual end, unavailable, overdue worklist and conflict on every channel. Existing future commitment retained and flagged. |
| INV-04 / AC-03–04 | Simultaneous overlapping confirms: one effective commitment at most; adjacent valid intervals behave according to buffer policy. Concurrent last-slot attempts do not exceed capacity. |
| INV-05 / AC-06–08 | False return claim/rejection, wrong/expired/reused/mismatched code, reissue-vs-verify, duplicate confirm and failed-attempt persistence. No receipt or release on failure. |
| INV-06 / AC-08–10 | Valid return creates one receipt and readiness gate atomically; failure injection rolls back all critical effects; restricted or unknown readiness remains blocked. Race between clearance/return/booking is safe. |
| INV-07 / AC-11 | Concurrent extension/replacement/reschedule and capacity changes revalidate both old/new resources; no silent approved-term edits. |
| INV-08 / AC-12,17 | Update profile, price, branding and retire used service; approved snapshot/document and historical references unchanged; auditable authorized amendment. |
| INV-09 / AC-10,14,15 | Direct PATCH, manual admin edits, import, scheduled task and alternate API cannot release active allocation or set public availability; role revocation and object access checks. |
| AC-01–02 | Anonymous discovery works; unauthorized transaction/download rejected; public projection excludes protected fields. |
| AC-13 | Invalid/replayed/out-of-order webhook, incorrect amount/currency, redirect without verification, late payment, partial payment/refund concurrency; one effective financial result per source operation. |
| AC-15 | Malformed, duplicate and conflicting Excel rows, stale preview, repeated commit, existing unverified custody; explicit outcomes and no silent overwrite. |
| AC-16–18 | Published branding, categories, filters, scheduled ads (including cache boundary), channel and ordering; draft/expired/retired excluded. |
| AC-19 | Reports distinguish actual/planned occupancy, collections, obligations, expenses and incomplete profit basis. |
| AC-20 | Unapproved official contract/payment route blocked; external outage does not produce false success. |
| AC-21 / NFR-09–10 | Independent empty installation, fresh secrets, no prior data, migration upgrade and isolated restore. |
| AC-22 | Concurrent attempts for a new firm commitment depending on an unverified return are denied before and after expected return; repeat across web/staff/API and confirm lock-time revalidation. |
| AC-23 | Existing future confirmed reservation remains stored and is flagged as at risk after earlier overdue assignment; conflicting handover is denied; no silent rewrite/cancellation/substitution. |
| AC-24 | Availability query rejects missing service/period, returns explicit requested scope and `advisory: true`, never returns unconditional availability, and is revalidated at commitment. |
| AC-25 | Direct employee requests to owner-only staff account or branding routes fail without changing protected state. |
| AC-26 | Independent owner public/portal palette changes persist and render only on the intended surface; invalid HEX and unknown tokens are rejected. |
| AC-27 | Dashboard role navigation/search stays scoped; Riyadh date/time, authenticated identity and responsive shell are visible. |
| AC-28 | Staff permission choices are Arabic, derived from server-assignable modules, and hide owner-only settings; finance is unavailable without real permission records; owner audit reads are bounded and staff-denied. |
| AC-29 | Public header/footer render on connected web pages and use only the persisted public palette; portal tokens remain separate. |
| NFR-04–05,11 | Representative query plans, bounded pagination, measured latency/error rates, safe lock waits, retry/reconciliation and redacted logs; targets set under OPEN-09. |

## 13. Open decisions and review gate

No new feature scope has been introduced. The following are design blockers inherited from the PRD, not assumed business decisions.

| Reference | Required before finalizing affected data/API design |
|---|---|
| OPEN-01 | Company location/pickup, delivery or both; number/operation of any locations; authorized representatives, evidence requirements and allowed observed timestamps. The six-digit customer-presented delivery-receipt code and 10-minute/5-failure/60-second/3-reissue limits are approved; channel and representatives remain open. |
| OPEN-02 | Permitted service types/durations, calendar versus elapsed time, pricing units, rest/buffer rules, extensions, replacements and cancellation. |
| OPEN-03 | Actual recruitment case milestones, candidate identity and official procedure. |
| OPEN-04 | Approved contracts/signatures, official references, government access and permissible collection route. |
| OPEN-05 | Resolved initial policy: no new firm commitment relying on unverified return; preserve/risk-flag confirmed future reservations and block conflicting handover. Delivery code policy is approved (10-minute expiry, 5 failures, 60-second cooldown, 3 reissues). Still open: return-code limits, holds, capacity scope and authorized exception resolution. |
| OPEN-06 | Real Excel sample, matching key, create/update/partial-import policy and migration of existing active assignments. |
| OPEN-07 | Approved for current web foundation: customer email/password; owner creates staff accounts and grants specific permissions. Approved demo-only addition: internal ticket attachments restricted to synthetic files. Still open: MFA, verification/recovery provider, extra staff controls, real sensitive-field scope, production storage/encryption/key handling, scanning, retention, legal holds and deletion policy. |
| OPEN-08 | Financial entry definitions, taxes/invoices, adjustments, refunds, settlement and reporting basis. |
| OPEN-09 | Hosting/region/extension support, workload, latency and reliability targets, recovery requirements. |
| OPEN-10 | Resolved: web-only base contract; mobile future extension by separate approval. Notification channels/providers and mobile push remain open. |

For remaining domain-feature implementation, review table ownership, key relationships, state/constraint names, lock order, immutable snapshots and endpoint authorization. Resolve applicable business gates before implementing or activating those workflows. The full-product SQL sketches remain proposals; only the specific implemented subset below has migration and API evidence. Validate each new migration and generated OpenAPI contract during implementation.

**Next:** use `docs/IMPLEMENTATION-STATUS.md` for the implemented route subset and evidence. Continue only owner-authorized work. Proposed business SQL constraints, locking for allocations, physical return/readiness flows, payment operations and the remaining full-product API designs in this document have not been implemented or tested.

### Implemented company and portal branding API subset

| Method and path | Access | Behavior |
|---|---|---|
| `GET /api/v1/cms/branding` | Public read | Returns company name, short text mark and the 10-token public website palette only. |
| `GET /api/v1/cms/dashboard-branding` | Authenticated active staff or owner | Returns company identity and the 12-token owner/employee portal palette only. Customers and anonymous sessions are denied. |
| `GET /api/v1/cms/owner/branding` | Active owner session | Reads identity and both palette sets for the owner editor. |
| `PATCH /api/v1/cms/owner/branding` | Active owner session | Updates supplied identity fields and/or one or both allowlisted palettes. Staff and anonymous writes are denied. |

The implemented model uses table `company_branding`, fixed key `company`, and a database check that forbids additional keys. The portal palette remains the 12 allowlisted tokens `primary`, `primary_hover`, `sidebar_background`, `sidebar_text`, `header_background`, `page_background`, `surface_background`, `section_background`, `text`, `muted`, `border`, and `accent`. The public palette has 10 separate tokens: `primary`, `primary_hover`, `page_background`, `surface_background`, `surface_alt`, `text`, `muted`, `border`, `accent`, and `footer_background`. Values must match `#[0-9A-Fa-f]{6}`; unknown keys and CSS strings are rejected. The public read does not expose portal colors or update metadata. Website content, logo/media management, campaigns and full CMS workflow remain outside this slice. Apply the additive palette migration to the authorized development branch before deploying code that reads these columns. These statements describe the implemented API/model design; do not infer that the full CMS or business constraints are implemented.

### Implemented employee access management subset

| Method and path | Access | Behavior |
|---|---|---|
| `GET /api/v1/staff/accounts/permissions` | Active owner session | Returns only assignable permissions from `catalog`, `customers`, `recruitment`, `rentals`, `workforce`, and `cms.view/add/change_websiteadvertisement` with Arabic display labels and group labels. Owner, identity, CMS branding, advertisement delete, and finance capabilities are excluded. |
| `GET /api/v1/staff/accounts/audit` | Active owner session | Returns at most 40 newest account/permission change events with employee, actor, action label, optional Arabic permission label and timestamp. |

Named presets are composed in the web form from these server-returned choices and have no separate backend authority. The content preset contains only the three website-advertisement permissions; the general preset does not silently add CMS rights. An unimplemented finance permission set is not represented as granted access. Staff cannot read this owner-only account audit endpoint.

### Implemented website advertisement subset

The additive `cms.0003_websiteadvertisement` migration creates `cms_websiteadvertisement` with a UUID key, bounded title/body, one of image/text/mixed content types, an image path or HTTPS URL, CTA label/destination, website channel, display order, publication and enablement flags, optional start/end instants, timestamps and an optional updating staff reference. PostgreSQL checks enforce a valid schedule, paired CTA fields and content-specific required fields; an index supports the current public eligibility/order query. No media-storage table or upload endpoint is implemented.

| Method and path | Access | Behavior |
|---|---|---|
| `GET /api/v1/cms/advertisements` | Public | Returns only published, enabled, current website-channel ads, in display order; excludes publication/schedule administration fields and uses a 30-second public cache. |
| `GET /api/v1/cms/staff/advertisements` | Owner or staff with `cms.view_websiteadvertisement` | Returns the management projection, including draft and disabled ads. |
| `POST /api/v1/cms/staff/advertisements` | Owner or staff with `cms.add_websiteadvertisement` | Creates a bounded, validated record. |
| `PATCH /api/v1/cms/staff/advertisements/{uuid}` | Owner or staff with `cms.change_websiteadvertisement` | Changes a record, including disabling it; there is no hard-delete endpoint. |

Only website publication is accepted in the current release. Although the persisted channel enumeration reserves `both` and `mobile` for future use, serializers reject those channels until separately approved; the public projection does not interpret them as currently visible. Destination links must be a same-site absolute path or HTTPS without credentials, scripts, protocol-relative paths or backslashes. Preview/review workflow, media upload, revision history and mobile display are not implemented.

Development showcase data is created only by `python manage.py seed_demo_data --confirm-development-only`. The command requires `APP_ENV=development`, debug mode and a pre-existing active owner; it never creates or resets an owner account. It is idempotent and uses synthetic `.test` accounts, fictional worker profiles and assets, two unpriced services, web advertisements, and submitted/under-review/closed requests. It creates no contract, payment, booking confirmation, worker assignment, delivery, physical return or operational-readiness facts. Do not run the command against a production database or use its generated passwords outside the development showcase.

### Implemented staff reporting read model

`GET /api/v1/reporting/staff-dashboard` is available only to an active non-owner employee session. It returns an as-of timestamp, seven days of permitted recruitment/rental request counts, permitted catalog/workforce/customer/advertisement counts, and up to eight recent request summaries. Every module block is calculated only when the employee has that module's `view` permission; inaccessible blocks are `null`, and the activity list includes only request types the employee may view. It omits customer names, email, phone and notes. Owners, customers and anonymous sessions are denied; owner accounts continue to use the separate owner-dashboard endpoint. The projection is read-only and does not report financial, booking, contract, assignment, handover, physical-return or readiness facts.

### Implemented owner reporting read model

`GET /api/v1/reporting/owner-dashboard` is a read-only projection guarded by the owner permission. It returns an as-of timestamp and timezone; database-derived counts for services, published/draft service records by type, public worker profiles, customers and active/inactive staff; advertisement total, published and currently visible counts; recruitment and rental request counts split by submitted, under-review, closed and open; seven daily request totals for the current Riyadh-local date and previous six days; and at most eight recent request summaries containing request ID, type, service name, status and creation time. Recent summaries intentionally omit customer names, email addresses, phone numbers and notes.

The projection performs aggregate/read queries only. Its nested response shape is explicitly described by `OwnerDashboardSummarySerializer` in the generated OpenAPI contract. It introduces no schema, workflow or write path and cannot be used as evidence of payment, booking, contract, handover, actual return, assignment or operational readiness. No revenue, margin or utilization metric is returned because the implemented API has no authoritative source for those facts. The endpoint and owner/staff access tests are implemented in `backend/apps/reporting/`; SQLite tests establish API behavior only and do not establish PostgreSQL concurrency or constraint evidence.

### Implemented internal staff-ticket slice (development/demo scope)

The `support.0001` and `support.0002` migrations define separate staff tickets, messages, attachment metadata/content and append-oriented ticket events. Ticket/message writes require UUID `Idempotency-Key` values and compare a canonical request fingerprint; same-key/same-payload retries return the original result and a different payload conflicts. Ticket state and reassignment updates lock the ticket row and require the caller's expected status. The requester and current assignee can read/reply; the active owner can read all tickets, reassign and clear attachment bytes. No customer role can use this API, and ticket participation does not grant access to records owned by another module.

The implemented routes are described in the endpoint inventory. Attachment configuration defaults off and is exposed only to active staff. When enabled, the current demo accepts PDF/PNG/JPEG with matching extension and magic signature, at most 5 MiB each and at most ten active attachments per ticket; JSON includes metadata only. Participant downloads use a private no-store response, `application/octet-stream` and `nosniff`. Owner removal sets stored bytes to null and records a removal event; subsequent participant downloads return `410 Gone`. Bytes are stored in PostgreSQL for this limited synthetic demo slice, with no object-storage service or malware scanner. These details do not constitute a production document-storage policy. Migration application, PostgreSQL-specific lock tests and deployment status are recorded in `IMPLEMENTATION-STATUS.md`; do not infer they passed unless the evidence log says so.

### Implemented request-tracking read surfaces (2026-12-29)

Customer detail reads use the existing `GET /api/v1/recruitment/requests/{id}` and `GET /api/v1/rentals/requests/{id}` endpoints. The customer serializer scopes lookup to the authenticated customer's own record and includes customer-visible progress updates only; internal updates stay excluded. Staff request queues remain server-paginated at 24 rows and now accept optional `status`, `page`, and `q` query parameters. `q` matches the service name, an exact request UUID, or an exact numeric customer ID. Search and pagination change which request records are read; they do not create assignments, contracts, payment facts, handover, return, or operational availability. The customer detail page is a read-only view of existing request and published-update facts.

### Implemented customer request journey additions

The public rental journey uses the existing customer identity, catalog, workforce and rentals modules. Registration and login may receive a same-origin `next` path so a customer returns to the selected service, requested period and worker preference; external or protocol-relative return targets are rejected. Visitors can browse the distinct public directory without a service or period: `GET /api/v1/workforce/directory` and `/directory/{worker_id}` return published profiles associated with a published rental service, and use `availability.status=not_assessed` with `advisory_only=true`. Service-period search remains separate and requires a published rental service plus a valid future interval. Search is paginated and may filter by public name, nationality or public skill. `GET /api/v1/workforce/workers/{worker_id}?service_id={uuid}&starts_at={offset ISO8601}&ends_at={offset ISO8601}` returns only that public profile in the supplied service scope and period. List and detail remain advisory and return `requires_operational_review`; neither makes an availability or assignment claim.

`POST /api/v1/rentals/requests` accepts optional `payment_method_preference` values `cash_at_office` or `electronic`. The customer UI requires an explicit preference and displays the request summary before submission. The value is stored on the rental request and included in the idempotency fingerprint, so a retry with the same key and same payload is safe while a changed preference with that key returns `409 idempotency_conflict`. Existing staff-created requests may leave this preference blank.

This field records a customer preference only. It does not create a payment, amount due, payment attempt, invoice, charge authorization, cash receipt, reservation, contract or worker assignment. Service prices and electronic-payment provider, authority and collection policy remain open under OPEN-02, OPEN-04 and OPEN-08. The UI must not represent either preference as completed payment or confirmation.

After successful request creation, the customer is sent to the existing owner-scoped request detail route. It shows the request reference, service and requested interval, worker preference, saved payment-method preference and only customer-visible company updates. This customer journey does not change the separate status, allocation, contract, payment, handover, return or operational-readiness facts.

### Implemented internal integration follow-up subset (2026-12-30)

`IntegrationActivity` stores only provider key (`musaned`, `qiwa`, `mudad`), fixed action, authenticated actor, timestamp, UUID idempotency key and request digest. PostgreSQL checks constrain provider/action values, and `(actor, idempotency_key)` is unique. No provider credentials, free-text fields, transaction references or direct external calls exist. The management response includes three statically defined provider cards, their manual-only/unverified status, aggregate activity counts and at most ten recent entries per provider; the response is session-authenticated, permission-gated and `no-store`. The create endpoint rejects unknown input fields, requires an idempotency key and is rate-limited. Same-key/same-payload retry returns the original append-only event; changed-payload retry conflicts. Updates and deletes are not exposed. All details of official API access, contracts and transactions remain gated by OPEN-04/08.


### Owner-only encrypted payment sandbox setup

`integrations.0002` creates one singleton `PaymentSandboxCredential` slot and an append-only `PaymentSandboxCredentialAudit`. The row stores a non-secret provider label and Fernet ciphertext only. Save/replace/clear audit rows contain the action, owner and timestamp, never submitted credential values. `PUT` accepts only `provider_label` and `credential_values` (up to 12 ASCII-keyed entries, 4,096 characters per value and 16 KiB encoded total); the label is limited to 64 characters. It replaces the complete set, and does not support endpoint URLs or mode changes. `DELETE` clears values but retains the audit history. Repeating `PUT` is semantically idempotent in its resulting settings but records each accepted owner action.

The dedicated server setting is `PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY`, a Fernet key generated and held in the backend's private environment configuration. It is not the Django signing key. If it is missing or invalid, writes fail closed with 503. Keep the key outside the repository and database; losing it makes saved values unusable and requires clearing and re-entering them. The browser sees only `configured`, `provider_label`, fixed `mode: sandbox`, `encryption_ready`, `external_calls_enabled: false` and update time. Every response is `no-store`. No provider is selected or contacted, and this store cannot create payment attempts, callbacks, charges or settlement facts. Deployment/key-management approval and any actual provider integration remain OPEN-04/07/08.

## Implemented system-control API and schema addition (2026-12-30)

`systems.0001` creates the singleton `systems_maintenance_control` row, seeds mode `off`, and creates `systems_maintenance_change`; `systems.0002` limits the control model's assignable default permissions to view/change. The model has database checks for singleton key, valid mode and off-without-ETA. The update service locks the control row inside a transaction, checks the submitted revision, applies the new state and appends the change event atomically. A stale revision returns 409. Deploy-time migration application and PostgreSQL lock behavior are separate evidence items and must not be inferred from SQLite checks.

| Method and path | Access | Contract |
|---|---|---|
| `GET /api/v1/systems/maintenance` | Public, minimal | No-store `{mode, expected_return_at, revision}` with mode `off`, `customers_only` or `full`. Returns 503 if authoritative state cannot be read. |
| `GET /api/v1/systems/owner/overview` | Owner or active staff with `systems.view_maintenancecontrol` | No-store readiness projection `{checked_at, api_status, database_status, maintenance, recent_changes}`. Signals are API request success and a successful database read, not uptime or historical availability. |
| `PUT /api/v1/systems/owner/maintenance` | Owner or active staff with both `systems.view_maintenancecontrol` and `systems.change_maintenancecontrol` | CSRF-protected input `{mode, expected_return_at?, revision}`. A supplied timestamp must include an explicit offset and be in the future. `off` clears ETA. Returns the new state or 409 stale revision. |

The backend enforces customer-only and full maintenance for direct API requests. Invalid mode values and unavailable state return 503 on managed APIs. In full mode, only public health/status, login/CSRF/logout and exact owner recovery routes remain available. Middleware reads the database row on every managed request and uses no process-local snapshot cache, so an in-memory state change is not intentionally served from a stale cache. Status, owner and maintenance-update responses are marked `no-store`. PostgreSQL row-lock/concurrent-revision behavior remains unverified until the dedicated real-PostgreSQL race test is run; SQLite is not evidence for that gate.

### Implemented company information and policy pages

The owner-only CMS information API is `GET/PATCH /api/v1/cms/owner/information`. It stores the editable public `about`, `contact`, `faq`, `terms` and `privacy` sections under one company singleton, with publication flags, bounded fields and unique FAQ questions. The corresponding public reads are `GET /api/v1/cms/information/{section}` and return only the requested section when published; drafts and `updated_by` are never included. The web client renders these sections as text, not HTML. Company-entered legal terms and privacy statements are not generated or approved by the software; publication remains the owner's action. These pages do not resolve the production data-handling, retention, deletion, hosting or legal-review decisions under OPEN-07/09.


### Implemented worker-specific period selection and rental-request field (2027-01-01)

The new workforce field is WorkerProfile.rental_period_units, a JSON list validated by the staff API against hourly, daily, weekly, monthly and yearly. The public worker serializers return only allowlisted string values and expose rental_services only for linked published rental offerings. Staff create and partial-update responses include the configured list. The UI prevents selection when the list is empty.

RentalRequest.requested_period_unit records the selected request preference. Customer POST requests that name a worker must include a unit in that worker's allowlist, and the selected service must be a published rental service linked to the worker. Staff-created records may omit the unit when there is no worker preference. The request serializer includes the unit in the response and the idempotency fingerprint. Existing interval validation, customer object authorization, request status and payment-preference semantics remain in force. No availability guarantee, pricing calculation, charge or allocation write is added.

The additive migrations are workforce.0003_workerprofile_rental_period_units, rentals.0004_rentalrequest_requested_period_unit and rentals.0005_alter_rentalrequest_requested_period_unit. All have been recorded on Neon project `recruitment-management-dev`, branch `backend-development`; production was not modified. Migration 0005 records the supported weekly choice in Django's migration state; it adds no database constraint.

### Demo-only editable worker rates and scoped staff request creation (2027-01-01)

`WorkerProfile.rental_rates` is a JSON object keyed by linked rental-service UUID, then by enabled period unit, then by a decimal string with at most two fractional digits. The staff worker API validates positive amounts up to `999999.99`, published output drops malformed legacy values, and the public serializer exposes only rates for a linked published rental service and the worker's allowlisted units. These values are unapproved synthetic demo estimates. The model does not treat them as a commercial price, payment, contract term, invoice value or receivable.

The advisory worker list accepts `period_unit` in addition to its required published rental `service_id`, `starts_at` and `ends_at`. When supplied, the list includes only published worker profiles configured for that unit, and echoes the scope in its response. Worker detail rejects an unconfigured requested unit. All such responses remain advisory and do not prove operational availability or readiness.

The staff customer rental-request screen first selects a registered customer, published rental service, future interval and enabled unit, then reads the scoped advisory worker list. Before submitting, it rechecks the selected published worker against the same service, interval and unit. `POST /api/v1/rentals/staff/customers/{customer_id}/requests` still revalidates staff permissions, customer access, service-to-worker linkage and the worker's enabled period on the server. It stores a nonbinding request and payment preference only; it does not store the demo estimate or create an allocation, payment, contract, delivery or confirmed reservation. Request refreshes use a query fingerprint so late results from an earlier service/period/date selection are discarded.

Additive schema migration `workforce.0004_workerprofile_rental_rates` is required by the JSON field. It was applied and verified on Neon project `recruitment-management-dev`, branch `backend-development` before deployment. The development seed has editable demo rates for its 12 synthetic worker profiles; five currently include a weekly option. No production migration or commercial rate approval is claimed.

