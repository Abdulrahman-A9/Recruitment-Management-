# Recruitment Management Platform — Interactive Sales Prototype

**Document:** `docs/PROTOTYPE-SCOPE.md`  
**Version:** 1.0 · 10 December 2026  
**Status:** Prototype design and implementation brief — requires project-owner approval before coding  
**Product brand:** `AN` is a **fictional demonstration brand**, not the real name of a client.  
**Audience:** Frontend engineer / AI implementation agent, project owner, and prospective recruitment-company buyers.  
**Language:** Arabic-first, right-to-left (RTL). Technical specification is written in English.  
**Delivery:** A live, polished, clickable web-only demonstration hosted on Vercel. **No real business operations.**

> **Non-negotiable distinction:** This is a **sales prototype**, not the MVP production system. It must look and feel like a convincing, cohesive business platform, but use synthetic data and simulated actions only. Never imply that real bookings, payments, electronic contracts, identity verification, personnel handovers, government integrations, or worker availability are being processed.

---

## 1. Product intent and commercial goal

Build an interactive preview of a **white-label recruitment and domestic workforce operations platform** aimed at Saudi recruitment companies. Prospective companies should be able to experience both sides of the product: what their customers would see and how their staff and leadership would operate it.

**Sales story:** Today, many prospects may display services publicly but handle requests over WhatsApp and maintain operational records manually. This prototype demonstrates a proposed connected workflow: discover a service → select worker/date → send a request → staff reviews and operates it → owner sees performance and controls presentation. This is a value proposition to validate with prospects, **not a verified description of any specific company**.

**Prototype success is commercial, not technical deployment success:** A prospect understands the benefits, can navigate an end-to-end demonstration, gives specific operational feedback, and ideally requests a scoped proposal or accepts a commercial offer. Positive comments on the UI alone do not validate willingness to pay.

### Scope boundaries

| Included in this prototype | Explicitly excluded |
|---|---|
| Responsive customer-facing site and customer account UI | Django, real REST API, PostgreSQL and background jobs |
| Staff operations views and owner executive views | Real role authentication, passwords, OTP delivery, official identity verification |
| Realistic, consistent fictional records and clickable scripted scenarios | Real rental commitments, inventory guarantees or physical handovers |
| Local simulated booking, contract, handover/return and payment status | Real card payments, bank accounts, refunds, invoices or legal e-signatures |
| Editable demo CMS content, services and banners with visible preview | Persistent hosted CMS, actual third-party services or production workflows |
| Arabic-first customer and staff web experience; Vercel may host the web frontend | Customer mobile application, Expo, real government/Musaned integration |

> **Implementation-status addendum (2026-12-27):** this document specifies the local synthetic sales-demo mode. The web application also has an opt-in API-connected development mode, and the owner has authorized its Python backend foundation and Neon development database. The exact implemented subset and checks are recorded in `docs/IMPLEMENTATION-STATUS.md`; do not infer that simulated contracts, payments, assignments or return workflows are implemented.
**The seven established product documents (`00`–`06`) remain the functional source of truth. This document describes the sales-presentation experience and its synthetic demo behavior. The owner has since explicitly authorized the Phase 01 Python backend foundation, a synthetic-data Neon development branch, and connecting the web prototype to the implemented API subset.** `AGENTS.md` and `docs/06-IMPLEMENTATION-PLAN.md` govern that work. Production deployment, real personal data, live payment, unresolved operational workflows and later implementation phases remain gated.

---

## 2. Creative direction — sophisticated, credible, distinctly Arabic

### 2.1 Reference interpretation

The two supplied mobile screenshots from `aarc.com.sa` are **directional references**, particularly for: very large expressive Arabic display typography, understated whitespace, minimal service cards, confident hierarchy, generous spacing, editorial composition, and a premium feel. **Do not reproduce the site's logo, copy, page structure, exact cards, assets or composition.** Build a stronger original experience based on AN's previously approved **off-white / beige / brown** palette. The screenshot's mobile content should inspire a great mobile version, not dictate the desktop layout.

Existing `design-references/` screenshots may guide general layout and visual tone, but they are not a source of truth for functionality, prices, claims or worker details. Avoid reproducing incorrect or irrelevant mockup labels from those images.

**Desired personality:** established, calm, warm, trustworthy, high-end, Saudi-market appropriate, operationally credible; not flashy, cartoonish, crowded, or template-like. More like a thoughtfully art-directed premium service brand than a generic SaaS dashboard.

