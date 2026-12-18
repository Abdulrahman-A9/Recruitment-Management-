/* eslint-disable @typescript-eslint/no-require-imports -- The test harness registers Node's TypeScript alias loader without adding a runtime dependency. */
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

const { createInitialState, DEMO_DATE } = require("../src/fixtures/demo-data.ts");
const {
  checkWorkerEligibility,
  clearOperationalReadiness,
  confirmDemoHandover,
  confirmDemoReceipt,
  createDemoOrderForCustomer,
  planDemoAssignment,
  requestReturnVerification,
  scheduleDemoDelivery,
  submitDemoRequest,
} = require("../src/lib/demo-state.ts");

const initial = createInitialState();
assert.equal(DEMO_DATE, "2026-12-18");
assert.equal(initial.workers.length, 120, "the demo workforce should exercise large-catalogue flows");

const neverAssigned = initial.workers.find((worker) => !worker.previouslyAssigned && worker.readiness === "ready" && worker.serviceIds.includes("monthly") && worker.reservations.length === 0);
assert.ok(neverAssigned, "fixture should include a never-assigned, ready worker");
assert.equal(checkWorkerEligibility(neverAssigned, "monthly", "2026-12-18", "2026-12-20").eligible, true, "a never-assigned worker does not need a nonexistent return record");
assert.equal(checkWorkerEligibility(initial.workers.find((worker) => worker.id === "w-201"), "monthly", "2026-12-18", "2026-12-20").eligible, false, "an overdue physical assignment remains blocked");

const waitingForReadiness = initial.workers.find((worker) => worker.previouslyAssigned && worker.physicalStatus === "returned_verified" && worker.readiness === "pending_review" && worker.serviceIds.includes("monthly"));
assert.ok(waitingForReadiness, "fixture should include a returned worker awaiting readiness review");
assert.equal(checkWorkerEligibility(waitingForReadiness, "monthly", "2026-12-18", "2026-12-20").eligible, false, "physical return does not substitute for operational readiness");
const reserved = initial.workers.find((worker) => worker.physicalStatus === "returned_verified" && worker.readiness === "ready" && worker.serviceIds.includes("monthly") && worker.reservations.some((item) => item.status === "confirmed" && item.start <= "2026-12-20" && item.end >= "2026-12-18"));
assert.ok(reserved, "fixture should include a confirmed reservation conflict");
assert.equal(checkWorkerEligibility(reserved, "monthly", "2026-12-18", "2026-12-20").eligible, false, "a confirmed reservation blocks an overlapping period");

const overdueWorker = initial.workers.find((worker) => worker.id === "w-201");
const riskReservation = overdueWorker.reservations.find((reservation) => reservation.risk);
assert.ok(riskReservation, "the overdue scenario should preserve its future confirmed reservation");
const rejectedRequest = submitDemoRequest(initial, {
  serviceId: "monthly",
  workerId: overdueWorker.id,
  periodStart: "2026-12-19",
  periodEnd: "2026-12-24",
  note: "synthetic test",
  customerName: "Demo Customer",
  customerContact: "0500000000",
});
assert.strictEqual(rejectedRequest, initial, "an unverified return must not create a new commitment for the same worker");
assert.ok(overdueWorker.reservations.some((reservation) => reservation.id === riskReservation.id && reservation.risk), "a blocked attempt must preserve the existing at-risk reservation");
const customerOrder = createDemoOrderForCustomer(initial, {
  customerId: initial.customers[0].id,
  serviceId: "monthly",
  workerId: neverAssigned.id,
  periodStart: "2027-02-01",
  periodEnd: "2027-02-05",
  note: "synthetic test",
});
assert.equal(customerOrder.orders.length, initial.orders.length + 1, "staff can add a request for an existing customer");
assert.equal(customerOrder.orders[0].customerId, initial.customers[0].id);
assert.equal(customerOrder.currentCustomerId, initial.customers[0].id, "the same local customer workspace can preview the staff-created request");

function approvedOrder(id, customer, workerId) {
  return {
    id,
    customerId: customer.id,
    customerName: customer.name,
    customerContact: customer.contact,
    serviceId: "monthly",
    requestedWorkerId: workerId,
    periodStart: "2027-02-01",
    periodEnd: "2027-02-05",
    status: "approved",
    contractStatus: "none",
    paymentStatus: "not_started",
    deliveryStatus: "not_scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "not_assigned",
    actualReturnStatus: "not_assigned",
    readinessStatus: "pending_review",
    returnRequested: false,
    totalLabel: "تحدد بعد المراجعة",
    createdLabel: "الآن",
    note: "طلب اصطناعي لاختبار تدفق المعاينة",
  };
}

const customer = initial.customers[0];
const orderA = approvedOrder("DEMO-ASSIGN-A", customer);
const orderB = approvedOrder("DEMO-ASSIGN-B", customer);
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
assert.equal(scheduled.orders.find((order) => order.id === orderA.id).deliveryStatus, "scheduled", "the assignment reservation allows its own delivery step");
assert.equal(scheduled.orders.find((order) => order.id === orderA.id).handoverStatus, "not_handed_over", "scheduling a delivery is not a physical handover");
const handedOver = confirmDemoHandover(scheduled, orderA.id);
assert.equal(handedOver.orders.find((order) => order.id === orderA.id).assignmentStatus, "active");
assert.equal(handedOver.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "with_customer");

const customerClaim = requestReturnVerification(handedOver, orderA.id);
assert.equal(customerClaim.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "with_customer", "a customer return request does not establish physical return");
assert.equal(customerClaim.orders.find((order) => order.id === orderA.id).assignmentStatus, "active", "a customer claim does not release a worker");
const task = customerClaim.returnTasks.find((item) => item.orderId === orderA.id && item.status === "pending");
assert.ok(task);
const verifiedReceipt = confirmDemoReceipt(customerClaim, task.id);
assert.equal(verifiedReceipt.workers.find((worker) => worker.id === neverAssigned.id).physicalStatus, "returned_verified");
assert.equal(verifiedReceipt.workers.find((worker) => worker.id === neverAssigned.id).readiness, "pending_review");
assert.equal(checkWorkerEligibility(verifiedReceipt.workers.find((worker) => worker.id === neverAssigned.id), "monthly", "2027-02-01", "2027-02-05").eligible, false, "verified return alone does not release a worker pending readiness clearance");
const cleared = clearOperationalReadiness(verifiedReceipt, neverAssigned.id);
assert.equal(checkWorkerEligibility(cleared.workers.find((worker) => worker.id === neverAssigned.id), "monthly", "2027-02-01", "2027-02-05").eligible, true, "reassignment becomes eligible only after return, readiness, service, date, and conflict checks pass");

console.log("Prototype invariant scenarios passed: 120-profile catalogue, new-worker eligibility, return/readiness separation, preserved risk reservation, assignment collision, idempotency, delivery separation, and customer-claim handling.");
