import { createInitialState, DEMO_DATE } from "@/fixtures/demo-data";
import type {
  DemoOrder,
  DemoState,
  DemoWorker,
  EligibilityResult,
  ReturnTask,
} from "@/types/demo";

export const DEMO_STORAGE_KEY = "an-local-prototype-v2";

function intervalsOverlap(startA: string, endA: string, startB: string, endB: string) {
  return startA <= endB && startB <= endA;
}

export function checkWorkerEligibility(
  worker: DemoWorker,
  serviceId: string,
  periodStart: string,
  periodEnd: string,
): EligibilityResult {
  if (!periodStart || !periodEnd || periodStart > periodEnd) {
    return { eligible: false, reason: "اختر فترة صحيحة قبل عرض النتيجة." };
  }

  if (!worker.serviceIds.includes(serviceId)) {
    return { eligible: false, reason: "الملف غير مناسب لنوع الخدمة المحدد." };
  }

  if (worker.previouslyAssigned && worker.physicalStatus !== "returned_verified") {
    return { eligible: false, reason: "عاملة سبق تخصيصها؛ العودة الفعلية لم تُتحقق بعد." };
  }

  if (worker.readiness !== "ready") {
    return {
      eligible: false,
      reason: worker.readiness === "pending_review" ? "الجاهزية التشغيلية قيد المراجعة." : "الجاهزية التشغيلية غير مكتملة.",
    };
  }

  if (worker.activeAssignment && worker.physicalStatus === "with_customer") {
    const assignmentEnd = worker.activeAssignment.expectedReturn;
    if (intervalsOverlap(periodStart, periodEnd, worker.activeAssignment.start, assignmentEnd)) {
      return {
        eligible: false,
        reason: worker.activeAssignment.overdue
          ? "إرجاع متأخر؛ الحيازة الفعلية ما زالت قائمة."
          : "تخصيص فعلي قائم يتعارض مع الفترة المختارة.",
      };
    }
  }

  const conflict = worker.reservations.find(
    (reservation) =>
      reservation.status === "confirmed" &&
      intervalsOverlap(periodStart, periodEnd, reservation.start, reservation.end),
  );
  if (conflict) {
    return {
      eligible: false,
      reason: conflict.risk
        ? "حجز مؤكد محفوظ ومعرّض لخطر تشغيلي؛ التسليم المتعارض متوقف."
        : "يوجد حجز مؤكد يتعارض مع الفترة المختارة.",
    };
  }

  return {
    eligible: true,
    reason: worker.previouslyAssigned
      ? "العودة الفعلية موثقة والجاهزية مكتملة؛ لا يظهر تعارض لهذه الفترة."
      : "لم يسبق تخصيصها؛ الجاهزية مكتملة ولا يظهر تعارض لهذه الفترة.",
  };
}

export function readDemoState(): DemoState {
  const baseline = createInitialState();
  if (typeof window === "undefined") return baseline;
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return baseline;
    const saved = JSON.parse(raw) as Partial<DemoState>;
    const savedOrders = Array.isArray(saved.orders)
      ? saved.orders.map((order) => {
          const previousDelivery = order as unknown as { deliveryStatus: string; handoverStatus?: DemoOrder["handoverStatus"] };
          return {
            ...order,
            deliveryStatus: previousDelivery.deliveryStatus === "handed_over" ? "scheduled" : previousDelivery.deliveryStatus,
            handoverStatus: previousDelivery.handoverStatus ?? (previousDelivery.deliveryStatus === "handed_over" ? "handed_over" : "not_handed_over"),
          } as DemoOrder;
        })
      : baseline.orders;
    return {
      ...baseline,
      ...saved,
      workers: Array.isArray(saved.workers)
        ? baseline.workers.map((worker) => {
            const savedWorker = saved.workers?.find((item) => item.id === worker.id);
            return savedWorker
              ? {
                  ...worker,
                  ...savedWorker,
                  name: worker.name,
                  nationality: worker.nationality,
                  portraitIndex: worker.portraitIndex,
                }
              : worker;
          })
        : baseline.workers,
      orders: savedOrders,
      returnTasks: Array.isArray(saved.returnTasks) ? saved.returnTasks : baseline.returnTasks,
      services: Array.isArray(saved.services) ? saved.services : baseline.services,
      promotions: Array.isArray(saved.promotions) ? saved.promotions : baseline.promotions,
    };
  } catch {
    return baseline;
  }
}

export function submitDemoRequest(
  state: DemoState,
  input: {
    serviceId: string;
    workerId?: string;
    periodStart: string;
    periodEnd: string;
    note: string;
    customerName: string;
    customerContact: string;
    paymentMethod?: "mada" | "visa" | "apple_pay";
  },
): DemoState {
  const requestedWorker = input.workerId ? state.workers.find((worker) => worker.id === input.workerId) : undefined;
  if (requestedWorker) {
    const eligibility = checkWorkerEligibility(requestedWorker, input.serviceId, input.periodStart, input.periodEnd);
    if (!eligibility.eligible) return state;
  }

  const nextNumber = 2600 + state.orders.filter((order) => order.id.startsWith("AN-26")).length;
  const service = state.services.find((item) => item.id === input.serviceId);
  const order: DemoOrder = {
    id: `AN-${nextNumber}`,
    customerName: input.customerName.trim(),
    customerContact: input.customerContact.trim(),
    serviceId: input.serviceId,
    requestedWorkerId: requestedWorker?.id,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    status: "submitted",
    contractStatus: "none",
    paymentStatus: "not_started",
    paymentSimulationStatus: "not_started",
    paymentMethod: input.paymentMethod,
    createdByCurrentCustomer: true,
    deliveryStatus: "not_scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "not_assigned",
    actualReturnStatus: "not_assigned",
    readinessStatus: requestedWorker?.readiness ?? "pending_review",
    returnRequested: false,
    totalLabel: service?.illustrativePrice ? `${service.illustrativePrice.toLocaleString("en-US")} ر.س` : "يحدد لاحقًا",
    createdLabel: "الآن",
    note: input.note || "طلب بانتظار المراجعة.",
  };

  return { ...state, orders: [order, ...state.orders] };
}

