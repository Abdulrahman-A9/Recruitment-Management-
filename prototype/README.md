# AN Interactive Sales Prototype

This is an isolated, frontend-only demonstration for the product described in `../docs/PROTOTYPE-SCOPE.md`. It uses fictional records and local browser state. It has no backend, database, real authentication, payment processing, contract signing, SMS, official integrations, or company inventory.

## Local setup

- Node.js `26.15.0` (LTS) and npm are used for this prototype.
- The Thmanyah web-font license has not been cleared for this demo, so no font files are bundled; the interface uses the device's Arabic system font stack.
- From this directory, run `npm ci`, then `npm run dev`.
- When linking this repository to Vercel, set the project Root Directory to `prototype/`.
- Open the local address printed by Next.js. The demo role switcher shows the customer, operations, and owner views without authenticating anyone.
- `npm run lint`, `npm run typecheck`, and `npm run build` provide local code checks.

Use synthetic data only. Demo edits and requests stay in this browser's `localStorage`; use **إعادة ضبط العرض** to restore the starter fixtures. Never enter real customer or worker information.

## Important behavior boundaries

- A submitted request is not a confirmed booking, contract, payment, worker assignment, or handover.
- Booking dates, contract state, payment state, delivery, actual return, assignment, readiness, and period-scoped eligibility are shown separately.
- A customer return request does not end physical custody. The staff demonstration has a separate physical receipt action and a separate operational-readiness review.
- Never-assigned sample workers do not need a return record. Previously assigned workers need a verified physical return and readiness clearance, and every worker is checked for the selected service, period, and conflicts.
- Existing future reservations remain visible if an overdue return puts them at risk. The interface flags risk and blocks conflicting handover; it does not silently cancel the reservation.

All prices, names, dates, metrics, banners, employee roles, and portraits are fictional presentation data. Contract and finance views are non-binding examples. No content is published to a company website.
