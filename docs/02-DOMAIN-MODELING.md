# Recruitment Management Platform
## 02 — Domain Modeling & Business Rules

| Field | Value |
|---|---|
| Version | 1.0 |
| Status | Proposed domain baseline — pending review; incorporates approved scope/invariant decisions without approving all designs |
| Upstream references | `00-PROJECT-OVERVIEW.md`, `01-PRODUCT-REQUIREMENTS.md` |
| Downstream reference | `03-SYSTEM-ARCHITECTURE.md` |
| Product model | White-label software; independent single-company deployments |
| Approach | Practical Strategic DDD within a Modular Monolith |

## 1. Purpose and boundaries

This document translates the project scope baseline and proposed PRD into a consistent business model: vocabulary, responsibilities, ownership of facts, lifecycle transitions, invariants and cross-domain workflows. Document 06 records the approved current delivery scope. This document is the proposal for architectural boundaries and subsequent persistence/API design; it does not authorize implementation, introduce new features, or prescribe final database tables, endpoints, classes or deployment services.

Use the smallest model that preserves the business guarantees. A bounded context is a boundary of meaning and responsibility, not a requirement for a separate server, repository, database or elaborate class hierarchy. Entities and consistency boundaries below are conceptual proposals. Final implementation may use ordinary Django models and application services where appropriate.

The platform serves one recruitment company per independent deployment. `AN` is an illustrative name, not a fixed company identity. The current contract is web-only; a future customer mobile client may use the same reusable API and authoritative business rules only after separate approval. Saudi regulatory and company-specific policies remain subject to the open decisions in the PRD; do not interpret this document as legal approval.

## 2. Ubiquitous language

Use these terms consistently in requirements, code, APIs, tests and operational labels. Keep Arabic customer-facing labels understandable without merging independent facts.

| Term | Meaning |
|---|---|
| Customer | Person requesting a service; not necessarily the person authorized to receive or return a worker. Representative policy is open. |
| Worker | Person in the company's operational workforce, with a professional profile and applicable employment, eligibility and readiness restrictions. |
| Candidate | Person considered for recruitment from abroad. A candidate is not automatically an eligible rental worker. |
| Service offering | Published, configurable commercial offering linked to a supported operational service type. |
| Service type | Supported executable business model: recruitment or rental with approved hourly, daily, monthly or long-duration policies. |
| Request | Customer demand and its administrative review; submission alone is not confirmation. |
| Allocation | Authoritative commitment of a worker to a particular service/request; planned commitment and actual assignment are distinct facts. |
| Planned service period | Agreed start and end of the rental, separate from actual physical events. |
| Appointment | Planned handover or return time within company operating windows and capacity. |
| Handover | Verified physical transfer to the customer or authorized recipient. |
| Delivery-receipt code | A customer-presented six-digit challenge that an authorized employee matches while recording handover. It is scoped to that handover/customer and is separate from the return-verification code. |
| Return claim | Customer's assertion/request to confirm that a worker has been returned; not evidence of verified receipt by itself. |
| Return attempt | A particular verification attempt with its own outcome and, where applicable, a single-use challenge. |
| Return receipt | Record of verified physical receipt by authorized staff; not automatic readiness clearance. |
| Actual assignment | The operational fact that the worker has been handed over and has not yet been verified as returned. |
| Readiness | Operational eligibility after considering rest, safety, documents, restrictions and approved procedures. |
| Availability | A derived decision about eligibility for a particular service and time; not a manually editable universal flag. |
| Overdue return | Expected return time has passed and actual return is not verified. An operational exception, not a finding of misconduct. |
| Contract | Authorized agreement or record of official agreement with fixed approved terms and references. |
| Payment | Independent financial transaction and verified outcome; not proof of service delivery or return. |
| Amendment | Authorized change to agreed terms recorded without silently rewriting historical evidence. |
| Retirement | Withdrawal of a service/profile from new discovery or use while preserving required historical records. |
| Dispute | A contested operational or contractual event requiring authorized review, not an automatic penalty or conclusion. |

**Time vocabulary:** request creation, planned service start/end, planned handover/return appointments, actual handover, actual return, and record creation/verification time are separately represented. For a delayed data entry, distinguish observed event time from recording time under approved evidence policy. Use unambiguous time representations and the company operating timezone (Saudi context); detailed storage/API conventions belong in document 04.

## 3. Domain decomposition and ownership

The core business domain is safe delivery of recruitment and workforce services. Supporting domains provide identity, documents, finance, communication and presentation. The following candidate contexts retain the responsibilities in the overview and cover the PRD without adding new functionality.