### 2.2 Design tokens

Use these as **starting values**, adjusted slightly if contrast and composition require it. Store centrally as CSS variables/design tokens.

| Token | Value | Usage |
|---|---|---|
| `--canvas` | `#FAF8F4` | Main off-white background |
| `--surface` | `#FFFDFC` | Content cards and inputs |
| `--sand-100` | `#F2E9DF` | Subtle section background |
| `--sand-200` | `#E9D8C5` | Accent background, selected pills |
| `--sand-300` | `#D4B99D` | Warm border/highlight |
| `--brown-900` | `#342116` | Main headings and dark surfaces |
| `--brown-800` | `#4C3022` | Sidebar and strong navigation |
| `--brown-700` | `#67442E` | Primary buttons |
| `--brown-500` | `#9B7356` | Decorative elements and supporting icons |
| `--line` | `#E8DED4` | Delicate borders |
| `--muted` | `#74685F` | Secondary text |
| `--success` | `#28724C` | Success badges only |
| `--warning` | `#98601C` | Pending/approaching |
| `--danger` | `#B34437` | Error, overdue, rejected |

Keep roughly **70% quiet ivory/white, 20% soft sand, 10% dark brown accents**; no heavy brown panels everywhere. Avoid large flat tan sheets or colored backgrounds that reduce readability. Use cream-tinted shadows with very low opacity, hairline dividers, organic/architectural curves only sparingly.

### 2.3 Typography — Thmanyah typeface

**Primary requirement: use Thmanyah typography** where licensed and technically possible. The brand does not claim any affiliation with Thmanyah.

- `Thmanyah Serif Display`: oversized hero, editorial section statements, premium standout headings.
- `Thmanyah Sans`: navigation, body, forms, cards, tables, all dashboards, status labels, charts, and dense UI.
- `Thmanyah Serif Text`: occasional graceful subheadings/short descriptive quotations, not critical data tables.
- Establish robust Arabic font fallback for preview/build: `Noto Sans Arabic`, `Tajawal`, `system-ui`, `sans-serif` (depending on availability); do not substitute an unlicensed downloaded font silently.
- Obtain font **only from the official distribution** and comply with its license; avoid copying/repackaging/uploading font binaries into public repositories or a distributable template until permitted use and web hosting are verified. If font serving is uncertain, document the limitation and use a legal fallback for deployment. Do not ship font binaries in deliverables or share them independently.
- Body: mobile ~14–16px, desktop ~15–17px, readable 1.65–1.85 line height; section headings ~30–48px; hero desktop ~56–88px, mobile ~40–54px, with deliberate line breaks; dashboard headings ~24–32px. Preserve readability and avoid extravagant display font usage for data.
- All dates/numbers/prices should remain legible. Use `font-variant-numeric: tabular-nums` for KPIs, prices and calendars.

**Primary official typography reference:** https://font.thmanyah.com/  
**Official guidance/rights:** https://ask.thmanyah.com/خط-ثمانية-للجميع

### 2.4 Layout and UI language

- Native RTL at root (`lang="ar" dir="rtl"`), directional icons/chevrons, mirrored breadcrumbs and step indicators, logical CSS properties (`margin-inline`, etc.).
- Desktop customer site: max-width ~1280px, 12-column layout with generous side margins (28–64px); tablet becomes balanced 2-column; mobile single column with 16–20px gutters.
- Admin: right-hand collapsible dark-brown sidebar on desktop; compact top bar and drawer navigation on mobile.
- Cards: 16–24px radius; button radius 12–16px; tags/counters pill style; subtle layered elevation, no glassmorphism or rainbow gradients.
- Buttons: primary solid brown, secondary brown-outline, tertiary text/link; states for hover, focus, active, disabled, loading.
- Visual priority: one major action per view. Calm surface density for customers, information-dense but orderly for staff.
- Focus on real photographs with consistent warm art direction where usage rights permit; do not use sensitive personal images or assume worker photos are publishable. For prototype, use **clearly synthetic or legally sourced illustrative portraits**, never present them as real workers employed by the prospective company.
- Avoid fabricated certifications/ministerial endorsements, unverifiable testimonials, official seals, arbitrary national symbols or claims such as “government approved” unless a customer later supplies verified content.

---

## 3. Full screen inventory — meaningful, not inflated

