import { createInitialState, DEMO_DATE } from "@/fixtures/demo-data";
import type {
  DemoMessageInput,
  DemoOrder,
  DemoState,
  DemoSupportConversation,
  DemoWorker,
  EligibilityResult,
  Reservation,
  ReturnTask,
  ServiceOffering,
  Promotion,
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
  excludeReservationId?: string,
): EligibilityResult {
  if (!periodStart || !periodEnd || periodStart > periodEnd) {
    return { eligible: false, reason: "اختر فترة صحيحة قبل عرض النتيجة." };
  }
  if (periodStart < DEMO_DATE) {
    return { eligible: false, reason: "اختر فترة تبدأ من تاريخ العرض أو بعده." };
  }

  if (worker.archived) {
    return { eligible: false, reason: "هذا الملف غير متاح للطلبات الجديدة في المعاينة." };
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
      reservation.id !== excludeReservationId &&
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
    const shouldMigrateInitialCatalog = (saved.schemaVersion ?? 1) < 3;
    const savedServices = Array.isArray(saved.services) ? saved.services : baseline.services;
    const services = shouldMigrateInitialCatalog
      ? [...savedServices, ...baseline.services.filter((service) => ["weekly", "long-term"].includes(service.id) && !savedServices.some((savedService) => savedService.id === service.id))]
      : savedServices;
    const savedStaff = Array.isArray(saved.staff) ? saved.staff : baseline.staff;
    const staff = shouldMigrateInitialCatalog
      ? [...savedStaff, ...baseline.staff.slice(4).filter((member) => !savedStaff.some((savedMember) => savedMember.id === member.id))]
      : savedStaff;
    const deletedWorkerIds = Array.isArray(saved.deletedWorkerIds) ? saved.deletedWorkerIds : [];
    const rawOrders = Array.isArray(saved.orders) ? saved.orders : baseline.orders;
    const customersById = new Map(baseline.customers.map((customer) => [customer.id, customer]));
    for (const customer of Array.isArray(saved.customers) ? saved.customers : []) customersById.set(customer.id, customer);
    const customersByName = new Map([...customersById.values()].map((customer) => [customer.name, customer]));
    for (const order of rawOrders) {
      if (customersByName.has(order.customerName)) continue;
      const customer = {
        id: nextSequence("customer-", [...customersById.values()]),
        name: order.customerName,
        contact: order.customerContact ?? "",
        createdLabel: order.createdLabel ?? "سجل سابق",
      };
      customersById.set(customer.id, customer);
      customersByName.set(customer.name, customer);
    }
    const customers = [...customersById.values()];
    const savedOrders = Array.isArray(saved.orders)
      ? saved.orders.map((order) => {
          const previousDelivery = order as unknown as { deliveryStatus: string; handoverStatus?: DemoOrder["handoverStatus"] };
          return {
            ...order,
            customerId: customersById.has(order.customerId ?? "") ? order.customerId : customersByName.get(order.customerName)?.id,
            deliveryStatus: previousDelivery.deliveryStatus === "handed_over" ? "scheduled" : previousDelivery.deliveryStatus,
            handoverStatus: previousDelivery.handoverStatus ?? (previousDelivery.deliveryStatus === "handed_over" ? "handed_over" : "not_handed_over"),
          } as DemoOrder;
        })
      : baseline.orders;
    const savedWorkers = Array.isArray(saved.workers)
      ? [
          ...baseline.workers.filter((worker) => !deletedWorkerIds.includes(worker.id)).map((worker) => {
            const savedWorker = saved.workers?.find((item) => item.id === worker.id);
            return savedWorker
              ? {
                  ...worker,
                  ...savedWorker,
                  name: savedWorker.name ?? worker.name,
                  nationality: savedWorker.nationality ?? worker.nationality,
                  portraitIndex: savedWorker.portraitIndex ?? worker.portraitIndex,
                  serviceIds: shouldMigrateInitialCatalog
                    ? [...new Set([...(savedWorker.serviceIds ?? worker.serviceIds), ...worker.serviceIds.filter((serviceId) => ["weekly", "long-term"].includes(serviceId))])]
                    : savedWorker.serviceIds ?? worker.serviceIds,
                }
              : worker;
          }),
          ...saved.workers.filter((worker) => !deletedWorkerIds.includes(worker.id) && !baseline.workers.some((baseWorker) => baseWorker.id === worker.id)),
        ]
      : baseline.workers.filter((worker) => !deletedWorkerIds.includes(worker.id));
    return {
      ...baseline,
      ...saved,
      schemaVersion: 3,
      currentCustomerId: customers.some((customer) => customer.id === saved.currentCustomerId)
        ? saved.currentCustomerId
        : customers.find((customer) => rawOrders.some((order) => order.createdByCurrentCustomer && order.customerName === customer.name))?.id ?? baseline.currentCustomerId,
      customers,
      staff,
      deletedWorkerIds,
      workers: savedWorkers,
      orders: savedOrders,
      returnTasks: Array.isArray(saved.returnTasks) ? saved.returnTasks : baseline.returnTasks,
      services,
      promotions: Array.isArray(saved.promotions) ? saved.promotions : baseline.promotions,
      supportConversations: Array.isArray(saved.supportConversations) ? saved.supportConversations : baseline.supportConversations,
    };
  } catch {
    return baseline;
  }
}

