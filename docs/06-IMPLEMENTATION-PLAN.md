# Recruitment Management Platform
## 06 — Implementation Plan

| Field | Value |
|---|---|
| Version | 1.0 |
| Status | Current web-only scope and release sequence approved; backend foundation work explicitly authorized and in progress; Phase 01 gate not yet passed |
| Delivery model | White-label, independently deployed, single-company installation |
| Current delivery scope | Customer website, staff and executive web portal, backend and database |
| Architecture | Modular Monolith |
| Scheduling | Dependency- and evidence-based; no calendar schedule or delivery-duration commitment |
| Prerequisites | Documents 00–05 and reviewed root `AGENTS.md` |

## 1. Purpose and scope control

This document is the execution roadmap for the product described in the preceding six planning documents. It determines what to implement, in which dependency order, how to verify each increment, and what evidence is required before proceeding. It does not duplicate the data catalog, API contracts, domain state machines or architectural decisions already defined in documents 00–05.

### 1.1 Approved scope decision: mobile deferred

The customer mobile application remains part of the long-term product vision, but is **excluded from the current implementation and base contract** by the project owner's explicit decision. Any future mobile scope requires separate explicit approval and a scope/contract update. The active deliverable is the responsive customer website and web-based staff/owner portal with their shared backend.

- Keep the existing `mobile/README.md` reservation, stating that mobile implementation is deferred. It is sufficient to keep the directory in Git; do not generate an Expo application.
- Do not install mobile dependencies, create native screens, configure push notifications, provision app-store accounts, run mobile builds or set up mobile CI in the current release.
- Preserve a versioned, client-independent API and authoritative backend rules for future clients. Do not implement or activate app-only channel behavior now; any existing design reference to mobile is future-only. Mobile rendering and native end-to-end acceptance are deferred.
- A mobile reference in documents 00–05 describes the future product, not a requirement to implement it now. For this release, apply shared requirements and acceptance criteria to the implemented web/API channels. Do not mark native-client tests as passed; record them as deferred and outside this release. Backend APIs must remain reusable by future clients.
- OPEN-10 is resolved only with respect to release sequence: website first, mobile later by separate authorization. Notification channels and providers remain to be confirmed.

The seven documents have been reconciled with this decision. The long-term mobile vision remains documented; `mobile/README.md` is reserved and is the only file permitted in that directory until separate mobile approval. No app source, framework, dependencies, CI or native acceptance are in current scope. No additional business requirements were inferred.

### 1.2 Source of truth

| Document | Governing responsibility |
|---|---|
| `00-PROJECT-OVERVIEW.md` | Product vision, independent-sale model and original scope |
| `01-PRODUCT-REQUIREMENTS.md` | FR-01–76, NFR-01–12, AC-01–38, OPEN-01–10 |
| `02-DOMAIN-MODELING.md` | Domain terminology, ownership, lifecycles and INV-01–09 |
| `03-SYSTEM-ARCHITECTURE.md` | Module boundaries, allowed dependencies and architecture decisions |
| `04-DATABASE-AND-API.md` | Logical schema, persistence guards, transactions, locking and API contracts |
| `05-ENGINEERING-FOUNDATION.md` | Repository, technology verification, engineering controls, test strategy and deployment |
| `06-IMPLEMENTATION-PLAN.md` | Current execution scope, implementation sequence and evidence-based gates |

If documents conflict, identify the conflict and its impact, obtain a documented decision and update the affected source before implementation. The explicit mobile scope decision above takes precedence over earlier implementation assumptions. The roadmap does not override a business invariant, grant a regulatory permission or settle an unapproved operational policy.

## 2. Execution method

Implement small vertical slices: one meaningful business capability with the necessary UI, API, domain command, persistence, permissions and tests. The phase order below defines dependencies and integration milestones, not a requirement to finish the entire backend before writing any UI. Build usable staff/customer screens alongside each capability; the dedicated website and management phases complete and integrate those screens rather than rebuilding them.

Each slice follows the same cycle:

1. **Review:** read relevant documents, requirement IDs, domain ownership, acceptance criteria and OPEN decisions. Identify affected invariants and dependencies.
2. **Design:** specify the smallest useful change, its command/read boundary, data changes, authorization and failure cases. Review the intended implementation before editing if a material decision is required.
3. **Implement:** follow existing conventions and permitted dependencies; use explicit owning services, migrations and API contracts. Use synthetic fixtures only during development.
4. **Test:** execute relevant unit, real PostgreSQL integration, API authorization and browser tests. Add race/retry/rollback tests for protected operations. Do not defer all verification to the final phase.
5. **Validate:** review the actual diff for correctness, architectural boundaries, security, unnecessary complexity and performance risks. Correct failures before declaring the slice complete.
6. **Document:** update affected requirements/design decisions when approved, OpenAPI, setup instructions and runbook as applicable. Record commands, observed results and known limitations.
7. **Commit:** create a focused Git commit after the required checks pass, if authorized. Record the commit SHA. Push, merge or deploy only under the agreed repository and environment permissions.

