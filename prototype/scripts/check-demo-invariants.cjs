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
    periodEnd,
    status: "approved",
    contractStatus: "none",
    paymentStatus: "not_started",
    deliveryStatus: "not_scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "not_assigned",
    actualReturnStatus: "not_assigned",
    readinessStatus: "pending_review",
    returnRequested: false,
    totalLabel: "يحدد بعد المراجعة",
    createdLabel: "الآن",
    note: "طلب اصطناعي لاختبار تدفق المعاينة",
  };
}

const customer = initial.customers[0];
const assignmentStart = addDays(today, 100);
const assignmentEnd = addDays(assignmentStart, 4);
const orderA = approvedOrder("DEMO-ASSIGN-A", customer, assignmentStart, assignmentEnd);
const orderB = approvedOrder("DEMO-ASSIGN-B", customer, assignmentStart, assignmentEnd);
const twoRequests = { ...initial, orders: [orderA, orderB, ...initial.orders] };
const plannedA = planDemoAssignment(twoRequests, orderA.id, neverAssigned.id);
assert.equal(plannedA.orders.find((order) => order.id === orderA.id).assignmentStatus, "planned", "assignment planning is a distinct pre-handover fact");
assert.equal(plannedA.orders.find((order) => order.id === orderA.id).handoverStatus, "not_handed_over", "planning assignment does not record physical delivery");
assert.ok(plannedA.workers.find((worker) => worker.id === neverAssigned.id).reservations.some((item) => item.id === orderA.id), "the approved future reservation is visible to conflict checks");
const blockedOverlap = planDemoAssignment(plannedA, orderB.id, neverAssigned.id);
assert.strictEqual(blockedOverlap, plannedA, "overlapping confirmed commitments cannot be assigned to the same worker");
assert.strictEqual(planDemoAssignment(plannedA, orderA.id, neverAssigned.id), plannedA, "repeating assignment planning is idempotent");
assert.strictEqual(scheduleDemoDelivery(twoRequests, orderA.id), twoRequests, "delivery cannot be scheduled before a planned assignment exists");

const scheduled = scheduleDemoDelivery(plannedA, orderA.id);
assert.equal(scheduled.orders.find((order) => order.id === orderA.id).deliveryStatus, "scheduled", "assignment reservation allows a delivery scheduling step");
assert.equal(scheduled.orders.find((order) => order.id === orderA.id).handoverStatus, "not_handed_over", "scheduling delivery is not a physical handover");
const handedOver = confirmDemoHandover(scheduled, orderA.id);
assert.equal(handedOver.orders.find((order) => order.id === orderA.id).assignmentStatus, "active");
assert.equal(handedOver.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "with_customer");

const extensionEnd = addDays(assignmentEnd, 3);
const extensionReview = requestDemoExtensionFollowUp(handedOver, orderA.id, extensionEnd);
assert.equal(extensionReview.orders.find((order) => order.id === orderA.id).extensionFollowUp.status, "requested", "a non-conflicting extension stays a request for review");
assert.equal(extensionReview.orders.find((order) => order.id === orderA.id).periodEnd, assignmentEnd, "an extension request does not change the actual agreed period");
assert.equal(extensionReview.orders.find((order) => order.id === orderA.id).assignmentStatus, "active");
assert.equal(extensionReview.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "with_customer");
assert.strictEqual(requestDemoExtensionFollowUp(handedOver, orderA.id, assignmentEnd), handedOver, "an extension cannot end before or at the current period end");
const reservationEnd = addDays(assignmentEnd, 5);
const conflictState = {
  ...handedOver,
  workers: handedOver.workers.map((worker) => worker.id === neverAssigned.id ? {
    ...worker,
    reservations: [...worker.reservations, { id: "DEMO-CONFLICT", start: addDays(assignmentEnd, 1), end: reservationEnd, status: "confirmed", label: "اختبار حجز محفوظ" }],
  } : worker),
};
const extensionConflict = requestDemoExtensionFollowUp(conflictState, orderA.id, reservationEnd);
assert.equal(extensionConflict.orders.find((order) => order.id === orderA.id).extensionFollowUp.status, "conflict", "a conflicting extension is held for review");
assert.equal(extensionConflict.orders.find((order) => order.id === orderA.id).periodEnd, assignmentEnd, "a conflict does not rewrite the existing period");
assert.equal(extensionConflict.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "with_customer");
const extensionUnderReview = markDemoFollowUpUnderReview(extensionReview, orderA.id, "extension");
assert.equal(extensionUnderReview.orders.find((order) => order.id === orderA.id).extensionFollowUp.status, "under_review");

