# Execution Roadmap

| Field | Value |
|---|---|
| Status | Execution strategy for the owner-authorized Phase 01 foundation; Phase 01 is in progress and its completion gate has not passed |
| Governing documents | `docs/00-PROJECT-OVERVIEW.md` through `docs/06-IMPLEMENTATION-PLAN.md`, plus root `AGENTS.md` |
| Current base contract | Customer and staff/owner web applications, backend and database; mobile is future scope |

## 1. Product and scope understanding

This is a commercial operations platform for a recruitment and domestic workforce services company. Customers discover services, submit recruitment or rental requests, complete approved steps, and follow their records. Company staff manage workforce, recruitment and rental operations, contracts, payments, support, content and reporting. The product must improve operational accuracy and reduce manual errors while remaining independently deployable and operable by each white-label customer.

The approved current release is web-only: customer website, staff/owner portal, backend and database. A customer mobile application is a future extension requiring separate approval. The system is for one company per deployment; multi-company SaaS and a multi-location operating model are not assumed. Government, payment, contracting, delivery and other regulatory procedures must not be invented or activated without the relevant business and legal approval.

## 2. Architecture and business rules

Keep a **Modular Monolith** with clear ownership boundaries and local transactions. The current foundation uses Next.js, Django/DRF and PostgreSQL; this stack has passed local build and development-database checks, while production hosting and operations still require review. Current web clients use a versioned backend API designed to remain reusable for a separately approved mobile client. Keep each white-label deployment independent. Add no services, abstractions, dependencies or operational-site architecture without a demonstrated requirement.

All nine invariants (`INV-01`–`INV-09`) govern every phase. In particular:

- Request/booking, worker assignment, contract, payment, actual handover, actual return, readiness and operational availability remain separate facts.
- Planned expiry never releases actual custody. A customer return request, rejection or verification code alone never proves physical return.
- **Return eligibility clarification:** “Previously assigned workers must have a verified physical return and operational clearance before becoming eligible for reassignment.” This return prerequisite applies only to workers with a prior assignment. Every worker, including a never-assigned worker, must still pass service eligibility, operational readiness, availability for the requested service and period, and conflict checks. A worker with no prior assignment does not need a nonexistent return record.
- Do not create a new firm commitment that depends on an unverified physical return, before or after the expected return time. Preserve existing confirmed future reservations affected by overdue returns, flag their operational risk, and block conflicting handover.
- Interval-specific availability reads require a service/offering and explicit time interval, are scoped and advisory, and never replace commit-time revalidation. Public profile discovery may omit that context only through a separate directory read that says availability is not assessed. Enforce worker/capacity locking, database integrity and idempotency at the authoritative write boundary.
- Manual edits, imports, alternate APIs and scheduled jobs cannot bypass the owning module's rules. Keep personal data private and all protected actions authorized and auditable.

The design-reference images are visual inspiration only. The approved project documents define functionality; do not infer workflows, fields, prices, policies or required screen complexity from the images, or reproduce them as exact specifications.

## 3. Delivery sequence

This roadmap groups the eleven detailed phases in document 06 into seven practical delivery phases. User interfaces should be built as vertical slices alongside their APIs when useful; the sequence below describes dependencies and acceptance gates, not a requirement to delay all UI work until backend completion.

### Phase 1 — Foundation

**Work:** Continue the explicitly authorized foundation: maintain the minimal web/backend skeleton, pinned runtimes, development/test environments, PostgreSQL, migrations, OpenAPI, secret handling and CI. Keep `mobile/README.md` only; do not initialize Expo or add mobile dependencies.

**Depends on:** The owner's explicit authorization to build the Python backend, create a synthetic-data Neon development branch and connect the web prototype to the implemented API subset; review of documents 00–07 and `AGENTS.md`; foundation-level choices required for the scaffold.

**Complete and verify:** A clean checkout can install, migrate, run checks and build using documented commands; CI exercises real PostgreSQL; environment templates contain placeholders only; no production infrastructure, real data or mobile application is created. Record actual versions, commands, results and unresolved limitations.

**Traceability:** Foundation gate in document 06; clean-install evidence contributes to AC-21 and NFR-09–11.

### Phase 2 — Identity and workforce foundations

**Work:** Implement approved authentication and permissions, customer/staff records, workforce profiles and public filters (nationality, occupation, public skills and experience), protected documents, readiness/restriction facts and a safe Excel import path. Reconcile the real import format and outstanding assignments before any production import.