A phase is accepted only when its in-scope slices have passed the applicable gates. When an unresolved decision blocks a slice, keep its affected actions disabled and proceed only with genuinely independent work that does not assume the missing decision. Never label a blocked required capability as complete.

## 3. Implementation phases

There are **eleven active phases**. Mobile development is not an active phase. No calendar estimates are part of this plan.

### Phase 01 — Foundation

**Dependencies:** review all seven documents, resolve foundation-level conflicts, approve `AGENTS.md` and authorize scaffolding.

**Deliverables:**
- Initialize the private reusable repository and create the minimal `frontend/`, `backend/`, `deployment/` and `.github/workflows/` structure. Preserve `docs/`, root `AGENTS.md` and the existing reserved `mobile/README.md` only; do not scaffold mobile.
- Verify and lock compatible runtimes and dependencies for Next.js/TypeScript/Tailwind, Django/DRF and PostgreSQL as specified in document 05. Do not generate all empty domain packages or install speculative libraries.
- Configure local and test PostgreSQL, environment templates, secret exclusions, basic API/web skeletons, health checks, repeatable migrations and OpenAPI generation.
- Set up CI for backend lint/tests, frontend lint/typecheck/build, secret/dependency checks and real PostgreSQL testing; use a clean synthetic test environment.
- Document clean-clone setup, commands, runtime versions, environment separation and the reserved mobile directory.

**Acceptance gate:** a clean clone can be installed, migrated, tested and built using the documented commands; required PostgreSQL extension/constraint feasibility is verified locally and in CI; no real secrets or data are committed. Confirm production provider support separately before release. No production infrastructure needs to be provisioned at this point.

### Phase 02 — Identity & Access

**Dependencies:** Phase 01; relevant OPEN-07 authentication, permission and privacy decisions approved for affected operations.

**Deliverables:** implement customer and staff authentication, account lifecycle, owner/employee management, granular permissions, protected API access, object-level authorization and audit foundations. Establish public/customer/staff route groups with responsive RTL layout foundations. Bootstrap company ownership safely without fixed shared credentials.

**Traceability:** FR-04–06, FR-49–50; NFR-01–02, NFR-06; AC-02, AC-14.

**Acceptance gate:** authenticated roles receive only authorized data/actions; cross-customer access, disabled accounts and direct unauthorized requests are denied; permission revocation affects subsequent requests; sensitive actions are attributable. Verify the auth/session and administrative security choices before real accounts are enabled.

### Phase 03 — Workforce & Customers

**Dependencies:** Phase 02; OPEN-06 for actual import mapping and OPEN-07 for private fields/access. Readiness-changing operations must obey the authoritative worker coordination protocol from document 04.

**Deliverables:** workforce and customer records, professional attributes, protected identity/residency data and documents, expiry tracking, staff forms and lists, customer history read foundations, readiness/restriction records and Excel upload–mapping–validation–preview–commit workflow.

**Traceability:** FR-44–46, FR-48, FR-51–55; AC-02, AC-10, AC-15; INV-06, INV-09.

**Acceptance gate:** unauthorized identifiers/documents are protected; malformed and duplicate spreadsheet rows produce actionable results; import cannot silently overwrite records or create operational availability. Before Phase 04 establishes the full allocation model, prohibit import or manual actions that could release actual custody. Production import is blocked until the real spreadsheet, duplicate policy and outstanding assignments have been reconciled. Re-run bypass tests after allocation support is integrated.

### Phase 04 — Recruitment & Rentals

**Dependencies:** Phases 02–03; OPEN-01–03 and OPEN-05 decisions relevant to service types, workflow, periods, capacity and availability. Apply OPEN-04 and OPEN-08 gates to any real contracting or payable commitment.