const cancellationRequest = requestDemoCancellationFollowUp(handedOver, orderA.id, "طلب اصطناعي للمراجعة");
assert.equal(cancellationRequest.orders.find((order) => order.id === orderA.id).cancellationFollowUp.status, "requested");
assert.equal(cancellationRequest.orders.find((order) => order.id === orderA.id).status, "active", "a cancellation request does not cancel the booking automatically");
assert.equal(cancellationRequest.orders.find((order) => order.id === orderA.id).assignmentStatus, "active", "a cancellation request does not release the worker");
assert.equal(cancellationRequest.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "with_customer", "a cancellation request does not alter physical custody");
assert.strictEqual(requestDemoCancellationFollowUp(cancellationRequest, orderA.id), cancellationRequest, "repeating a pending cancellation request does not duplicate it");
const cancellationUnderReview = markDemoFollowUpUnderReview(cancellationRequest, orderA.id, "cancellation");
assert.equal(cancellationUnderReview.orders.find((order) => order.id === orderA.id).cancellationFollowUp.status, "under_review");

const customerClaim = requestReturnVerification(handedOver, orderA.id);
assert.equal(customerClaim.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "with_customer", "a customer return request does not establish physical return");
assert.equal(customerClaim.orders.find((order) => order.id === orderA.id).assignmentStatus, "active", "a customer claim does not release a worker");
const task = customerClaim.returnTasks.find((item) => item.orderId === orderA.id && item.status === "pending");
assert.ok(task);
const verifiedReceipt = confirmDemoReceipt(customerClaim, task.id);
assert.equal(verifiedReceipt.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "returned_verified");
assert.equal(verifiedReceipt.workers.find((worker) => worker.id === neverAssigned.id).readiness, "pending_review");
assert.equal(checkWorkerEligibility(verifiedReceipt.workers.find((worker) => worker.id === neverAssigned.id), "monthly", addDays(today, 120), addDays(today, 124)).eligible, false, "verified return alone does not release a worker pending readiness clearance");
const cleared = clearOperationalReadiness(verifiedReceipt, neverAssigned.id);
assert.equal(checkWorkerEligibility(cleared.workers.find((worker) => worker.id === neverAssigned.id), "monthly", addDays(today, 120), addDays(today, 124)).eligible, true, "reassignment needs return, readiness, service, date, and conflict checks");

const metrics = getDemoDashboardMetrics(initial, "monthly", today, addDays(today, 365), today);
assert.equal(metrics.requestsToReview, initial.orders.filter((order) => order.status === "submitted" || order.status === "under_review").length, "owner queue totals match the visible request stages");
assert.equal(metrics.openSupport, initial.supportConversations.filter((conversation) => conversation.status === "open").length, "owner support count matches the source list");
assert.equal(metrics.activeAssignments, initial.orders.filter((order) => order.assignmentStatus === "active").length, "active work count is derived from assignment facts");
assert.equal(metrics.overdueAssignments, initial.workers.filter((worker) => worker.activeAssignment && worker.activeAssignment.expectedReturn < today).length);
assert.equal(metrics.documentReviewsOverdue, initial.documentReviews.filter((review) => review.status === "pending" && review.reviewDate < today).length);