export function requestReturnVerification(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || !order.requestedWorkerId || order.assignmentStatus !== "active") return state;

  const alreadyPending = state.returnTasks.some((task) => task.orderId === orderId && task.status === "pending");
  const nextTasks = alreadyPending
    ? state.returnTasks
    : [
        {
          id: `RT-${String(state.returnTasks.length + 1).padStart(2, "0")}`,
          orderId,
          workerId: order.requestedWorkerId,
          customerClaimed: true,
          status: "pending" as const,
        },
        ...state.returnTasks,
      ];

  return {
    ...state,
    returnTasks: nextTasks,
    orders: state.orders.map((item) => (item.id === orderId ? { ...item, returnRequested: true } : item)),
  };
}

export function rejectDemoReturn(state: DemoState, taskId: string, reason: string): DemoState {
  return {
    ...state,
    returnTasks: state.returnTasks.map((task) =>
      task.id === taskId && task.status === "pending" ? { ...task, status: "rejected", reason } : task,
    ),
  };
}

export function confirmDemoReceipt(state: DemoState, taskId: string): DemoState {
  const task = state.returnTasks.find((item) => item.id === taskId);
  if (!task || task.status !== "pending") return state;
  const worker = state.workers.find((item) => item.id === task.workerId);
  if (!worker || !task.customerClaimed) return state;

  return {
    ...state,
    returnTasks: state.returnTasks.map((item) => (item.id === taskId ? { ...item, status: "verified" } : item)),
    workers: state.workers.map((item) =>
      item.id === task.workerId
        ? { ...item, physicalStatus: "returned_verified", readiness: "pending_review", activeAssignment: undefined }
        : item,
    ),
    orders: state.orders.map((item) =>
      item.id === task.orderId
        ? { ...item, actualReturnStatus: "returned_verified", assignmentStatus: "ended", readinessStatus: "pending_review" }
        : item,
    ),
  };
}

export function clearOperationalReadiness(state: DemoState, workerId: string): DemoState {
  const worker = state.workers.find((item) => item.id === workerId);
  if (!worker || worker.physicalStatus !== "returned_verified") return state;

  return {
    ...state,
    workers: state.workers.map((item) =>
      item.id === workerId ? { ...item, readiness: "ready", reservations: item.reservations.map((reservation) => ({ ...reservation, risk: false })) } : item,
    ),
    orders: state.orders.map((item) =>
      item.requestedWorkerId === workerId && item.assignmentStatus === "planned"
        ? { ...item, readinessStatus: "ready" }
        : item,
    ),
  };
}

export function appendDemoMessage(state: DemoState, message: string): DemoState {
  const cleaned = message.trim().slice(0, 280);
  if (!cleaned) return state;
  return { ...state, chatMessages: [...state.chatMessages, cleaned] };
}

export function updateOrderStatus(state: DemoState, orderId: string, status: DemoOrder["status"]): DemoState {
  return {
    ...state,
    orders: state.orders.map((order) => (order.id === orderId ? { ...order, status } : order)),
  };
}

export function recordDemoContractDraft(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || order.status !== "approved" || order.contractStatus !== "none") return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? { ...item, contractStatus: "draft" } : item),
  };
}

export function previewDemoPayment(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || order.paymentSimulationStatus === "previewed") return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? { ...item, paymentSimulationStatus: "previewed" } : item),
  };
}

export function scheduleDemoDelivery(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  const worker = order?.requestedWorkerId ? state.workers.find((item) => item.id === order.requestedWorkerId) : undefined;
  if (!order || order.status !== "approved" || order.deliveryStatus !== "not_scheduled" || !worker) return state;
  if (!checkWorkerEligibility(worker, order.serviceId, order.periodStart, order.periodEnd).eligible) return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? { ...item, deliveryStatus: "scheduled" } : item),
  };
}

export function confirmDemoHandover(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  const worker = order?.requestedWorkerId ? state.workers.find((item) => item.id === order.requestedWorkerId) : undefined;
  if (!order || order.status !== "approved" || order.deliveryStatus !== "scheduled" || order.handoverStatus !== "not_handed_over" || !worker) return state;
  if (!checkWorkerEligibility(worker, order.serviceId, order.periodStart, order.periodEnd).eligible) return state;
  const activeAssignment = {
    start: order.periodStart,
    expectedReturn: order.periodEnd,
    overdue: order.periodEnd < DEMO_DATE,
  };
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId
      ? { ...item, status: "active", handoverStatus: "handed_over", assignmentStatus: "active", actualReturnStatus: "with_customer" }
      : item),
    workers: state.workers.map((item) => item.id === worker.id
      ? { ...item, previouslyAssigned: true, physicalStatus: "with_customer", activeAssignment }
      : item),
  };
}

export function formatDemoDate(value: string) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function defaultPeriod() {
  return { start: "2026-12-18", end: "2026-12-20" };
}

export function isAfterDemoDate(value: string) {
  return value > DEMO_DATE;
}

export function findTaskForOrder(tasks: ReturnTask[], orderId: string) {
  return tasks.find((task) => task.orderId === orderId && task.status === "pending");
}
