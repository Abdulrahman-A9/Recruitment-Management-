# Recruitment Management Platform
## 01 — Product Requirements Document (PRD)

| Document control | Value |
|---|---|
| Project | `Recruitment-Management-Platform` |
| Version | 1.0 |
| Status | Proposed requirements baseline — pending review and approval |
| Parent document | `00-PROJECT-OVERVIEW.md` |
| Current next action | Continue owner-authorized Phase 01 backend foundation; the dashboard separation/branding slice is implemented, while full phase acceptance remains unpassed |
| Delivery model | White-label, independent single-company deployments |

## 1. Purpose and scope

This document translates the product overview into functional requirements, user journeys, quality requirements and observable acceptance criteria. It defines **what the product must do**, not the final database schema, API endpoints, folder structure or implementation details. Those decisions belong to the subsequent engineering documents.

The product enables a Saudi recruitment and domestic workforce services company to serve customers digitally while managing its workforce, recruitment, rental operations, contracts, payments, employees, support and platform content internally. Each company receives an independently deployed system, not a subscription to a shared SaaS platform. AN is an illustrative brand only; it must never become a hard-coded business identity.

Requirements use stable identifiers (`FR-*`, `NFR-*`, `AC-*`). **Required** means part of the agreed product scope; **conditional** means required where the relevant service, policy or integration has been verified and approved. **Open** means a decision still needs business or regulatory confirmation. The overview's `INV-01` through `INV-09` remain binding. The current base contract is web-only; customer mobile is a future extension. This PRD is a proposed requirements baseline and does not authorize feature implementation or production activation. Approved decisions, proposed designs and unresolved business requirements are labeled separately; no document-wide approval is implied.

### Product objectives

- Allow customers to discover and request services without unnecessary friction.
- Maintain accurate worker availability and prevent conflicting allocations, including overdue returns.
- Provide traceable recruitment, rental, handover, return and contractual records.
- Give staff and company owners reliable operational and financial visibility.
- Allow authorized company staff to manage normal branding, content and service settings without code changes.
- Support repeatable independent deployments without exposing another company's data or secrets.

## 2. Users and access boundaries

| Actor | Primary responsibilities and access |
|---|---|
| Visitor | Browse published services, permitted professional profiles and public content; no access to private records or transactional actions. |
| Customer | Manage own account, submit requests, book eligible services, pay where permitted, track progress, access own authorized documents and contact support. |
| Recruitment employee | Manage assigned or authorized recruitment cases, candidates, milestones and documentation. |
| Operations employee | Manage workforce records, rental requests, schedules, assignments, handovers and returns within granted permissions. |
| Finance employee | Review financial records, outstanding amounts, payments, refunds and operational expenses within granted permissions. |
| Support employee | Respond to authorized customer conversations, tickets and disputes. |
| Content administrator | Manage approved content and services only where the owner has granted the corresponding operational permissions. |
| Company owner / manager | View authorized company-wide operations and reports; exclusively create/deactivate employee accounts, assign/revoke staff permissions, and edit company identity and control-panel branding. |

Employee roles are suggested groupings, not hard-coded permission bundles. The company may assign multiple operational responsibilities to one employee. A staff grant never conveys owner authority: staff cannot manage staff accounts/permissions or edit company branding. Administrative authority must not bypass operational invariants, contractual record protection or privacy controls. All protected actions require server-side authorization, including access to individual records and documents.

## 3. Product surfaces

| Surface | Required capabilities |
|---|---|
| Public website | Home, service categories, worker/candidate listings, permitted profile details, search and filters, company information, FAQ, contact and published policies. |
| Customer web account | Account, service requests, booking, eligible payment, order history and details, contracts, receipts, handover/return actions and support. |
| Customer mobile app | Future extension only, outside the current base contract; any later client must use the same authoritative backend and business rules. |
| Employee back office | Operations center, workforce, recruitment, rentals and calendar, handover/return, customers, contracts, finance, support, notifications, reporting and content, according to permissions. |
| Executive experience | Company-wide indicators and reporting, employee accounts, permission management and configuration. May share the same administrative application. |

The current release includes customer web and staff/owner web surfaces. It must not duplicate business rules across clients. Keep backend APIs reusable for a separately approved future mobile client. All dates, prices, state transitions and permissions must be checked by the authoritative backend.

## 4. Functional requirements

### 4.1 Public discovery and customer accounts

| ID | Requirement |
|---|---|
| FR-01 | Visitors can browse published services and permitted worker/candidate profiles without signing in or first choosing a service period. Browsing a profile alone does not state that a worker is available. |
| FR-02 | Search and filters reflect enabled services and approved attributes such as nationality, occupation and skills. An availability-scoped result requires a selected rental service and valid future interval; without that context, availability is explicitly not assessed. Retired or unpublished content is excluded from new discovery. |
| FR-03 | Public listings expose only authorized professional information; identity and residency numbers, passport details, private documents and personal contact information remain private. Photos and videos are published only with an appropriate lawful basis and authorization. |
| FR-04 | Starting a request, booking, payment or other customer-specific transaction requires an authenticated account. Preserve the selected service context after authentication where feasible. |
| FR-05 | Customers can manage their permitted account and contact information and review their own current and historical requests, contracts, receipts and support conversations. |
| FR-06 | Collect identity, name, telephone and email only when required for an approved process. Customer email/password authentication and owner-managed staff permissions are approved; identity verification and contract-specific fields remain open. |

### 4.2 Recruitment from abroad

| ID | Requirement |
|---|---|
| FR-07 | Customers can select an approved recruitment service, browse permitted candidates or specify their needs, and submit a recruitment request. |
| FR-08 | Authorized employees can create, review, assign and progress recruitment cases, manage candidate records, record milestones, maintain required documents and official references, and handle cancellation or exceptions under approved procedures. |
| FR-09 | Customers can view their recruitment case progress and authorized documents without seeing internal notes or unrelated records. |
| FR-10 | Record actual arrival and handover where applicable. A candidate undergoing recruitment must not automatically become an available rental worker. |

