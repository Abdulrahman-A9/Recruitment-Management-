# Backend

Python/Django/DRF modular monolith API using PostgreSQL. The implemented API subset and its limits are recorded in `../docs/IMPLEMENTATION-STATUS.md`.

## Local setup (PowerShell)

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
$env:DATABASE_ROLE = "migration"
python manage.py migrate --noinput
Remove-Item Env:DATABASE_ROLE
python manage.py check
python manage.py runserver
```

`DATABASE_URL` is the restricted runtime role. `MIGRATION_DATABASE_URL` is a separate owner/migrator URL used only by reviewed migration commands. Do not put the migrator URL in the Render web service environment. Do not use customer data or production URLs locally. Keep `.env` out of source control.

## Implemented routes

- `GET /api/v1/health/live` — process liveness.
- `GET /api/v1/health/ready` — database readiness.
- `GET /api/v1/catalog/services` — published service descriptions.
- `/api/v1/identity/*` — CSRF token, customer register/login/logout, current customer profile.
- `/api/v1/staff/accounts*` — owner-managed staff accounts and Django permissions.
- `GET /api/v1/reporting/owner-dashboard` — owner-only read model for database-derived service, worker-profile, customer, employee and request counts, seven-day request activity and PII-minimized recent requests. It contains no financial or unimplemented operational lifecycle metrics.
- `GET /api/v1/workforce/workers?service_id=…&starts_at=…&ends_at=…&q=…&page=…` — service/period-scoped, searchable and paginated advisory profile results, never unconditional availability.
- `GET /api/v1/workforce/workers/{worker_id}?service_id=…&starts_at=…&ends_at=…` — a public profile only within the requested published rental service and future period, still marked advisory.
- `/api/v1/catalog/staff/services*` and `/api/v1/workforce/staff/workers*` — permission-gated public content/profile maintenance.
- `/api/v1/recruitment/*` and `/api/v1/rentals/*` — customer and staff request creation, listing, and customer-visible/internal progress updates.
- Staff may select the rental period units (`hourly`, `daily`, `monthly`, `yearly`) allowed for each public worker profile. Customers only see configured units; a request naming a worker must submit one of that worker's configured units and a matching published rental service.
- Rental requests persist `requested_period_unit` as a requested preference. The unit does not define calendar arithmetic, price, a confirmed allocation or availability. Pricing and detailed duration semantics remain subject to OPEN-02.
- Rental requests may save a customer's `cash_at_office` or `electronic` payment-method preference. It is not a payment attempt or payment status; no amount is collected by the current request flow.
- Staff request lists accept server-side `status`, `page`, and `q` filters (`q`: service name, exact request UUID, or numeric customer ID); customer detail reads remain scoped to the authenticated customer's own request.
- `/api/v1/support/staff/*` — active-employee ticket list/create/detail/reply/status actions and colleague names. Ticket detail is limited to the requester, current assignee and owner; only the owner can reassign. Private attachment downloads re-check participant scope; removal clears stored contents and records an event.
- `GET /api/v1/integrations/management` and `POST /api/v1/integrations/activities` — fixed manual-only coordination register for Musaned, Qiwa and Mudad. Owner or staff with `integrations.view_integrationactivity` can read; append additionally requires `integrations.add_integrationactivity`. Entries are fixed-category, idempotent and append-only. This register stores no credentials or business references and makes no provider calls.
- `GET/PUT/DELETE /api/v1/integrations/owner/payment-sandbox-credentials` — active owner only. Stores a bounded provider label and complete set of sandbox credential values encrypted using the dedicated backend-only `PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY`. Responses expose metadata only and are `no-store`. There are no provider calls, webhooks, charges, payment records or live-mode support. Missing/invalid encryption key fails closed.
- `/api/v1/docs` — generated OpenAPI documentation for implemented routes.
- `/admin/` — Django administration for explicitly created superusers.

Request endpoints store **requests for review**, not confirmed bookings, contracts, payments, worker assignments, handovers or returns. The public worker response is advisory because authoritative assignment/readiness records are not implemented.

Internal employee tickets are not customer support cases and do not grant access to the customer, worker, contract or finance record mentioned in a ticket. `STAFF_TICKET_ATTACHMENTS_ENABLED` defaults to `false`; the approved development/demo mode permits only signature-checked PDF/PNG/JPEG uploads up to 5 MiB, stores bytes in PostgreSQL, excludes bytes from JSON, and serves them through private authenticated downloads. Use synthetic content only. There is no malware scanning, retention schedule or production-file policy; do not enable these uploads for real sensitive data until OPEN-07 is resolved.

## Owner-only payment sandbox credential setup

The setup page is available only to the active company owner. Before saving synthetic sandbox values, generate a Fernet key in a trusted local terminal with the backend virtual environment:

```powershell
.\.venv\Scripts\python.exe -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Add the generated value as `PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY` to the private environment settings of the **Render backend service only**. Never place it in Vercel settings, source control, a ticket, or a shared document. Keep a protected recovery copy: losing the key makes existing ciphertext unreadable, so the owner must clear the stored sandbox values and enter them again with a new key. Until the key is configured and valid, the page disables writes and the API returns a fail-closed error. This setting does not call a provider or create a payment; use synthetic sandbox values only.

## First owner account

The current development branch has a synthetic owner account. For a fresh company database, after migrations are applied create its initial owner with `python manage.py createsuperuser` using the runtime role. Do not use a default or committed password. The owner can create staff accounts from the web workspace after the web app is configured.

## Render and Vercel handoff

The owner creates the Render web service. Use `backend` as its root directory, install with `pip install -r requirements.txt`, and start with:

```text
gunicorn config.wsgi:application --bind 0.0.0.0:$PORT
```

Gunicorn loads `gunicorn.conf.py` from this service root. The checked-in configuration keeps one process and handles up to four requests concurrently while database I/O is waiting; it does not add a Render instance or change the service plan.

Set `APP_ENV=production`, `DJANGO_DEBUG=false`, a private random `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS` to the Render host, `DATABASE_ROLE=runtime`, and `DATABASE_URL` to the restricted Neon runtime connection. Set exact `CSRF_TRUSTED_ORIGINS` to the Vercel production and approved preview origins. Do not expose database URLs to the browser or put the Neon owner URL in the web service environment. Apply reviewed migrations from a separate trusted environment with the migration URL before deploying code that requires them.

For the Vercel `prototype/` project, set `NEXT_PUBLIC_BACKEND_ENABLED=true` and server-side `BACKEND_API_ORIGIN=https://<render-service-host>`. The Next.js rewrite keeps browser API calls same-origin. Validate CSRF cookies and origins against the actual deployment before enabling customer traffic. The Neon development branch in Frankfurt is synthetic-data only, not production.

## Current non-production deployment

As of 2026-12-28, the API is deployed as a Render Free web service at `https://recruitment-management-y8d7.onrender.com`. It uses the existing Neon Free project `recruitment-management-dev`, branch `backend-development`, database `neondb`, and the restricted `recruitment_app` runtime role. The API live/readiness checks and service catalog endpoint returned HTTP 200. The branch is development-only and contains synthetic data; it is not approved for customer or worker personal data.

The Render service is in Oregon while Neon is in Frankfurt. This cross-region setup works, but adds latency and uses the Neon project's included network-transfer quota. Render and Neon are currently on Free plans; quotas apply and free services may suspend or become unavailable when limits are reached. No additional paid Render or Neon resources were created for the staff-ticket slice. Vercel is connected through its same-origin `/backend-api/` rewrite; health, readiness, catalog and a synthetic owner login smoke test have previously passed. Verify staff-ticket routes and the portal after their migration and deployment before claiming this slice is live.

**Current deployment status (2026-12-31):** Render reports this development API service as suspended by billing. Prior HTTP-200 observations above are historical and do not establish current availability. The `PAYMENT_SANDBOX_CREDENTIAL_ENCRYPTION_KEY` name is saved in the Render service environment without triggering a deployment; it becomes active only after a later backend deploy. Do not resume or upgrade the service without confirming that the action will not incur charges.
