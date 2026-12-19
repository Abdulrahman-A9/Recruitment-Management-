# A9 Recruitment Management Platform
## Comprehensive MVP Audit & Commercial Demonstration Readiness Assessment

**Initial baseline audit date:** 19 December 2026  
**Audited scope:** Frontend-only sales prototype in `prototype/`  
**Baseline assessment (before closure):** **NOT READY — 65/100**  
**Current prototype reassessment:** **QUALIFIED LOCAL DEMO — 89/100** (see §18)  
**Report status:** Sections 1–17 preserve the initial, pre-remediation audit. Section 18 records the current implementation, evidence, score, limitations, and open decisions.

---

## 1. Executive summary

> This section describes the initial baseline only. Its findings and score are historical; use §18 for the current reassessment.

The repository contains a polished Arabic RTL sales prototype with public/customer, employee, operations, owner, and CMS experiences. The optimized local build rendered all 30 checked URL paths. The main booking request appears across customer and staff views, and changing a homepage heading in CMS updates the public homepage and persists after refresh. A deterministic invariant script exercises worker eligibility, return/readiness separation, overdue risk preservation, assignment collision rejection, delivery/handover separation, and idempotent assignment planning.

A material customer-data integrity defect remains: the booking review shows the entered name and phone, but the saved request uses the currently selected fixture customer and can show “not listed” for the contact. The monthly service accepted a two-day interval; hourly has no hours/time input. The booking wizard also lacks the scope-promised demo sign-in gate, handover/return appointment slots, and service address. The contract route shows status only, and owner reporting does not cover the executive view promised in the prototype scope. These are prototype gaps, not production backend omissions.

| Measure | Result |
|---|---:|
| Distinct page templates discovered / reviewed | 28 / 28 |
| URL paths smoke checked | 30 / 30 |
| Requirements traced | 127: 70 FR + 12 NFR + 24 AC + 9 INV + 12 prototype conditions |
| Scenarios | 24 |
| Pass / Partial / Fail / Not Tested | 11 / 4 / 1 / 8 |
| Executed or partly executed scenarios | 16 / 24 |
| P0 / P1 / P2 / P3 findings | 0 / 5 / 6 / 0 |
| Commercial readiness score | 65 / 100 |
| Production readiness | Not assessed; outside this audit |

The score is evidence-weighted toward the customer booking and lifecycle journey. A successful build and polished screens cannot offset a saved customer record that contradicts the review, or missing promised booking steps. Therefore, the verdict is **NOT READY** for an unqualified commercial presentation.

---

## 2. Method, evidence, and limitations

### 2.1 Reviewed sources and scope

Reviewed root AGENTS.md, prototype/AGENTS.md, docs/00–06, docs/07-EXECUTION-ROADMAP.md, docs/PROTOTYPE-SCOPE.md, prototype/README.md, prototype source/state/types/fixtures/tests/CSS, and all nine design-reference images. The user-supplied audit brief was used as the audit checklist. A repository-root README does not exist; prototype/README.md provides local setup and demo limitations.

Documents 00–06 describe the fuller production product. PROTOTYPE-SCOPE.md limits the current implementation to an Arabic-first, browser-local, synthetic, interactive web sales demonstration. Missing production backend, database, authentication, payments, legal e-signature, government integrations, and native app are **not** classified as prototype defects. Their user-facing simulated journeys are assessed where the prototype scope requires them. The approved company model is one independent white-label deployment per company; no multi-branch or SaaS assumptions were added. Mobile remains future scope under OPEN-10. No legal, delivery, payment, government, or contractual policy was invented.

### 2.2 Checks and evidence

| Check | Recorded result |
|---|---|
| npm run test:invariants | Pass: 120-profile catalogue, never-assigned eligibility, return/readiness separation, risk reservation preservation, assignment collision, idempotent planning, delivery separation, customer return claim. |
| npm run typecheck | Pass (tsc --noEmit). |
| npm run lint | Pass (ESLint). |
| npm run build | Pass (Next.js optimized production build). |
| Browser route smoke | 30/30 URLs returned with headings; 0 recorded page errors, failed local responses, broken images, or unlabeled native form controls. |
| Responsive smoke | 36 page/viewport combinations at 1440, 1280, 768, 390px; no horizontal page overflow on selected nine routes. |
| Customer-to-staff journey | Local request created and status propagated; contact mismatch reproduced desktop and mobile. |
| CMS persistence | Edited hero heading reflected on homepage and persisted through refresh. |

Supporting evidence is in [evidence/](evidence/), including [browser-audit-results.json](evidence/browser-audit-results.json) and the screenshots listed in §12. Screenshots are from a local production build, not Vercel. Invariant checks are deterministic in-process state tests; they do not prove database constraints, transactions, locks, concurrency, multi-tab races, or production security.

No WCAG audit, screen-reader session, real-device/browser matrix, load/performance test, penetration test, PostgreSQL test, production API/payment check, or Vercel deployment verification was performed. No real person data was used.

### 2.3 Documentation consistency

- PROTOTYPE-SCOPE.md status says approval is required before coding, while owner approval exists in conversation history. The repository contains no approval record; the status is stale/ambiguous. This audit did not edit it.
- README and in-product notices correctly disclose localStorage, fictional data, no real login/payment/backend, and nonbinding records.
- Prototype README says the owner provided written Thmanyah web-hosting permission. The permission itself and its distribution conditions were not independently validated.
- Product and prototype scope boundaries are otherwise consistent. Design references were treated as visual-only.

---

## 3. Application structure

The project is a Next.js/React/TypeScript frontend in prototype/. The route dispatcher is prototype/src/app/[[...segments]]/page.tsx. Public UI is in src/components/PublicPages.tsx; staff/admin UI in src/components/AdminPages.tsx; shared role/browser state in src/components/DemoApp.tsx; local business helpers in src/lib/demo-state.ts; fixtures in src/fixtures/demo-data.ts; types in src/types/demo.ts. The state key is an-local-prototype-v2 in localStorage. A UI reset restores fixtures.

There are 120 synthetic worker profiles and eight supplied fictional portraits; remaining records render initials placeholders. This provides catalogue volume, but less consistent presentation.

### 3.1 Page-by-page inventory