Recruitment is a separate workflow from time-based rentals. Exact milestones, approval steps and official documentation requirements must be confirmed with the company before finalizing the domain model.

### 4.3 Rental services, scheduling and availability

| ID | Requirement |
|---|---|
| FR-11 | Support hourly, daily, weekly, monthly and long-duration rental services, including years only where permitted. Enable each service and duration according to verified company licensing and policy. |
| FR-12 | Allow customers to select an eligible worker, choose a service period and select permitted handover and return appointments. Show applicable approved price and terms before commitment. During rental-request review, customers may record cash-at-office or electronic as a preferred payment method; this preference is not a payment, charge authorization or booking commitment. |
| FR-13 | Authorized staff can configure working days, handover/return time windows, exceptions, and operational slot capacity where needed. The backend validates appointments and capacity, not merely the UI. |
| FR-14 | Check worker eligibility, operational availability, service restrictions, existing allocations and applicable scheduling constraints before accepting a booking or changing its period. |
| FR-15 | Create a request and expose its reference and progress, including its requested period, worker preference and saved payment-method preference where applicable. A submitted request is not automatically a confirmed reservation or an active service. Confirmation follows the approved allocation, contract and payment workflow. |
| FR-16 | Prevent incompatible confirmed allocations for the same worker, including simultaneous requests from customer web, staff and API channels. A future mobile client must use the same backend guarantee. No privileged or alternate API path may bypass it. |
| FR-17 | Keep planned service dates, planned handover/return appointments, request creation time and actual handover/return timestamps distinct. |
| FR-18 | Provide authorized staff with a scheduling view showing allocations, service periods, handovers, expected returns, overdue returns and operational unavailability. |
| FR-19 | Support authorized extension, rescheduling, cancellation and replacement requests according to approved policies. Revalidate eligibility, conflicts, financial and contractual requirements before committing changes. |
| FR-20 | When an expected return time passes without verified return, retain the actual allocation and raise an overdue-return condition. Do not mark the worker available or automatically close the service. |
| FR-21 | Previously assigned workers require verified physical return and operational clearance before reassignment. Every worker, including one never assigned, must pass service eligibility, operational readiness, availability for the requested service and period, and conflict checks. Returning a worker does not itself establish readiness. |

**Future availability — approved initial-release rule:** block every new firm reservation that depends on an unverified physical return, whether or not the expected return time has passed. A request may remain unconfirmed, but it must not reserve the worker as a firm commitment. Preserve confirmed future reservations made earlier if the preceding assignment becomes overdue; flag the operational risk and block conflicting physical handover. Temporary holds and detailed exception/resolution procedures remain open under OPEN-05.

### 4.4 Physical handover and return verification

| ID | Requirement |
|---|---|
| FR-22 | Authorized staff record actual handover, linking the request, worker, customer, applicable contract, responsible employee, actual timestamp and verification result. For the approved delivery-receipt step, issue a separate six-digit code to the customer; the customer presents it to the employee, and a matching code confirms the recorded handover receipt. Bind the code to that customer and handover attempt; never reuse the return-verification code. The delivery code expires after 10 minutes, allows at most 5 failed attempts, requires a 60-second wait before reissue, and allows at most 3 reissues. Activate service only after approved prerequisites and actual handover are satisfied. Delivery channel, authorized representatives and any physical evidence beyond a matching receipt code remain open. |
| FR-23 | An eligible customer can select “Confirm Worker Return” on the current web order detail. This records a return claim/request and creates a staff task, without releasing the allocation. A future mobile client may use the same API after separate approval. |
| FR-24 | Separately support a six-digit, single-use, short-lived return verification code, bound to the correct customer, request and return attempt. Limit failed attempts and prevent disclosure through logs or unauthorized access. The delivery-receipt code under FR-22 is not a return code and cannot establish physical return or readiness. |
| FR-25 | Preferred flow: the authenticated customer presents the code to an authorized employee after physically returning the worker. The employee verifies the worker and request and explicitly confirms actual receipt. The code alone never confirms receipt. |
| FR-26 | Staff may reject the claim with a recorded reason, or retain it for review when verification is incomplete. Keep the allocation blocked until a valid return is established. Permit controlled retry/reissue without erasing previous attempts. |
| FR-27 | Successful verification records a return receipt with the relevant identifiers, employee, actual time, verification outcome and permitted notes/evidence. Apply the return transition and its related effects consistently and once only, including retries or simultaneous confirmations. |
| FR-28 | Retain movement history, return attempts, confirmations, rejections, overdue conditions and dispute records for authorized review, subject to retention rules. Notify relevant staff and customers of actionable updates. |
| FR-29 | Support disputes and worker/customer safety complaints without treating a rejected claim or OTP as conclusive legal evidence. A disputed record may be corrected only through an authorized, auditable process. |

**Operational rule:** The employee confirms physical receipt; the customer does not release the worker by pressing a button. For the approved delivery-receipt code, use six digits, a 10-minute expiry, at most 5 failed attempts, a 60-second cooldown before reissue and at most 3 reissues. A matching code confirms receipt for that customer and handover attempt only; it cannot replace staff verification or establish physical return, readiness, contract or payment. Return-code policy remains open under OPEN-05.

### 4.5 Contracts and documents

| ID | Requirement |
|---|---|
| FR-30 | Create or record applicable electronic contracts and associated official references using the verified contractual process for each service. Do not substitute an internal agreement for mandatory external documentation. |
| FR-31 | Authorized contracts contain the required company, customer and worker/candidate identifiers, contacts, service, agreed period, planned appointments, amounts, terms and approval evidence, limited to necessary lawful data. |
| FR-32 | Preserve a fixed snapshot of approved contract terms and identifying data. Subsequent edits to customer/worker profiles, services or prices must not silently alter an approved agreement. |
| FR-33 | Changes to an approved agreement require an authorized amendment or version linked to the original. Preserve relevant approval, issuance and change history. |
| FR-34 | Customers and authorized employees can view/download their permitted contracts, receipts and handover/return records after service completion or dispute, for the applicable retention period. |
| FR-35 | Maintain protected document attachments, access controls and relevant expiry information. No private document is exposed through a permanent public link. |

