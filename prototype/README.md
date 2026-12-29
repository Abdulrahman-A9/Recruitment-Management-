# AN Web Prototype and Backend Mode

This Next.js web application has two modes. With `NEXT_PUBLIC_BACKEND_ENABLED=false` (the default), it runs the existing local demonstration using fictional browser data. With backend mode enabled, it uses the Python API for customer accounts, public service/profile reads, customer request submission/tracking, and the implemented staff workspace, including internal staff tickets. See `../docs/IMPLEMENTATION-STATUS.md` for implemented and missing modules.

The backend mode does not implement a real payment, contract, confirmed booking, worker assignment, delivery, physical return, readiness decision or unconditional availability. It must not be presented as production-ready for those workflows.

Staff tickets are private employee-to-employee conversations. The UI does not reveal customer, worker, contract or finance records through participation. Attachment controls appear only when the authenticated API feature flag is enabled; the limited demo mode accepts PDF/PNG/JPEG up to 5 MiB and requires synthetic files only. No external notifications are sent.

## Local setup

- Node.js `26.15.0` (LTS) and npm are used for this application.
- The owner supplied the Thmanyah font files and stated that written permission covers this demo's web hosting. Keep the bundled files in `public/fonts/`; confirm the authorization still applies before changing their use or distributing them elsewhere.
- From this directory, run `npm ci`, then `npm run dev`.
- When linking this repository to Vercel, set the project Root Directory to `prototype/`.
- `npm run test:invariants`, `npm run lint`, `npm run typecheck`, and `npm run build` provide local checks.

## Backend mode

Start the Django API from `../backend` using its local `.env`. Copy `.env.example` to `.env.local` here and set:

```dotenv
NEXT_PUBLIC_BACKEND_ENABLED=true
BACKEND_API_ORIGIN=http://127.0.0.1:8000
```

Restart Next.js after changing these values; the enable flag is embedded at build time. The server-side Next rewrite forwards `/backend-api/*` to the configured API origin. Do not put any Neon URL or secret in this directory or in a `NEXT_PUBLIC_*` variable.

For Vercel, enable backend mode only after the owner-provisioned Render API is available. Set `BACKEND_API_ORIGIN` to the Render service origin, and configure the matching Vercel production and approved preview origins in Django `CSRF_TRUSTED_ORIGINS`. Test session/CSRF cookie behavior against the real domains before accepting real users.

## Local demonstration boundaries

Use synthetic data only in local mode. Demo edits and requests stay in this browser's `localStorage`; use the reset control to restore starter fixtures. Never enter real customer or worker information in local mode.

The local login screen is a workspace preview selector, not an authentication form. Owner and employee-preview navigation are separated in the interface so a staff preview does not show owner account or dashboard-branding pages. This is not an authorization boundary: only backend mode with an authenticated server session and owner checks can enforce real account permissions. The public Vercel deployment must use backend mode after the Render API is available before it can accept real employee credentials.

- A submitted request is not a confirmed booking, contract, payment, worker assignment or handover.
- Booking dates, contract state, payment state, delivery, actual return, assignment, readiness and period-scoped eligibility remain separate facts.
- A customer return request does not end physical custody. The staff demonstration has separate physical receipt and readiness review actions; these are not backend-backed actions.
- Never-assigned sample workers do not need a return record. Previously assigned workers need verified physical return and readiness clearance; every worker is checked for service, period and conflicts in the local demonstration.
- Existing future reservations remain visible if an overdue return puts them at risk. The interface flags risk and blocks conflicting handover; it does not silently cancel the reservation.
- The local catalogue and workforce workspace contain fictional profiles to demonstrate search, filters and pagination. They are not company inventory.

All sample prices, names, dates, metrics, banners, employee roles and portraits are fictional presentation data. Contract and finance views in local mode are non-binding examples.