**Deliverables:**
- Separate recruitment requests/cases, candidate progression and milestones from rental requests and allocations. Do not automatically convert candidates to available rental workers.
- Implement approved service offerings and pricing/eligibility foundations, working calendars, appointment slots, scheduling reads, planned commitments and actual-assignment structures. Administrative service configuration exists here; full public CMS management is completed in Phase 09.
- Implement rental request submission, guarded commitment confirmation, approved cancellation/reschedule/extension/replacement behavior and worker availability calculation under the documented lock order.
- Implement exclusion/uniqueness guards and effective commitment checks; keep request, allocation, planned appointments and physical custody facts separate. Block every new firm commitment dependent on an unverified physical return, whether or not expected return time has passed. Preserve and risk-flag already-confirmed future reservations affected by overdue returns; block conflicting delivery.
- Provide initial staff scheduling and customer request screens. Until Phase 05/06 prerequisites are satisfied, do not activate real handover, release or payable confirmation paths.

**Traceability:** FR-07–21, FR-36, FR-45–46; AC-03–05, AC-10–11, AC-22–24; INV-01–04, INV-06–07, INV-09.

**Acceptance gate:** parallel conflicting commitments and last-slot attempts are tested using real PostgreSQL and separate connections; no new commitment depends on unverified return; existing future reservations are preserved/risk-flagged and conflicting handover is blocked; availability queries require service and interval and return scoped advisory results; invalid/closed slots fail; calendar expiry cannot release actual custody; extension conflicts preserve existing terms. Verify migrations and all applicable database guards. Test approved recruitment paths separately. Use synthetic fixtures for downstream facts until their owning workflows are implemented.

### Phase 05 — Contracts & Operations

**Dependencies:** Phase 04; OPEN-01, OPEN-04, OPEN-05 and applicable OPEN-02/07/08 decisions for verification, physical process, contracts and evidence.

**Deliverables:**
- Create or record approved contract snapshots, official references, amendments and protected documents. Preserve historical terms when source profiles or prices change.
- Implement authorized actual handover, actual assignment activation, worker movement history, a customer-presented six-digit delivery-receipt code matched by the employee, separate return claims and return verification challenges, staff rejection and explicit actual-return receipt confirmation, independent readiness clearance and overdue-return tracking.
- Link return/handovers to their relevant customer, employee, worker, request and contract; preserve evidence and provide authorized dispute review/correction paths.
- Use the approved delivery-code limits exactly: six digits, 10-minute expiry, 5 failed attempts, 60-second cooldown before reissue and at most 3 reissues. Keep return-code policy separate and unresolved. Both workflows need binding, single-use challenges, controlled reissue and concurrency protection before activation. A customer code cannot release custody.
- Integrate operations-center handover/return tasks and relevant notifications. No live contract approval or service handover without required verified official/financial prerequisites.

**Traceability:** FR-20–35, FR-46–47, FR-58; AC-05–12, AC-14, AC-20; INV-01–09.

**Acceptance gate:** the critical end-to-end sequence passes: planned expiry with no receipt remains blocked; false claim/rejection does not release; invalid or repeated codes cannot complete receipt; concurrent verification creates one effective record; actual return ends custody but readiness remains independent. Test rollback on partial failures, history preservation, admin/import bypass attempts and unauthorized document access. No code or rejection alone is represented as conclusive legal proof.

### Phase 06 — Finance & Payments

**Dependencies:** Phase 04/05 data and contract interfaces; OPEN-04 and OPEN-08 approval for collection routes, pricing, taxes/invoicing, refunds and official procedures; company/provider sandbox access as applicable.

**Deliverables:** operational financial obligations, price snapshots, payment attempts, verified provider callbacks, refunds, official payment references, recorded expenses and finance staff screens. Include the bounded owner-only sandbox setup: store a provider label and encrypted credential values using a dedicated backend key, return no secrets, and make no provider calls or charges. Integrate guarded financial prerequisites into allocation and contract/handover workflows only after required policy approval. Keep payment, contractual approval and actual service states independent.

Use approved provider adapters and sandbox/fakes during development. The owner-only credential store is configuration storage only; credentials are not consumed by an adapter until provider, contract, route and regulatory approvals are in place. Verify provider event authenticity, expected amount/currency/reference, deduplication, idempotency and reconciliation. Do not hold database locks during external calls or collect twice when an official channel is required. Do not store card data or production merchant credentials.

**Traceability:** FR-36–43; AC-12–14, AC-19–20; INV-01, INV-08–09; NFR-03, NFR-05–06, NFR-12.

**Acceptance gate:** the owner-only sandbox credential state is separately tested for deny-by-default access, encryption at rest, no secret readback/logging, key-missing fail-closed behavior, safe replacement/clear, no-store responses and audit without values. The route performs no network I/O or payment operation. A browser redirect cannot settle payment; duplicate/late events and mismatches do not cause duplicate financial effects; ambiguous refund/payment outcomes are reconciled; unauthorized refunds fail; unapproved direct collection is blocked. Real provider tests require company/provider approval. Verify prerequisites without simulating regulatory approval.