A signed or approved contract is not proof of actual handover or actual return. Contract validity and evidence requirements remain subject to verification before production.

### 4.6 Payments and operational finance

| ID | Requirement |
|---|---|
| FR-36 | Display the agreed pricing, applicable charges and total before payment. Preserve the commercial values relevant to historical requests and contracts. |
| FR-37 | Enable direct electronic payment only for approved services and permitted collection routes. Support mada, Apple Pay, Visa and Mastercard subject to provider capabilities and commercial approval. |
| FR-38 | Record pending, successful, failed, cancelled and refunded payment outcomes and relevant provider references, independently of request and service status. |
| FR-39 | Verify payment results server-side via the provider's trusted mechanism. A customer redirect or success screen alone cannot mark a payment as settled. |
| FR-40 | Repeated notifications or processing attempts must not create duplicate charges, financial entries or confirmation effects. Validate the related request, amount, currency and provider reference before applying results. |
| FR-41 | Authorized finance staff can review amounts due, payment history, refunds, recorded operational expenses and settlement references; refunds follow approved policies and permission checks. |
| FR-42 | Record verified references for payments completed through required official channels without collecting the same amount again. Customer funds go to the company's merchant account, not the developer's. |
| FR-43 | Report revenues, outstanding amounts, recorded expenses and refunds from actual financial data. Label estimated profit clearly and define its basis; do not imply audited net profit or a full accounting system. |

### 4.7 Workforce and employee operations

| ID | Requirement |
|---|---|
| FR-44 | Authorized staff can maintain workforce profiles, professional attributes, applicable identification/residency information, expiry dates, documents and internal notes. |
| FR-45 | Show each worker's actual allocation, operational availability, relevant restrictions, expected/actual movements and authorized history. Do not infer availability solely from the latest booking end date. |
| FR-46 | Support operational readiness review following return and manage legitimate availability restrictions under approved policy. Manual edits must not release a worker in active or unverified custody. |
| FR-47 | Provide an operations center listing requests requiring review, upcoming handovers/returns, overdue returns, pending verification tasks, expiring contracts/residency documents and unresolved support items relevant to the employee. |
| FR-48 | Authorized staff can review customer records, related requests, contracts and service history within their permissions. |
| FR-49 | The company owner/manager alone can create, deactivate and manage employee accounts, assign/revoke granular operational permissions and review relevant audit history. Employee permissions cannot grant owner or employee-administration authority. Optional UI presets may group currently assignable permissions for faster selection; they are not backend roles or authority. A preset for a module without implemented, assignable permissions must remain unavailable. |
| FR-50 | Provide separate owner/manager and employee navigation and experiences. Employees cannot view or invoke owner-only routes or APIs; revoking access prevents subsequent protected actions; historical records retain the identity of the employee responsible for prior actions. |

### 4.8 Excel workforce import

| ID | Requirement |
|---|---|
| FR-51 | Authorized staff can upload a supported Excel workforce file, subject to file security, format and size controls. |
| FR-52 | Map source columns to approved fields; validate required values, types, dates, identifiers, duplicates and conflicts with existing records. Preserve identifiers as strings where applicable. |
| FR-53 | Present a preview with valid, invalid and duplicate/conflicting rows before committing changes. Provide actionable row-level error information. |
| FR-54 | Require explicit approval to import using an approved create/update and partial-success policy. Never silently overwrite existing records or bypass allocation, availability or readiness invariants. |
| FR-55 | Record import actor, time, outcome and counts; restrict uploaded files and error reports to authorized staff and apply the agreed retention policy. |

The actual spreadsheet format, column mapping, unique identifiers and duplicate/update policy remain open until a representative file is examined. Import must not be treated as a substitute for operational reconciliation when migrating existing active rentals.

### 4.9 Support, notifications and executive reporting

| ID | Requirement |
|---|---|
| FR-56 | Customers can submit support inquiries or complaints and exchange messages with authorized staff, associated with their request when relevant. |
| FR-57 | Authorized staff can create internal employee-to-employee tickets, assign a colleague, exchange replies and track status. Internal tickets are separate from customer support cases and do not grant access to linked customer, worker, contract or finance records. Only the requester, current assignee and company owner can read a ticket; reassignment and attachment-content removal are owner-only. External notifications are not part of this approved slice. |
| FR-58 | Provide relevant in-system notifications for request updates, verification tasks, upcoming or overdue service events and expiring documents. Email/SMS providers remain subject to approval; mobile push is future scope and notification channels/providers remain open under OPEN-10. |
| FR-59 | The executive dashboard displays actual operational and financial indicators, including request volumes, active contracts, workforce availability/occupancy, overdue operations, recorded revenue/expenses, amounts due, document expiries and support workload. |
| FR-60 | Reports support appropriate date ranges and authorized access. Define metric calculations, denominators, date basis and data limitations; no fabricated dashboard figures in production. |

### 4.10 CMS, branding and promotional content