**Depends on:** Phase 1; OPEN-06 and OPEN-07 decisions for affected data and access.

**Complete and verify:** Public, customer and staff access boundaries pass positive and denial checks; object-level authorization and permission revocation work; sensitive records stay protected; malformed/duplicate imports cannot silently overwrite data or change operational availability. For imports, establish whether each worker had a prior assignment: require verified return and clearance only when applicable, while applying service, readiness, period and conflict checks to every worker.

**Traceability:** AC-02, AC-10, AC-14–15; INV-06, INV-09.

### Phase 3 — Recruitment and rental scheduling

**Work:** Implement separate recruitment and rental lifecycles, approved service offerings, requested periods, calendars and appointment capacity, customer requests, staff review, and authoritative availability/commitment operations. Return period-scoped advisory availability; re-check service, readiness, actual assignments, commitments and capacity under the documented lock protocol at confirmation.

**Depends on:** Phase 2; resolve OPEN-02/03 and the applicable OPEN-01/05 scheduling decisions. OPEN-05's initial no-new-commitment rule is approved; holds, detailed capacity and exception procedures remain open.

**Complete and verify:** A never-assigned worker can be considered without a return record when all ordinary eligibility, readiness, period and conflict checks pass. A previously assigned worker cannot be reassigned until verified return and operational clearance. Availability queries fail without service/period inputs; a separate public directory may omit both only while returning `not_assessed`. Stale advisory results cannot bypass commit checks. Real PostgreSQL concurrency scenarios prevent conflicting commitments and over-capacity allocation. Test both before and after expected return time.

**Traceability:** AC-03–05, AC-10–11, AC-22–24; INV-01–04, INV-06–07, INV-09.

### Phase 4 — Contracts, physical operations and return

**Work:** Add immutable contract snapshots and authorized amendments, actual handover and assignment facts, customer return claims, protected single-use verification challenges, staff-attested physical receipt, separate readiness clearance, overdue queues and operational exception handling.

**Depends on:** Phase 3; OPEN-01, OPEN-04, remaining OPEN-05 and relevant OPEN-07 decisions. Do not activate procedures whose physical, contractual or official basis is unresolved.

**Complete and verify:** Expiry, claim, rejection or a code alone never releases custody; only authorized verification of actual receipt closes the prior assignment, and readiness remains a separate gate. The delivery-receipt code uses the approved six-digit, 10-minute, 5-failure, 60-second cooldown and 3-reissue maximum; reissue/verification races produce one effective receipt. Return-code limits remain open. Existing confirmed future reservations stay recorded and risk-flagged when an earlier assignment is overdue, and conflicting handover is blocked.

**Traceability:** AC-05–12, AC-14, AC-20, AC-22–23; INV-01–09.

### Phase 5 — Finance and approved integrations

**Work:** Implement obligations, price snapshots, verified payment events, refunds, expenses and finance views. Include the owner-only encrypted sandbox credential setup; keep it configuration-only, with no provider calls, webhooks, charges or payment facts. Add only approved notification channels and external adapters; make provider effects idempotent and reconcilable.

**Depends on:** Phases 3–4; OPEN-04/08 approvals for contracts, collection, taxes, invoices, refunds and official procedures; OPEN-10 decisions for notification channels/providers.

**Complete and verify:** Redirects cannot confirm payments; callbacks are authenticated, validated and deduplicated; retries and ambiguous outcomes reconcile without duplicate charges/refunds. Unapproved payment or government actions remain disabled. Verify with controlled fakes or approved sandboxes; enable live routes only after explicit company and regulatory approval.

**Traceability:** AC-12–14, AC-19–20; INV-01, INV-08–09; NFR-05–06, NFR-12.

The currently authorized integration-management slice is internal coordination only: the owner and explicitly delegated employees may view and append fixed-category technical-access follow-up for Musaned, Qiwa and Mudad. A separate owner-only setup stores sandbox credentials encrypted at rest and returns metadata only; no provider workflow is enabled. Neither slice establishes official access or business approval. Any direct or automated provider action remains gated by OPEN-04/08.

### Phase 6 — Customer and management web experiences

**Work:** Complete the Arabic-first responsive RTL customer website and staff/owner portal: service and public worker-profile discovery, interval-scoped advisory worker search, recruitment and rental journeys, order history, operations, workforce, support, reports, approved settings and bounded CMS/branding. Include the owner-only sandbox payment configuration surface without exposing it to employees or customers. Publish owner-reviewed about, contact, FAQ, terms and privacy content only; legal text and real-data policy remain owner decisions. Include the manual-only integration follow-up page with separate read and append permissions. Deliver web flows with owning APIs; do not build mobile.