function nextSequence(prefix: string, values: Array<{ id: string }>, initial = 1) {
  const highest = values.reduce((max, value) => {
    const match = value.id.match(new RegExp(`^${prefix}(\\d+)$`));
    return match ? Math.max(max, Number(match[1])) : max;
  }, initial - 1);
  return `${prefix}${String(highest + 1).padStart(3, "0")}`;
}

function nextOrderId(orders: DemoOrder[]) {
  const highest = orders.reduce((max, order) => {
    const match = order.id.match(/^AN-(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 2599);
  return `AN-${highest + 1}`;
}

export function createDemoCustomerAccount(
  state: DemoState,
  input: { name: string; contact: string; email?: string },
  makeCurrent = true,
): DemoState {
  const name = input.name.trim().slice(0, 80);
  const contact = input.contact.trim().slice(0, 30);
  if (!name || !contact) return state;
  const duplicate = state.customers.find((customer) => !customer.archived && customer.contact === contact);
  if (duplicate) return makeCurrent
    ? { ...state, currentCustomerId: duplicate.id, role: "customer", signedIn: true }
    : state;
  const customer = {
    id: nextSequence("customer-", state.customers),
    name,
    contact,
    email: input.email?.trim().slice(0, 120) || undefined,
    createdLabel: "الآن",
  };
  if (!makeCurrent) return { ...state, customers: [customer, ...state.customers] };
  return {
    ...state,
    customers: [customer, ...state.customers],
    currentCustomerId: customer.id,
    role: "customer",
    signedIn: true,
  };
}

export function updateDemoCustomer(
  state: DemoState,
  customerId: string,
  changes: { name?: string; contact?: string; email?: string; archived?: boolean },
): DemoState {
  const customer = state.customers.find((item) => item.id === customerId && (!item.archived || changes.archived === false));
  if (!customer) return state;
  const name = changes.name?.trim().slice(0, 80) || customer.name;
  const contact = changes.contact?.trim().slice(0, 30) || customer.contact;
  const email = changes.email === undefined ? customer.email : changes.email.trim().slice(0, 120) || undefined;
  return {
    ...state,
    customers: state.customers.map((item) => item.id === customerId ? { ...item, name, contact, email, archived: changes.archived ?? item.archived } : item),
    orders: state.orders.map((order) => order.customerId === customerId ? { ...order, customerName: name, customerContact: contact } : order),
  };
}

export function deleteDemoCustomer(state: DemoState, customerId: string): DemoState {
  const referenced = state.orders.some((order) => order.customerId === customerId);
  const customers = referenced
    ? state.customers.map((customer) => customer.id === customerId ? { ...customer, archived: true } : customer)
    : state.customers.filter((customer) => customer.id !== customerId);
  const nextCustomerId = state.currentCustomerId === customerId ? customers.find((customer) => !customer.archived)?.id : state.currentCustomerId;
  return { ...state, customers, currentCustomerId: nextCustomerId };
}

export function createDemoStaffMember(
  state: DemoState,
  input: { name: string; department: string; role: string; scope?: string },
): DemoState {
  const name = input.name.trim().slice(0, 80);
  const department = input.department.trim().slice(0, 60);
  if (!name || !department) return state;
  const member = {
    id: nextSequence("staff-", state.staff),
    name,
    department,
    role: input.role.trim().slice(0, 60) || "منسقة",
    status: "active" as const,
    scope: input.scope?.trim().slice(0, 120) || "نطاق تجريبي محدود",
    permissions: [false, false, false, false],
  };
  return { ...state, staff: [member, ...state.staff] };
}

export function updateDemoStaffMember(
  state: DemoState,
  staffId: string,
  changes: Partial<Pick<DemoState["staff"][number], "name" | "department" | "role" | "status" | "scope">>,
): DemoState {
  return {
    ...state,
    staff: state.staff.map((member) => member.id === staffId ? { ...member, ...changes } : member),
  };
}

export function toggleDemoStaffPermission(state: DemoState, staffId: string, permissionIndex: number): DemoState {
  return {
    ...state,
    staff: state.staff.map((member) => member.id === staffId && member.status === "active"
      ? { ...member, permissions: member.permissions.map((enabled, index) => index === permissionIndex ? !enabled : enabled) }
      : member),
  };
}

export function deleteDemoStaffMember(state: DemoState, staffId: string): DemoState {
  return { ...state, staff: state.staff.filter((member) => member.id !== staffId) };
}

export function createDemoWorker(
  state: DemoState,
  input: Pick<DemoWorker, "name" | "nationality" | "languages" | "experienceYears" | "skills" | "serviceIds" | "bio">,
): DemoState {
  const name = input.name.trim().slice(0, 80);
  const serviceIds = input.serviceIds.filter((id) => state.services.some((service) => service.id === id));
  if (!name || !serviceIds.length) return state;
  const id = nextSequence("w-", [...state.workers, ...(state.deletedWorkerIds ?? []).map((deletedId) => ({ id: deletedId }))], 201);
  const worker = {
    id,
    reference: `AN-W-${id.slice(2)}`,
    name,
    nationality: input.nationality.trim().slice(0, 60),
    languages: input.languages.filter(Boolean).slice(0, 6),
    experienceYears: Math.max(0, Math.min(60, input.experienceYears)),
    skills: input.skills.filter(Boolean).slice(0, 8),
    serviceIds,
    portraitIndex: state.workers.length % 8,
    previouslyAssigned: false,
    physicalStatus: "not_assigned" as const,
    readiness: "ready" as const,
    reservations: [],
    bio: input.bio.trim().slice(0, 300),
  };
  return { ...state, workers: [worker, ...state.workers] };
}

export function updateDemoWorkerProfile(
  state: DemoState,
  workerId: string,
  changes: Partial<Pick<DemoWorker, "name" | "nationality" | "languages" | "experienceYears" | "skills" | "serviceIds" | "bio" | "archived">>,
): DemoState {
  return {
    ...state,
    workers: state.workers.map((worker) => worker.id === workerId ? {
      ...worker,
      ...changes,
      name: changes.name?.trim().slice(0, 80) || worker.name,
      nationality: changes.nationality?.trim().slice(0, 60) || worker.nationality,
      languages: changes.languages?.filter(Boolean).slice(0, 6) ?? worker.languages,
      skills: changes.skills?.filter(Boolean).slice(0, 8) ?? worker.skills,
      serviceIds: changes.serviceIds?.filter((id) => state.services.some((service) => service.id === id)) ?? worker.serviceIds,
      bio: changes.bio?.trim().slice(0, 300) ?? worker.bio,
    } : worker),
  };
}

export function deleteDemoWorker(state: DemoState, workerId: string): DemoState {
  const worker = state.workers.find((item) => item.id === workerId);
  if (!worker) return state;
  const hasHistory = !canDeleteDemoWorker(worker, state);
  return {
    ...state,
    workers: hasHistory
      ? state.workers.map((worker) => worker.id === workerId ? { ...worker, archived: true } : worker)
      : state.workers.filter((worker) => worker.id !== workerId),
    deletedWorkerIds: hasHistory ? state.deletedWorkerIds ?? [] : [...new Set([...(state.deletedWorkerIds ?? []), workerId])],
  };
}

export function canDeleteDemoWorker(worker: DemoWorker, state: DemoState) {
  return !state.orders.some((order) => order.requestedWorkerId === worker.id)
    && !state.returnTasks.some((task) => task.workerId === worker.id)
    && !worker.activeAssignment
    && !worker.previouslyAssigned
    && worker.physicalStatus === "not_assigned"
    && worker.reservations.length === 0;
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
  const service = state.services.find((item) => item.id === input.serviceId && item.visible);
  if (!service) return state;
  const isRecruitment = service.category === "recruitment";
  if (!isRecruitment && (!input.periodStart || !input.periodEnd || input.periodStart < DEMO_DATE || input.periodStart > input.periodEnd)) return state;
  const requestedWorker = input.workerId ? state.workers.find((worker) => worker.id === input.workerId) : undefined;
  if (input.workerId && !requestedWorker) return state;
  if (requestedWorker) {
    const eligibility = checkWorkerEligibility(requestedWorker, input.serviceId, input.periodStart, input.periodEnd);
    if (!eligibility.eligible) return state;
  }

  const orderId = nextOrderId(state.orders);
  let customer = state.customers.find((item) => item.id === state.currentCustomerId && !item.archived);
  if (state.role !== "customer" || !state.signedIn) {
    customer = state.customers.find((item) => !item.archived && item.contact === input.customerContact.trim());
  }
  const nextCustomer = customer ?? {
    id: nextSequence("customer-", state.customers),
    name: input.customerName.trim().slice(0, 80),
    contact: input.customerContact.trim().slice(0, 30),
    createdLabel: "الآن",
  };
  const order: DemoOrder = {
    id: orderId,
    customerId: nextCustomer.id,
    customerName: customer?.name ?? input.customerName.trim(),
    customerContact: customer?.contact ?? input.customerContact.trim(),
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

  return {
    ...state,
    currentCustomerId: state.role === "customer" && state.signedIn ? state.currentCustomerId : nextCustomer.id,
    role: "customer",
    signedIn: true,
    customers: customer ? state.customers : [nextCustomer, ...state.customers],
    orders: [order, ...state.orders],
  };
}

export function createDemoOrderForCustomer(
  state: DemoState,
  input: { customerId: string; serviceId: string; workerId?: string; periodStart: string; periodEnd: string; note: string },
): DemoState {
  const customer = state.customers.find((item) => item.id === input.customerId && !item.archived);
  const service = state.services.find((item) => item.id === input.serviceId && item.visible);
  const worker = input.workerId ? state.workers.find((item) => item.id === input.workerId && !item.archived) : undefined;
  if (!customer || !service || input.workerId && !worker) return state;
  if (service.category !== "recruitment" && (!input.periodStart || !input.periodEnd || input.periodStart < DEMO_DATE || input.periodStart > input.periodEnd)) return state;
  if (worker && !checkWorkerEligibility(worker, service.id, input.periodStart, input.periodEnd).eligible) return state;
  const order: DemoOrder = {
    id: nextOrderId(state.orders),
    customerId: customer.id,
    customerName: customer.name,
    customerContact: customer.contact,
    serviceId: service.id,
    requestedWorkerId: worker?.id,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    status: "submitted",
    contractStatus: "none",
    paymentStatus: "not_started",
    paymentSimulationStatus: "not_started",
    deliveryStatus: "not_scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "not_assigned",
    actualReturnStatus: "not_assigned",
    readinessStatus: worker?.readiness ?? "pending_review",
    returnRequested: false,
    totalLabel: service.illustrativePrice ? `${service.illustrativePrice.toLocaleString("en-US")} ر.س` : "يحدد بعد مراجعة الطلب",
    createdLabel: "الآن",
    note: input.note.trim().slice(0, 280) || "طلب أضافه الفريق بانتظار المراجعة.",
  };
  return { ...state, currentCustomerId: customer.id, orders: [order, ...state.orders] };
}

export function canDeleteDemoOrder(order: DemoOrder, state: DemoState) {
  return order.assignmentStatus === "not_assigned"
    && order.handoverStatus === "not_handed_over"
    && order.contractStatus === "none"
    && order.paymentStatus === "not_started"
    && !state.returnTasks.some((task) => task.orderId === order.id);
}

export function updateDemoOrderRequest(
  state: DemoState,
  orderId: string,
  changes: { serviceId: string; workerId?: string; periodStart: string; periodEnd: string; note: string },
): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  const service = state.services.find((item) => item.id === changes.serviceId && item.visible);
  const worker = changes.workerId ? state.workers.find((item) => item.id === changes.workerId && !item.archived) : undefined;
  if (!order || !service || !["submitted", "under_review"].includes(order.status)
    || order.assignmentStatus !== "not_assigned" || order.contractStatus !== "none" || order.paymentStatus !== "not_started") return state;
  if (service.category !== "recruitment" && (!changes.periodStart || !changes.periodEnd || changes.periodStart < DEMO_DATE || changes.periodStart > changes.periodEnd)) return state;
  if (changes.workerId && !worker) return state;
  if (worker && !checkWorkerEligibility(worker, service.id, changes.periodStart, changes.periodEnd).eligible) return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? {
      ...item,
      serviceId: service.id,
      requestedWorkerId: worker?.id,
      periodStart: changes.periodStart,
      periodEnd: changes.periodEnd,
      readinessStatus: worker?.readiness ?? item.readinessStatus,
      totalLabel: service.illustrativePrice ? `${service.illustrativePrice.toLocaleString("en-US")} ر.س` : "يحدد بعد مراجعة الطلب",
      note: changes.note.trim().slice(0, 280),
    } : item),
  };
}

export function deleteDemoOrder(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || !canDeleteDemoOrder(order, state)) return state;
  return { ...state, orders: state.orders.filter((item) => item.id !== orderId) };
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
        ? { ...item, physicalStatus: "returned_verified", readiness: "pending_review", activeAssignment: undefined, reservations: item.reservations.filter((reservation) => reservation.id !== task.orderId) }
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

export function sendDemoSupportMessage(state: DemoState, input: DemoMessageInput): DemoState {
  const message = input.message.trim().slice(0, 500);
  if (!message) return state;

  if (input.conversationId) {
    const conversation = state.supportConversations.find((item) => item.id === input.conversationId);
    if (!conversation || conversation.status === "closed" || (input.sender === "customer" && conversation.customerId !== state.currentCustomerId)) return state;
    const nextMessage = {
      id: nextSequence(`${conversation.id}-M`, conversation.messages),
      sender: input.sender,
      message,
      createdLabel: "الآن",
    } as const;
    return {
      ...state,
      supportConversations: state.supportConversations.map((item) =>
        item.id === conversation.id ? { ...item, messages: [...item.messages, nextMessage] } : item,
      ),
    };
  }

  if (input.sender !== "customer" || !state.currentCustomerId) return state;
  const relatedOrder = input.orderId
    ? state.orders.find((order) => order.id === input.orderId && order.customerId === state.currentCustomerId)
    : undefined;
  const id = nextSequence("SC-", state.supportConversations);
  const conversation: DemoSupportConversation = {
    id,
    customerId: state.currentCustomerId,
    orderId: relatedOrder?.id,
    subject: input.subject?.trim().slice(0, 80) || "استفسار جديد",
    status: "open",
    createdLabel: "الآن",
    messages: [{ id: `${id}-M1`, sender: "customer", message, createdLabel: "الآن" }],
  };
  return { ...state, supportConversations: [conversation, ...state.supportConversations] };
}

export function updateDemoSupportStatus(
  state: DemoState,
  conversationId: string,
  status: DemoSupportConversation["status"],
): DemoState {
  return {
    ...state,
    supportConversations: state.supportConversations.map((conversation) =>
      conversation.id === conversationId ? { ...conversation, status } : conversation,
    ),
  };
}

export function updateOrderStatus(state: DemoState, orderId: string, status: DemoOrder["status"]): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || !((order.status === "submitted" && status === "under_review") || (order.status === "under_review" && status === "approved"))) return state;
  if (status === "approved" && order.requestedWorkerId) {
    const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
    if (!worker || !checkWorkerEligibility(worker, order.serviceId, order.periodStart, order.periodEnd).eligible) return state;
  }
  return {
    ...state,
    orders: state.orders.map((order) => (order.id === orderId ? { ...order, status } : order)),
  };
}