| ID | Requirement |
|---|---|
| FR-61 | The company owner/manager can change the displayed company name, approved identity mark and allowlisted brand colors without code changes or redeployment. Public-website colors and owner/employee portal colors are separate persisted palettes with independent previews and save actions. Website colors apply to the public site; portal colors apply to the owner and employee header, sidebar, pages, sections, cards and buttons. Employees are read-only for both palettes. Broader website/logo/layout CMS controls remain governed by the full CMS scope. |
| FR-62 | Manage editable public page sections, headings, descriptions, images, contact information, footer links and content within the supported design system. |
| FR-63 | Create, edit, reorder, activate, deactivate and retire service offerings and categories within supported operational types. Configure visibility on homepage, search and filters. |
| FR-64 | Retiring a previously used service hides it from new requests as appropriate without destroying historical references, contracts or agreed prices. Creating a CMS category does not create new executable business logic. |
| FR-65 | Manage the main homepage hero independently: heading, description, image/background, call-to-action text and link. |
| FR-66 | Provide a promotional carousel immediately below the homepage hero. Support multiple text-only, image-only and combined text/image advertisements, with RTL navigation and responsive presentation. |
| FR-67 | Authorized content staff can create, edit, preview, publish, reorder, deactivate and remove website advertisements. Store applicable content, image, link, CTA, website display channel, activation state and start/end times. Mobile/both-channel publishing is future scope and requires separate approval. |
| FR-68 | Show only published, enabled advertisements inside their scheduled display period on the current website. Expired or future advertisements must not appear, including when cached content is involved. Any future mobile display requires separate scope approval. |
| FR-69 | Support automatic carousel rotation and manual navigation, with appropriate motion controls. Validate publication dates, uploaded media and destination links; prevent arbitrary script injection and unsafe content. |
| FR-70 | Apply appropriate published changes to the current website without modifying core business code. Keep content/API contracts reusable for a future approved mobile client. Record authorized content changes and preserve a consistent design; arbitrary page-building and executable customization are out of scope. |
| FR-71 | Give each employee a data-derived home dashboard with counts, recent request activity and direct work links only for modules whose view permission is granted. Do not expose owner account, branding, audit or financial controls through staff metrics; recent activity must omit customer contact details and notes. |
| FR-72 | Provide an owner/staff internal coordination page for Musaned, Qiwa and Mudad. Keep each system explicitly manual-only and access-unverified until official access, specifications and approvals are documented. Allow only the owner or employees separately granted view/add activity permissions to inspect or append fixed-category technical-access follow-up events. Do not store government-provider credentials, free-text notes, government/customer/worker/contract/payroll references in this register, or execute external requests or official business processes. Payment sandbox credentials, if configured, belong to the separate owner-only FR-76 store. |

| FR-76 | Allow only the active owner to save a provider label and bounded sandbox credential values encrypted at rest. Never return credential values, expose them to employees/customers, log them, or make provider/network/webhook calls. Fix the mode to sandbox and report that no charge or payment state can be created. Fail closed when the dedicated server encryption key is missing or invalid. |

The reference visual identity is off-white

## 5. Critical user journeys and state separation

### 5.1 Customer rental

Browse → select service/worker → sign in → select period and available appointments → review price/terms → submit request → complete applicable approvals, allocation, contract and payment → scheduled handover → verified actual handover → active service → return request → verified actual return → operational readiness review → closure and historical access.

The relative order of approval, allocation, contracting and payment is conditional on the approved service policy. UI wording may simplify the journey, but must not misrepresent the underlying facts.

### 5.2 Return exception

Expected return passes → overdue flag and staff task → worker remains unavailable → customer submits return claim → staff verifies or rejects with reason → retry/dispute as appropriate → verified physical return → readiness review → eligibility for future allocation.

No timer, customer action or payment event independently releases the worker. An unresolved dispute does not itself establish whether physical return occurred.

### 5.3 Recruitment

Browse recruitment service/candidates → authenticate → submit request → staff review and approved recruitment milestones → official procedures and applicable payment → verified arrival/handover → completion or authorized exception. Do not reuse rental scheduling semantics for recruitment cases.

### 5.4 State concepts

| Concept | Independent fact represented |
|---|---|
| Request | Customer demand and administrative processing. |
| Booking / allocation | Planned reservation and actual assignment; exact lifecycle to be modeled next. |
| Contract | Contractual terms, approval, validity and amendments. |
| Payment | Financial transaction and outstanding amount. |
| Handover | Verified physical transfer to customer. |
| Return | Customer claim, verification attempt and verified physical receipt. |
| Workforce availability | Whether the worker is eligible for the requested time and service under all applicable constraints. |

The labels above are conceptual, not final database enums. A worker can remain with a customer after contractual expiry. A returned worker can remain unavailable due to readiness checks. A paid request may still await an approved contract or handover. No universal status field may replace these independent facts.

### 5.5 Mandatory invariants inherited from the overview

| ID | Required behavior |
|---|---|
| INV-01 | Maintain separate request, booking/allocation, contract, payment, handover, return and availability concepts. |
| INV-02 | Planned expiry is not proof of physical return or operational release. |
| INV-03 | Unverified overdue returns remain operationally blocked and visible for follow-up. |
| INV-04 | Prevent incompatible confirmed allocations even under concurrency. |
| INV-05 | Return claims, rejections and codes alone cannot release an assignment. |
| INV-06 | Reavailability requires actual return, readiness and applicable conflict/eligibility checks. |
| INV-07 | Extensions and rescheduling must be validated and authorized; do not silently change commitments. |
| INV-08 | Protect historical contractual and operational evidence; corrections require auditability. |
| INV-09 | No alternate interface, manual update or import may bypass these rules. |

These rules must be traced into the domain model, persistence and transaction design, API behavior, and automated acceptance tests. They cannot be relaxed by UI preferences or administrator permissions.

## 6. Non-functional requirements