**Depends on:** Relevant APIs from Phases 2–5, approved public data and policies, and OPEN-07/08 decisions for protected and financial views. CMS release behavior depends on the approved website requirements.

**Complete and verify:** Customer web flows use real local/staging APIs and synthetic data; anonymous browsing and protected actions behave correctly; staff roles cannot bypass backend controls. RTL, responsive, loading, empty, conflict and error states work. CMS updates published web content without deployment, preserves history and rejects unsafe content. Design references guide visual direction only.

**Traceability:** AC-01–02, AC-14, AC-16–19, AC-33–34; INV-08–09; NFR-07.

### Phase 7 — Integrated assurance and production handover

**Work:** Run the complete applicable acceptance suite, architecture/security/privacy review, browser and real-PostgreSQL concurrency checks, agreed performance and recovery tests, staging UAT, production preparation, backup/restore rehearsal and company handover.

**Depends on:** Phases 1–6; all release-blocking OPEN decisions resolved or affected routes disabled; OPEN-09 targets and compliant hosting/data handling confirmed; explicit production-release authorization.

**Complete and verify:** AC-01–38 and all applicable INV-01–09 pass with reproducible evidence; there are no unresolved release-blocking security, integrity, privacy or compliance defects. A clean company-owned deployment uses fresh credentials and no prior-customer data; backup restoration and rollback are demonstrated; authorized company representatives accept UAT and operating ownership. Record release contents, limitations, commands, results and responsibility handover.

**Traceability:** All applicable acceptance criteria, invariants and NFR-01–12; especially AC-21 and NFR-09–12.

## 4. Fully complete and production-ready

The product is complete when every agreed web, staff and owner capability is delivered, all nine invariants and applicable acceptance criteria pass, security and data handling are approved, open commercial/regulatory requirements do not leave an unsafe enabled path, and the company can deploy, operate, back up and recover its independent installation without the original developer's accounts. Readiness requires measured evidence and authorized UAT, not a visually complete demo. Mobile delivery is excluded.

## 5. Decisions, risks and documentation alignment

| Decision | Remaining uncertainty or approval |
|---|---|
| OPEN-01 | Company pickup/location, delivery or both, locations, authorized recipients and physical evidence. Delivery-code limits are approved; channel and authorized representatives remain open. |
| OPEN-02–03 | Permitted services, durations, readiness/rest/pricing/change policies; actual recruitment stages and records. |
| OPEN-04 | Lawful contracting, identity, official references and payment routes/access. |
| OPEN-05 | Approved no-new-commitment rule and delivery-code limits stand. Return-code policy, holds, detailed capacity and exception resolution remain open. |
| OPEN-06–07 | Actual Excel format, matching/update/migration policy; authentication, roles, private fields and retention. |
| OPEN-08–09 | Financial definitions, tax/invoice/refund rules; hosting/region, workload, performance, recovery targets and operating ownership. |
| OPEN-10 | Web-first release is resolved; notification channels/providers remain open. Mobile needs separate scope approval. |

The main technical risk is implementing a design that is still proposed: host compatibility, runtime pins, database constraints and concurrency behavior require evidence during authorized phases. Regulatory or operational gates may block individual routes; keep those routes disabled rather than guessing.

The clarified return rule is synchronized in `AGENTS.md` and PRD FR-21: the verified-return prerequisite applies to previously assigned workers, while all workers must pass ordinary service, readiness, period-availability and conflict checks. Never-assigned workers do not need a nonexistent return record.

Phase 01 implementation is explicitly authorized


## Roadmap update: Systems page and customer account entry (2026-12-30)

Within the management-portal phase, implement the Systems page after owner/staff authentication and permission administration are available. Keep maintenance state in the backend `systems` context, enforce modes at the API boundary, and give active staff delegated view/change permissions while reserving full-mode recovery for the owner. Treat the expected return time as an estimate only. In the customer-web phase, deliver the polished email/password account entry with safe return paths and role routing. Before phase completion, test all roles and direct API paths, invalid/unavailable-state fail-closed behavior, owner recovery, responsive screens, and PostgreSQL revision races. Measure comparable synthetic navigation and bundle evidence; retain OPEN-09 until the owner approves measurable operating targets. This update does not authorize a new production workflow or mark a phase complete.
