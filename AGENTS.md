# Repository Guidelines

## Required reading

Read `docs/00-PROJECT-OVERVIEW.md` through `docs/06-IMPLEMENTATION-PLAN.md` in numeric order, then this file and relevant sections before each task. Document 06 owns scope and phase gates. Documents 01–05 are proposals except decisions marked approved. Stop work if sources conflict; request a documented decision.

## Scope and architecture

Base contract: customer website, staff/owner portal, backend and database. Do not start Phase 01, write code, initialize frameworks or install dependencies without the owner's explicit approval. `mobile/README.md` is the only file allowed in `mobile/`; no Expo or mobile dependencies. Keep APIs reusable for an approved future mobile client.

Use a Modular Monolith and document 02–03 ownership rules. Owning modules write protected facts; cross-module workflows use explicit application operations. Avoid cross-context writes, cycles, microservices, multi-location architecture without confirmed requirements, and needless abstractions. Keep one company per independent white-label deployment, with separate repository, database, storage and credentials.

## Business invariants

Preserve `INV-01`–`INV-09`. Keep booking, contract, payment, delivery, actual return, worker assignment and availability separate. Expiry never releases a worker; a return request or code never proves physical return. Previously assigned workers require verified physical return and operational clearance before reassignment. Every worker must pass service eligibility, operational readiness, requested-period availability and conflict checks. Do not confirm commitments relying on unverified return. Preserve/risk-flag existing future reservations affected by overdue returns; block conflicting handover. Retain document 04 transaction, lock, integrity and idempotency rules.

## Security, quality and documentation

Enforce backend authentication, least privilege and object authorization. Minimize sensitive data; keep secrets, private records and raw codes out of logs, prompts, fixtures and public responses. Use synthetic data. No production systems, real personal data or live services without explicit authorization. Fail closed on unknown facts or permissions.

Internal employee tickets are a separate Support workflow. They do not transfer access to customer, worker, contract, payment or other module records. Only the requester, current assignee and owner may read a ticket; owner-only reassignment and demo attachment removal remain server-enforced. Demo attachments are limited to synthetic PDF/PNG/JPEG files, 5 MiB each, stored privately in the development database, and downloaded through participant authorization. Do not enable them for real records or production without an approved storage, scanning, retention and deletion policy.

The approved delivery receipt uses a separate six-digit customer-presented code bound to the customer and handover attempt: 10-minute expiry, at most 5 failed attempts, a 60-second cooldown before reissue and at most 3 reissues. These limits apply only to delivery receipt; return-code policy remains open. A matching code confirms receipt only and never proves actual return, readiness, contract or payment. Serialize attempts/reissue, protect verifier material, and keep raw codes out of logs and responses other than the approved customer code view.

Payment sandbox credentials are a separate `integrations` concern. Only the active owner may replace or clear them. Encrypt values at rest using the dedicated server-only `PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY`; never return or log saved values, expose the key to Vercel/browser code, or fall back to `DJANGO_SECRET_KEY`. Missing/invalid key fails closed. The store is fixed to sandbox and has no provider calls, webhook, charge, live mode or payment fact. Its audit must not contain secret values. Keep the key outside source control and the database; loss requires clearing and re-entering the sandbox values.

Keep changes small and within scope. Inspect actual scripts. Cover positive, negative, permission, retry, failure and concurrency cases. Use real PostgreSQL for lock, constraint and race acceptance; SQLite is insufficient. Report only checks run. Synchronize approved changes across requirements, invariants, decisions, APIs and document 06.

Treat `design-references/` images as visual inspiration only. Do not infer requirements, fields, prices, policies, workflows, data or screen complexity; do not reproduce them exactly. Approved documentation is the functional source of truth.

## Completion and scope control

Use document 06 gates. A phase completes only when approved criteria pass, architecture/security review is recorded, documentation is synchronized and evidence is available. Do not invent government integrations, payment permissions, delivery or contract procedures, or expand scope without explicit approval. Stop on unresolved safety, legal or correctness decisions.


## Systems page and maintenance rules

Treat backend maintenance middleware and Django permissions as authoritative; the frontend mode gate only displays the correct surface. Keep system status projections minimal and state only signals directly observed in the request. `systems.view_maintenancecontrol` is read access; `systems.change_maintenancecontrol` requires view access and is write access. Only active staff and the owner may use delegated system permissions; a customer role stays denied even if permissions are assigned accidentally. Never grant either permission automatically to a role preset without owner intent. Full maintenance blocks all staff business APIs and permits only the exact owner recovery path, public health/status, and authentication bootstrap/logout routes. On an unavailable or invalid authoritative maintenance record, fail closed. The expected return time is informational and never reopens the platform. Read the authoritative database row on each managed API request; do not add a process-local state cache. If a bounded cache is proposed later, it must preserve a maximum one-second stale-state bound and receive explicit architecture review. Preserve revision locking, atomic audit writes and no-store responses. Test row locks and concurrent revisions on real PostgreSQL; SQLite cannot satisfy that acceptance.