| Context | Owns decisions and facts | Does not own | PRD |
|---|---|---|---|
| Identity & Access | Accounts, employee access, roles, permissions, activation/revocation | Customer business profile, operational approval outcomes | FR-04–06, 49–50 |
| Customers | Customer profile, permitted identifying/contact details and customer relationship | Passwords, contract snapshots, payment truth | FR-05–06, 48 |
| Workforce | Worker profile, professional attributes, residency/document metadata, restrictions, readiness, authorized profile import | Allocation release, physical handover/return facts | FR-03, 21, 44–46, 51–55 |
| Recruitment | Candidate records, recruitment cases, milestones, approved official references and recruitment-specific exceptions | Rental availability, financial verification, contractual approval | FR-07–10 |
| Rental & Scheduling | Rental requests, allocation commitments, actual assignment lifecycle, appointment rules/capacity, conflict and availability decision | Physical verification evidence, independent financial and contract truth | FR-11–21 |
| Handover & Return | Actual handover/return evidence, claims, challenges, staff verification, movement history | Pricing, contract changes, arbitrary release of readiness restrictions | FR-22–29 |
| Contracts | Contract terms, approved snapshots, amendments, official contractual references and protected agreement records | Actual custody, financial settlement, availability | FR-30–35 |
| Payments & Finance | Amounts due, verified payment outcomes, refunds, expenses, settlement and financial reporting inputs | Physical transfer, allocation, contract approval | FR-36–43 |
| Customer Support | Customer cases, complaints, disputes and authorized escalation; a separate internal staff-ticket workflow | Overriding operational facts or financial truth; granting access to an underlying record by ticket participation | FR-28–29, 56–57 |
| Notifications | Delivery of authorized in-system updates and configured external notifications | Business transition decisions | FR-58 |
| CMS & Site Management | Branding, published content, service offering/category configuration, presentation/filter visibility, hero and promotional carousel | Operational service logic, allocation eligibility, approved contractual terms | FR-01–03, 61–70 |
| Reporting & Operations Views | Read-oriented executive metrics and permission-scoped staff worklists derived from authoritative records | Independent transactional truth, owner authority or permission overrides | FR-18, 43, 47, 59–60, 71 |

Shared infrastructure (storage, external integration adapters, audit persistence) supports these contexts. It does not become a separate owner of their business decisions. Audit history records actions; each originating context remains responsible for valid transitions. Documents are logically owned by their relevant domain even if protected storage is shared.

**Important boundary:** Workforce owns restrictions/readiness, Rental & Scheduling owns the final rental availability decision and allocation release, and Handover & Return owns evidence of actual transfer. The approved delivery-receipt code confirms only the handover receipt; it is distinct from the return challenge and cannot close custody, establish physical return or clear readiness. A coordinated operation is required when these facts change together. No module may directly edit another module's state to bypass its rules. Document 03 will define the concrete collaboration mechanism.

### 3.1 Permission presets and account audit

The owner-facing employee form may provide named preset bundles such as general employee, customer service and operations. A preset is a presentation-layer shortcut that selects an explicit set of permissions returned by Identity & Access. It does not create a role, bypass server authorization or imply capabilities absent from the current backend. The broadest employee preset still excludes owner authority and staff-account administration. A finance preset must remain unavailable until an approved finance module exposes real permission choices. The owner may edit the selected set; a non-matching set is shown as custom.

Identity & Access owns the employee account, permission grants, activation state and immutable audit attribution. Audit reads are owner-only and bounded; the staff portal cannot list the team or audit history. Public website branding and staff/owner portal branding are distinct configuration scopes. CMS owns both allowlisted palettes, while Identity & Access controls who may change them; changing the public palette does not change the portal palette.

## 4. Conceptual domain objects and consistency boundaries

These are logical business objects, not mandatory tables or separate aggregates for every row. An aggregate is a consistency boundary that protects rules during a change; it is not necessarily the complete relationship graph shown in an ERD.

| Context | Principal entities / records | Important values or policies |
|---|---|---|
| Identity & Access | Account, Employee access assignment, Role/Permission | Permission scope, account status |
| Customers | Customer | Contact information, required identity details |
| Workforce | Worker, worker document metadata, readiness/restriction record, import batch/result | Professional attributes, expiry, eligibility, readiness outcome |
| Recruitment | Candidate, Recruitment case, milestone record | Candidate requirements, official reference, milestone date |
| Rental & Scheduling | Rental request, allocation, appointment, scheduling policy | Service period, supported duration, capacity, eligibility result, agreed commercial values, customer payment-method preference (request fact only) |
| Handover & Return | Handover receipt, return claim, verification attempt, return receipt | Observed/recorded timestamps, challenge reference, verification result |
| Contracts | Contract, approved version/snapshot, amendment | Approved terms, parties, commercial values, approval evidence |
| Payments & Finance | Financial obligation, payment attempt/transaction, refund, operational expense | Money with currency, provider reference, verified outcome |
| Customer Support | Customer support case/message/dispute; internal staff ticket/message/attachment metadata | Customer-case linkage and visibility; staff-ticket requester, current assignee, category, status and conversation; no copied customer/worker/contract/finance authority |
| Notifications | Notification record / delivery outcome | Recipient, authorized payload, delivery state |
| CMS | Company settings, service offering, category, page section, hero configuration, advertisement | Branding, publication schedule, channel, ordering, display rules |
| Reporting | Operational and financial read models | Date range, metric definitions and filters |

### 4.1 Relationships

```mermaid
flowchart LR
    C[Customer] --> R[Rental request]
    C --> RC[Recruitment case]
    RC --> CA[Candidate]
    R --> A[Worker allocation]
    W[Worker] --> A
    R --> CT[Contract / approved version]
    RC --> CT
    R --> P[Payment / obligation]
    RC --> P
    A --> H[Verified handover]
    A --> Q[Return claim / attempts]
    A --> RR[Verified return receipt]
    W --> RD[Readiness / restrictions]
    S[Service offering] --> R
    S --> RC
```