All 28 distinct templates were reviewed. Aliases /demo and /demo/operations share a page; /book and /book/recruitment share a wizard, producing 30 tested paths.

| # | Route | Purpose and actual implementation | Observed gap / verdict |
|---:|---|---|---|
| 1 | / | Public home: Arabic RTL brand/header, hero, services, campaign area, links. Route/images smoke passed; desktop evidence. | Four of six services are previewed; campaign area can dominate scroll. Implemented with minor gaps, G-06. |
| 2 | /services | Six sample service cards, illustrative prices, routes to request flow. | Service catalog does not guarantee matching duration controls. Minor gaps, G-03. |
| 3 | /workers | 120-record search/filter/sort, grid/list toggle, profile links. Desktop/mobile reviewed. | Only 8 portraits; sample eligibility is not confirmed availability. Minor gaps, G-07. |
| 4 | /workers/[id] | Synthetic worker profile, skills/languages/bio, service/date scoped preliminary eligibility. | Eligibility is advisory; full interaction not separately browser-walked. Minor gaps. |
| 5 | /book; /book/recruitment | Four-step service/worker, dates, contact, review and local submit. Request created desktop/mobile. | Data mismatch, no sign-in gate/address/slots, generic duration validation. Partial, G-01–03. |
| 6 | /login | Demo role selector routes to customer or staff spaces. | No credentials/authentication, as disclosed. Not security; minor gap. |
| 7 | /register | Local sample-customer registration state path and form. | Full registration interaction not tested; real credentials intentionally excluded. Not fully verified. |
| 8 | /account | Customer dashboard and local request links; mobile screenshot reviewed. | Local selected-customer context; not all history/empty states exercised. Minor gaps. |
| 9 | /account/profile | Local customer profile editing entry point. | Persistence and ownership journey untested; no auth boundary by design. Not fully verified. |
| 10 | /account/orders/[id] | Request detail with distinct status facts, return request, payment preview. | Contact mismatch follows the request; complete delivery/return UI path unverified. Partial, G-01. |
| 11 | /account/contracts | Customer contract-status list linked to orders. | Not a document library/download feature. Partial, G-04. |
| 12 | /account/contracts/[id] | Order and contract status summary. It explicitly says no copy/signature is present. | Missing promised printable-style watermarked sample preview. Partial, G-04. |
| 13 | /account/support | Local message/thread form scoped to selected customer/order. | No human support/notifications; end-to-end thread untested. Simulated, not fully verified. |
| 14 | /demo; /demo/operations | Operations overview with request, overdue, return links. | Does not show all expiring-document/support workload task categories. G-11. |
| 15 | /demo/manager | Manager summary with fixture-derived operational values. | Mutation-to-indicator consistency not tested; limited financial facts. Partial. |
| 16 | /demo/orders | Staff order list, filtering and local request editing/creation/deletion. Browser-created request appeared here. | Not a full cancellation, extension, or financial reconciliation workflow. Implemented with gaps. |
| 17 | /demo/customers | Customer directory/editor and existing-customer request modal. Test helper links staff request to chosen customer. | UI-level CRUD and permissions not fully exercised. Partial. |
| 18 | /demo/orders/[id] | Separate request, contract, payment, assignment, delivery, handover/return facts and staff actions. Status updates propagated to customer. | Contact mismatch; later workflow tested via helper, not full UI. Partial, G-01. |
| 19 | /demo/workforce | Search/list and local create/edit/archive/delete worker controls; workforce context. | Local-only, no actual documents/import; placeholders weaken catalog. G-07. |
| 20 | /demo/schedule | Service/date/search/eligibility filters; 10-day grid, reservation and risk markers, advisory note. | Scoped advisory view, not authoritative availability; no actual concurrency. Partial. |
| 21 | /demo/returns | Local return task, receipt/readiness action model. | Full code, rejection reason and UI lifecycle not verified. Partial. |
| 22 | /demo/contracts | Staff can record/edit/remove a contract draft status/note. | Not a document authoring or approval workflow. Partial, G-04. |
| 23 | /demo/finance | Read-only payment status; says no collection/provider and zero collected. | No expenses, refunds, settlements or reconciliation. Production payment is intentionally excluded. Partial. |
| 24 | /demo/support | Local thread replies and status controls. | Cross-role journey not exercised; no notifications. Not fully verified. |
| 25 | /demo/cms | Local brand settings, service controls, promotion text controls and preview. Hero edit reflected on homepage and persisted. | Image, schedule, order, channel, save/publish completeness missing/unverified. G-08. |
| 26 | /demo/owner | Period selector, order/overdue/risk summaries and drill-down links. | Lacks useful coherent financial, utilization, expiry, support, workload measures. Partial, G-05. |
| 27 | /demo/staff | Local employee CRUD and permission selection. | No auth/authorization enforcement or auditable permission history. Intentional simulated scope; partial. |
| 28 | /demo/import | Fixed mapping/validation preview with valid, duplicate, incomplete sample rows. | No file upload, real mapping, commit, rollback or export; correctly says no data saved. Visual/simulated. |

Significant modal/interactions discovered: shared management modal; request, customer, worker, contract-draft, service, promotion and staff editors; worker filters/list toggle/profile check; four-step wizard; profile update; return claim; payment preview; order status/assignment/delivery/handover/receipt/readiness; support reply/status; CMS services/promotions; staff permission controls; import preview. Only booking, request status, CMS hero update/reload, and invariant-helper flows were exercised. Other buttons are source-reviewed or route-smoke-only.

---

## 4. Customer journey

| Step | Result | Evidence and issue |
|---|---|---|
| Visit public site / discover services | Verified | / and /services render; six synthetic offers. |
| Select service / search workers | Partial to verified | Client-side catalog filters work; category-to-specific journey is incomplete. |
| Review worker/service | Partial | Profile and advisory eligibility exist. |
| Select duration and period | Partial | Date range only; no hours/year count; monthly accepts a 2-day period (G-03). |
| Select delivery/return slots and address | Missing | No slot or address controls (G-02). |
| Review price | Partial | Illustrative price only, not final quote. |
| Enter customer info and review | Broken | Review reflects entered name/phone. |
| Submit | Verified locally | New synthetic order appears in customer/staff views. |
| Payment | Preview only | No state-changing or real payment, intentionally. |
| Account/status | Partial/verified | Customer sees request status changed by staff. |
| Contract | Incomplete | Status only; no printable sample contract (G-04). |
| Delivery, active service, return, close | Partial | State model/helpers cover these distinctions; full role-to-role UI journey not verified. |