assert.equal(safeDemoPromotionHref("https://outside.example"), "/services", "campaign targets are restricted to approved local routes");
assert.equal(safeDemoPromotionHref("/workers"), "/workers");
assert.equal(safeDemoPromotionImage("https://outside.example/image.jpg"), "/demo-assets/services-hero.jpg", "campaign images are restricted to local reference assets");
const createdPromotion = createDemoPromotion(initial, {
  title: "حملة اصطناعية",
  copy: "وصف محلي",
  kind: "mixed",
  cta: "عرض الخدمات",
  start: today,
  end: addDays(today, 7),
  href: "https://outside.example",
  imageUrl: "https://outside.example/banner.jpg",
  sortOrder: 9,
});
assert.equal(createdPromotion.promotions[0].href, "/services");
assert.equal(createdPromotion.promotions[0].imageUrl, "/demo-assets/services-hero.jpg");
assert.equal(createdPromotion.promotions[0].enabled, false, "new campaigns stay unpublished in the local preview");
assert.strictEqual(createDemoPromotion(initial, { title: "bad", copy: "", kind: "image", cta: "", start: "2026-02-30", end: "2026-03-01" }), initial, "invalid campaign dates do not mutate state");
assert.strictEqual(updateDemoPromotion(initial, "promo-text", { end: "2026-02-30" }), initial, "invalid campaign edits fail closed");
const safeUpdatedPromotion = updateDemoPromotion(initial, "promo-text", { title: "عنوان بديل", href: "https://outside.example", imageUrl: "https://outside.example/x" });
assert.equal(safeUpdatedPromotion.promotions.find((promotion) => promotion.id === "promo-text").href, "/services");
assert.equal(safeUpdatedPromotion.promotions.find((promotion) => promotion.id === "promo-text").imageUrl, "/demo-assets/services-hero.jpg");

const legacyState = createInitialState(DEMO_BASE_DATE);
legacyState.schemaVersion = 1;
legacyState.services = legacyState.services.filter((service) => !["weekly", "long-term"].includes(service.id));
legacyState.staff = legacyState.staff.slice(0, 4).map((member, index) => ({
  ...member,
  permissions: index === 0 ? [true, false, true, true] : [true, false, false, true],
}));
legacyState.promotions = legacyState.promotions.map((promotion) => {
  const legacyPromotion = { ...promotion };
  delete legacyPromotion.href;
  delete legacyPromotion.imageUrl;
  delete legacyPromotion.sortOrder;
  return legacyPromotion;
});
legacyState.promotions[0].href = "https://outside.example";
legacyState.promotions[0].imageUrl = "https://outside.example/banner.jpg";
legacyState.promotions[0].sortOrder = 0;
delete legacyState.documentReviews;
const previousWindow = global.window;
global.window = { localStorage: { getItem: () => JSON.stringify(legacyState) } };
const migrated = readDemoState();
assert.equal(migrated.schemaVersion, 5, "old local data migrates to the current schema");
assert.equal(migrated.demoDate, today, "old local data rebases to the current displayed date");
assert.ok(migrated.services.some((service) => service.id === "weekly") && migrated.services.some((service) => service.id === "long-term"), "legacy catalogues receive the added local service options");
assert.ok(migrated.staff.length > 4, "legacy workforce views receive the current demo staff roster");
assert.deepEqual(migrated.staff[0].permissions, ["requests.read", "customers.read", "workforce.read", "returns.review", "finance.read"], "legacy boolean access flags migrate to named capabilities");
assert.ok(migrated.promotions.every((promotion) => promotion.href === "/services" && promotion.imageUrl === "/demo-assets/services-hero.jpg" && Number.isSafeInteger(promotion.sortOrder)), "legacy campaign records receive safe local defaults");
assert.equal(migrated.documentReviews.length, 3, "legacy data receives synthetic document review examples");
global.window = { localStorage: { getItem: () => "invalid-json" } };
assert.equal(readDemoState().demoDate, today, "corrupt browser data falls back to a fresh safe demo state");
if (previousWindow === undefined) delete global.window;
else global.window = previousWindow;