export function planDemoAssignment(state: DemoState, orderId: string, workerId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  const worker = state.workers.find((item) => item.id === workerId && !item.archived);
  if (!order || !worker || order.status !== "approved" || order.deliveryStatus !== "not_scheduled"
    || order.handoverStatus !== "not_handed_over" || order.assignmentStatus !== "not_assigned") return state;
  if (!checkWorkerEligibility(worker, order.serviceId, order.periodStart, order.periodEnd, order.id).eligible) return state;
  const reservation: Reservation = {
    id: order.id,
    start: order.periodStart,
    end: order.periodEnd,
    status: "confirmed",
    label: "حجز معتمد مرتبط بالطلب",
  };
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId
      ? { ...item, requestedWorkerId: worker.id, assignmentStatus: "planned", readinessStatus: worker.readiness }
      : item),
    workers: state.workers.map((item) => item.id === worker.id
      ? { ...item, reservations: [...item.reservations.filter((existing) => existing.id !== order.id), reservation] }
      : item),
  };
}

export function updateDemoDraftContractNote(state: DemoState, orderId: string, note: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || order.contractStatus !== "draft") return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? { ...item, contractNote: note.trim().slice(0, 280) } : item),
  };
}

export function deleteDemoContractDraft(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || order.contractStatus !== "draft" || order.handoverStatus === "handed_over") return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? { ...item, contractStatus: "none", contractNote: undefined } : item),
  };
}