The primary demonstration connects through local request creation and staff review, not through a completed rental lifecycle. Independent pages alone do not close the missing booking/logistics/contract steps.

---

## 5. Booking and workforce lifecycle

### 5.1 Current simulated lifecycle

Separate typed fields exist for request, contract, payment, delivery, handover, assignment, physical return, readiness, and worker physical status. Helper tests keep assignment planning distinct from delivery scheduling and handover; return verification distinct from readiness.

**AS-IS** (only first stages browser-verified; later stages helper-tested):

~~~mermaid
flowchart LR
 A[Customer submits local request] --> B[Submitted]
 B --> C[Staff review: under review / approved / rejected]
 C --> D[Assignment planned]
 D --> E[Delivery scheduled]
 E --> F[Physical handover]
 F --> G[Active assignment / worker with customer]
 G --> H[Expected date passes]
 H --> I[Overdue risk; custody remains]
 G --> J[Customer return claim]
 I --> J
 J --> K[Staff confirms physical receipt]
 K --> L[Readiness review]
 L --> M[Eligibility after readiness and conflict checks]
 C -. separate .-> N[Contract state]
 C -. separate .-> O[Payment state]
~~~

**TO-BE** per approved product documents (design intent, not implementation/test evidence):

~~~mermaid
flowchart TD
 A[Request scoped to service and interval] --> B[Advisory availability]
 B --> C[Authoritative recheck under lock]
 C --> D[Request, contract, payment remain separate facts]
 D --> E[Authorized assignment]
 E --> F[Scheduled handover]
 F --> G[Verified physical handover]
 G --> H[Active custody]
 H --> I{Expected return passed?}
 I -- no --> H
 I -- yes --> J[Overdue follow-up; never auto-release]
 J --> K[Preserve and risk-flag existing future reservation]
 K --> L[Block conflicting handover]
 H --> M[Customer claim/code proves neither receipt nor release]
 J --> M
 M --> N[Authorized staff verifies actual physical receipt]
 N --> O[Record return once]
 O --> P[Operational readiness review]
 P --> Q[Check service, interval, restrictions and conflicts]
 Q --> R[Previously assigned worker may be eligible]
 S[Never-assigned worker] --> Q
~~~

### 5.2 Nine invariants

| ID / rule | Evidence and result |
|---|---|
| INV-01 — booking, contract, payment, delivery, return, assignment, availability/readiness are separate | Separate state fields; helper tests distinguish planning, scheduling, handover, return and readiness. Simulated pass; UI partial. |
| INV-02 — date expiry is not physical return | Overdue fixture remains with customer; test passes. |
| INV-03 — overdue custody blocks new commitment | Helper rejects new request and preserves risk reservation. Sequential test only. |
| INV-04 — no conflicting allocation | Sequential overlapping assignment and reservation attempts are rejected. Not a race/lock test. |
| INV-05 — customer claim/code does not establish return | Claim leaves assignment and physical custody active. Pass in helper; code UX not verified. |
| INV-06 — previous assignment requires verified return and operational clearance | Never-assigned ready profile is eligible without nonexistent return; returned/pending worker remains blocked until clearance. Pass. |
| INV-07 — no silent extension | Extension flow absent. Not demonstrated, G-10. |
| INV-08 — preserve approved history | No immutable approved contract snapshot in demo; production behavior outside scope. |
| INV-09 — no manual/import bypass | Shared helper checks; import is no-save. Actual import/permissions absent. Partial. |

The schedule requires service and start/end dates, warns that results are not final availability, and is therefore advisory. The prototype correctly avoids requiring a return record for never-assigned workers. Helper checks do not prove production transaction or concurrency guarantees.

---

## 6. Scenario tests

Totals reconcile: 11 Pass + 4 Partial + 1 Fail + 8 Not Tested = 24.

| ID | Scenario / actual result | Status | Evidence / issue |
|---|---|---|---|
| SC-01 | Submit daily rental; not executed. | Not Tested | Generic duration logic, G-03. |
| SC-02 | Request hourly rental; no hours/time control exists. | Not Tested | G-03. |
| SC-03 | Request long-term by years; no year field/journey. | Not Tested | G-03. |
| SC-04 | Customer submits; staff reviews; customer sees approved status. | Pass | Browser flow, AN-2600; G-01. |
| SC-05 | Plan available worker; helper separates plan/handover; UI not completed. | Partial | planDemoAssignment. |
| SC-06 | Overlapping assignment rejected by sequential helper. | Pass | Invariant script; no concurrency test. |
| SC-07 | Staff draft status available; no actual preview document. | Partial | G-04. |
| SC-08 | Mark payment successful; only preview/read-only status exists. | Not Tested | No provider/payment action by design. |
| SC-09 | Schedule delivery separately from handover. | Pass | Helper test. |
| SC-10 | Confirm physical handover; worker becomes with-customer. | Pass | Helper test. |
| SC-11 | Activate rental only after handover. | Pass | Helper test. |
| SC-12 | Overdue without return preserves custody and future reservation risk. | Pass | Helper test. |
| SC-13 | Customer return claim does not release worker. | Pass | Helper test. |
| SC-14 | Staff records physical receipt. | Pass | Helper; code UI unverified. |
| SC-15 | Readiness blocks re-use until clearance. | Pass | Helper test. |
| SC-16 | Cancel active rental; no workflow tested/found. | Not Tested | G-10. |
| SC-17 | Owner metrics after operational mutation; not tested. | Not Tested | G-05. |
| SC-18 | Add/edit service and inspect public site; controls exist, not run. | Not Tested | Source review. |
| SC-19 | Edit CMS hero and inspect homepage/reload. | Pass | Browser interaction. |
| SC-20 | Publish scheduled/image campaign; not run. | Not Tested | G-08. |
| SC-21 | Role restrictions: role changes view; it does not enforce authorization. | Partial | Explicit demo boundary. |
| SC-22 | Refresh after request and CMS change. | Pass | Both persisted in localStorage. |
| SC-23 | Booking at 390px. | Partial | Request created/no overflow; gaps remain. |
| SC-24 | Unique entered customer name/phone matches saved monthly request. | Fail | Review showed Audit Demo Customer / 0500000000; saved order used fixture سارة العتيبي / غير مدرج. Reproduced desktop and mobile; G-01. |