### Phase 07 — Customer Website

**Dependencies:** Phases 02–06 for the affected transactional routes; approved public data and pricing policies. Build public UI earlier where independent; complete the integrated journey here.

**Deliverables:** Arabic-first responsive RTL homepage, published service discovery and service detail, public worker-profile directory that can be browsed without a service or period, separate service-period worker search/profile that requires service and future interval context, sign-in and registration that preserve the selected same-origin service/profile/period, separate recruitment and rental request journeys, review and progress tracking. Unscoped directory results explicitly say availability is not assessed; period-scoped results remain advisory. Rental review records cash-at-office or electronic only as a payment-method preference. A configured, clearly labeled unapproved demo estimate may be shown for a linked worker/service/unit but is never collected or persisted as an approved price. Do not invent a commercial rate, collect an amount, create a payment fact or present a preference as payment. Connect pages to the actual backend APIs and preserve loading, empty, conflict and error states. Reserve the hero/carousel presentation areas for CMS data from Phase 09.

**Traceability:** FR-01–43 as applicable to customer web journeys, FR-56, FR-58; AC-01–13, AC-20; NFR-07.

**Acceptance gate:** public browsing works without an account; profiles are discoverable without period parameters and are never presented as available from directory data. Period-scoped search and detail require service plus a valid future interval and remain advisory; configured period units scope the returned worker set. Protected actions require login and return to the selected service/profile/period through a same-origin target. Browser and API tests verify period validation, directory/detail reads, service-scoped worker detail, editable demo-rate validation and safe exposure, advisory-only results, request persistence and tracking, explicit payment-preference storage, customer-only object access, same-key retry behavior and failure recovery. Only authorized records appear; company-visible updates are the only updates shown to a customer. Full workflows use the actual backend APIs with synthetic data. Do not grant UI-side authority over availability, financial confirmation, assignment or physical return. Final support and CMS integration remain in Phases 08-09.

### Phase 08 — Management Portal

**Dependencies:** Phases 02–06 and the relevant customer journeys; OPEN-07, OPEN-08 and OPEN-10 decisions affecting roles, metrics and notification providers.

**Deliverables:** finish staff and owner portal navigation, operations center, workforce/customer/recruitment/rental views, schedules and overdue queues, contracts/documents, financial views, employee permissions, customer support conversations/complaints/disputes, internal employee tickets, in-system notifications and executive reports. The approved ticket slice is a separate staff-only conversation with requester/current-assignee/owner scope, owner-only reassignment and attachment-content removal, idempotent create/reply and expected-status transitions. Its synthetic-demo attachments are limited to signature-checked PDF/PNG/JPEG up to 5 MiB; production file policy remains gated by OPEN-07. Team administration includes an owner-only account/permission-change audit and Arabic owner-friendly permission controls. Role presets are UI bundles over server-allowlisted permissions, not backend roles; a finance preset is unavailable until actual finance permissions exist. The approved integration-follow-up slice provides owner/delegated staff read and append controls for a fixed Musaned/Qiwa/Mudad registry. It must show manual-only/unverified access, contain no external business references or secrets, and make no provider calls. Integrate owning services rather than introducing parallel CRUD paths that mutate protected facts. Provide date-range reporting and clear metric definitions.

**Traceability:** FR-44–60, FR-72 and relevant operational requirements from FR-07–43; AC-02, AC-05–10, AC-14–15, AC-19, AC-31–34; NFR-01, NFR-06–07.

**Acceptance gate:** each role can perform its approved tasks and cannot bypass restrictions using direct API calls; only owners can list/manage staff accounts, change permissions or review audit events; displayed employee permissions are understandable in Arabic; overdue returns, impending expiries and pending verification tasks are visible; customer support and internal staff tickets remain private; ticket participant, idempotency, attachment and owner-only controls pass AC-31–32 including PostgreSQL concurrency; integration-follow-up permissions, input allowlists, fixed manual/unverified display, idempotent retry and PostgreSQL concurrency pass AC-33–34; real calculated metrics and incomplete-expense limitations are displayed correctly. Verify customer-to-staff support and operations journeys end to end. No invented production dashboard figures or full accounting system.

### Phase 09 — CMS & Branding

**Dependencies:** approved service configuration from Phase 04, Phase 02 permissions, Phase 07 public site and Phase 08 portal. The company-specific branding is configuration, not hard-coded product logic.

