/* eslint-disable @typescript-eslint/no-require-imports -- The harness uses TypeScript's existing compiler without a runtime dependency. */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const Module = require("node:module");
const ts = require("typescript");

const sourceRoot = path.resolve(__dirname, "../src");
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolvePrototypeAlias(request, parent, isMain, options) {
  const mapped = request.startsWith("@/") ? path.resolve(sourceRoot, request.slice(2)) : request;
  return resolveFilename.call(this, mapped, parent, isMain, options);
};
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  }).outputText;
  module._compile(output, filename);
};

const { createInitialState, DEMO_BASE_DATE, DEMO_DATE, getDemoDate } = require("../src/fixtures/demo-data.ts");
const {
  addRecruitmentProgressUpdate,
  calculateServicePeriod,
  checkWorkerEligibility,
  clearOperationalReadiness,
  confirmDemoHandover,
  confirmDemoReceipt,
  createDemoStaffMember,
  createDemoOrderForCustomer,
  createDemoPromotion,
  getDemoDashboardMetrics,
  markDemoFollowUpUnderReview,
  planDemoAssignment,
  readDemoState,
  requestDemoCancellationFollowUp,
  requestDemoExtensionFollowUp,
  requestReturnVerification,
  safeDemoPromotionHref,
  safeDemoPromotionImage,
  scheduleDemoDelivery,
  submitDemoRequest,
  toggleDemoStaffPermission,
  updateDemoStaffMember,
  updateDemoPromotion,
  updateDemoOrderRequest,
  updateOrderStatus,
  validateBookingAppointments,
} = require("../src/lib/demo-state.ts");
const { canAccessDemoRoute, demoLandingPath } = require("../src/lib/demo-access.ts");