Arrows express business relationships, not a final foreign-key direction or ownership of writes. A request may undergo authorized replacement or amendment; historical associations must remain understandable. A worker may have multiple historical or non-conflicting planned allocations, but must never have incompatible confirmed commitments or multiple concurrent actual assignments. A return claim can have multiple attempts; an allocation can have at most one effective verified return for the same actual assignment. Replacement, multi-payment and contract cardinalities must be validated against approved policies in document 04.

### 4.2 Consistency boundaries

- **Allocation:** protect conflict detection, confirmation, actual handover and release against concurrent changes. Worker-level coordination may span multiple allocation records; a single allocation's local validation is not enough.
- **Appointment:** protect capacity, operating windows and scheduling conflicts at commitment or reschedule time.
- **Return:** challenge consumption, effective receipt, release of the actual assignment and readiness gating must be consistently applied; retries must not repeat effects.
- **Contract:** approval fixes a snapshot; amendments preserve original versions and approval history.
- **Finance:** a verified external transaction or refund produces at most one effective financial outcome for the relevant business operation. Distinct legitimate partial payments must not be confused with duplicate events.
- **CMS/import:** publication or approved import changes must preserve protected history and never override core operational rules.

A critical consistency boundary may require a transaction across records owned by collaborating modules in the same PostgreSQL database. It does not justify a distributed service or global transaction around unrelated actions. Detailed transaction/locking/constraint choices follow in documents 03 and 04.

## 5. Independent lifecycle models

The following states and transitions are proposed business vocabulary, not final database enums. Do not add one universal `status` to represent all of them. UI labels may combine facts for clarity, but must not become write authorities. Terminal states cannot be reopened through ordinary editing; authorized corrections or amendments preserve history.

### 5.1 Rental request — administrative lifecycle

| From | Action | To | Guard |
|---|---|---|---|
| Not submitted | Submit authenticated valid request | Submitted | Approved offering, required customer data and valid requested period |
| Submitted | Staff takes review | Under review | Authorized actor |
| Under review | Approve request | Approved | Required review complete; approval alone does not confirm allocation |
| Under review | Decline request | Declined | Authorized decision and reason |
| Submitted / Under review / Approved | Cancel request | Cancelled | Applicable policy; coordinate existing commitments and financial/contract effects |
| Approved | Close fulfilled request | Completed | Required operational closure and applicable administrative conditions; no unresolved actual assignment for that request |

Requests can remain approved while awaiting a contract, payment or handover. Post-handover early termination is not a simple cancellation that releases the worker. A legitimate outstanding balance or dispute may be tracked separately after operational closure, according to approved policy. Do not enforce a universal payment/approval ordering before OPEN-02/04/05/08 are resolved.

### 5.2 Allocation — planned commitment versus actual assignment

| State | Meaning | Allowed transition / condition |
|---|---|---|
| Proposed | Requested assignment, not a committed reservation | Confirm only after authoritative eligibility, conflict and approved prerequisite checks |
| Held (conditional) | Time-limited temporary commitment, if the company adopts holds | Confirm, cancel or expire according to approved hold policy; enforce conflicts during its effective interval |
| Confirmed | Planned commitment exists, physical transfer not yet verified | Handover, authorized cancellation/rescheduling, or exception review |
| In service | Verified actual handover; worker has not been verified as returned | Verified return only (or controlled evidence correction under approved procedure); planned expiry is not a transition out |
| Returned / released | Verified physical receipt and actual assignment ended | Preserve history; readiness and other commitments still control new service eligibility |
| Cancelled / expired hold | No actual handover occurred; commitment is no longer effective | Preserve previous records and any required linked financial/contract actions |

`Overdue`, `blocked by prior return`, and `appointment missed` are operational conditions, not replacements for the allocation lifecycle. An expired **temporary hold** can release its own unfulfilled commitment; an expired **service period** cannot release an actual assignment. If temporary holds are not approved, omit that state.

```mermaid
stateDiagram-v2
    [*] --> Proposed
    Proposed --> Held: Optional approved hold
    Proposed --> Confirmed: Validated commitment
    Held --> Confirmed: Confirm before expiry
    Held --> Cancelled: Cancel / hold expires
    Proposed --> Cancelled: Cancel
    Confirmed --> Cancelled: Authorized pre-handover cancellation
    Confirmed --> InService: Verified actual handover
    InService --> Returned: Verified actual receipt
    InService --> InService: Planned end passes; flag overdue
    Returned --> [*]
    Cancelled --> [*]
```

### 5.3 Physical handover

A scheduled appointment is not a handover record. Authorized staff verify the worker, matching customer/request and applicable approved prerequisites, then record actual time, actor, verification outcome and permitted evidence. The approved customer-presented six-digit delivery-receipt code is bound to that customer and handover attempt, expires after 10 minutes, allows 5 failed attempts, enforces a 60-second cooldown before reissue and at most 3 reissues. The employee match confirms the receipt only; it does not establish a contract, payment, physical return or readiness. Delivery channel and authorized representatives remain OPEN-01/04.