**Deliverables:** owner controls for display name, logo, separate public-website and staff/owner portal palettes, predefined layout options, editable content, footer/contact links, homepage visibility, service/category management and filter configuration. The public header and footer use the website palette; portal colors remain independent and staff read-only. Provide editable main hero and separate RTL promotional carousel immediately below it, supporting multiple text, image or combined ads with preview, publication state, order, link/CTA and start/end dates. Respect configured channels and invalidate or expire cached content safely.

**Traceability:** FR-61–70; AC-14, AC-16–18; INV-08–09; NFR-07–09.

**Acceptance gate:** each palette persists and renders only on its intended surface; staff cannot change either palette; approved content changes update the website without a deployment; service retirement preserves contract/request history and cannot bypass operational commitments; unsafe media/links/content are rejected; carousel shows only eligible web/both ads in order, excludes expired/future/disabled/app-only ads, and supports RTL/manual navigation and appropriate motion controls. Native app display remains deferred. Arbitrary layout/code editing and arbitrary executable service logic are excluded.

### Phase 10 — Quality Assurance

**Dependencies:** Phases 01–09 implemented to their applicable gates; affected operational and regulatory decisions resolved before release validation. This phase consolidates tests already run throughout implementation.

**Deliverables:**
- Full requirements/invariants traceability and regression suite: all applicable FR-01–76, NFR-01–12, AC-01–38 and INV-01–09. Explicitly record native mobile verification as deferred, not passed.
- Independent architecture review of allowed dependencies, module ownership, migration compatibility, duplicated rules and alternate mutation paths.
- Security/privacy verification: protected files, object/field permissions, input validation, abuse controls, administrative access, secret leakage, callback validation and dependency findings.
- Real PostgreSQL concurrency and failure testing; browser-based customer/staff UAT in staging; synthetic representative performance tests and query analysis. Agree measurable latency, error rate, workload, resource and recovery targets under OPEN-09 before judging results; do not invent numerical targets or load-test production without authorization.
- Independent deployment rehearsal with fresh credentials and empty/synthetic data; test backup restoration, verify actual custody/payment reconciliation and document rollback behavior.

**Acceptance gate:** applicable acceptance scenarios and agreed performance/recovery targets pass with reproducible evidence; no unresolved release-blocking invariant, authorization, data-loss, privacy, payment or compliance issue. Resolve defects, retest affected paths and retain UAT evidence. A deferred out-of-scope native app is not a blocker for the web release; an unimplemented required web capability is.

### Phase 11 — Production & Delivery

**Dependencies:** Phase 10 passed; explicit release authorization, verified company accounts and operational responsibility, approved contract/payment workflows and compliant hosting/data-handling decisions.

**Deliverables:**
- Prepare a sanitized versioned release of the reusable source, preserving the original repository. Create/push a company-specific copy only into the authorized company-owned GitHub repository; verify target permissions and included files before pushing.
- Provision independent Vercel web, Render backend/PostgreSQL and approved private storage/services under the company's ownership, subject to verified hosting feasibility and compliance. Use independently generated credentials, correct environment values and approved domains/provider accounts; no runtime dependency on the developer or another customer. Re-create deployments rather than assuming provider resources can be transferred.
- Apply reviewed migrations; reconcile any authorized imported records and open assignments before exposing availability. Use no developer test data or prior-customer information. Verify HTTPS, callback configuration, secrets, health checks, logging, backups and recovery procedures.
- Perform authorized staging and controlled production smoke checks. Enable live collection/official actions only after approval and verification; no uncontrolled live payments or load tests.
- Hand over source, service inventory, setup/runbook, configuration key names, migration/API documentation, backup/restore procedure, access responsibility and agreed warranty boundary. Verify the company can operate/redeploy independently; rotate temporary secrets and revoke unnecessary access after acceptance.

**Traceability:** AC-21 and all applicable release gates; NFR-09–12.

**Acceptance gate:** customer-owned deployment verified, agreed UAT signed off by authorized representatives, release version and operating responsibilities recorded, recoverable backups verified, remaining non-blocking limitations documented, and handover accepted against the contract. The product does not require a recurring developer subscription. No mobile delivery or future development is included by implication.

## 4. Open-decision control

The OPEN identifiers in document 01 remain authoritative. Close each affected decision before implementing final policy or activating an affected operation; safe scaffolding, synthetic tests and independent features may proceed without pretending the decision is settled.