The prototype should demonstrate **all core categories** with a compact, coherent set of pages. Reuse components and one representative flow rather than reproducing the same page for every service duration.

### 3.1 Customer-facing web

| Route proposal | Page | What prospect sees | Key interactions |
|---|---|---|---|
| `/` | **Home** | Signature hero, services, promotion carousel, discovery & trust sections | Explore services, slide banners, navigate CTAs |
| `/services` | **Service catalog** | Hourly, daily, monthly, long-term rental, recruitment | Category switch, discover details |
| `/workers` | **Worker catalog** | Portrait cards, anonymized profile badges, filter sidebar | Search, filters, sorting, view profile |
| `/workers/[id]` | **Worker profile** | Hero portrait, languages, experience, skills, service suitability | Select service, request booking |
| `/book` | **Booking wizard** | Period, start/end, handover/return slot, service address, review | Input changes update draft & summary; gated demo sign-in |
| `/login` | **Demo sign-in** | Professional login screen (clearly demo) | Enter with customer role (no password validation) |
| `/account` | **Customer dashboard** | Orders, current service, documents, support | Navigate status and details |
| `/account/orders/[id]` | **Order detail** | Staged progress, contract preview, payment status, return request | Simulated request and visual response |
| `/account/contracts/[id]` | **Contract preview** | Printable-style mock contract with synthetic personal data | View/sample print; not legally valid |
| `/account/support` | **Customer support** | Example thread and request form | Send mock message |

**Experience principle:** Browsing is public; actions past browsing require demo sign-in. Account state is **role simulation**, not security authentication.

### 3.2 Staff and owner portal

| Route proposal | Page | What prospect sees | Key interactions |
|---|---|---|---|
| `/demo/operations` | **Operations overview** | New requests, scheduled handovers, overdue returns, task queue | Open order, filter, switch scenario |
| `/demo/orders` | **Orders & requests** | Unified list with distinct type/status labels | Search, filters, open order |
| `/demo/orders/[id]` | **Staff order detail** | Customer, worker, contract, payment, custody and action history as separate panels | Simulated review, handover/return task |
| `/demo/workforce` | **Workforce records** | Table of worker profiles, permit/iqama expiry badges, restrictions | Filter, open profile, demo import |
| `/demo/schedule` | **Availability and scheduling** | Worker-by-date grid, reservation blocks, physical custody warning | Date switch, inspect blocked slot |
| `/demo/returns` | **Handover & return verification** | Task queue with customer claim, staff verification, overdue cases | Enter mock challenge, accept/reject scripted cases |
| `/demo/contracts` | **Contracts & documents** | Contract list, status, immutable sample versions | Preview record, download sample only if safe |
| `/demo/finance` | **Finance & payments** | Sample obligations, settlements, expenses, illustrative charts | Switch range, view mock detail |
| `/demo/support` | **Messages & tickets** | Thread list with status and assignment | Select thread, reply locally |
| `/demo/cms` | **Website & promotions management** | Brand configuration, content, services, banners | Edit preview content, publish demo changes |
| `/demo/owner` | **Owner dashboard** | KPIs, occupancy, orders, collections, overdue returns, team | Filter period, drill to operations |
| `/demo/staff` | **Employees & permissions** | Roles matrix and illustrative staff list | Inspect permissions, simulate access settings |

These are **navigation-worthy views**; shallow drawers/tabs may replace separate routes where better for clarity. Do not create a separate giant module for each route. Use fewer underlying components and representative flows.

---

## 4. Detailed design of flagship pages

### A. Homepage — first impression and sales magnet