const today = getDemoDate();
const initial = createInitialState();
const addDays = (date, amount) => {
  const shifted = new Date(`${date}T12:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + amount);
  return shifted.toISOString().slice(0, 10);
};
const assertChanged = (next, before, message) => assert.notStrictEqual(next, before, message);

assert.equal(DEMO_DATE, today, "the visible fixture date must follow the Riyadh demo clock");
assert.equal(initial.demoDate, today, "fresh state records its displayed demo date");
assert.equal(initial.schemaVersion, 5, "fresh state uses the current local storage schema");
assert.equal(initial.workers.length, 120, "the demo workforce should exercise large-catalogue flows");
assert.deepEqual(initial.staffAuditEvents, [], "fresh staff activity history starts empty");
assert.equal(initial.settings.dashboardColors.sidebar_background, "#3B291E", "fresh demo workspaces use the documented dashboard palette");
assert.equal(canAccessDemoRoute("owner", "/demo/branding"), true, "the owner can open dashboard identity settings");
assert.equal(canAccessDemoRoute("operations", "/demo/branding"), false, "employees cannot open owner identity settings");
assert.equal(canAccessDemoRoute("finance", "/demo/staff"), false, "employees cannot open owner-managed staff accounts");
assert.equal(canAccessDemoRoute("visitor", "/demo/owner"), false, "a public visitor cannot elevate by opening the owner URL");
assert.equal(canAccessDemoRoute("customer", "/demo/operations"), false, "a customer cannot open staff routes");
assert.equal(demoLandingPath("administrator"), "/demo/operations", "staff roles do not land on owner staff-account administration");

const staffScenario = { ...initial, role: "owner" };
const withStaff = createDemoStaffMember(staffScenario, {
  name: "Lina Demo",
  department: "العمليات",
  role: "منسقة عمليات",
  permissions: ["requests.read"],
});
const createdStaff = withStaff.staff[0];
assert.equal(createdStaff.name, "Lina Demo", "staff creation persists the normalized profile");
assert.equal(withStaff.staffAuditEvents[0].action, "created", "staff creation is auditable");
assert.equal(withStaff.staffAuditEvents[0].actor, "owner", "staff audit entries retain the acting role");
const staffWithPermission = toggleDemoStaffPermission(withStaff, createdStaff.id, "support.manage");
assert.ok(staffWithPermission.staff[0].permissions.includes("support.manage"), "named staff permissions can be granted");
assert.equal(staffWithPermission.staffAuditEvents[0].action, "permission_granted", "permission grants are auditable");
const suspendedStaff = updateDemoStaffMember(staffWithPermission, createdStaff.id, { status: "suspended" });
assert.equal(suspendedStaff.staff[0].status, "suspended", "staff access can be suspended");
assert.ok(suspendedStaff.staff.some((member) => member.id === createdStaff.id), "suspending staff preserves historical identity");
assert.equal(suspendedStaff.staffAuditEvents[0].action, "deactivated", "staff suspension is auditable");
assert.strictEqual(toggleDemoStaffPermission(suspendedStaff, createdStaff.id, "reports.read"), suspendedStaff, "permissions cannot be toggled while staff access is suspended");
const reactivatedStaff = updateDemoStaffMember(suspendedStaff, createdStaff.id, { status: "active" });
assert.equal(reactivatedStaff.staffAuditEvents[0].action, "reactivated", "staff reactivation is auditable");
const renamedStaff = updateDemoStaffMember(reactivatedStaff, createdStaff.id, { name: "Lina Updated" });
assert.ok(renamedStaff.staffAuditEvents.some((event) => event.action === "updated" && event.staffName === "Lina Demo"), "audit history keeps the employee name as it was at the time of change");

const shiftedState = createInitialState(addDays(today, 3));
assert.equal(shiftedState.demoDate, addDays(today, 3));
assert.equal(
  shiftedState.workers.find((worker) => worker.id === "w-201").activeAssignment.expectedReturn,
  addDays(initial.workers.find((worker) => worker.id === "w-201").activeAssignment.expectedReturn, 3),
  "changing the demo date rebases operational dates without changing their relative scenario",
);

const neverAssigned = initial.workers.find((worker) => !worker.previouslyAssigned && worker.readiness === "ready" && worker.serviceIds.includes("monthly") && worker.reservations.length === 0);
assert.ok(neverAssigned, "fixture should include a never-assigned, ready worker");
assert.equal(checkWorkerEligibility(neverAssigned, "monthly", today, addDays(today, 4)).eligible, true, "a never-assigned worker does not need a nonexistent return record");
assert.equal(checkWorkerEligibility(initial.workers.find((worker) => worker.id === "w-201"), "monthly", today, addDays(today, 4)).eligible, false, "an overdue physical assignment remains blocked");

const waitingForReadiness = initial.workers.find((worker) => worker.previouslyAssigned && worker.physicalStatus === "returned_verified" && worker.readiness === "pending_review" && worker.serviceIds.includes("monthly"));
assert.ok(waitingForReadiness, "fixture should include a returned worker awaiting readiness review");
assert.equal(checkWorkerEligibility(waitingForReadiness, "monthly", today, addDays(today, 4)).eligible, false, "physical return does not substitute for operational readiness");
const reserved = initial.workers.find((worker) => worker.physicalStatus === "returned_verified" && worker.readiness === "ready" && worker.serviceIds.includes("monthly") && worker.reservations.some((item) => item.status === "confirmed" && item.start <= addDays(today, 3) && item.end >= today));
assert.ok(reserved, "fixture should include a confirmed reservation conflict");
assert.equal(checkWorkerEligibility(reserved, "monthly", today, addDays(today, 3)).eligible, false, "a confirmed reservation blocks an overlapping period");

const overdueWorker = initial.workers.find((worker) => worker.id === "w-201");
const riskReservation = overdueWorker.reservations.find((reservation) => reservation.risk);
assert.ok(riskReservation, "the overdue scenario should preserve its future confirmed reservation");
const overdueStart = addDays(today, 1);
const overduePeriod = calculateServicePeriod("monthly", overdueStart, 1);
const rejectedRequest = submitDemoRequest(initial, {
  serviceId: "monthly",
  workerId: overdueWorker.id,
  periodStart: overdueStart,
  periodEnd: overduePeriod.end,
  durationAmount: 1,
  serviceAddress: "عنوان اصطناعي للاختبار",
  handoverDate: overdueStart,
  handoverTime: "09:00",
  returnAppointmentDate: overduePeriod.end,
  returnAppointmentTime: "09:00",
  note: "synthetic invariant test",
  customerName: "Synthetic Audit Customer",
  customerContact: "05500000001",
});
assert.strictEqual(rejectedRequest, initial, "an unverified return cannot create a new commitment for the same worker");
assert.ok(overdueWorker.reservations.some((reservation) => reservation.id === riskReservation.id && reservation.risk), "a blocked attempt must preserve the existing at-risk reservation");

const servicePeriodCases = [
  ["daily", "2026-12-31", 1, undefined, "2026-12-31", "day"],
  ["daily", "2026-12-31", 3, undefined, "2027-01-02", "day"],
  ["weekly", "2026-12-31", 2, undefined, "2027-01-13", "week"],
  ["monthly", "2027-01-31", 1, undefined, "2027-02-27", "month"],
  ["monthly", "2028-01-31", 1, undefined, "2028-02-28", "month"],
  ["long_term", "2027-03-01", 2, undefined, "2029-02-28", "year"],
  ["hourly", "2026-12-31", 2, "22:30", "2027-01-01", "hour"],
  ["hourly", "2026-12-31", 2, "09:00", "2026-12-31", "hour"],
];
for (const [category, start, amount, time, end, unit] of servicePeriodCases) {
  assert.deepEqual(calculateServicePeriod(category, start, amount, time), { end, unit, amount }, `${category} duration uses its own unit and calendar rules`);
}
assert.equal(calculateServicePeriod("recruitment", today, 1), null, "recruitment does not acquire a service rental period");
assert.equal(calculateServicePeriod("hourly", today, 1), null, "hourly requests require a start time");
assert.equal(calculateServicePeriod("hourly", today, 1, "24:00"), null, "invalid clock times are rejected");
assert.equal(calculateServicePeriod("daily", "2026-02-30", 1), null, "invalid calendar dates are rejected");
assert.equal(calculateServicePeriod("daily", today, 0), null, "zero duration is rejected");
assert.equal(calculateServicePeriod("daily", today, Number.MAX_SAFE_INTEGER), null, "dates outside the supported calendar range fail closed");
assert.equal(calculateServicePeriod("monthly", today, Number.MAX_SAFE_INTEGER), null, "unsafe month arithmetic fails closed");

const recruitmentInput = {
  serviceId: "recruitment",
  periodStart: "",
  periodEnd: "",
  countryPreference: "الفلبين",
  note: "Synthetic recruitment request",
  customerName: "Synthetic Recruitment Customer",
  customerContact: "05500000004",
};
assert.strictEqual(submitDemoRequest(initial, { ...recruitmentInput, countryPreference: " " }), initial, "recruitment requests require a country preference");
const recruitmentSubmitted = submitDemoRequest(initial, recruitmentInput);
assertChanged(recruitmentSubmitted, initial, "a valid recruitment request is recorded in local state");
const recruitmentCase = recruitmentSubmitted.orders[0];
assert.equal(recruitmentCase.countryPreference, "الفلبين", "the preferred country is retained on the recruitment case");
assert.equal(recruitmentCase.periodStart, "", "recruitment requests do not acquire rental periods");
assert.equal(recruitmentCase.recruitmentUpdates.length, 1, "the customer can see an initial received update");
const recruitmentReviewStarted = updateOrderStatus(recruitmentSubmitted, recruitmentCase.id, "under_review");
assert.equal(recruitmentReviewStarted.orders[0].status, "under_review");
assert.equal(recruitmentReviewStarted.orders[0].recruitmentUpdates.length, 2, "starting recruitment review adds a customer-visible status update");
const recruitmentCustomUpdate = addRecruitmentProgressUpdate(recruitmentReviewStarted, recruitmentCase.id, { title: "معلومة جديدة", message: "تحديث اصطناعي قابل للمشاركة مع العميل." });
assert.equal(recruitmentCustomUpdate.orders[0].recruitmentUpdates.length, 3, "staff-authored updates append to the same recruitment timeline");
assert.equal(recruitmentCustomUpdate.orders[0].status, "under_review", "a progress note does not silently change request status");
assert.equal(recruitmentCustomUpdate.orders[0].contractStatus, "none", "progress updates do not create contract state");
assert.equal(recruitmentCustomUpdate.orders[0].paymentStatus, "not_started", "progress updates do not create payment state");
assert.strictEqual(addRecruitmentProgressUpdate(recruitmentCustomUpdate, recruitmentCase.id, { title: " ", message: "missing title" }), recruitmentCustomUpdate, "empty progress titles are rejected");
assert.strictEqual(addRecruitmentProgressUpdate(initial, "AN-2501", { title: "معلومة", message: "ليس طلب استقدام" }), initial, "recruitment updates cannot be attached to rental requests");
const staffRecruitment = createDemoOrderForCustomer(initial, { customerId: initial.customers.find((customer) => !customer.archived).id, serviceId: "recruitment", countryPreference: "كينيا", periodStart: "", periodEnd: "", note: "Synthetic staff-created recruitment request" });
assertChanged(staffRecruitment, initial, "staff can add a recruitment request for an existing customer");
assert.equal(staffRecruitment.orders[0].countryPreference, "كينيا");
assert.strictEqual(createDemoOrderForCustomer(initial, { customerId: initial.customers.find((customer) => !customer.archived).id, serviceId: "recruitment", periodStart: "", periodEnd: "", note: "missing country" }), initial, "staff cannot create a recruitment request without its country preference");
const fixtureRecruitment = initial.orders.find((order) => order.id === "AN-2499");
assert.equal(fixtureRecruitment.countryPreference, "الفلبين", "the staff queue has a complete synthetic recruitment example");
const recruitmentEdited = updateDemoOrderRequest(initial, fixtureRecruitment.id, { serviceId: "recruitment", countryPreference: "أوغندا", periodStart: "", periodEnd: "", note: fixtureRecruitment.note });
assert.equal(recruitmentEdited.orders.find((order) => order.id === fixtureRecruitment.id).countryPreference, "أوغندا", "staff can update an early recruitment case preference");
assert.equal(recruitmentEdited.orders.find((order) => order.id === fixtureRecruitment.id).recruitmentUpdates.length, fixtureRecruitment.recruitmentUpdates.length, "editing request details preserves its visible progress history");

const validAppointments = {
  serviceAddress: "عنوان اصطناعي، حي الاختبار",
  serviceStart: overdueStart,
  serviceEnd: overduePeriod.end,
  handoverDate: overdueStart,
  handoverTime: "09:00",
  returnAppointmentDate: overduePeriod.end,
  returnAppointmentTime: "10:00",
};
assert.equal(validateBookingAppointments(validAppointments, today).valid, true);
assert.equal(validateBookingAppointments({ ...validAppointments, serviceAddress: " " }, today).valid, false, "address cannot be blank");
assert.equal(validateBookingAppointments({ ...validAppointments, handoverDate: addDays(overdueStart, 1) }, today).valid, false, "handover preference must match the requested period start");
assert.equal(validateBookingAppointments({ ...validAppointments, returnAppointmentDate: addDays(overduePeriod.end, -1) }, today).valid, false, "return preference cannot precede the requested period end");
assert.equal(validateBookingAppointments({ ...validAppointments, handoverDate: addDays(today, -1) }, today).valid, false, "past handover preferences are rejected");
assert.equal(validateBookingAppointments({ ...validAppointments, handoverTime: "9:00" }, today).valid, false, "time input must use a valid 24-hour value");
assert.equal(validateBookingAppointments({ ...validAppointments, serviceStart: "2026-02-30" }, today).valid, false, "invalid service dates are rejected");

const validStart = addDays(today, 40);
const validPeriod = calculateServicePeriod("monthly", validStart, 1);
const validInput = {
  serviceId: "monthly",
  workerId: neverAssigned.id,
  periodStart: validStart,
  periodEnd: validPeriod.end,
  durationAmount: 1,
  serviceAddress: "عنوان اصطناعي، حي العرض",
  handoverDate: validStart,
  handoverTime: "09:30",
  returnAppointmentDate: validPeriod.end,
  returnAppointmentTime: "10:00",
  note: "طلب تجريبي اصطناعي",
  customerName: "Synthetic Customer Snapshot",
  customerContact: "05500000002",
  paymentMethod: "mada",
};
const submitted = submitDemoRequest(initial, validInput);
assertChanged(submitted, initial, "a valid local request can be submitted");
assert.equal(submitted.orders.length, initial.orders.length + 1);
assert.equal(submitted.orders[0].customerName, validInput.customerName, "the review name is stored unchanged in the request snapshot");
assert.equal(submitted.orders[0].customerContact, validInput.customerContact, "the review contact is stored unchanged in the request snapshot");
assert.equal(submitted.customers.find((customer) => customer.id === submitted.orders[0].customerId).name, validInput.customerName);
assert.equal(submitted.orders[0].durationAmount, 1);
assert.equal(submitted.orders[0].durationUnit, "month");
assert.equal(submitted.orders[0].periodEnd, validPeriod.end);
assert.equal(submitted.orders[0].status, "submitted");
assert.equal(submitted.orders[0].assignmentStatus, "not_assigned", "request submission does not assign a worker");
assert.equal(submitted.orders[0].handoverStatus, "not_handed_over", "request submission does not record delivery");
assert.equal(submitted.orders[0].contractStatus, "none", "request submission does not issue a contract");
assert.equal(submitted.orders[0].paymentStatus, "not_started", "choosing a simulated payment method does not record payment");
assert.equal(submitted.orders[0].paymentSimulationStatus, "not_started");

const signedInEditedSnapshot = submitDemoRequest({ ...initial, role: "customer", signedIn: true, currentCustomerId: initial.customers[0].id }, validInput);
assert.equal(signedInEditedSnapshot.orders[0].customerName, validInput.customerName, "editing the contact snapshot does not silently replace it with the selected account name");
assert.equal(signedInEditedSnapshot.orders[0].customerContact, validInput.customerContact, "editing the contact snapshot does not silently replace it with the selected account phone");
assert.equal(signedInEditedSnapshot.orders[0].customerId, initial.customers[0].id, "the order can still point to its signed-in local account");

assert.strictEqual(submitDemoRequest(initial, { ...validInput, periodEnd: addDays(validStart, 1) }), initial, "duration and submitted date interval cannot disagree");
assert.strictEqual(submitDemoRequest(initial, { ...validInput, serviceAddress: "" }), initial, "missing address blocks local submission");
assert.strictEqual(submitDemoRequest(initial, { ...validInput, handoverDate: addDays(validStart, 1) }), initial, "mismatched handover preference blocks local submission");
assert.strictEqual(submitDemoRequest(initial, { ...validInput, returnAppointmentDate: addDays(validPeriod.end, -1) }), initial, "early return preference blocks local submission");
assert.strictEqual(submitDemoRequest(initial, { ...validInput, workerId: "missing-worker" }), initial, "unknown worker IDs fail closed");

const staffPeriodStart = addDays(today, 70);
const staffPeriod = calculateServicePeriod("monthly", staffPeriodStart, 1);
const customerOrder = createDemoOrderForCustomer(initial, {
  customerId: initial.customers[0].id,
  serviceId: "monthly",
  workerId: neverAssigned.id,
  periodStart: staffPeriodStart,
  periodEnd: staffPeriod.end,
  durationAmount: 1,
  note: "synthetic staff-created request",
});
assert.equal(customerOrder.orders.length, initial.orders.length + 1, "staff can add a request for an existing customer");
assert.equal(customerOrder.orders[0].customerId, initial.customers[0].id);
assert.equal(customerOrder.currentCustomerId, initial.customers[0].id, "the same local customer workspace can preview the staff-created request");
assert.equal(customerOrder.orders[0].durationAmount, 1, "staff-created rental requests persist the entered duration");
assert.equal(customerOrder.orders[0].durationUnit, "month");
assert.equal(customerOrder.orders[0].periodEnd, staffPeriod.end);
assert.strictEqual(createDemoOrderForCustomer(initial, { customerId: initial.customers[0].id, serviceId: "monthly", periodStart: staffPeriodStart, periodEnd: addDays(staffPeriodStart, 2), durationAmount: 1, note: "invalid duration" }), initial, "staff cannot create a rental request whose dates disagree with its service duration");
const revisedStaffStart = addDays(today, 80);
const revisedStaffPeriod = calculateServicePeriod("daily", revisedStaffStart, 3);
const revisedStaffOrder = updateDemoOrderRequest(customerOrder, customerOrder.orders[0].id, { serviceId: "daily", periodStart: revisedStaffStart, periodEnd: revisedStaffPeriod.end, durationAmount: 3, note: "updated synthetic duration" });
assert.equal(revisedStaffOrder.orders[0].durationAmount, 3, "editing a staff request updates its duration coherently");
assert.equal(revisedStaffOrder.orders[0].durationUnit, "day");
assert.equal(revisedStaffOrder.orders[0].periodEnd, revisedStaffPeriod.end);
assert.strictEqual(updateDemoOrderRequest(customerOrder, customerOrder.orders[0].id, { serviceId: "daily", periodStart: revisedStaffStart, periodEnd: addDays(revisedStaffStart, 1), durationAmount: 3, note: "mismatched dates" }), customerOrder, "editing cannot bypass service duration validation");

function approvedOrder(id, customer, periodStart, periodEnd) {
  return {
    id,
    customerId: customer.id,
    customerName: customer.name,
    customerContact: customer.contact,
    serviceId: "monthly",
    periodStart,
    periodE