### 5.4 Return claim and verification

| State | Meaning | Transition |
|---|---|---|
| Requested | Customer asserts return; staff task created | Review / reject / confirm after verification |
| Under review | Staff checks physical receipt or resolves missing evidence | Reject or confirm; no operational release while pending |
| Rejected | Claim could not be verified; reason recorded | New authorized attempt or dispute review; retain earlier claim |
| Verified | Authorized staff verified actual receipt and required challenge | Commit exactly one receipt and coordinated assignment release |

Challenge state is separate: issued, consumed, expired, revoked or attempts exhausted. A challenge expiring does not expire a service. An incorrect code does not itself establish that a claim is false. A verified return can exist alongside an unresolved complaint. Staff verification must not be replaced by a customer's button click.

### 5.5 Readiness and availability

Workforce readiness may be represented by a cleared or restricted decision with applicable reasons and validity. Unknown required clearance is not clearance. The final rental availability decision is computed from current authoritative facts for the requested service and period, not by toggling an `available` boolean. See section 6.

### 5.6 Contract lifecycle

Draft → awaiting required approval/official documentation → approved/recorded → ended or terminated according to the applicable contractual process. A rejected draft does not create an effective agreement. Amendments are separately linked versions or records. Effective validity and planned end dates are distinct from actual assignment state. Contract expiry or termination may require follow-up but cannot imply physical return. Exact approval, signature and official references are OPEN-04.

### 5.7 Payment and obligation lifecycle

A payment attempt may be pending, verified successful, failed or cancelled; refunds have independent requested/pending/verified outcomes and amounts. An obligation's outstanding balance is determined from authorized charges, applied verified payments, refunds and applicable adjustments, not from a single payment attempt. Partial or multiple payments are supported only where approved. A successful payment never proves handover, receipt or readiness. Provider-specific transitions and reconciliation policy belong to OPEN-04/08 and document 04.

### 5.8 Recruitment lifecycle

Submitted → reviewed → accepted for approved process → required recruitment/contractual milestones → arrival recorded → verified handover where applicable → closed. Decline, cancellation and exception handling follow approved company procedures. These are conceptual milestones only; do not hard-code immigration or government status sequences before OPEN-03/04 are resolved. A recruitment candidate cannot become a rental worker through a case-status change; any lawful workforce onboarding must meet independent eligibility and readiness rules.

### 5.9 Other workflows

Support cases: open, in progress, resolved/closed; preserve conversations and authorized reopening or escalation history. Import batches: uploaded, mapped/validated, previewed, approved, committed with reported outcomes or rejected/failed; a preview is not a write. CMS content: draft, published, disabled/retired; scheduled visibility is derived from publication, activation, channel and time. Account activation/deactivation and permission grants are independent of historical staff actions.

## 6. Availability, scheduling and concurrency

### 6.1 Authoritative decision

For each request, distinguish discovery visibility from actual bookability. A published profile can be visible as unavailable. Discovery or a previously computed calendar is never authority to commit a booking.

| Check | Rule |
|---|---|
| Service | Offering enabled, supported service type, permitted duration and valid requested interval |
| Worker | Eligible for that service, permitted operational status, required documents and readiness satisfied |
| Actual assignment | No unresolved actual assignment incompatible with the proposed service; overdue or unverified return must not be treated as release |
| Planned commitments | No incompatible confirmed allocation or effective hold; include applicable preparation/rest/turnaround policy |
| Appointment | Requested handover/return windows and operational capacity are valid |
| Exceptions | Unknown or contested facts that prevent safe commitment require review rather than optimistic confirmation |

Re-evaluate at commit time against current authoritative data. A read followed by an unprotected insert is insufficient. The final design must serialize conflicting decisions for the same worker (and relevant appointment capacity), enforce persistence constraints where feasible, and handle transaction conflicts/retries. All channels, staff tools, extensions and imports must obey the same guarantees.

An availability query must identify the requested offering/service and an explicit start/end period using offset-aware timestamps. Its response is scoped to those inputs and is advisory only; final commitment re-checks current policy and state under the coordination protocol. A request without service or period is invalid as an availability query, not a query for unconditional availability. Public profile discovery is a separate read-only operation and must explicitly mark availability as not assessed when no service and period are supplied.

### 6.2 Planned reservations and overdue impact

**Approved initial-release rule (OPEN-05 partial resolution):** do not create a new firm commitment that depends on an unverified physical return, whether or not the expected return time has passed. Do not represent an unverified assignment as conditional firm capacity. A customer may have a request awaiting confirmation, but it must not become a firm worker commitment.

If a previously confirmed future allocation already exists when an earlier assignment becomes overdue, preserve it and flag the operational risk. Prevent its actual handover while the prior assignment remains unresolved; resolve it only through an approved rescheduling/replacement/cancellation procedure. Do not silently delete or rewrite it, shorten the earlier assignment, or promise availability. OPEN-05 remains open for temporary holds, detailed capacity scope, code lifetime/attempt/reissue policy and authorized resolution procedures.

An effective actual assignment is open until verified receipt. It cannot be bounded by the planned end when evaluating physical exclusivity. Planned interval overlap and actual assignment exclusivity are separate checks. Define interval boundaries and buffer rules before final schema; a common proposed convention for time-based intervals is `[start, end)`, subject to turnaround policy and date-based contract semantics.