**Desktop composition:**
1. A slender optional informational strip for service hours or announcement — disable if cluttered.
2. Sticky white header: fictional AN monogram on far right, `الرئيسية / خدماتنا / العاملات / كيف نعمل / عن الشركة / تواصل معنا`, left-side `تسجيل الدخول` and strong `اطلب خدمة` CTA. Logo should be vector or clean styled typography, not copied from AARC.
3. **Editorial hero:** full-width off-white cream scene with warm architectural/living-room photo on one side, large charcoal-brown Thmanyah display headline on the other: `خدمات منزلية تُدار بثقة ووضوح` (illustrative copy). One concise supporting line, primary `استعرض الخدمات`, secondary `كيف تعمل المنصة`. No vague claims or fake “approved” stamps.
4. **Service tiles:** four refined cards for `استقدام`, `تأجير بالساعة`, `تأجير يومي`, `تأجير شهري وطويل المدة`. Cards may use muted photography or tasteful line icons. Brief real-sounding copy, clear entry button.
5. **Promotional carousel:** visibly separate from primary hero, full-width premium banner with picture + text overlay option, arrows, dots, smooth RTL transition, scheduled-looking demo entries. One banner text-only, one image-only, one image+text to show CMS flexibility. Avoid excessive auto-animation; pause on interaction and respect reduced motion.
6. **How it works:** three connected steps `اختر الخدمة` → `حدد احتياجك` → `تابع طلبك` with clean custom iconography; distinguish request submission from legally binding contract/payment.
7. **Why organize digitally:** operational transparency and clarity, not false certification claims.
8. **Preview of available workers:** 3 fictional, appropriately labeled sample cards with `عرض الملف` actions; do not portray literal confirmed availability for real clients.
9. **FAQ + footer:** expandable FAQs, about/contact/service links, sample policy links, and legally neutral explanatory footer.

**Mobile:** centered or right-aligned readable editorial headline, photo crop without text overlap, CTA within first screen, service cards 2-column only when legible (otherwise stacked), banner slider easy to swipe, bottom page never hidden behind sticky UI.

### B. Catalog and worker discovery

- Hero should be slimmer than Home and immediately lead into functionality.
- Responsive search bar, chips for nationality/language/experience/service, sidebar on desktop and accessible bottom sheet on mobile.
- Distinguish `ملف متاح للعرض` from `مؤهلة للحجز للفترة المختارة`; never render universal “متاحة الآن” as a binding availability claim.
- Cards show synthetic name/reference, illustrative nationality, professional skills, years of experience, eligible service types, and `عرض الملف`. Avoid displaying passport or iqama numbers publicly.
- Empty state: helpful text and `مسح الفلاتر` action. Pagination or a restrained `عرض المزيد` control.
- Profile: portrait gallery, skills, languages, professional bio, selected offering, request CTA and an explicit note that actual assignment is conditional on confirmation.

### C. Booking wizard — conversion demonstration

A **single coherent demo journey**, adapting fields by service; not a fake real booking platform.

1. **Service and worker**: selected rental category and worker OR recruitment request preferences.
2. **Dates and logistics**: date/time picker, duration, handover and return slot **from simulated company-defined slots**. Make it visually obvious that booking time, service period, and physical transfer times are distinct.
3. **Demo login gate**: until sign-in simulation, allow reviewing but not submitting. For recruitment, show a different request form without pretending a future delivery date can be guaranteed.
4. **Review**: worker/service, period, location, simulated estimated price, sample terms and `إرسال طلب تجريبي`.
5. **Result**: unique synthetic request ID and status `بانتظار المراجعة`; **do not** create a real booking, contract, payment transaction or official reference.

Prices are **illustrative placeholders** labeled `سعر توضيحي` and deliberately not copied from reference screenshots. Display `السعر النهائي تحدده الشركة` when uncertain. Sample handover slots are not company policy.

### D. Customer account and order tracking

- Warm welcome banner, simple summary cards: `طلباتي`, `حجوزات قيد التنفيذ`, `العقود`, `الدعم`.
- Timeline on order detail reflecting **request** progress only; separately show contract, payment, handover, return and operational custody cards.
- Visible `طلب تأكيد إعادة العاملة` button on the relevant scripted delivered order. Clicking creates a simulated staff task and indicates verification pending. The staff may confirm *after simulated physical receipt*, or reject with a reason. A six-digit **dummy** verification flow may be shown for demonstration; no actual OTP service, no external messaging and no legal proof. **Never make the worker instantly available after button click or expiry.**
- Contract preview should look authentic as a *document design* with **prominent watermark** `نموذج توضيحي — غير معتمد`, show synthetic customer fields and service period, and clearly not imply official/Musaned equivalence.
- Support thread simulates a calm two-way experience without a real chat backend.

### E. Operations dashboard — prove business value

- Fixed right sidebar, quiet warm neutral background, purposeful top bar.
- First row compact cards: new requests, handovers due, return confirmation tasks, overdue returns, active services.
- Main section: **Today's action queue**, emphasized before charts, with each task linking to an actionable demo detail.
- Secondary section: split between upcoming handovers and overdue return issues.
- Sample order detail: horizontal/vertical lifecycle with **separate chips** for booking, payment, contract, custody, and readiness; activity log; clearly simulated employee controls.
- Show a meaningful “blocked because worker not physically returned” example, not just green availability pills.