| Decision | Required gate |
|---|---|
| OPEN-01 — Physical handover/return method | Phases 04–05: delivery channel, authorized representatives and any required physical evidence beyond the approved customer-presented code and its limits |
| OPEN-02 — Service/duration/pricing/readiness policies | Phases 03–06: eligibility, scheduling, extensions and financial rules |
| OPEN-03 — Recruitment milestones | Phase 04: final recruitment lifecycle |
| OPEN-04 — Official procedures and payment routes | Phases 04–06: contract/payment/activation; mandatory before production |
| OPEN-05 — Holds, capacity and code policy | Initial no-new-commitment rule and delivery-code policy (10-minute expiry, 5 failed attempts, 60-second cooldown, 3 reissues maximum) are approved. Phases 04–05 must resolve remaining hold/capacity and return-code policy plus exception resolution |
| OPEN-06 — Excel mapping and data migration | Phase 03 import and Phase 11 reconciliation |
| OPEN-07 — Authentication, permissions, private fields, retention | Phases 02–05 and all protected workflows |
| OPEN-08 — Finance, taxes, invoicing, refunds and metrics | Phases 04–06, 08: applicable commercial/reporting rules |
| OPEN-09 — Workload, performance, recovery, hosting and ownership | Foundation feasibility, Phase 10 acceptance, Phase 11 release |
| OPEN-10 — Release sequence and notifications | Release sequence resolved: web-only base contract, mobile future by separate approval; notification channels/providers remain open for Phases 05/08/11 |

Record decision, authorized approver, affected source/requirements and test implications in the appropriate existing documentation. Do not turn an unresolved decision into a hidden default that enables real transactions. Government integrations remain deferred unless verified and separately authorized; deferral cannot waive a mandatory official process.

## 5. Progress tracking and evidence

Use one lightweight implementation progress record (`docs/IMPLEMENTATION-STATUS.md`) rather than a new application feature. Keep this status snapshot synchronized with that evidence log. A phase is **In progress** only when an evidenced implementation subset exists; this does not pass the phase gate. Documentation completion is not implementation completion.

| Phase | Initial status |
|---|---|
| 01 Foundation | In progress (completion gate not passed) |
| 02 Identity & Access | In progress (implemented identity and owner-managed staff-account subset; full gate not passed) |
| 03 Workforce & Customers | In progress (customer/public profile subset; protected workforce and operational readiness remain absent) |
| 04 Recruitment & Rentals | In progress (request workflows only; bookings and commitments remain absent) |
| 05 Contracts & Operations | Not started |
| 06 Finance & Payments | Not started |
| 07 Customer Website | In progress (connected customer catalog/request/account subset; full web scope not passed) |
| 08 Management Portal | In progress (owner overview, permission-scoped staff dashboard and record management slices; full phase gate not passed) |
| 09 CMS & Branding | In progress (separate palettes, service records and website-advertisement management subset; full CMS phase gate not passed) |
| 10 Quality Assurance | In progress (partial automated and browser checks; full acceptance/security/accessibility gates not passed) |
| 11 Production & Delivery | Not started |

Allowed statuses: `Not started`, `In progress`, `Blocked`, `Ready for review`, `Accepted`. Deferred work is recorded separately as `Out of current scope`. If progress percentages are useful, calculate them from accepted in-scope checklist items divided by the agreed total, not from AI estimates. They indicate checklist completion, not hours spent or commercial readiness. Never exclude a blocked required item to inflate progress.

### Slice/phase evidence template

```markdown
- Phase / slice:
- Requirement, acceptance and invariant IDs:
- Status and accepted checklist items / total:
- Changed files and migrations:
- Decisions resolved / blockers:
- Tests and checks actually executed (command, environment, result):
- Security, concurrency and architecture review findings:
- Known limitations / deferred scope:
- Commit SHA (if committed):
- Reviewer / acceptance decision:
- Next authorized work:
```

Distinguish a test plan from executed evidence, and distinguish sandbox, mocked and production verification. Do not report success if a command was not run, a test was skipped or a provider was not available. Keep the record free of credentials and private customer/worker data.

## 6. Mandatory release traceability

The detailed expected outcomes are defined by document 01 §7 and documents 02–05. This table assigns the minimum critical scenarios to active phases; Phase 10 re-runs the complete applicable suite and Phase 11 verifies release-specific checks.