| ID | Requirement and verification expectation |
|---|---|
| NFR-01 Security | Authenticate protected requests, enforce least privilege and record-level access, protect administrative accounts with additional authentication controls as appropriate, and test unauthorized access and privilege escalation. |
| NFR-02 Privacy | Minimize personal data, protect identity/residency and contractual information in transit and at rest according to risk, restrict document access, and define lawful retention/deletion. Do not expose sensitive data in public listings, logs or exports. |
| NFR-03 Integrity | Enforce operational invariants across all write paths. Verify concurrent requests, duplicate events and partial failures; no conflicting allocations or partially applied critical transitions. |
| NFR-04 Performance | Use efficient queries and paginated large lists. Establish representative load, p95 latency and error-rate targets before release; measure them in an agreed environment. No unverified numerical performance promise. |
| NFR-05 Reliability | Handle network interruptions, external-service failures, retries and stale UI state without duplicating effects or corrupting records. Provide meaningful failure and recovery behavior. |
| NFR-06 Auditability | Record accountable actors, timestamps, references, outcomes and relevant changes for sensitive operations. Protect audit integrity and exclude secrets and unnecessary personal data. |
| NFR-07 Usability | Provide Arabic-first RTL, responsive customer and admin experiences, clear loading/empty/error states, accessible controls and consistent navigation; support clear planned versus actual event labels. |
| NFR-08 Maintainability | Preserve clear module responsibilities and shared authoritative business rules. Prefer simple framework-supported solutions; test critical paths and keep the seven documents consistent with approved decisions. |
| NFR-09 Deployability | Support independent company repositories, configuration, database, storage and credentials; no runtime dependency on the developer or another customer. Separate development, staging and production. |
| NFR-10 Recoverability | Establish company-approved backup, restore and rollback procedures; test restoration and agree recovery time/data-loss targets before production. |
| NFR-11 Observability | Provide actionable logs, error monitoring and operational health visibility without exposing credentials or unnecessary personal data. |
| NFR-12 Compliance | Verify applicable Saudi privacy, recruitment, contracting, payment and hosting/data-transfer requirements before processing real data or enabling affected services. Protect worker rights and safety; do not automate punitive decisions without an approved lawful process. |

The proposed architecture remains Modular Monolith with practical Strategic DDD, Next.js/TypeScript, Django/DRF and PostgreSQL for the current web-only base contract, plus GitHub, Vercel and Render subject to feasibility review. React Native/Expo are possible future options only and are not approved for current setup. Technical and hosting choices remain subject to documented feasibility and compliance review. This PRD introduces no new infrastructure commitments.

## 7. Acceptance criteria (minimum critical scenarios)

These are testable product-level scenarios, not claims that tests have been executed. The implementation plan will assign the complete tests to release gates.