### F. Workforce and scheduling — key differentiation

- Worker list: ID, name, national origin, service eligibility, permit/iqama expiry *indicator* (no real ID), current assignment, last confirmed physical return, operational clearance, booking eligibility, actions.
- Calendar: one row per worker, day/week toggle, reservation bars, custody/overdue marker, selected worker drawer. Colors must use icons/text plus color, not color alone.
- **Scripted edge case:** Reservation planned end is yesterday; worker still physically with customer; another request today attempts to select her. UI must show `العودة لم تؤكد` and `غير مؤهلة للحجز` and prevent the simulated commitment. Do **not** change state due to time passage alone.
- Separate workers never assigned from those with prior custody; first-time workers do not require fictitious return records.
- Excel import: a polished fake `Upload → Map columns → Validate → Preview` demonstration using a bundled synthetic `.xlsx` sample or local file parsing only if easily implemented; do not create a real import pipeline. Clearly label as simulated; do not promise successful imports from arbitrary customer data.

### G. Owner dashboard and management controls

- Executive-specific view, not the operations dashboard with larger numbers.
- Main KPI row: revenue, collections, cost/expense inputs, open contracts, occupancy, overdue returns, unresolved support. Values visibly labeled demo.
- Revenue chart, service-type breakdown, team workload, overdue exception panel, recent contracts/requests. Do **not** call a number net profit unless sample expenses are modeled coherently; otherwise show `الإيرادات` and `المصروفات المسجلة`.
- `إدارة الموظفين`: matrix of simulated access rights (view/create/approve/refund), visually communicates role separation; no real security enforcement exists without a backend.
- `CMS & الهوية`: preview branding variants, content and services. Show exactly how a company can manage ordinary content without changing code.

### H. CMS and scheduled promotional banners

- Separate tabs/cards: **Brand**, **Homepage**, **Services & Categories**, **Promotions**, **Footer**.
- Brand: demo company display name, logo upload *local preview*, primary/secondary colors **restricted to a curated harmonious palette**, predefined hero layout options. No arbitrary page-builder freedom.
- Services: add/edit/disable/remove sample offerings and choose whether each appears in navigation, catalog and filters; removal must not change historical mock contracts/orders.
- Banner manager: add multiple items with type `نصي / صوري / نص وصورة`, title, copy, image preview, CTA text/target, start/end dates, display order, enabled status and a live promotional-carousel preview.
- Date-based banner visibility runs in the browser as a **demonstration**, not a trustworthy publication scheduler. Use only safe internal demo routes for CTA targets.
- Footer: edit visible content and links from local preview state.
- Provide `معاينة` and `نشر تجريبي` controls. Publication affects only demo state (browser/local storage), not a real company website.

---

## 5. Demo narrative — the 6-minute sales walk-through

A demo should be **prepopulated with consistent records** to prevent an embarrassing mismatch between screens:

| Scene | Action | Business value shown |
|---|---|---|
| 1 — Discovery | Browse site and worker catalog without account | Professional customer-facing presence |
| 2 — Request | Select monthly rental, dates and offered delivery slot; use demo sign-in; submit | Self-service structured intake rather than unstructured messaging |
| 3 — Staff | Switch to operations and see exactly the created request | Customer and staff are connected conceptually |
| 4 — Protection | Show overdue physical return blocking a conflicting allocation | Prevents real-world scheduling mistakes |
| 5 — Evidence | Open customer order and request return verification; staff performs scripted receipt confirmation | Controlled process and audit trail concept |
| 6 — Control | Owner views metrics and edits a promotion/service; customer homepage preview updates | Owner independence and operational visibility |

Add a small accessible **“وضع العرض التجريبي”** role switcher (Customer / Operations / Owner) that is unobtrusive but discoverable, so the seller can change perspectives instantly. Use optional `?demo=...` preset scenarios or a compact scenario selector if helpful; do not expose a complex QA console to prospects.

---

## 6. Data model for a believable prototype (synthetic only)

Create one coherent source of mock truth, not unrelated static numbers in each screenshot.