---

## 7. Cross-role consistency

One shared DemoState is stored in a single browser’s localStorage. This supports a local connected story but not multi-device or multi-employee synchronization.

| Path | Result |
|---|---|
| Customer request → staff orders | Connected; request appeared. |
| Staff request status → customer detail | Connected; approved status appeared. |
| Entered contact → persisted order | **Broken**; G-01. |
| Worker eligibility → schedule/risk | Shared state helpers; advisory, sequential. |
| CMS edit → public homepage | Connected for hero title; survives reload. |
| Support/customer ↔ staff | State and controls exist; round-trip not exercised. |
| Staff action → owner metrics | Not verified as a complete derived data path. |

This is a browser-local simulation, not a multi-user operational system. The customer contact mismatch breaks the most basic record-consistency claim.

---

## 8. Employee operations

Distinct employee spaces exist for operations, manager summary, orders, customers, workforce, scheduling, returns, contracts, finance, support, CMS, staff, and import preview. The strongest operational demonstration is the overdue scenario: physical custody remains active, an existing confirmed future reservation is retained/risk-flagged, and conflicting assignment is rejected by helper logic.

The portal is not yet a convincing daily workspace for hundreds of workers and ~20 employees. The main queue omits some task categories such as document expiries and support workload; schedule is a 10-day browser grid; import is a fixed preview; permissions are local controls; audit/ownership/concurrent updates are absent. The full lifecycle was not completed in browser UI.

**Assessment:** credible operational concept and selected local interactions; not a complete daily operations demonstration. G-11 and production exclusions apply.

---

## 9. Owner and CMS assessment

### Owner

The owner page provides a period selector, order/risk summaries, and links to operations. Finance explicitly says no money is collected and no provider is connected. These disclosures are appropriate.

The prototype does not provide coherent revenue/expenses/outstanding balance, utilization/occupancy basis, document expiries, employee workload, support workload, or verified post-mutation metric recalculation. Do not present its values as company accounts, audited revenue, or profit. **P1 G-05.**

### CMS / white-label

CMS has local sample brand settings, hero copy, service visibility/CRUD, promotion title/copy/CTA and preview. The hero title change was tested on public home and persisted. Delete guard for services linked to sample records is present. No external publishing occurs.

Image selection/preview, campaign ordering, complete date-based display, save-versus-publish clarity, URL/media validation, logo, navigation/footer/contact coverage are absent or unverified. The home preview only shows four of six catalog services. **P2 G-06/G-08.** No multi-tenant architecture is implied.

---

## 10. UX, responsive, reliability, and security boundaries

Warm off-white/beige/brown Arabic RTL design is coherent. Selected home, services, workers, booking, account, operations and owner pages were viewed. 36 selected viewport checks found no horizontal overflow; automated scan found no broken images or unlabeled native inputs/selects/textareas. These are bounded checks, not WCAG conformance.

| Finding | Viewport | Expected / observed | Priority |
|---|---|---|---|
| Promotion area can dominate below hero and push discovery down | Home, 1440px | Keep campaign visually secondary; observed large square block that can appear empty/text-only. | P2 G-06 |
| Most worker cards use initials | Workers, desktop/mobile | Consistent fictional presentation; 8/120 have portraits. | P2 G-07 |
| Booking lacks period-specific operational inputs | Booking, 1280/390px | Slot/address/hour logic; wizard has dates only. | P1 G-02/G-03 |
| Owner view lacks decision-ready metrics | Owner, 1280px | Coherent derived business measures; operational risk only is prominent. | P1 G-05 |
| Fixture clock fixed at 2026-12-18 | Date-based views | Audit date is 2026-12-19; deterministic but potentially stale-looking. | P2 G-09 |

Keyboard/focus, contrast, touch targets, reduced-motion, carousel accessibility, screen reader, Safari, and real device were not tested. No accessibility conformance claim is made.

The app uses localStorage; clearing it/device change loses or separates demo state. Role selection is not authentication or permission enforcement. The date seed is fixed. Build and route success do not establish production security, recoverability, or availability.

Real API/database/auth, PostgreSQL locks/constraints, payments/refunds, legal contracts/signatures, OTP delivery, official integrations, real inventory, native app, multi-branch and real-data processing are outside prototype scope, not defects. Production readiness was not assessed.

---

## 11. Requirements traceability matrix

Coverage describes the local sales prototype, not production implementation. “Outside prototype” means intentionally excluded production behavior and is not automatically a defect. Evidence points to pages/source or scenario results above.

### 11.1 FR-01–70