const stylesheet = fs.readFileSync(path.resolve(__dirname, "../src/app/globals.css"), "utf8");
const platformAppSource = fs.readFileSync(path.resolve(__dirname, "../src/components/PlatformApp.tsx"), "utf8");
const customerAuthenticationSource = fs.readFileSync(path.resolve(__dirname, "../src/components/CustomerAuthentication.tsx"), "utf8");
const customerJourneySource = fs.readFileSync(path.resolve(__dirname, "../src/components/CustomerJourney.tsx"), "utf8");
const workerBookingSource = fs.readFileSync(path.resolve(__dirname, "../src/components/WorkerRentalBookingPage.tsx"), "utf8");
const workerProfileSource = fs.readFileSync(path.resolve(__dirname, "../src/components/PublicWorkerProfilePage.tsx"), "utf8");
const workerCardSource = fs.readFileSync(path.resolve(__dirname, "../src/components/PublicWorkerCard.tsx"), "utf8");
const workforceOperationsSource = fs.readFileSync(path.resolve(__dirname, "../src/components/WorkforceOperationsPage.tsx"), "utf8");
const customerAccountDashboardSource = fs.readFileSync(path.resolve(__dirname, "../src/components/CustomerAccountDashboard.tsx"), "utf8");
const periodValidationSource = fs.readFileSync(path.resolve(__dirname, "../src/lib/period-validation.ts"), "utf8");
const dashboardShellSource = fs.readFileSync(path.resolve(__dirname, "../src/components/DashboardShell.tsx"), "utf8");
const staffSupportSource = fs.readFileSync(path.resolve(__dirname, "../src/components/StaffSupportPage.tsx"), "utf8");
const platformApiSource = fs.readFileSync(path.resolve(__dirname, "../src/lib/platform-api.ts"), "utf8");
const cssRule = (selector) => {
  const start = stylesheet.indexOf(selector);
  assert.notEqual(start, -1, `visual regression guard: CSS must include ${selector}`);
  const open = stylesheet.indexOf("{", start);
  const close = stylesheet.indexOf("}", open);
  assert.ok(open > start && close > open, `visual regression guard: ${selector} must have a complete CSS rule`);
  return stylesheet.slice(open + 1, close);
};