**Suggested TypeScript fixture types (frontend only):** `DemoCompany`, `ServiceCategory`, `ServiceOffering`, `DemoWorker`, `Customer`, `Request`, `Reservation`, `WorkerAssignment`, `ContractSnapshot`, `PaymentRecord`, `HandoverEvent`, `ReturnVerificationTask`, `SupportThread`, `StaffUser`, `Promotion`, `SiteSettings`, `AuditEntry`.

Minimum simulated fixtures: 8–12 worker profiles, 3–5 service offerings, 6–10 varied requests, 2–4 example contracts, several staff members, at least one overdue return, one never-assigned worker, one active service, one return verification pending/approved/rejected example, and 2–3 banners. These counts are **design fixture guidance**, not real company statistics.

**Status truth is separated even in mock UI:**
- Request/booking status: `submitted / under_review / approved / active / finished / cancelled` (illustrative).
- Contract status: `draft / issued / approved / expired` (illustrative).
- Payment status: `not_started / pending / paid / failed` (illustrative).
- Physical possession: `not_handed_over / with_customer / returned_verified`.
- Operational readiness: `ready / pending_review / blocked`.
- Eligibility: **derived for chosen offering + dates from simulated constraints**, not from booking expiry alone.

**Important:** These are frontend representations of business concepts, **not an authoritative implementation of business rules**. Do not implement a fake backend authorization engine or produce legally meaningful contract documents. Keep scripted flows intentionally bounded and visibly demonstrative.

Use one centralized in-memory store (React Context or a tiny idiomatic state store) for inter-screen continuity, and optionally `localStorage` for retaining demo edits within one browser. Include a `إعادة ضبط العرض` reset-to-fixtures action. Never use localStorage for genuine passwords, sensitive information or production records.

### Sample datasets

- Fictional AN brand only.
- Fictional profiles and stock/AI-generated portraits appropriately licensed for use; **do not** copy any real worker's identity/profile from a competitor.
- Synthetic Saudi-style customer names and **obviously fake** contact references; no valid national IDs, iqama numbers or actual payment credentials.
- Fake dates and counts internally coherent; if demo presents a date today, use a deterministic clock/fixture rather than silently changing past/future states in ways that undermine the scenario.
- Label all sample charts, pricing, ratings and operational statistics `بيانات تجريبية` where they could be misconstrued as verified real data.

---

## 7. Frontend architecture — small, clean, reusable

**Technology:** Next.js + TypeScript + Tailwind CSS, using stable compatible versions selected at creation. Frontend only. Deployed to Vercel under owner-controlled GitHub. No backend, database, Prisma, Supabase, Render, authentication provider, payment SDK, OTP SMS, queues, cloud storage or government APIs.

**Repository isolation:**

```text
Recruitment-Management-Platform/
├── AGENTS.md
├── docs/
│   ├── 00-PROJECT-OVERVIEW.md
│   ├── ...
│   ├── 06-IMPLEMENTATION-PLAN.md
│   └── PROTOTYPE-SCOPE.md
├── design-references/
├── mobile/
│   └── README.md
└── prototype/
    ├── README.md
    ├── public/
    │   └── demo-assets/
    ├── src/
    │   ├── app/
    │   │   ├── (public)/
    │   │   ├── (customer)/
    │   │   └── demo/
    │   ├── components/
    │   │   ├── layout/
    │   │   ├── ui/
    │   │   └── features/
    │   ├── fixtures/
    │   ├── lib/
    │   ├── styles/
    │   └── types/
    └── package.json
```

The structure is intentionally indicative; organize by actual reuse rather than forcing empty directories. Keep the API in `backend/` and the web client in `prototype/`; keep their boundary same-origin and server-mediated. Implement only the API subset authorized for the current Phase 01 foundation. Do not treat demo fixtures as persisted backend records or mark Phase 01 complete without its documented gates.

### Engineering behavior

- Page components consume typed fixtures and small feature functions; no business logic scattered across dozens of JSX files.
- Shared components: header/footer, sidebar, service card, worker card, chips/status, date-slot picker, tables, drawers, stat cards, promotion carousel, section headers and reusable form elements.
- Favor CSS/Tailwind and native browser behavior; choose a small accessible UI primitive library only if it saves meaningful effort.
- One visual system, shared tokens across customer and management interfaces with density adjustments.
- Use **real** form validation for input shape and accessibility, **mock** network/progress outcomes. Never show a fake payment gateway that could be mistaken for a live payment collection portal.
- No unnecessary patterns (CQRS/event bus), design systems as separate packages, Redux infrastructure, fake microservices, fake APIs, complex mock servers or elaborate backend emulators.
- Implement scenario functions explicitly and deterministically: `submitDemoRequest`, `requestReturnVerification`, `confirmDemoReceipt`, `rejectDemoReturn`, `updateDemoBanner`, `resetDemo`.
- Friendly error/empty/loading states and one scripted rejected/conflict example are required to show polish.
- Ensure Chrome/Safari mobile browser compatibility and basic keyboard accessibility; test RTL, tap targets, focus and contrast.