| ID | Requirement summary | Prototype status / evidence |
|---|---|---|
| FR-01 | Public services/profiles | Complete verified; home/services/workers. |
| FR-02 | Search/filter approved attributes | Partial; client fixture filters only. |
| FR-03 | Public redaction | Complete for synthetic listing; no identity numbers exposed. |
| FR-04 | Authenticated request gate | Partial; /login exists, booking submit ungated, G-02. |
| FR-05 | Customer account/history/contracts/support | Partial; local account, contract status only. |
| FR-06 | Verified identity/contact collection | Partial; wizard fields, saved-contact mismatch, G-01. |
| FR-07 | Recruitment request | Partial; service/request entry, no full case lifecycle. |
| FR-08 | Staff recruitment case/milestones/docs | Outside current prototype workflow. |
| FR-09 | Customer recruitment case/documents | Partial; generic order views only. |
| FR-10 | Recruitment arrival/handover | Outside prototype. |
| FR-11 | Hourly/daily/monthly/long rental | Partial; choices shown, duration validation incomplete, G-03. |
| FR-12 | Worker, interval, slots, price | Partial; no address/slots and duration issue, G-02/03. |
| FR-13 | Staff appointment/capacity config | Outside; no slot configuration UI. |
| FR-14 | Eligibility/restriction/conflict check | Complete simulated; not authoritative. |
| FR-15 | Request distinct from confirmation | Complete local; browser scenario SC-04. |
| FR-16 | Conflict prevention across channels | Partial sequential helper; no concurrency proof. |
| FR-17 | Planned and actual time separation | Complete in model; UI partial. |
| FR-18 | Staff scheduling view | Partial; 10-day advisory grid. |
| FR-19 | Extension/reschedule/cancel/replace | Missing prototype workflow, G-10. |
| FR-20 | Overdue preserves custody and creates task | Complete simulated, SC-12. |
| FR-21 | Return/readiness/conflict before reassignment | Complete simulated, SC-15; never-assigned rule correct. |
| FR-22 | Authorized actual handover record | Partial; helper/UI action, not browser lifecycle verified. |
| FR-23 | Customer return claim creates task only | Complete simulated, SC-13. |
| FR-24 | Secure single-use six-digit code | Production excluded; mock code UX not verified. |
| FR-25 | Staff verifies actual receipt | Partial; helper only. |
| FR-26 | Reject/hold claim with reason/retry | Partial; complete UI unverified. |
| FR-27 | Once-only return with actor/time | Partial; state helper, no durable audit/concurrency. |
| FR-28 | Movement history/notifications | Partial; local statuses, no complete audit/event center. |
| FR-29 | Disputes and safety complaints | No distinct workflow; support is general. |
| FR-30 | Applicable contracts/official refs | Status only; legal functions excluded, G-04. |
| FR-31 | Contract details/terms | Missing promised sample preview, G-04. |
| FR-32 | Immutable approved contract snapshot | Outside prototype. |
| FR-33 | Versioned amendments | Outside prototype. |
| FR-34 | View/download permitted documents | Partial; status routes only, no document download. |
| FR-35 | Protected attachments/expiry | Outside prototype. |
| FR-36 | Price/charges before payment | Partial; illustrative amount only. |
| FR-37 | Approved direct payment routes | Preview only; no processing, excluded. |
| FR-38 | Payment outcomes/provider refs | Partial mock status; no provider. |
| FR-39 | Server-side payment verification | Outside prototype. |
| FR-40 | Payment idempotency | Outside prototype. |
| FR-41 | Finance/refunds/expenses | Partial read-only status. |
| FR-42 | Official payment references | Outside prototype. |
| FR-43 | Derived revenue/outstanding/expenses | Partial; owner gap G-05. |
| FR-44 | Workforce profile maintenance | Partial synthetic CRUD. |
| FR-45 | Allocation/movement visibility | Partial worker/schedule/order views. |
| FR-46 | Readiness and safe manual changes | Complete simulated; no server authorization. |
| FR-47 | Queue including expiries/support | Partial; missing categories, G-11. |
| FR-48 | Staff customer-record access | Partial local view; no permission boundary. |
| FR-49 | Manage employee accounts/permissions | Partial local UI only. |
| FR-50 | Role-specific access/revocation | Partial role switch; no enforcement. |
| FR-51 | Secure Excel upload | Mock only; no actual upload. |
| FR-52 | Map and validate rows | Partial fixed sample mapping. |
| FR-53 | Preview valid/invalid/duplicate rows | Complete as fixed demo, not real file. |
| FR-54 | Approve and safely commit import | Outside prototype; no save. |
| FR-55 | Audit/restrict import files | Outside prototype. |
| FR-56 | Customer support messages | Complete simulated; cross-role not fully tested. |
| FR-57 | Staff replies/status/history/escalation | Partial local controls; escalation unverified. |
| FR-58 | In-system notifications | Partial task/status hints; providers open/out of scope. |
| FR-59 | Executive operational/financial metrics | Partial, significant omissions G-05. |
| FR-60 | Date-range reports and metric basis | Partial period selector only, G-05. |
| FR-61 | Brand changes without code | Partial local subset. |
| FR-62 | Page sections/images/contact/footer | Partial CMS preview/content. |
| FR-63 | Service/category management/placement | Partial service CRUD and visibility. |
| FR-64 | Retire service, preserve history | Partial; linked-service delete guard, history not fully tested. |
| FR-65 | Homepage hero fields | Partial; title test passed. |
| FR-66 | Promo carousel variants | Partial sample records; image editor incomplete, G-08. |
| FR-67 | Manage/publish/reorder promotions | Partial local text CRUD, G-08. |
| FR-68 | Scheduled ad visibility | Partial fields; date edge cases untested. |
| FR-69 | RTL rotation/navigation/media validation | Partial; accessibility/schedule unverified. |
| FR-70 | Apply public content without core-code change | Complete for tested hero text locally; no external publishing. |

### 11.2 NFR-01–12

| ID | Requirement | Status / evidence |
|---|---|---|
| NFR-01 | Authentication/least privilege/object access | Outside prototype; role switch is not security. |
| NFR-02 | Privacy/minimization/document protection | Synthetic demo only; production controls not tested. |
| NFR-03 | Integrity under races/retries/failures | Partial helper tests; no DB/concurrency. |
| NFR-04 | Performance and agreed targets | Not assessed; no load test. |
| NFR-05 | Network/provider reliability | Outside prototype; no remote services. |
| NFR-06 | Auditable actor/time/outcome | Partial local state; no immutable audit event log. |
| NFR-07 | RTL/responsive/accessibility/states | Partial; responsive smoke passed, a11y not assessed. |
| NFR-08 | Maintainable boundaries/tested rules/docs | Partial frontend structure; production monolith not implemented. |
| NFR-09 | Independent company deployment | Not assessed. |
| NFR-10 | Backup/restore/rollback | Outside prototype; local reset only. |
| NFR-11 | Privacy-safe logging/monitoring | Outside prototype. |
| NFR-12 | Legal/regulatory compliance | Not assessed; no compliance conclusion. |

### 11.3 AC-01–24