### 6.3 Concrete example (illustrative)

A worker has an agreed service from 15 December at 16:00 to 20 December at 16:00. At 16:01 on 20 December no verified return exists.

| Event | Allocation / receipt | Availability decision |
|---|---|---|
| Planned end passes | In service; overdue; no return receipt | Not available now; block incompatible new commitments |
| Customer submits return claim | In service; claim pending | Unchanged |
| Staff rejects or code expires | In service; attempt history retained | Unchanged |
| Staff verifies actual return at 18:20 | Effective receipt recorded; actual assignment released | Pending readiness and other checks |
| Readiness cleared | Released; required restrictions cleared | Eligible only for a valid, non-conflicting requested service/period |

If the worker was already promised for a 17:00 handover, show an operational exception; never record the second physical handover while the first assignment is active.

## 7. Cross-context workflows and authorized commands

The following command names describe business intent, not API endpoints or mandatory classes. A coordinating application operation may call multiple contexts. Preconditions and outcomes are checked server-side. Notification and reporting side effects must not be used as proof that a core transition succeeded.

| Command / workflow | Responsible context(s) | Required outcome / guard |
|---|---|---|
| Submit rental request | Customers + Rental | Authenticated valid request; no implicit reservation |
| Confirm allocation | Rental + Workforce, approved prerequisite checks from Contracts/Finance | Atomic conflict/capacity revalidation and commitment |
| Record actual handover | Handover & Return + Rental | Verify physical transfer, authorized staff and prerequisites; record receipt and activate assignment consistently |
| Detect overdue return | Rental / operations view | Derive exception from expected time and absent verified receipt; preserve assignment |
| Request return | Handover & Return | Authorized customer and eligible active assignment; create claim/task and challenge; no release |
| Reject return claim | Handover & Return | Authorized staff and reason; keep previous facts and actual assignment |
| Confirm physical return | Handover & Return + Rental + Workforce | Verified receipt, one-use challenge consumption, release of actual assignment and readiness gate applied consistently |
| Clear readiness | Workforce + Rental eligibility decision | Authorized evidence/policy; no bypass of custody or conflicts |
| Extend / reschedule / replace | Rental with Contracts/Finance/Handover as applicable | Validate new commitment, authorized amendments and financial effects; preserve earlier facts; replacement cannot fake actual return |
| Approve contract / amendment | Contracts | Capture immutable approved terms and approval evidence; respect official process |
| Apply payment result / refund | Payments & Finance | Trusted provider/official reference, validated amount and currency, idempotent result; no direct custody changes |
| Import workforce | Workforce | Approved preview and mapping; protect operational facts, validate duplicates and record outcomes |
| Publish or retire offering / advertisement | CMS | Valid permissions, safe content, schedule and supported type; preserve historical references |
| Review dispute / correction | Support + relevant owning context | Authorized review; owner applies auditable correction; no arbitrary mutation from support |

### 7.1 Rental orchestration

1. Customer selects published service and worker, authenticates and submits requested dates/appointments.
2. Rental validates request and company policy; staff review and commitment follow the approved process.
3. Contracts and Finance establish their independently verified prerequisites in the approved order. If an external action is legally required and unavailable, the affected production action remains disabled.
4. Rental confirms the commitment only when its guards pass. Handover checks the same relevant prerequisites again before actual transfer.
5. During service, overdue detection and notifications reflect actual assignment facts.
6. Return verification ends actual assignment; readiness and conflict checks determine new eligibility. Administrative closure and financial/contract follow-up proceed independently.

Do not assume payment success always precedes allocation or vice versa; the company-approved workflow must decide. If a verified payment arrives after a reservation is no longer valid, preserve the financial fact and route it for authorized resolution rather than resurrecting the reservation automatically.

### 7.2 Return verification — preferred approved direction

```mermaid
sequenceDiagram
    actor Customer
    participant Return as Handover & Return
    actor Staff
    participant Rental as Rental & Scheduling
    participant Workforce
    Customer->>Return: Request return confirmation
    Return-->>Customer: Display short-lived six-digit code securely
    Return-->>Staff: Create verification task
    Customer->>Staff: Physically return worker and present code
    Staff->>Return: Verify worker/request and confirm actual receipt with code
    alt Valid physical verification and challenge
        Return->>Rental: Coordinate receipt and assignment release
        Rental->>Workforce: Ensure readiness gate is applied
        Note over Return,Workforce: One consistent effective transition
        Return-->>Customer: Return receipt / confirmation
    else Not physically received or verification fails
        Return-->>Staff: Review or reject with reason
        Note over Return,Rental: Allocation remains active; no release
    end
```

The authenticated customer sees the code and provides it to the authorized employee; the employee must explicitly confirm actual receipt after checking the worker and linked request. Bind challenge to customer, assignment and return attempt. Generate securely; store a protected verifier rather than an exposed reusable secret, enforce short expiry, attempt limits, controlled reissue/revocation and single use. Do not expose codes through logs, analytics or staff worklists. A retry after an already successful operation returns the existing effective outcome to an authorized caller, rather than creating another receipt. Expiry, retry thresholds, company-location/delivery methods and representative checks remain OPEN-01/05/07.

