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

Keep changes small and within scope. Inspect actual scripts. Cover positive, negative, permission, retry, failure and concurrency cases. Use real PostgreSQL for lock, constraint and race acceptance; SQLite is insufficient. Report only checks run. Synchronize approved changes across requirements, invariants, decisions, APIs and document 06.

Treat `design-references/` images as visual inspiration only. Do not infer requirements, fields, prices, policies, workflows, data or screen complexity; do not reproduce them exactly. Approved documentation is the functional source of truth.

## Completion and scope control

Use document 06 gates. A phase completes only when approved criteria pass, architecture/security review is recorded, documentation is synchronized and evidence is available. Do not invent government integrations, payment permissions, delivery or contract procedures, or expand scope without explicit approval. Stop on unresolved safety, legal or correctness decisions.