| ID | Acceptance outcome | Prototype status |
|---|---|---|
| AC-01 | Anonymous browsing, auth gate, preserved selection | Partial; gate absent, G-02. |
| AC-02 | Redaction and cross-customer denial | Production authorization outside scope. |
| AC-03 | Concurrent conflict allows only one commit | Not tested; sequential helper only. |
| AC-04 | Reject closed slot/invalid period/capacity | Partial; no slots/capacity and monthly mismatch. |
| AC-05 | Expiry retains custody, task, conflict block | Complete simulated, SC-12. |
| AC-06 | Claim/rejection does not release worker | Partial; claim passed, reject UI unverified. |
| AC-07 | Bad/expired/reused code rejected | Outside prototype; no verified code UX. |
| AC-08 | Receipt once-only, readiness still required | Partial helper; no DB retry/concurrency. |
| AC-09 | Readiness restriction prevents assignment | Complete simulated, SC-15. |
| AC-10 | Manual/import cannot bypass rules | Partial helper; import is no-save mock. |
| AC-11 | Extension conflict blocked/held | Not implemented, G-10. |
| AC-12 | Approved contract snapshot immutable | Outside prototype. |
| AC-13 | Payment redirect/duplicate event safe | Outside prototype. |
| AC-14 | Unauthorized direct mutation denied | Outside prototype; no auth. |
| AC-15 | Import mapping/preview/commit safe | Partial fixed preview. |
| AC-16 | CMS update changes website | Complete for tested hero title. |
| AC-17 | Retired service keeps history | Partial; delete guard exists. |
| AC-18 | Scheduled RTL carousel | Partial; edge cases unverified. |
| AC-19 | Financial basis and missing costs disclosed | Partial; owner metrics incomplete, G-05. |
| AC-20 | Unapproved collection/contracts blocked | UI disclosure only; production control outside scope. |
| AC-21 | Independent clean company deployment | Not assessed. |
| AC-22 | No commitment relying on unverified return | Complete simulated, SC-12. |
| AC-23 | Preserve/risk-flag future booking, block conflicting handover | Complete sequential helper, SC-12. |
| AC-24 | Service/interval scoped advisory availability, authoritative recheck | Partial UI; no API/locked commit recheck. |

### 11.4 Prototype acceptance conditions (PAC-01–12)

| ID | Condition | Status |
|---|---|---|
| PAC-01 | Premium Arabic RTL desktop/mobile | Partial; good foundation, G-06/G-07. |
| PAC-02 | Routes load and CTAs avoid dead ends | 30/30 route smoke; not every control clicked. |
| PAC-03 | Choose worker/service/period/slot, demo sign-in, submit | Fail; G-01–03. |
| PAC-04 | Same request in staff with readable status | Complete; SC-04. |
| PAC-05 | Overdue worker blocked and future reservation risk retained | Complete simulated; SC-12. |
| PAC-06 | Customer claim and staff receipt distinct | Complete helper; full UI unverified. |
| PAC-07 | CMS brand/service/footer/promotion preview | Partial; hero tested only. |
| PAC-08 | Coherent management metrics/obligations/support/staff | Partial; G-05/G-11. |
| PAC-09 | Responsive/no overflow/keyboard basics | Partial; overflow checked, keyboard/a11y not comprehensive. |
| PAC-10 | Owner-controlled Vercel demo/resettable | Not verified; local build only. |
| PAC-11 | Demo limitations disclosed | Complete; README and UI notices. |
| PAC-12 | Production docs/gates unchanged | Complete for this audit. |

---

## 12. Prioritized gap register

P0 blockers: 0. Production exclusions are intentionally not counted as gaps.

| ID | Module and current behavior | Expected behavior / recommended correction | Evidence and acceptance | Priority |
|---|---|---|---|---|
| G-01 | Booking review shows edited name/phone; submit binds to selected fixture customer and loses those fields. | Align account choice and payload. Save exactly what the review displays, or make selected account data explicit. Verify order/customer/staff/owner and refresh consistency with unique synthetic inputs. | Reproduced desktop + 390px; DemoApp.handleSubmitRequest and submitDemoRequest use current customer when signed in. | P1 |
| G-02 | No demo sign-in gate, service address, or handover/return slots. | Add only prototype-scope simulated gate/slots/address. Preserve selections after demo sign-in. Acceptance: anonymous browse; submit gated; review has distinct period, slots, address; no real booking implication. | Booking source/browser; no such inputs found. | P1 |
| G-03 | Monthly request accepted for two days; hourly has no time/hours; long-term no years. | Use clearly illustrative service-specific controls and validation; leave real policies open. Acceptance: mismatched intervals rejected and all sample duration semantics are understandable/nonbinding. | Monthly 20–22 Dec accepted; wizard uses generic dates. | P1 |
| G-04 | Contract screens are status-only; customer page says no copy available. | Add a static printable-style synthetic preview with prominent “غير معتمد”; do not add real signing/legal claims. Ensure both customer and staff open the same sample. | ContractPage source; PROTOTYPE-SCOPE §3.1/§4.D. | P1 |
| G-05 | Owner sees request/risk summary, not coherent executive financial/utilization picture. | Derive a modest set of prototype KPIs from fixtures, disclose metric basis and missing costs. Acceptance: changed records update matching metrics; no fabricated profit. | Owner screenshot/source and finance notice. | P1 |
| G-06 | Campaign block competes with hero; home shows 4/6 services. | Keep it secondary and make core discovery visible. Acceptance: desktop first view leads from hero to service discovery without a large blank panel. | home-desktop-1440.png; HomePage slice. | P2 |
| G-07 | 8/120 worker profiles have portraits; others use initials. | Use rights-cleared synthetic assets or a consistent deliberate non-photo profile system and fictional label. | Worker source, fixtures, screenshots. | P2 |
| G-08 | Promotion editor lacks complete image preview/order/schedule/publish demo. | Complete local-only preview for text/image/combined sample banners with order/date/link checks. Acceptance: three sample variants preview correctly; no external publish claim. | CMS source; image flow not found/tested. | P2 |
| G-09 | Fixed fixture clock is 18 Dec; audit date is 19 Dec 2026. | Provide a clear demo date/reset scenario without losing reproducible overdue example. Acceptance: defaults and labels align with selected demo clock. | DEMO_DATE fixture. | P2 |
| G-10 | Cancellation/extension/reschedule/replacement are not complete demo flows. | Add representative local scenarios without inventing policy. Acceptance: cancellation cannot release custody; conflicting extension blocked/held; history unchanged. | Route/state source review. | P2 |
| G-11 | Operations queue omits a coherent document-expiry/support workload view. | Add compact queue from synthetic records. Acceptance: counts match linked lists and empty states; no fake notifications. | OperationsHome and screenshot. | P2 |

No P0: essential pages and local request creation worked. G-01 remains a serious P1 trust issue even though the request can be submitted.

---