| ID | Given / When | Required outcome | Traceability |
|---|---|---|---|
| AC-01 | An unauthenticated visitor browses and attempts a booking. | Browsing succeeds; booking requires authentication and preserves selection where feasible. | FR-01–06 |
| AC-02 | A public listing is requested or a customer attempts to access another customer's contract. | Restricted identifiers and documents are not exposed; unauthorized access is denied. | FR-03, FR-34–35, NFR-01–02 |
| AC-03 | Two customers or staff simultaneously attempt conflicting confirmed allocations for one worker. | At most one incompatible allocation is committed; the other receives an appropriate conflict result. | FR-14–16, INV-04 |
| AC-04 | A booking uses a closed slot, invalid period or exhausted appointment capacity. | The backend rejects it without creating a confirmed commitment. | FR-11–14 |
| AC-05 | A service reaches its planned end with no verified return. | Actual allocation remains active/unreleased, overdue return appears for follow-up, and incompatible new booking is blocked across all channels. | FR-20–21, INV-02–03 |
| AC-06 | A customer requests return while the worker has not physically returned; staff rejects it. | Claim and rejection are recorded; no return receipt or availability release occurs. | FR-23, FR-26, INV-05 |
| AC-07 | An incorrect, expired, reused or unrelated return code is submitted. | Verification fails safely; attempts are bounded and no return or release occurs. | FR-24–27 |
| AC-08 | Actual receipt is verified by authorized staff with the correct code; confirmation is retried. | Exactly one effective return record/transition is committed; readiness checks still control availability. | FR-25–28, INV-05–06 |
| AC-09 | A returned worker has an outstanding readiness restriction. | The worker remains unavailable until approved clearance and conflict checks pass. | FR-21, FR-46, INV-06 |
| AC-10 | A staff member attempts to release an active worker through manual editing or Excel import. | The action cannot bypass the authoritative availability rules. | FR-46, FR-54, INV-09 |
| AC-11 | An extension conflicts with another commitment. | The change is rejected or held for authorized resolution; existing terms are not silently changed. | FR-19, INV-07 |
| AC-12 | Customer information, service price or worker details are changed after contract approval. | Historical approved contract remains unchanged; authorized amendment is separately recorded. | FR-32–34, INV-08 |
| AC-13 | Payment redirects to success without trusted confirmation, or the same successful event is repeated. | No premature confirmation; one effective verified financial result only. | FR-38–40 |
| AC-14 | An employee without return/refund/content permissions attempts the action directly. | Backend denies it; no protected state change occurs. | FR-49–50, NFR-01 |
| AC-15 | An uploaded Excel file contains duplicates, malformed dates and missing fields. | Preview and row-level results are presented; no silent overwrite or invalid operational state is created. | FR-51–55 |
| AC-16 | An authorized admin changes branding, footer content and service filter visibility. | Published website content updates as appropriate without a code deployment. Native app rendering is deferred. | FR-61–64, FR-70 |
| AC-17 | A used service is retired. | New discovery/booking is restricted; historical records remain intact. | FR-64, INV-08 |
| AC-18 | Multiple ads have different schedules, channels and enablement states. | Only eligible ads appear, in configured order; future/expired/disabled ads are excluded and RTL carousel controls work. | FR-65–69 |
| AC-19 | An executive views profit when expenses are incomplete. | Report identifies the calculation basis and does not present an unsupported exact net profit. | FR-43, FR-59–60 |
| AC-20 | A service requires an unverified official contracting/payment path. | Affected production actions are disabled until the necessary approval and workflow are confirmed. | FR-30, FR-37, FR-42, NFR-12 |
| AC-21 | A clean deployment is prepared for another company. | Independent services and credentials operate without prior customer data, secrets or developer-account dependency. | NFR-09 |
| AC-22 | A new confirmed commitment would depend on an actual worker assignment whose physical return is unverified, whether or not its expected return time has passed. | Reject the firm commitment across customer web, staff and API paths. Re-evaluate under the worker/capacity lock at commit time. A request may remain unconfirmed; it must not reserve the worker as a firm commitment. | FR-14–16, INV-01–04, OPEN-05 approved initial policy |
| AC-23 | An earlier actual assignment becomes overdue while a future reservation was already confirmed. | Preserve the confirmed reservation, flag it as an operational risk, and block conflicting physical handover until the earlier return is verified and readiness passes. Do not silently cancel, rewrite or substitute. | FR-19–21, INV-02–03, INV-06–08 |
| AC-24 | A client requests worker availability. | Require an offering/service and an explicit valid start/end interval with offset-aware timestamps. Return only a period- and service-scoped advisory result; reject missing/invalid inputs and re-check authoritative state at commitment. | FR-11–16, INV-04, NFR-04 |
| AC-25 | An employee opens a manager route or calls an owner-only account/branding API directly. | The employee is redirected to their staff workspace or receives a server-side denial; no owner data or mutation is exposed. The owner can still manage employee accounts and permissions. | FR-49–50, NFR-01 |
| AC-26 | The owner changes the public-site palette and the staff/owner portal palette independently. | Each allowlisted palette persists and renders only on its intended surface; changing one does not change the other; malformed values, unknown tokens and arbitrary CSS are rejected; staff cannot write either palette. | FR-61, NFR-01, NFR-07 |
| AC-27 | A manager or employee uses the dashboard shell on desktop and mobile. | The persistent header shows the Riyadh-local day/date/time and authenticated account; search reveals only pages available to that role; the sidebar remains usable at supported viewport widths. | FR-50, NFR-07 |
| AC-28 | The owner creates or edits an employee using a preset and then reviews the team page. | Presets are built only from server-returned assignable permissions; employee-facing descriptions are Arabic and omit technical permission codes; manual edits are identified as custom; the finance preset is disabled unless real finance permissions exist; account, permission and status changes appear in an owner-only audit feed. | FR-49–50, NFR-01, NFR-07 |
| AC-29 | A customer opens any connected public page on desktop or mobile. | The shared public header and footer render with working in-scope navigation; the selected website palette controls the public shell and shared page colors without changing the staff portal palette. | FR-50, FR-61–62, NFR-07 |
| AC-30 | Employees open the staff home and directly request sections and dashboard data. | Counts and recent activity match only modules with granted view permissions; restricted modules return null/are omitted; customer PII and notes are absent; owner, customer and anonymous accounts are denied the staff dashboard; direct navigation to an unpermitted staff section returns to the staff home. | FR-49, FR-60, FR-71, NFR-01, NFR-07 |
| AC-31 | A staff member creates an internal ticket, then an unrelated employee, customer or anonymous visitor requests its detail or attachment. | The requester and current assignee can read and reply; an unrelated employee receives not-found for the ticket/file; customer and anonymous sessions are denied. The owner can review all tickets, but only the owner can reassign or remove stored attachment contents. Replies from the requester reopen a resolved ticket; only a current assignee or owner can perform staff status transitions. | FR-49, FR-57, NFR-01–02 |
| AC-32 | Staff retries a create/reply with the same idempotency key or submits concurrent status changes from the same expected state. | Same key and same payload returns the original ticket/message without duplication; same key with a different payload conflicts. Under PostgreSQL row locking, only one concurrent status transition from an expected state succeeds and the other gets a stale-state conflict. Demo uploads accept only signature-checked PDF/PNG/JPEG up to 5 MiB; bytes are omitted from JSON, downloads are participant-only and no-store, and owner removal clears the stored bytes. | FR-57, NFR-01–04, OPEN-07 approved demo boundary |
| AC-33 | Owner, delegated employee, employee without permission, customer and anonymous user request the integration-management page/API; employees receive view and add permissions separately. | Owner can view and append. A delegated employee can view only with `integrations.view_integrationactivity`; append also requires `integrations.add_integrationactivity`, and the owner permission screen refuses add without view. Other roles and unassigned staff are denied server-side. Every provider stays labelled manual-only/access-unverified; responses disclose no credentials or external business references. | FR-49, FR-72, NFR-01–02 |
| AC-34 | Authorized user submits an integration follow-up with a missing/malformed idempotency key, unknown provider/action, extra secret/reference/free-text field, same-key retry, changed-payload retry, or concurrent identical requests. | Invalid/extra inputs are rejected; the same key and payload produces one append-only event and a retry returns that event; changed payload conflicts. No update/delete endpoint exists. PostgreSQL race acceptance confirms exactly one event under concurrent identical requests; SQLite is not evidence for this race. No provider call occurs and no event changes the provider's manual/unverified state. | FR-72, NFR-01–04, OPEN-04 |

## 8. Scope exclusions and unresolved decisions

### Excluded or deferred

- Multi-tenant SaaS, centralized company administration and developer subscription billing.
- An employee mobile app, unrestricted page builder, arbitrary business-rule editing through CMS.
- Full general-ledger accounting, advanced dispatch/fleet management or other unapproved expansions.
- Government integrations without verified official access, permissions and requirements. Authorized manual references may be supported where lawful, but cannot bypass mandatory official procedures.

### Decisions requiring confirmation