---

## 8. Prototype interactions — what actually works versus what is staged

| Feature | Prototype behavior | Honest disclosure |
|---|---|---|
| Browse and search | Actual client-side filtering on mock catalog | Results based on sample fixtures |
| Sign-in | Role-switch demo; no account credentials | `تسجيل دخول تجريبي` |
| Submit booking | Add a draft/sample request to local state | `طلب تجريبي — لم يُرسل للشركة` |
| Availability | Scripted conflict case + limited sample checking | Not a real-time availability engine |
| Payment | Read-only sample status or fake “step completed” | No payment processed |
| Contract | Template preview with synthetic details | Non-binding, demonstration only |
| Return claim/code | Customer request and staff scripted review | No actual proof or OTP sending |
| Excel import | Mock mapping and validation preview | No real database import |
| Support chat | Locally appended messages | Not sent to a person |
| Content and services | Preview state updates visible in site | Not published to a company system |
| Promotions | Editable sample banners with client-side scheduling preview | Does not run real server-side campaign scheduling |
| Owner charts | Derived from coherent fixture set | Sample business data, not actual financial results |

**Avoid dead buttons**: every visible primary CTA should navigate, update local state, open meaningful modal/preview, or clearly display `غير متاح في النسخة التجريبية`. No misleading “successful payment” or legally binding “signed contract” toasts.

---

## 9. Responsive design, accessibility and quality checklist

**Required viewport checks:** 390px phone, 768px tablet, 1440px desktop (or representative nearby widths).

**Visual check:**
- Signature hero unmistakably premium with Thmanyah-inspired typography, strong composition and clean photography.
- Real mobile layout (no shrunk desktop tables, broken sidebars, clipped filters or horizontal page overflow).
- Arabic shaping, RTL arrows/steps, navigation hierarchy, proper line breaks and good numeric alignment.
- Consistent browns, restrained sand surfaces, whitespace, card radii, button hierarchy and image aspect ratios.
- Clear distinction between customer, staff and owner contexts while preserving a single brand.
- Each page has one meaningful primary action and complete empty/error/disabled states where applicable.

**Accessibility check:**
- Headings hierarchical, labels attached, adequate contrast (aim WCAG AA), visible focus, keyboard-accessible menus and carousel controls, 44px-ish comfortable touch targets.
- Announcements for changes to result counts and form errors where practical; don't convey overdue/available by color alone.
- Respect `prefers-reduced-motion`; avoid autoscroll that distracts or blocks navigation.

**Performance check:**
- Optimize photographic images and use `next/image` appropriately; no enormous image files on mobile.
- Split heavy admin chart components only where useful; reduce dependency weight.
- No layout shifts in hero or catalog images; no unnecessary full-page rerenders.

**Data/content check:**
- All customer details, worker profiles, prices, credentials and financial figures are fictional and labeled where necessary.
- No real government seals/endorsement, no real official integrations, no copied competitor marketing assets.
- The demonstration should not collect real customer data or process real payments.

---

## 10. Build sequence — deliberately short

**Do not produce a second 11-phase software implementation plan for the prototype.** Use four small delivery checkpoints:

1. **Visual foundation:** Next.js scaffold in `prototype/`, typography/license review, tokens, responsive shell/header/sidebar, fixture library, route skeleton. Exit: homepage direction is compelling on mobile and desktop; consistent navigation works.
2. **Customer journey:** Homepage, services, catalog, profile, demo sign-in, booking wizard, account tracking, contract preview and return request. Exit: a salesperson can finish the customer scenario end-to-end without dead ends.
3. **Operations + owner:** Staff overview, orders, workforce/calendar, return verification, finance, support, owner KPIs, CMS/service/banner controls. Exit: demo request appears in staff UI; blocked overdue-worker scenario is persuasive; CMS change visibly updates public preview.
4. **Sales-readiness polish:** Check all routes/mobile responsiveness, fixture coherence, accessibility, clear demo labels, visual consistency, Vercel preview build and real device tests. Exit: one live link can reliably support the 6-minute walkthrough without broken pages or misleading functionality.