## 13. Recommended 12-minute demonstration

Use only synthetic fixtures. Reset through the in-app “إعادة ضبط العرض” control and reload before each prospect; do not enter real person data.

| Time | Route/action | Value shown and caveat |
|---|---|---|
| 0–1 min | / | Fictional AN website; state that name, photos, prices and records are examples. |
| 1–2 min | /services | Six service categories, illustrative prices only. |
| 2–3 min | /workers → never-assigned profile | Search and scoped eligibility check; explicitly advisory. |
| 3–5 min | /book | Submit using synthetic data. Use default fixture data or transparently show G-01; do not claim slots/address/payment are complete. |
| 5–6.5 min | /demo/orders → order | Change submitted → under review → approved; inspect customer view. |
| 6.5–8 min | /demo/schedule | Show scoped advisory period and overdue risk. Explain helper is not concurrency/database proof. |
| 8–9 min | Customer order / /demo/returns | Explain claim vs actual receipt vs readiness; full UI cycle is not verified. |
| 9–10.5 min | /demo/owner | Show risk overview; disclose financial/utilization dashboard limitations. |
| 10.5–12 min | /demo/cms → / | Change hero title; show public reflection and persistence. No external publishing. |

The verified connected story is browse → local request → staff review → customer status, plus an illustrative overdue/return rule. Delivery, contract, payment and full executive financial operations must be described as planned scope.

---

## 14. Initial baseline scores and verdict (pre-closure)

Scores assess commercial demo completeness, not production readiness.

| Area | Score | Evidence | Remaining gap |
|---|---:|---|---|
| Approved prototype coverage | 63 | 28 templates, 30 paths, 12 PAC mapped. | Booking/contract/owner. |
| Public website | 80 | Routes/screens and catalog work. | Home hierarchy, portraits. |
| Customer experience | 56 | Request/status flow. | Contact, logistics, contract preview. |
| Employee operations | 70 | Broad workspaces and risk scenario. | Daily queue and unverified actions. |
| Owner/admin | 56 | Owner/staff/CMS pages. | Metrics and simulated permissions. |
| Booking lifecycle | 46 | Request/status and distinct state model. | Missing inputs/validation and complete UI flow. |
| Availability/return | 82 | Strong deterministic helper coverage. | No concurrency proof; UI partial. |
| Cross-role consistency | 68 | Request/status and CMS propagation. | Contact mismatch and KPI/support paths. |
| CMS | 67 | Hero edit/service/promotion controls. | Media/schedule/order. |
| UI/UX | 80 | RTL design and selected viewports. | Campaign composition, placeholder portraits, accessibility checks. |
| Frontend reliability | 92 | Build, type, lint, invariant and route checks. | localStorage/deployment matrix. |
| Commercial readiness | 58 | Connected concept story. | Five P1 issues. |

Overall **65/100** is weighted: booking/lifecycle 35%, customer-staff-owner connectedness 25%, scope coverage 15%, visual presentation 10%, CMS 5%, frontend reliability 10%. P1 gates override a numeric average.

### **NOT READY**

Suitable for internal review and a carefully qualified concept walkthrough, but not an unqualified commercial demo. Resolve G-01 through G-05 and rerun the browser journey first. Production readiness is not assessed.

---

## 15. Original recommended correction sequence (pre-closure)

| Phase | Gap | Work and acceptance | Files / complexity |
|---|---|---|---|
| 1 — Critical | G-01 | Preserve reviewed customer details through submit, all role views, reload. | DemoApp.tsx, demo-state.ts, booking/order views; Small. |
| 2 — Required | G-02 | Add demo gate, slots and address; preserve selections. | PublicPages.tsx, fixtures/types; Medium. |
| 2 — Required | G-03 | Service-specific example duration controls/validation, labeled nonbinding. | Booking wizard/helpers; Medium. |
| 2 — Required | G-04 | Watermarked synthetic contract preview on customer/staff screens. | PublicPages.tsx, AdminPages.tsx; Medium. |
| 2 — Required | G-05 | Fixture-derived owner indicators with date basis and missing-cost disclosure. | AdminPages.tsx, fixtures; Medium. |
| 3 — Polish | G-06/G-07 | Rebalance home and improve fictional worker-card consistency. | PublicPages.tsx, CSS, fixtures/assets; Medium. |
| 3 — Polish | G-08/G-09 | Local banner media/date preview and deterministic demo clock. | CMS/home, demo-data.ts; Medium/Small. |
| 3 — Polish | G-10/G-11 | Representative conflict-safe cancellation/extension and operations task queue. | AdminPages.tsx, demo-state.ts, fixtures/tests; Medium/Small. |
| 4 — Deferred | OUT | Backend/DB/auth/payment/legal/Gov/mobile/multi-branch/real-data and production operations require separate approval and documented business decisions. | Not prototype correction work. |

Acceptance for any later phase should include repeatable browser evidence and relevant invariant checks; do not infer real-company policies while building demo examples.

---

## 16. Original audit closeout (pre-closure)

This report reflects source and browser behavior observed 19 December 2026. The app is a polished visual concept with meaningful local interactions and careful separation of worker return, readiness, allocation, and delivery in state helpers. The key shortcomings are functional: a saved request contradicts its review, promised booking logistics/duration behavior are absent, and contract/owner experiences fall short of their prototype brief.

At that time, only the audit report had been added. Existing product documents and application files had not been edited. No dependency had been installed, and nothing had been committed, pushed, or deployed. This historical statement does not describe the later closure work recorded in §18.

---

## 18. Prototype gap-closure reassessment

**Assessment date:** 20 December 2026  
**Scope:** Local, frontend-only, synthetic-data prototype. This score does not assess production readiness.  
**Decision:** **QUALIFIED LOCAL COMMERCIAL DEMO — 89/100.** The prototype is suitable for a guided company presentation with its simulation boundaries disclosed. The score is an evidence-based reassessment using the same weighted categories and formula as the baseline, not an external certification or guarantee of commercial acceptance.

### 18.1 Gap closure