assert.match(platformAppSource, /function PublicFooter\(/, "public shell must include a real site footer");
assert.match(platformAppSource, /<PublicFooter branding=\{websiteBranding\}/, "the footer must use the persisted public company identity");
assert.match(dashboardShellSource, /platformApi\.dashboardBranding\(\)/, "dashboard colors must come from the staff-only dashboard branding API");
assert.match(platformAppSource, /website_colors: \{ \.\.\.DEFAULT_WEBSITE_COLORS \}/, "public pages must start with a separate site palette");
assert.match(platformAppSource, /function PermissionSelection\(/, "staff permission choices must be grouped for the owner");
assert.match(platformAppSource, /يتطلب إضافة وحدة وصلاحيات مالية معتمدة/, "the finance preset must stay unavailable without real finance permissions");
assert.match(platformAppSource, /platformApi\.staffAccountAudit\(\)/, "the employee page must read actual access audit events");
assert.match(platformAppSource, /StaffSupportPage/, "staff ticket inbox is connected to the authenticated dashboard route");
assert.match(customerAuthenticationSource, /safeReturnTarget\("\/account"\)/, "sign-in and registration can return the customer to a safe local request flow");
assert.match(customerJourneySource, /account\.role === "customer"/, "a customer session returned by login remains eligible to submit a request");
assert.match(platformAppSource, /const generation = accountGeneration\.current;[\s\S]*generation === accountGeneration\.current/, "late initial account hydration cannot overwrite a newer login or logout");
assert.match(platformAppSource, /accountGeneration\.current \+= 1;[\s\S]*setAccount\(value\)/, "accepted sign-in and registration results advance the account-session generation");
assert.match(periodValidationSource, /new Date\(year, month - 1, day, hour, minute, 0, 0\)/, "local datetime inputs are parsed as local wall-clock values");
assert.match(periodValidationSource, /start !== null && end !== null && start > now && end > start/, "valid future intervals require valid local dates and an increasing end time");
assert.match(platformAppSource, /platformApi\.maintenanceStatus\(\)/, "the product checks maintenance before showing application pages");
assert.match(platformAppSource, /mode="customers_only"/, "customer-only maintenance renders a dedicated screen");
assert.match(platformAppSource, /mode="full"/, "full maintenance renders a dedicated screen");
assert.match(platformAppSource, /<SystemManagementPage canManage=\{owner \|\| staffAccount\.permissions\.includes\("systems\.change_maintenancecontrol"\)\} onMaintenanceChanged=/, "owner or explicitly authorized staff can manage platform maintenance");
assert.match(platformAppSource, /if \(key === "full"\) return app !== "systems"/, "staff presets never grant platform system access automatically");
assert.match(customerJourneySource, /workerProfile\(workerId, scopedQuery\)/, "worker details require the selected service and date interval");
assert.match(customerJourneySource, /payment_method_preference: paymentMethod/, "the selected payment preference is saved with the rental request");
assert.match(customerJourneySource, /if \(!paymentMethod\) throw new Error/, "rental submission requires an explicit payment-method preference");
assert.match(customerJourneySource, /paymentMethod === "electronic" \?/, "checkout distinguishes the pending electronic preference from cash at office");
assert.match(customerJourneySource, /if \(error instanceof Error\) return error\.message/, "client-side validation feedback is not replaced by a generic network error");
assert.match(customerJourneySource, /router\.push\(`\/account\/requests\/rental\//, "successful request submission opens its customer tracking page");
assert.match(customerJourneySource, /createRecruitmentRequest\(\{[^}]+\}, idempotencyKey\.current\)/, "recruitment request retries reuse a stable payload identity");
assert.match(customerJourneySource, /لا يوجد مزود دفع مرتبط ولا يتم تحصيل مبلغ الآن/, "electronic checkout is not represented as a completed payment");
assert.match(platformApiSource, /workerProfile: \(workerId: string, query:/, "the API client reads a period-scoped worker profile");
assert.match(workerProfileSource, /worker\.rental_services\.map/, "the public worker profile only offers linked rental services");
assert.match(workerProfileSource, /rental_period_units/, "the public worker profile displays configured service periods");
assert.match(workerCardSource, /disabled=\{!hasRentalModes\}/, "a worker without an enabled rental period cannot be selected");
assert.match(workerBookingSource, /requested_period_unit: periodUnit as RentalPeriodUnit/, "the selected worker period is stored with the rental request");
assert.match(workerBookingSource, /accountPhone\(customer\)/, "the booking request reuses contact data from the signed-in customer account");
assert.match(workerBookingSource, /worker-booking-modal-price/, "the request shows its price state before submission");
assert.match(workerBookingSource, /السعر التجريبي · غير معتمد/, "configured demo estimates remain visibly unapproved in the customer review");
assert.match(workerBookingSource, /calculateDemoRentalQuote/, "the review calculates a clearly labeled demo-only estimate");
assert.match(workerProfileSource, /href=\{bookingHref\}>اختاري الفترة/, "choosing a period opens the worker-specific request form");
assert.match(workforceOperationsSource, /rental_period_units: RentalPeriodUnit\[\]/, "staff can configure worker-specific rental period choices");
assert.match(workforceOperationsSource, /rental_rates: Record<string/, "staff can edit demo rates by service and period unit");
assert.match(workforceOperationsSource, /أسعار اختبار للعميلة/, "worker demo rates are identified as test prices in staff editing");
assert.match(workforceOperationsSource, /catalog\.view_serviceoffering/, "worker service assignments respect catalog visibility permissions");
assert.match(workforceOperationsSource, /لا تمثل حجوزات مؤكدة أو إشغالًا فعليًا/, "staff schedule separates customer request windows from confirmed allocations");
assert.match(platformAppSource, /period_unit: periodUnit/, "staff availability search is scoped to the chosen unit");
assert.match(platformAppSource, /const timer = window\.setTimeout\(\(\) => \{ void findMatchingWorkers\(\); \}, 300\)/, "staff worker candidates load automatically after the service, unit, and interval are complete");
assert.match(platformAppSource, /workerProfile\(requestedWorkerId/, "staff rechecks the selected worker before creating the request");
assert.match(platformAppSource, /availabilityRequestKey/, "late worker-search responses cannot replace the current interval results");
assert.match(customerAccountDashboardSource, /تنقل حساب العميل/, "customer account has a dedicated navigation sidebar");
assert.match(customerAccountDashboardSource, /href="\/workers"/, "customer account sidebar links to worker browsing");
const { calculateDemoRentalQuote } = require("../src/lib/rental-pricing.ts");
assert.deepEqual(calculateDemoRentalQuote("2030-01-01T10:00", "2030-01-01T11:01", "hourly", "40"), { units: 2, unitRate: 40, total: 80 }, "partial hourly units are rounded up in the disclosed demo estimate");
assert.deepEqual(calculateDemoRentalQuote("2030-01-01T10:00", "2030-01-09T10:00", "weekly", "950"), { units: 2, unitRate: 950, total: 1900 }, "weekly demo estimate uses the selected period unit");
assert.match(platformApiSource, /createRecruitmentRequest: \(input:[\s\S]*idempotencyKey = crypto\.randomUUID\(\)/, "recruitment submission accepts a caller-stable idempotency key");
assert.match(staffSupportSource, /statusCounts\.open/, "ticket KPIs use server counts rather than only the visible page");
assert.match(staffSupportSource, /staff-ticket-pagination/, "ticket inbox provides server-backed pagination");
assert.match(staffSupportSource, /keyForSubmission\(createRequestKey/, "ticket create retries retain their idempotency key while the payload is unchanged");
assert.match(staffSupportSource, /keyForSubmission\(replyRequestKey/, "ticket reply retries retain their idempotency key while the payload is unchanged");
assert.match(staffSupportSource, /crypto\.subtle\.digest\("SHA-256"/, "attachment payload changes are reflected in stable retry identity");
assert.match(platformApiSource, /support\/staff\/tickets\?/ , "ticket APIs are namespaced as employee-only support operations");
assert.match(platformApiSource, /Idempotency-Key\": idempotencyKey/, "support writes send caller-stable idempotency keys");
assert.match(staffSupportSource, /لا ترفق بيانات أو عقود حقيقية/, "demo ticket UI warns against uploading real sensitive records");

for (const selector of [
  ".live-home-page",
  ".live-home-hero",
  ".live-services-page",
  ".live-catalog-hero",
  ".live-service-card-grid",
  ".live-service-detail",
  ".live-workers-page",
  ".live-workers-hero",
  ".live-worker-search-section",
  ".live-worker-card-grid",
  ".public-site-header-inner",
  ".public-site-footer-inner",
  ".staff-summary-grid",
  ".staff-insight-grid",
  ".staff-role-preset-grid",
  ".team-permission-groups",
  ".staff-support-workspace",
  ".staff-ticket-pagination",
  ".customer-booking-layout",
  ".customer-worker-grid",
  ".customer-payment-choice",
]) {
  assert.match(cssRule(selector), /display\s*:\s*(?:grid|flex)/, `visual regression guard: ${selector} keeps a page layout`);
}

for (const selector of [
  ".hero-visual",
  ".services-hero-media",
  ".campaign-image-stack",
  ".promotion-media-preview",
  ".promotion-editor-preview",
  ".live-home-image",
  ".live-catalog-hero-image",
  ".live-service-art",
  ".live-service-detail-art",
  ".live-workers-hero-image",
  ".live-worker-photo",
  ".customer-worker-photo",
  ".customer-worker-profile-photo",
]) {
  assert.match(cssRule(selector), /position\s*:\s*(?:relative|absolute|fixed|sticky)/, `visual regression guard: filled image wrapper ${selector} anchors its image`);
}

console.log("Prototype acceptance scenarios passed: dynamic date and schema migration; staff creation, named access, suspension/reactivation and audit history; separated site and dashboard palettes; public header/footer and staff role/audit UI guards; staff ticket routing, server-backed counts, pagination and stable idempotency keys; 120 worker profiles; duration/date validation; recruitment preference, staff/customer progress updates and fact separation; period-scoped worker detail, customer account return paths, saved payment preference, customer request tracking, and no-payment assertion; exact customer snapshots; worker return/readiness/collision rules; cancellation and extension holds; coherent management metrics; campaign safety; legacy-state recovery; and page/image layout guards.");