| Acceptance IDs | Primary phases | Required evidence |
|---|---|---|
| AC-01–02 | 02, 03, 07, 08 | Anonymous browsing, authentication gate, public redaction, cross-customer/file denial |
| AC-03–04 | 04 | Real PostgreSQL parallel overlap and capacity tests; invalid periods/closed slots rejected |
| AC-05–06 | 04, 05, 08 | Overdue custody remains open; false return claim/rejection cannot release; incompatible booking blocked |
| AC-07–09 | 05 | Challenge expiry/reuse/attempt limits, exactly-once receipt, independent readiness |
| AC-10–11 | 03, 04, 05 | Manual/import bypass prevented; conflicting extension rejected without silent alteration |
| AC-12 | 05, 06 | Immutable approved contract and separate amendment after source data changes |
| AC-13 | 06, 07 | No redirect-based success; verified events deduplicated and reconciled |
| AC-14 | 02, 05, 06, 08, 09 | Direct unauthorized return/refund/content mutations denied |
| AC-15 | 03 | Excel mapping/validation/preview and safe import results |
| AC-16–18 | 09 | Website CMS update, historical service retention, scheduled RTL carousel; app rendering deferred |
| AC-19 | 06, 08 | Financial metric basis and incomplete cost disclosure |
| AC-20 | 04, 05, 06, 10, 11 | Unapproved contracting/collection paths blocked before and during release |
| AC-21 | 10, 11 | Independent clean install and company-owned deployment without previous data/credentials/developer dependency |
| AC-22–23 | 04, 05, 08, 10 | Real PostgreSQL races deny new commitments dependent on unverified return; preserve and flag pre-existing future reservations and block conflicting handover |
| AC-24 | 04, 07, 08 | Required service and offset-aware period; advisory scoped response; authoritative recheck under lock at commitment |
| AC-25–26 | 02, 08, 09 | Employee direct access to owner routes/APIs denied; owner branding updates persist and render across portals with safe input validation |
| AC-27 | 08 | Role-scoped dashboard navigation/search and responsive Riyadh-local header verified in a browser |
| AC-31–32 | 08, 10 | Participant-only ticket/file access, owner-only actions, idempotent retry, file limits/removal and real PostgreSQL stale/concurrent status outcomes |
| AC-33–34 | 02, 08, 10 | Owner/delegated view and append permissions, customer/unassigned denial, fixed manual/unverified provider state, strict field allowlist, append-only behavior, idempotent retries and PostgreSQL race outcome |
| AC-37–38 | 05, 06, 10 | Approved delivery OTP limits, no false handover on invalid/replayed code, owner-only encrypted sandbox credential store, no-store/no-secret leakage, fail-closed key handling and no external payment side effect |

All nine invariants must pass the relevant tests. In particular, no elapsed timer, claim, rejected claim, code alone, admin edit, import, or payment event can release physical custody or make a worker available in contradiction to the authoritative return/readiness/commitment facts. The document 04 lock order and local transaction boundaries apply to every competing writer. Run concurrency tests with real PostgreSQL, not SQLite. Enforce both planned-overlap and open-actual-assignment protections; neither substitutes for the other.

## 7. Definition of done and final acceptance

### 7.1 Per-slice and per-phase gate

- [ ] In-scope requirements and relevant approved policies identified; affected OPEN decisions resolved or explicitly blocked with no unsafe path.
- [ ] Necessary UI, backend, persistence and integrations are connected; no duplicated authoritative rule or prohibited dependency.
- [ ] Appropriate positive, negative, authorization, failure and concurrency tests executed and passed; migrations and API compatibility reviewed.
- [ ] Required lint/typecheck/build/CI checks passed; actual evidence recorded; no unresolved blocking defects.
- [ ] Documentation and applicable OpenAPI/runbook updated; approved changes traceable; review accepted.
- [ ] Git commit recorded where authorized; next phase may begin only when its dependencies are accepted.

### 7.2 Final release gate

- [ ] All agreed current-scope web, staff and owner features completed, with customer mobile explicitly excluded.
- [ ] Nine domain invariants and applicable acceptance criteria verified, including overdue return, duplicate receipt, conflicting booking, immutable contract and verified financial processing.
- [ ] Security, privacy, regulatory and provider requirements resolved and reviewed; restricted actions remain disabled where not permitted. Any remaining required service limitation is formally resolved against the contract, not hidden.
- [ ] Agreed performance, availability and recovery targets measured; restore and release/rollback procedures tested.
- [ ] Staging UAT accepted; approved release and deployment checklist completed on company-owned independent accounts; actual production smoke results recorded.
- [ ] Company can redeploy and operate without the developer's private accounts; source/configuration/runbook ownership and responsibilities delivered.
- [ ] Known limitations, exclusions and agreed defect-warranty obligations documented; formal handover acceptance recorded.