| Gap | Current result | Evidence / remaining limit |
|---|---|---|
| G-01 — booking contact consistency | **Verified** | A unique synthetic customer snapshot remains identical in review, saved order, customer view after reload, staff order view, and watermarked preview. |
| G-02 — booking inputs and demo gate | **Verified for prototype scope** | Simulated customer gate, address, service period, and separate handover/return preferences are represented locally. No real slot confirmation occurs. |
| G-03 — service-specific periods | **Verified** | Hourly, daily, weekly, monthly, and long-term durations use service-appropriate units and validated date calculations, including malformed and overflow dates. |
| G-04 — contract presentation | **Verified as nonbinding preview** | Customer and staff can see a shared synthetic order preview marked “غير تعاقدي”; it is not a generated or legally valid contract. |
| G-05 — owner reporting | **Verified for sample data** | Owner KPIs and operational stages derive from current local state, show their date basis, and disclose the limits of financial data. |
| G-06 — home discovery hierarchy | **Improved and verified in reviewed viewports** | The compact campaign stays secondary to the hero; the home page contains all six services and the section begins at approximately y=864 in a 1440×900 viewport, so a small scroll reveals the service cards. A production screenshot is included in the evidence set. |
| G-07 — worker-card consistency | **Verified as an illustrative treatment** | Worker cards use a consistent fictional/illustrative portrait treatment where synthetic portrait assets are absent. No real worker identity is implied. |
| G-08 — campaign editor | **Verified locally** | Three campaign variants can be previewed with local image, destination, ordering, and date fields; there is no external publishing integration. |
| G-09 — demo clock | **Verified** | Demo dates rebase against the current Asia/Riyadh date while retaining a reproducible overdue scenario. |
| G-10 — cancellation and extension | **Partially closed by design** | Local follow-up requests and a conflicting extension are represented without releasing custody, changing actual return, or silently modifying the existing period. Reschedule/replacement and cancellation policy remain unresolved business requirements. |
| G-11 — operations task queues | **Verified for sample data** | Operations overview shows document-review and support work queues with links and explicit synthetic-data labeling. |

### 18.2 Verification evidence

The final application source passed these commands from `prototype/`:

| Check | Result |
|---|---|
| `npm.cmd run build` | Pass |
| `npm.cmd run lint` | Pass |
| `npm.cmd run typecheck` | Pass (rerun sequentially after a build/type-output race in an earlier parallel attempt) |
| `npm.cmd run test:invariants` | Pass |
| Playwright against optimized local production build | Pass: final run checked 30/30 routes and 20/20 viewport-route pairs with no horizontal overflow and 0 page errors. One earlier navigation sequence timed out waiting for `DOMContentLoaded` on `/demo/staff`; direct HTTP returned 200, and a fresh browser run using response commit plus an attached-heading check passed that route and the full matrix. |
| Customer booking journey | Pass: simulated gate, service period, unique contact snapshot, saved request, reload, customer/staff views, and nonbinding preview remained consistent. Payment remained unstarted; no assignment or contract was created. |
| Staff request creation | Pass: a three-day daily request saved with the matching computed end date. |
| Follow-up requests | Pass: conflicting extension remained held; cancellation stayed a request; active assignment, physical custody, and period were unchanged. |
| CMS, operations, owner, and responsive spot checks | Pass: local campaign propagated to the home page; queues and owner indicators rendered; worker grid showed two columns at 390px and list mode remained available. |

Screenshots and machine-readable summary are in [`evidence/`](evidence/). The customer/staff journey and screenshots were captured at 23:56 on 19 December 2026. Build, lint, typecheck, invariants, and the 30-route/20-viewport browser matrix were rerun on 20 December. Browser checks used Microsoft Edge via Playwright against `http://127.0.0.1:3002`, an optimized local production build. The summary records route/status and measured layout/journey results; screenshots show the home page, mobile worker catalog, operations workspace, and booking review.

### 18.3 Reassessment score

| Weighted category | Weight | Score | Basis and remaining limit |
|---|---:|---:|---|
| Booking and lifecycle | 35% | 86 | Complete representative local flow and service-duration validation; no real booking, slot, payment, or contract execution. |
| Customer/staff/owner connectedness | 25% | 91 | Shared local state and exact snapshots verified across views; no server or multi-user persistence. |
| Approved prototype scope coverage | 15% | 91 | Customer, staff, operations, owner, and CMS routes reviewed; unresolved business policies remain intentionally unimplemented. |
| Visual presentation | 10% | 88 | Reviewed at desktop, laptop, tablet, and mobile widths with no horizontal overflow; no formal accessibility audit or moderated company review. |
| CMS demonstration | 5% | 91 | Three local campaign variants, ordering, dates, images, and route propagation verified; no real publishing or media service. |
| Frontend reliability | 10% | 92 | Build, lint, typecheck, invariant scenarios, 30 route checks, 20 responsive checks, and targeted browser journeys passed; only one browser and local storage were assessed. |
| **Weighted total** | **100%** | **89/100** | `0.35×86 + 0.25×91 + 0.15×91 + 0.10×88 + 0.05×91 + 0.10×92 = 89.05`, rounded to 89. |

### 18.4 Remaining decisions and risks

- **Business policy:** cancellation, rescheduling, replacements, extension approval, pricing/fees, and the operational delivery and return procedure require company decisions. The prototype keeps them as review requests and does not infer outcomes.
- **Notifications:** channels, triggers, consent, templates, and provider selection remain open under OPEN-10.
- **Legal and regulatory:** identity/document handling, retention, contract wording/signature, payment authorization, tax/fee presentation, and applicable regulatory obligations need owner and jurisdiction review before production.
- **Architecture and data:** this is a browser-local simulation. It does not prove authentication, authorization, tenant isolation, server persistence, database locking, concurrency behavior, backups, audit history, or reusable API behavior.
- **Operational scope:** multi-branch behavior, real staffing roles/permissions, integrations, and live deployment configuration are not established by synthetic screens. Do not infer them from the design references.
- **Accessibility:** responsive layout was checked, but keyboard-only, screen-reader, contrast, and formal WCAG acceptance were not completed.

### 18.5 Readiness boundary

**Phase 01 readiness: documentation and prototype review only.** The local prototype is ready for a guided commercial concept demonstration if the presenter discloses that sign-in, booking, payment, contracts, and persistence are simulated. This is not approval to start backend or production implementation. A company acceptance decision, closure of applicable business/legal questions, and explicit owner approval are required before production work. No production service, real customer data, or live payment was used in this review.