The verification record is operational evidence, not by itself legally conclusive proof. Staff refusal records an outcome and reason, not an automatic finding of customer wrongdoing. Worker safety, complaints and contested records require lawful review; no automated punitive decisions.

## 8. Domain events and derived views

Use business event names to describe observable facts. They do not require event sourcing, a message broker or microservices. Simple direct application coordination and recorded outcomes are sufficient where reliable. If asynchronous notifications are used, document 03 must ensure they follow committed facts and tolerate retries.

| Fact / event | Owner | Consumers / derived effects |
|---|---|---|
| RentalRequestSubmitted / AllocationConfirmed | Rental | Operations views, permitted notifications |
| HandoverVerified | Handover & Return | Rental actual assignment transition; movement history |
| ReturnOverdueDetected | Rental | Worklist, notifications; no release |
| ReturnClaimSubmitted / ReturnClaimRejected | Handover & Return | Staff task/customer progress; no release |
| PhysicalReturnVerified | Handover & Return | Coordinated Rental release and readiness gate; receipt/history |
| WorkerReadinessChanged | Workforce | Re-evaluate eligibility; no automatic override of allocation |
| ContractApproved / ContractAmended | Contracts | Relevant request prerequisite checks and authorized views |
| PaymentVerified / RefundVerified | Payments & Finance | Financial views and approved workflow coordination |
| WorkforceImportCompleted | Workforce | Import result and audit visibility |
| ContentPublished / ServiceRetired | CMS | Current public web projection; future mobile projection only after separate approval |

Reporting, search, calendars, customer timelines and notifications may use projections of authoritative data. They cannot write protected transactional state or be relied on for final booking confirmation. Delayed projection updates must not mislead staff into unsafe actions; revalidate at the backend. Advertisement eligibility must be checked against the current time/channel; caching cannot extend expired visibility.

## 9. Mandatory invariants and validation traceability

The nine inherited invariants are non-negotiable. Each must have enforcement in the owning business operation, persistence/transaction design where applicable, and automated tests. No administrator or alternate interface is exempt.

| ID | Required guarantee | Responsible contexts | Critical acceptance references |
|---|---|---|---|
| INV-01 | Request, allocation, contract, payment, handover, return and availability remain independent concepts. | All transactional contexts | AC-05, AC-08, AC-12, AC-13 |
| INV-02 | Planned expiry never proves physical return or releases actual assignment. | Rental, Handover & Return | AC-05 |
| INV-03 | Unverified overdue return remains blocked and visible for follow-up. | Rental, Reporting | AC-05 |
| INV-04 | Incompatible confirmed commitments cannot coexist, including concurrent attempts. | Rental & Scheduling | AC-03–04 |
| INV-05 | Claim, rejection or challenge alone cannot establish return/release. | Handover & Return, Rental | AC-06–08 |
| INV-06 | New eligibility requires verified actual return where applicable, readiness and conflict checks. | Workforce, Rental | AC-08–10 |
| INV-07 | Period changes and extensions are authorized and revalidated; no silent changes. | Rental, Contracts, Finance | AC-11 |
| INV-08 | Approved historical terms and operational evidence are preserved; correction is auditable. | Contracts, Handover & Return, CMS and relevant owners | AC-12, AC-17 |
| INV-09 | No manual edit, import or alternate API bypasses the rules. | All write paths | AC-10, AC-14–15 |

Additional required scenarios inherited from the PRD: unauthorized record access (AC-02), trusted payment verification and replay (AC-13), permitted CMS customization and advertisement scheduling (AC-16–18), honest financial metrics (AC-19), blocked unverified official workflow (AC-20), independent clean deployment (AC-21), guarded future commitments and availability reads (AC-22–24), owner/staff separation and dashboard branding (AC-25–27). These are test scenarios, not test results; implemented test evidence is recorded only in `IMPLEMENTATION-STATUS.md`.

### 9.1 Failure and race scenarios to carry forward

| Scenario | Expected result |
|---|---|
| Two concurrent allocation confirmations for one worker | At most one incompatible commitment succeeds; losing attempt receives conflict result. |
| Two clients attempt future firm commitments that depend on the same unverified physical return, before or after the expected return time | Neither attempt confirms as a firm worker commitment; the rule applies across web, staff and API paths. |
| Prior return is overdue while a previously confirmed future reservation exists | Preserve the reservation, flag it for operations and block conflicting physical handover; no silent cancellation or replacement. |
| Two concurrent reservations for last appointment capacity | Capacity is not exceeded. |
| Physical return/readiness clearance races with a new commitment | Commitment succeeds only if verified receipt, readiness and all other guards serialize and are committed first; otherwise it conflicts. |
| Staff and customer retry return confirmation / code reissue races with confirmation | One effective verified receipt; stale, consumed or revoked challenge cannot produce another transition. |
| Readiness clearance attempted while actual assignment remains open | No new eligibility or release. |
| Overdue detection races with a verified return | No stale overdue task may override verified return; derive current state from committed facts. |
| Payment event repeats or arrives out of order | No duplicate financial effect or unverified status downgrade; reconcile with provider truth and approved policy. |
| CMS price changes after approval | Existing agreed values and contracts remain unchanged. |
| Import attempts to set an assigned worker available | Reject or ignore disallowed operational mutation with explicit row outcome; never release assignment. |
| Official or payment provider unavailable | Affected operation stays pending/blocked as appropriate; no fabricated confirmation. |