Do not weaken a release gate to meet an informal deadline. Fix the issue or obtain an authorized scope/contract decision where lawful; mandatory integrity, security and regulatory protections are not waivable by an AI agent.

## 8. Current authorized step and phase gate

All seven planning documents have defined roles, and root `AGENTS.md` governs coding-agent work. The owner has authorized a Python backend, a Neon development database, connecting the web prototype to APIs, and incremental work on the staff/owner portal and public-site branding. Phase 01 remains in progress and has not passed its completion gate. The slices below add evidence to Phases 08–09 but do not complete them.

1. Continue the existing foundation work and keep the Phase 01 gate open until its criteria and evidence pass.
2. Owner/staff route and API separation, responsive dashboard shell, independent palettes, owner reporting, permission-scoped staff reporting and record-first management screens are implemented as narrow slices.
3. The latest owner-authorized increment adds current website-channel advertisements with bounded content, publication/scheduling filters, Arabic ad permissions, an owner/content-staff management page, a public homepage carousel and synthetic development showcase records. It retains web-only publication, no media upload or mobile publication, and no contracts, payment or allocation facts. See `IMPLEMENTATION-STATUS.md` for exact migrations and checks.
4. The current staff-ticket increment adds only a staff-to-staff conversation and synthetic-only demo attachments. It does not implement customer support, private worker identity/document workflows, company finance, real payment, contracts, handover, physical return, readiness, external notifications or resolved legal/government processes. Production file handling, release and real customer/worker data remain gated.
5. The approved delivery-receipt code limits are recorded for Phase 05, but the actual handover and assignment lifecycle is still unimplemented and gated by OPEN-01/04/05/07. The owner-only encrypted sandbox credential setup is a configuration-only increment; its server key must be configured separately before writes are available. It does not enable a provider, external calls or a payment workflow.

This document records the approved current web-only scope and release sequence plus a proposed implementation plan. It is not completed implementation, tests, repository setup, production deployment, regulatory approval or client acceptance. No calendar timetable, fixed duration, or mobile development phase is included.


## Approved Phase 08 / Phase 10 amendment: system operations (2026-12-30)

Phase 08 includes the owner/delegated active-staff Systems page, direct backend maintenance enforcement, system view/change permissions, audit history, customer registration/sign-in presentation and the customer-only/full maintenance surfaces. Non-staff accounts cannot use delegated systems permissions. Full-mode recovery remains owner-only. The Systems page reports only API/database readiness observations and must not fabricate uptime, provider health or deployment telemetry. It adds no business facts or CRUD path.

Phase 08 acceptance includes AC-35 and AC-36. Phase 10 must additionally verify direct API mode enforcement, delegated permission separation, full-mode owner recovery, expired ETA behavior, fail-closed unavailable or invalid authoritative state, CSRF, stale revisions and responsive login/registration/maintenance UI. PostgreSQL-specific locking remains required evidence; a SQLite pass is insufficient. Run repeatable, synthetic performance comparisons in both build modes under OPEN-09-approved targets; no numerical speedup promise or production load test is authorized by this amendment. Do not mark either phase complete until every gate, architecture/security review, documentation sync and evidence requirement passes.


## Approved customer profile and workforce review slice (2027-01-01)

The public worker detail and worker-specific request page now use the worker's published service links and configured hourly, daily, weekly, monthly or yearly period allowlist. The customer review reuses authenticated account contact data, records the selected period unit on the rental request, presents cash/electronic as a preference, and keeps pricing pending. The workforce page edits profile/service/period configuration and displays request intervals as unconfirmed operational review items.

This is incremental evidence for the customer web and workforce-management phases, not completion of either phase or Phase 01. AC-39 and AC-40 govern this slice. OPEN-02 still controls pricing, calendar arithmetic and final service policies. No pricing, payment, confirmed reservation, allocation, worker availability, handover or return fact is implemented. Schema migrations require a separate reviewed development-database application; production remains out of scope.

The 2027-01-01 approved increment adds editable synthetic demonstration rates, worker-period-scoped advisory filtering, a staff request flow for existing customers and responsive customer-account navigation. The rates are visibly unapproved and remain presentation-only; actual duration/pricing policy and payment decisions remain open. The employee workflow rechecks the selected worker/service/unit before creating a nonbinding request. Acceptance criteria AC-41–43 apply. Migrations `workforce.0004_workerprofile_rental_rates` and `rentals.0005_alter_rentalrequest_requested_period_unit` were reviewed and recorded on the confirmed Neon `recruitment-management-dev/backend-development` branch before deployment. This increment does not complete Phase 06, Phase 08, Phase 01 or any production-readiness gate.