| ID | Decision | Required before |
|---|---|---|
| OPEN-01 | Handover and return method: company location/pickup, delivery or both; number and operation of any locations remain unconfirmed. The customer-presented six-digit delivery-receipt code and employee match are approved, but delivery channel, authorized representatives and any required physical evidence beyond the matching receipt code remain to be confirmed. | Final affected operational workflow and acceptance tests. |
| OPEN-02 | Permitted service types/durations, pricing units, minimum/maximum duration, rest/readiness rules, cancellations, replacements and extensions. | Final booking and pricing rules. |
| OPEN-03 | Recruitment milestones, candidate processing and documentation. | Final recruitment model. |
| OPEN-04 | Official contractual, work notification, identity and payment procedures; permitted electronic approval mechanism; provider access. | Activation of affected contracting/payment services. |
| OPEN-05 | **Approved initial-release rule:** no new firm commitment may depend on an unverified physical return. Preserve previously confirmed future reservations affected by overdue returns, flag operational risk and prevent conflicting delivery. The delivery-receipt code policy is approved: 10-minute expiry, 5 failed attempts, 60-second cooldown before reissue, and at most 3 reissues. Still open: return-code lifetime/attempt/reissue policy, temporary holds, detailed capacity scope and authorized resolution procedures. |
| OPEN-06 | Actual Excel sample, identifiers, mapping, duplicates, update and partial-import rules; migration of outstanding assignments. | Production import. |
| OPEN-07 | **Approved for the current web foundation:** customers authenticate by email/password; the owner creates staff accounts and grants specific permissions. Still open: MFA, email verification and recovery provider, additional staff-authentication controls, required private fields, access/audit retention, deletion/legal holds and production data handling. | Final access/privacy design and real-data processing. |
| OPEN-08 | Financial definitions, applicable taxes, invoicing, refunds and settlement requirements. | Final pricing and financial workflows. |
| OPEN-09 | Expected volumes, response-time and reliability targets, recovery objectives, compliant hosting location and operating responsibility. | Production acceptance. |
| OPEN-10 | **Release sequence resolved:** current base contract is web-only; customer mobile is a future extension requiring separate explicit approval. **Still open:** notification channels/providers and mobile push decisions. | Notification integrations; any later mobile scope change. |

Open items must not be invented by an AI agent. They may be represented as explicit assumptions for design discussion only, with conservative behavior for unresolved safety or compliance conditions. The relevant owner must approve decisions before implementation or activation where they affect correctness.

## 9. Review gate and next step

Before marking this document approved:

- Check that the required functions match the company's actual workflows and the agreed scope, with no unapproved additions.
- Confirm that all nine inherited invariants remain intact and that planned times, actual events and financial/contractual states are not conflated.
- Confirm user journeys, authorization boundaries, return verification behavior, Excel import safeguards and CMS self-management.
- Assign responsibility for resolving open decisions; agree which must be closed before each implementation stage.
- Keep acceptance criteria traceable to requirements and carry them forward into the test plan.

`design-references/` contains visual references only. It does not define required screens, fields, prices, policies, metrics or operational workflows; this PRD and other approved project decisions remain the functional source of truth.

**Approved dashboard and website content slice (2026-12-29):** FR-49, FR-50, FR-61 and FR-71 are clarified, and AC-25–30 cover portal separation, branding, public shell and permission-scoped staff metrics. The authorized content subset adds website advertisements and a read-only promotional carousel under FR-66–70. This does not complete the full employee operations portal or CMS; upload, preview/review workflow and mobile publishing remain outside the current slice. See document 06 and `IMPLEMENTATION-STATUS.md` for evidence and phase gates.

**Approved internal staff-ticket slice (2026-12-29):** FR-57 and AC-31–32 define a staff-only requester/assignee conversation with owner oversight, idempotent writes, optimistic status checks and a deliberately limited synthetic-demo attachment mode. This does not implement customer support, contract/document management, external notifications or production file handling. OPEN-07 still governs production fields, retention, deletion/legal holds and access-log policy.

**Approved manual integration-follow-up slice (2026-12-30):** FR-72 and AC-33–34 authorize an internal, permission-scoped and append-only coordination register for Musaned, Qiwa and Mudad. The register cannot connect to those providers or establish an official fact. OPEN-04 remains the gate for any direct or automated official process.

**Next:** continue the owner-authorized backend foundation in `backend/`, recording evidence in `IMPLEMENTATION-STATUS.md`. The approved dashboard slice is implemented; Phase 01 and full Phase 08/09 gates remain unpassed. This PRD remains the functional source of truth; only explicitly approved decisions are binding, and unresolved business/regulatory requirements remain gated.


## Approved requirements addition: system controls and customer account entry (2026-12-30)

| ID | Requirement |
|---|---|
| FR-73 | Provide an owner/staff-authorized Systems page with only directly observed API and database readiness signals, current maintenance mode, expected return estimate, and an auditable recent-change list. Do not imply uptime or unmeasured component health. |
| FR-74 | Support maintenance modes `off`, `customers_only`, and `full`. Customer-only mode blocks customer and anonymous business surfaces while permitting authenticated staff operations. Full mode blocks all business surfaces and APIs except minimal health/status, authentication bootstrap/logout, and the exact owner recovery path. Maintenance is enforced at the backend boundary; unavailable or invalid authoritative state fails closed. ETA expiry never ends maintenance. The owner may delegate separate view and change permissions to active staff accounts only; full-mode recovery remains owner-only. |
| FR-75 | Provide a responsive, accessible Arabic customer registration and sign-in experience using the approved email/password backend flow, safe same-site return paths and role-based destinations. Do not imply that email verification, MFA or password recovery is available while OPEN-07 is unresolved. |
| NFR-13 | Measure route-entry and selected-route JavaScript transfer, client readiness and navigation under a repeatable synthetic scenario. Compare like-for-like builds and devices. Do not promise a numerical speedup until workload and targets are approved under OPEN-09. |
| NFR-14 | Do not reveal whether an account exists through customer authentication error copy. |