## 10. Supporting domain rules

### 10.1 White-label configuration and CMS

Company identity is configuration, not business logic. Service offerings refer to supported types; changing an offering or its search/filter visibility cannot create a new executable workflow. Retire used offerings rather than destroying historical references. Contract snapshots retain approved labels, terms and amounts. Draft content is not public. Main hero and promotional carousel are independent. Current-release ads support text/image/combined content, ordering, website visibility and approved publication windows. Mobile/both-channel publication is future scope after separate approval. Disable or expire an ad without altering related business records. Permissions, content validation and safe preview/publishing follow FR-61–70. No arbitrary page builder or script execution.

### 10.2 Workforce import

Import is an onboarding/data maintenance workflow owned by Workforce, not a direct database editor. Map source columns, preserve identifiers as strings, validate types/dates/required fields/duplicates, preview results and commit only authorized changes. Confirm the real Excel format and update/partial-import policy first. Existing real-world assignments must be reconciled before workers are offered for rental; do not default every imported person to available. Store batch outcomes and actor/time; restrict and retain files according to approved policy. No secret or previous customer's data may be included in another company's deployment.

### 10.3 Access, privacy and evidence

Account identity, staff permission and ownership of the requested record are independently checked. An owner/admin can grant authorized permissions but cannot waive physical or consistency safeguards. A customer accesses only their authorized records; staff access follows role and record scope. Public projections exclude protected identity, residency, contact and private document information. Contract snapshots contain only required lawful data. Store permitted evidence and corrections with accountable actors, dates, outcomes and reasons. Deactivation preserves historical attribution. Historical preservation is subject to verified lawful retention and deletion obligations; it does not mean retaining personal data indefinitely. Avoid raw challenges, secrets and unnecessary personal data in logs or exports.

### 10.4 Finance, operations and government integrations

Revenue, outstanding obligations, expenses, refunds and estimated profit have separate definitions; reporting must state the calculation and limitations, not imply audited accounting. Official references belong to the relevant business record; external adapters convey verified facts but do not decide rental readiness. Direct collection or internal contract issuance must not bypass mandatory official processes. Unsupported government integrations remain deferred; approved manual references may be used only where lawful. The underlying rules for penalties, refunds, invoicing, taxes, contracting and identity remain open pending verification.

### 10.6 Internal integration coordination (approved bounded slice)

The `integrations` module owns the company’s internal technical-access follow-up log for Musaned, Qiwa and Mudad and a separate owner-only payment-sandbox credential record. The follow-up register stores provider key, fixed action, actor, timestamp and idempotency evidence; it has no credentials, free text, external calls, business references, status-sync claim or update/delete operation. Provider cards remain `manual_only` and `not_verified`. The singleton sandbox record stores only an owner-supplied provider label and encrypted credential-value map; it is fixed to sandbox, never returned by an API, and never used for network calls, webhooks, charges or payment facts. A dedicated encryption key is required and unavailable/invalid configuration rejects writes. An append-only audit records only save/replace/clear action, actor and time, never secret values. Owner-only authorization is enforced in the API. Loss of the key means stored values must be cleared and re-entered; keep the key outside the database and source control. Neither feature establishes government/provider access or business approval.

### 10.5 Internal staff tickets (approved web-demo slice)

An internal ticket is a private conversation between an active employee requester and its current employee assignee. It is distinct from a customer support case and is not a record-access grant: participation does not reveal the related customer's, worker's, contract's, or finance record. The requester and current assignee may read and reply; the owner may review all tickets and alone may reassign or remove stored attachment contents. Staff status changes require an expected current status; only a current assignee or owner may set staff workflow states. A requester reply reopens a resolved ticket. External notification delivery is not included while OPEN-10 remains unresolved.

The approved demo attachment slice permits signature-checked PDF, PNG and JPEG files up to 5 MiB. Bytes are private, excluded from message JSON and downloaded only through participant authorization. The owner can clear stored bytes while retaining a deletion audit event. Use synthetic data only. Malware scanning, production sensitive files, retention, legal holds, access-log retention and broader deletion rules remain gated by OPEN-07; this demo behavior is not a production file policy.

**Acceptance/concurrency scenarios:** AC-31–32 in document 01 are authoritative. Verify participant and owner scope through direct API calls; same-key retry versus changed-payload conflict; owner-only reassignment/removal; signature/size rejection; a removed file returning gone without bytes; and two concurrent PostgreSQL status updates from the same expected state yielding exactly one successful transition. SQLite does not establish the locking guarantee.

## 11. Open decisions and implementation gates

The PRD remains the authoritative list. No policy value, legal permission, integration access or vendor-specific behavior is assumed here.