**No time commitments or additional product features.** If a feature takes disproportionate effort, implement a crisp representative scripted interaction rather than building a production subsystem prematurely.

---

## 11. Acceptance conditions — only for this prototype

The owner may consider the **sales prototype** complete when:

1. The desktop and mobile website have visibly refined Arabic RTL design with the agreed off-white/beige/brown identity and premium Thmanyah-based direction (or documented legal fallback).
2. All agreed demo navigation routes load; major CTAs do not dead-end.
3. A customer can browse without login, sign in via demo switcher, choose a worker/service/period/slot and submit a synthetic request.
4. The same synthetic request can be found in staff operations, with a readable status trail.
5. A worker whose previous physical return is unverified stays visibly blocked even if the reservation end time has passed; no UI calls her bookable.
6. Demo return request and staff review are clearly separate events; customer button/verification code never alone marks physical custody as ended.
7. The owner can edit promotional content, service visibility, footer and limited brand settings in demo mode and immediately preview changes on public pages.
8. Management views show coherent synthetic metrics, sample obligations, support tickets and employees/permissions.
9. Mobile and desktop layouts are readable, navigable and free of major overflow; interactions are keyboard-friendly where feasible.
10. The local sales-demo mode can be deployed through owner-controlled Vercel with **no** backend/database/personal data/payment services. The separately configured development mode connects to the implemented API subset only and must use synthetic data.
11. The prototype is labeled as a demonstration; internal documentation names its limitations plainly.
12. The original seven product documents and production implementation gates remain unchanged unless separately approved.

Completion must be verified by actual local build/lint/manual walkthrough and responsive/browser checks. **Do not claim checks passed unless actually run.**

---

## 12. Ownership, deployment and client demonstration

- Create a **private GitHub** repository owned by the project owner, or use the existing project repository after verifying the owner wishes to publish its contents. Put the Next.js project under `prototype/` and set **Vercel Root Directory = `prototype`**.
- Vercel deployment is a **non-production demonstration website** with no real customer information. Review applicable Vercel plan/commercial usage terms before public sales use; do not assume a free plan permits commercial use.
- Restrict access to the demo where appropriate (password/platform protection if supported); avoid publishing sensitive business proposals or proprietary docs in the website's public directory.
- Sample company identity is **AN** only. When displaying to a prospect, explain its fictitious nature and that final branding, operational policies, pricing, integrations and regulatory workflows are subject to scope and approval.
- When a company signs: return to `docs/00`–`06`, resolve business/legal decisions with the client, agree SOW and acceptance criteria, and close applicable phase gates before production deployment or enabling unresolved workflows. The backend foundation is already owner-authorized; the local demo state remains separate from authoritative backend records.

---

## 13. Implementation-agent instruction / prompt to follow this document

> Read `docs/00-PROJECT-OVERVIEW.md` through `docs/06-IMPLEMENTATION-PLAN.md`, root `AGENTS.md`, then relevant sections of `docs/PROTOTYPE-SCOPE.md` and available `design-references/`. Treat design references as visual inspiration only. The owner has explicitly authorized Phase 01 foundation work: Python backend, synthetic-data Neon development database and connection from the web prototype to the implemented API subset. Keep the Modular Monolith and existing invariant rules. Do not deploy production, use real customer or worker data, enable live payment, infer unresolved operations, initialize mobile, or begin later phases. Report actual tests and remaining limits; preserve the difference between request, contract, payment, assignment, handover, actual return, readiness and availability. Use permission checks, object authorization, CSRF protection and synthetic data. Stop if an unresolved requirement materially affects correctness or user trust.

---

## 14. Decisions intentionally reserved for the real company contract

The demo intentionally does **not** decide: real branch count, pickup versus delivery model, service prices, actual worker/public data publication rights, precise rent/contract rules, approval of Musaned or other government integrations, payment collection permissions, real OTP provider, employee access policy, actual finance/tax policy, verified campaign publication scheduling, or production hosting/backup service levels. These remain under the original full-product discovery and commercial agreement.

**Final principle:** **The goal is to sell the *business outcome* credibly, not to simulate a complete backend or convince a buyer that unbuilt features already work in production.**