export function createDemoService(
  state: DemoState,
  input: { name: string; category: ServiceOffering["category"]; duration: string; description: string },
): DemoState {
  const name = input.name.trim().slice(0, 80);
  if (!name) return state;
  const service: ServiceOffering = {
    id: nextSequence("service-", state.services),
    name,
    category: input.category,
    duration: input.duration.trim().slice(0, 80) || "تحدد بعد مراجعة الشركة",
    description: input.description.trim().slice(0, 240),
    illustrativePrice: 0,
    visible: true,
  };
  return { ...state, services: [service, ...state.services] };
}

export function updateDemoService(
  state: DemoState,
  serviceId: string,
  changes: Partial<Pick<ServiceOffering, "name" | "category" | "duration" | "description" | "illustrativePrice" | "visible">>,
): DemoState {
  return {
    ...state,
    services: state.services.map((service) => service.id === serviceId ? {
      ...service,
      ...changes,
      name: changes.name?.trim().slice(0, 80) || service.name,
      duration: changes.duration?.trim().slice(0, 80) || service.duration,
      description: changes.description?.trim().slice(0, 240) ?? service.description,
      illustrativePrice: changes.illustrativePrice === undefined ? service.illustrativePrice : Math.max(0, changes.illustrativePrice),
    } : service),
  };
}