| PRD reference | Domain decision to resolve | Blocking area |
|---|---|---|
| OPEN-01 | Company location/pickup, delivery or both; number/operation of any locations; authorized recipients and physical evidence procedure. The six-digit customer-presented delivery-receipt code and its 10-minute/5-failure/60-second/3-reissue limits are approved, but the channel and representatives remain open. | Final handover/return flow |
| OPEN-02 | Permitted service durations and price units, eligibility/rest, cancellation, replacement, extension rules | Rental and workforce policy |
| OPEN-03 | Real recruitment milestones and candidate procedures | Recruitment lifecycle |
| OPEN-04 | Official contracts, temporary work notifications, identity/approval mechanisms, payment routes and access | Activation of affected services |
| OPEN-05 | Approved: no new firm commitment relying on unverified physical return; preserve and risk-flag existing future reservations and block conflicting handover. Approved delivery code policy: 10-minute expiry, 5 failed attempts, 60-second cooldown and at most 3 reissues. Still open: return code limits, temporary holds, capacity scope and authorized exception resolution. | Finalize unresolved scheduling/return details before activation |
| OPEN-06 | Actual Excel sample, matching keys, updates/partial imports, initial live assignments | Production data import |
| OPEN-07 | Customer email/password and owner-managed staff permissions are approved for the web foundation; a bounded synthetic-only staff-ticket file mode is also approved for the demo. MFA, real sensitive fields/files, production storage/scanning, retention, access-log policy, legal holds and deletion remain unresolved. | Real data and access controls |
| OPEN-08 | Pricing adjustments, taxes, invoices, refund/settlement and reporting definitions | Finance workflows |
| OPEN-09 | Workload, performance, reliability, recovery and hosting requirements | Production design/acceptance |
| OPEN-10 | Resolved: web-only base contract; mobile is future scope by separate approval. Open: notification channels/providers and push decisions. | Notification integrations or any future mobile scope change |

Until a blocking decision is resolved, use a documented conservative design assumption for discussion only. Do not enable a production path that depends on an unverified regulatory or operational rule. Any approved change to scope or invariant must be explicitly reviewed and propagated into the upstream and downstream documentation.

## 12. Review checklist and handoff

- [ ] Domain vocabulary matches actual company workflows and is understood by product owner and developer.
- [ ] Each critical fact has one logical owner; lifecycle concepts are not collapsed into a universal status.
- [ ] Actual return, allocation release and readiness remain distinct, consistently coordinated decisions.
- [ ] Future allocations and overdue exceptions preserve existing commitments without allowing conflicting physical handovers.
- [ ] No import, CMS, administrator or API path bypasses protected transitions.
- [ ] Contract snapshots, financial facts and operational evidence remain independently auditable.
- [ ] Proposed states/commands and conditional hold policy are reviewed; unresolved requirements remain explicit.
- [ ] The architecture and persistence/API proposals reflect these boundaries without unnecessary abstraction; no downstream decision is left inconsistent.

**Next:** continue the owner-authorized backend foundation while retaining this document as the domain proposal. Review actual company workflows and complete the architecture/security review before passing Phase 01. Production and unresolved domain workflows remain gated.

### Approved dashboard separation and identity slice (2026-12-27)

- The company owner is the only actor who creates, disables or changes employee accounts and permissions. Staff grants cover operational work only and cannot confer owner authority.
- `cms` owns the single `CompanyBranding` record for this independent deployment. The implemented record is a single-row configuration, not a multi-company or multi-branch model.
- The owner changes a bounded company name, short text mark and named dashboard colors. Staff read the effective branding; only owner commands mutate it. Branding does not represent readiness, service availability, contractual terms or any other operational fact.
- A web route or hidden control is not an authorization boundary. Identity & Access and the owner-only backend permission remain authoritative.
- Full company workflow, multi-branch and regulatory decisions remain governed by OPEN-01–10 and are not resolved by this slice.


## System Control bounded context addition (2026-12-30)

The `systems` context owns one singleton platform-maintenance control and an append-oriented change history. It does not own customer, worker, request, contract, payment, integration, assignment, custody or operational-readiness facts. The control stores the mode, optional expected-return timestamp, monotonically increasing revision, last editor and timestamp. The history records each changed mode/estimate with the previous and new values and actor; identical no-op updates do not create a transition.

System access is distinct from business-module permissions. `systems.view_maintenancecontrol` grants overview access; `systems.change_maintenancecontrol` grants mode-change access and requires view permission. The owner has both. These permissions do not confer staff or superuser status; delegated access is accepted only for an active staff account. When full maintenance is active, delegated staff cannot use the recovery API even if they retain the change permission; only the owner can reopen the platform. Expected return time is informational and never a lifecycle transition.


## Approved worker rental-period configuration and customer request slice (2027-01-01)

Workforce owns the public worker profile, its service links, and a worker-level allowlist of rental period units. The current allowlist is hourly, daily, monthly and yearly; an allowed unit is a request choice, not a rule for calculating elapsed/calendar duration or price. A customer can only request a published rental service linked to the worker and a unit in that worker's allowlist. The backend repeats this validation; UI visibility is not an authorization or integrity boundary.

Rentals owns the requested worker preference, selected service, requested period unit, start/end interval and payment-method preference as parts of a nonbinding RentalRequest. It does not create an allocation, availability decision, approved price, payment, contract, delivery or return. Workforce's staff review view projects the dates customers requested and must label them as unconfirmed. Actual allocations and operating schedules remain separate future domain records under the invariant and phase gates.