| AC ID | Scenario | Acceptance |
|---|---|---|
| AC-35 | Exercise public status, owner overview and maintenance updates as owner, delegated active-staff viewer, delegated active-staff manager, other employee, customer and anonymous caller, including direct API requests, invalid state and stale revisions. | Only the owner or active staff with view permission can read overview; only the owner or active staff with both view and change permission can change modes while the platform is open or customer-only; non-staff users remain denied even if a permission is assigned; customer-only blocks customer/anonymous business requests and keeps staff operations available; full mode blocks all non-recovery work and leaves recovery to the owner; stale writes return conflict without overwriting; unavailable or invalid state fails closed; an expired ETA does not reopen service. |
| AC-36 | Use registration and sign-in at desktop and narrow mobile widths, including safe return targets, invalid credentials and maintenance modes. | Forms remain usable without horizontal overflow; registration/sign-in use the real backend API and preserve valid local customer return paths; the server-returned role determines the destination; authentication copy does not disclose whether an email is registered; customer views show the maintenance surface during customer-only/full modes; authenticated staff retain customer-only portal access; full-mode owner sign-in returns to `/manager/systems`; no new authentication provider or recovery claim is presented. |
| AC-37 | An employee records a customer delivery using the approved handover receipt code. | Bind a six-digit code to the correct customer and handover attempt; expire it after 10 minutes; reject after 5 failed attempts; enforce a 60-second cooldown before reissue and no more than 3 reissues. Concurrent verification/reissue is serialized, a matching authorized employee submission creates one effective receipt, and wrong/mismatched/expired/reused/exhausted codes create no receipt or service activation. Retry cannot duplicate the receipt. Delivery-code success does not create a contract or payment and cannot establish return or readiness. PostgreSQL concurrency evidence is required before activation. |

| AC-38 | The owner, employee, customer or anonymous user reads or changes payment sandbox credentials; encryption is unavailable; requests retry or race; values are replaced or cleared. | Only the active owner is authorized. A dedicated server key is required; encrypted values are not returned or logged; database storage does not contain supplied plaintext; the API is no-store; save/replace/clear create secret-free audit events. Concurrent owner updates leave one internally consistent encrypted configuration and audit every accepted operation. The fixed mode has no provider I/O, webhook, charge or live setting. SQLite is not evidence for PostgreSQL locking. | FR-76, NFR-01–04, OPEN-04/07/08 |

These accepted additions clarify the delivery-code policy and add an owner-only sandbox credential store. They do not resolve payment-provider authorization, prices, official procedures, real-data policies or OPEN-04/07/08; no provider or business transaction is performed.


## Approved customer worker-period and workforce review slice (2027-01-01)

| ID | Requirement |
|---|---|
| FR-77 | An authorized workforce employee can maintain each worker's linked service offerings and configured rental-period allowlist. Public worker profiles expose only published linked rental services and valid configured units. The customer booking view must show only those units; no configured unit means a worker cannot be selected for a rental request. |
| FR-78 | A signed-in customer can submit a worker-specific rental request with its linked published rental service, one configured period unit, and a future start/end interval. The system uses the customer's saved contact profile and does not ask for duplicate contact entry. Staff can inspect customer-requested intervals but must label them as unconfirmed requests, never as assignments, reservations, or operational availability. |
| FR-79 | Customer review may display a clearly labeled, unapproved demonstration estimate when one is configured for the selected worker, linked rental service and period unit. Commercial pricing remains pending until approved. Cash-at-office and electronic remain payment-method preferences. Submitting the request creates no approved price, payment, charge, booking commitment, contract, allocation or handover fact. |
| FR-80 | An authorized employee can configure an editable demonstration rate for each linked rental service and enabled worker period unit. The UI and public API label it unapproved; validation rejects rates for unlinked services, disabled units, nonpositive values, excessive precision or out-of-range values. The value is presentation data only and cannot be used as a payment, contract or approved-price fact. |
| FR-81 | From a registered customer's staff record, an authorized employee can create a nonbinding rental request by selecting a published rental service, future interval, enabled period unit and a worker returned by the scoped advisory search. The server revalidates customer access, service, worker link and enabled unit. Availability results remain advisory and do not establish readiness, commitment or allocation. |
| FR-82 | The signed-in customer account dashboard provides persistent in-page navigation to the account overview, saved requests, worker directory, service catalogue and account details, with responsive accessible controls. |

| AC ID | Scenario | Acceptance |
|---|---|---|
| AC-39 | Configure different rental-period allowlists for synthetic worker profiles; browse profiles, choose services and send worker-specific requests. | Public API and UI expose only valid configured units and published linked rental services. A worker with no configured unit cannot be selected. Missing, invalid, unconfigured or mismatched units and unlinked services are rejected server-side. A valid request stores the selected worker, service, period unit and interval as a nonbinding request. |
| AC-40 | Complete the worker detail-to-request review flow at desktop and mobile sizes as a signed-in customer; inspect it as authorized workforce staff. | Profile details show only published information, linked services and configured periods. The “choose period” action reaches the worker-specific request page. The request page shows account-saved contact data without duplicate entry, validates a future increasing interval, and provides a review dialog with an unapproved demo estimate when configured and cash/electronic preference choices. Successful submission opens the customer's saved request. Staff can review the requested interval and period unit, clearly marked unconfirmed. No payment, assignment, guaranteed availability, handover or return is inferred. |
| AC-41 | Create and edit worker demo rates; expose them through the public profile and request review; submit invalid service/unit/amount combinations. | Only positive values within the documented precision/range and linked rental service/enabled-unit pairs are saved. Updates persist and render the selected service's estimate with an explicit unapproved label. Malformed legacy values are omitted from public output. No estimate is copied into a payment, contract or approved-price fact. |
| AC-42 | A permitted staff member creates a rental request for a selected existing customer, searching workers for a chosen published service, future interval and period unit; a different worker or period is attempted before submission. | The results are scoped to service and enabled period, are explicitly advisory, and update when any search input changes. The selected profile is rechecked before request creation. Server-side object/service/unit validation rejects stale or mismatched selections. A successful create persists only customer, worker preference, service, interval, period and payment preference. |
| AC-43 | Use the customer dashboard navigation at desktop and 390 px mobile widths. | Sidebar links reach requests, workers, services and account details; request navigation lands on the request list; controls remain keyboard accessible and content has no horizontal overflow. |

OPEN-02 remains open for company-approved service duration rules, calendar semantics, price units and rates, extensions, cancellation, and readiness. OPEN-08 remains open for taxes, invoicing, refunds and settlement. Demonstration rates do not resolve either decision.