export function canDeleteDemoService(state: DemoState, serviceId: string) {
  return !state.orders.some((order) => order.serviceId === serviceId)
    && !state.workers.some((worker) => worker.serviceIds.includes(serviceId));
}

export function deleteDemoService(state: DemoState, serviceId: string): DemoState {
  if (!canDeleteDemoService(state, serviceId)) return state;
  return { ...state, services: state.services.filter((service) => service.id !== serviceId) };
}

export function createDemoPromotion(
  state: DemoState,
  input: Pick<Promotion, "title" | "copy" | "kind" | "cta">,
): DemoState {
  const title = input.title.trim().slice(0, 64);
  if (!title) return state;
  const promotion: Promotion = {
    id: nextSequence("promo-", state.promotions),
    title,
    copy: input.copy.trim().slice(0, 120),
    kind: input.kind,
    enabled: false,
    start: DEMO_DATE,
    end: DEMO_DATE,
    cta: input.cta.trim().slice(0, 50) || "استكشاف الخدمات",
  };
  return { ...state, promotions: [promotion, ...state.promotions] };
}

export function deleteDemoPromotion(state: DemoState, promotionId: string): DemoState {
  return { ...state, promotions: state.promotions.filter((promotion) => promotion.id !== promotionId) };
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
  if (!order || order.status !== "approved" || order.assignmentStatus !== "planned" || order.deliveryStatus !== "not_scheduled" || !worker) return state;
  if (!checkWorkerEligibility(worker, order.serviceId, order.periodStart, order.periodEnd, order.id).eligible) return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? { ...item, deliveryStatus: "scheduled" } : item),
  };
}

export function confirmDemoHandover(state: DemoState, orderId: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  const worker = order?.requestedWorkerId ? state.workers.find((item) => item.id === order.requestedWorkerId) : undefined;
  if (!order || order.status !== "approved" || order.assignmentStatus !== "planned" || order.deliveryStatus !== "scheduled" || order.handoverStatus !== "not_handed_over" || !worker) return state;
  if (!checkWorkerEligibility(worker, order.serviceId, order.periodStart, order.periodEnd, order.id).eligible) return state;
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
