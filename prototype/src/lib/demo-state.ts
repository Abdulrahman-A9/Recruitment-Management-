import { createInitialState, DEMO_BASE_DATE, getDemoDate, initialDocumentReviews, rebaseDemoStateDate } from "@/fixtures/demo-data";
import type {
  DemoMessageInput,
  DemoOrder,
  DemoStaffAuditAction,
  DemoStaffAuditEvent,
  DemoStaffPermission,
  DemoState,
  DemoSupportConversation,
  DemoWorker,
  EligibilityResult,
  Reservation,
  ReturnTask,
  ServiceOffering,
  ServiceDurationUnit,
  Promotion,
  RequestStatus,
} from "@/types/demo";

export const DEMO_STORAGE_KEY = "an-local-prototype-v2";
export const DEMO_STAFF_PERMISSION_KEYS: DemoStaffPermission[] = [
  "requests.read",
  "requests.review",
  "customers.read",
  "customers.update",
  "workforce.read",
  "workforce.update",
  "returns.review",
  "contracts.read",
  "contracts.drafts.manage",
  "finance.read",
  "support.manage",
  "reports.read",
  "content.manage",
  "employees.read",
  "employees.manage",
];

const legacyStaffPermissionMap: DemoStaffPermission[][] = [
  ["requests.read", "customers.read", "workforce.read"],
  ["requests.review"],
  ["returns.review"],
  ["finance.read"],
];

function normalizeStaffPermissions(value: unknown): DemoStaffPermission[] {
  if (!Array.isArray(value)) return [];
  if (value.length > 0 && value.every((item) => typeof item === "boolean")) {
    return [...new Set(value.flatMap((enabled, index) => enabled ? legacyStaffPermissionMap[index] ?? [] : []))];
  }
  return [...new Set(value.filter((item): item is DemoStaffPermission =>
    typeof item === "string" && DEMO_STAFF_PERMISSION_KEYS.includes(item as DemoStaffPermission),
  ))];
}

const staffPermissionLabels: Record<DemoStaffPermission, string> = {
  "requests.read": "عرض الطلبات",
  "requests.review": "مراجعة الطلبات",
  "customers.read": "عرض العملاء",
  "customers.update": "تعديل بيانات العملاء",
  "workforce.read": "عرض ملفات العاملات",
  "workforce.update": "تعديل ملفات العاملات",
  "returns.review": "مراجعة طلبات العودة",
  "contracts.read": "عرض العقود",
  "contracts.drafts.manage": "إدارة مسودات العقود",
  "finance.read": "عرض السجلات المالية",
  "support.manage": "إدارة محادثات الدعم",
  "reports.read": "عرض التقارير",
  "content.manage": "إدارة محتوى الموقع",
  "employees.read": "عرض الموظفين",
  "employees.manage": "إدارة الموظفين والصلاحيات",
};
export const DEMO_PROMOTION_IMAGES = [
  "/demo-assets/services-hero.jpg",
  "/demo-assets/service-scenes.jpg",
  "/demo-assets/hero-interior.jpg",
  "/demo-assets/campaign-banner-wide.png",
] as const;

export function safeDemoPromotionImage(imageUrl?: string) {
  return DEMO_PROMOTION_IMAGES.includes(imageUrl as typeof DEMO_PROMOTION_IMAGES[number])
    ? imageUrl as typeof DEMO_PROMOTION_IMAGES[number]
    : DEMO_PROMOTION_IMAGES[0];
}

export function safeDemoPromotionHref(href?: string): "/services" | "/workers" | "/book" {
  return href === "/workers" || href === "/book" ? href : "/services";
}

const durationUnitByCategory: Partial<Record<ServiceOffering["category"], ServiceDurationUnit>> = {
  hourly: "hour",
  daily: "day",
  weekly: "week",
  monthly: "month",
  long_term: "year",
};

function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function calculateServicePeriod(category: ServiceOffering["category"], start: string, amount: number, startTime?: string) {
  const unit = durationUnitByCategory[category];
  if (!unit || !isValidDateKey(start) || !Number.isSafeInteger(amount) || amount < 1) return null;
  const anchor = new Date(`${start}T12:00:00.000Z`);
  if (unit === "hour") {
    if (!startTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return null;
    const [hours, minutes] = startTime.split(":").map(Number);
    const durationMinutes = amount * 60;
    if (!Number.isSafeInteger(durationMinutes)) return null;
    const calendarDays = Math.floor((hours * 60 + minutes + durationMinutes) / 1440);
    if (!Number.isSafeInteger(calendarDays)) return null;
    anchor.setUTCDate(anchor.getUTCDate() + calendarDays);
  } else if (unit === "day" || unit === "week") {
    const durationDays = unit === "day" ? amount : amount * 7;
    if (!Number.isSafeInteger(durationDays)) return null;
    anchor.setUTCDate(anchor.getUTCDate() + durationDays - 1);
  } else {
    const months = unit === "month" ? amount : amount * 12;
    if (!Number.isSafeInteger(months)) return null;
    const year = anchor.getUTCFullYear();
    const month = anchor.getUTCMonth() + months;
    const day = anchor.getUTCDate();
    const targetYear = year + Math.floor(month / 12);
    const targetMonth = month % 12;
    if (targetYear > 9999) return null;
    const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    anchor.setUTCFullYear(targetYear, targetMonth, Math.min(day, lastDay));
    anchor.setUTCDate(anchor.getUTCDate() - 1);
  }
  if (!Number.isFinite(anchor.getTime())) return null;
  const end = anchor.toISOString().slice(0, 10);
  return { end, unit, amount };
}

export function validateBookingAppointments(input: {
  serviceAddress: string;
  serviceStart: string;
  serviceEnd: string;
  handoverDate: string;
  handoverTime: string;
  returnAppointmentDate: string;
  returnAppointmentTime: string;
}, today = getDemoDate()) {
  if (!input.serviceAddress.trim()) return { valid: false, reason: "أدخلي عنوان الخدمة في الطلب التجريبي." };
  const timeIsValid = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (!isValidDateKey(input.serviceStart) || !isValidDateKey(input.serviceEnd) || input.serviceStart > input.serviceEnd) return { valid: false, reason: "فترة الخدمة المحددة غير صالحة." };
  if (!isValidDateKey(input.handoverDate) || input.handoverDate < today || !timeIsValid(input.handoverTime)) return { valid: false, reason: "اختاري تفضيل موعد تسليم صالحًا من تاريخ اليوم أو بعده." };
  if (input.handoverDate !== input.serviceStart) return { valid: false, reason: "موعد التسليم المفضل يجب أن يوافق بداية الفترة المطلوبة." };
  if (!isValidDateKey(input.returnAppointmentDate) || input.returnAppointmentDate < today || !timeIsValid(input.returnAppointmentTime)) return { valid: false, reason: "اختاري تفضيل موعد عودة صالحًا من تاريخ اليوم أو بعده." };
  if (input.returnAppointmentDate < input.serviceEnd) return { valid: false, reason: "موعد العودة المفضل لا يسبق نهاية الفترة المطلوبة." };
  if (input.returnAppointmentDate === input.handoverDate && input.returnAppointmentTime <= input.handoverTime) return { valid: false, reason: "وقت العودة المفضل يكون بعد وقت التسليم في اليوم نفسه." };
  return { valid: true, reason: "" };
}

function intervalsOverlap(startA: string, endA: string, startB: string, endB: string) {
  return startA <= endB && startB <= endA;
}

export function checkWorkerEligibility(
  worker: DemoWorker,
  serviceId: string,
  periodStart: string,
  periodEnd: string,
  excludeReservationId?: string,
  today = getDemoDate(),
): EligibilityResult {
  if (!periodStart || !periodEnd || periodStart > periodEnd) {
    return { eligible: false, reason: "اختر فترة صحيحة قبل عرض النتيجة." };
  }
  if (periodStart < today) {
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
    const combinedStaff = shouldMigrateInitialCatalog
      ? [...savedStaff, ...baseline.staff.slice(4).filter((member) => !savedStaff.some((savedMember) => savedMember.id === member.id))]
      : savedStaff;
    const staff = combinedStaff.map((member) => ({
      ...member,
      permissions: normalizeStaffPermissions((member as unknown as { permissions?: unknown }).permissions),
    }));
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
    const restored: DemoState = {
      ...baseline,
      ...saved,
      schemaVersion: 5,
      demoDate: saved.demoDate ?? DEMO_BASE_DATE,
      currentCustomerId: customers.some((customer) => customer.id === saved.currentCustomerId)
        ? saved.currentCustomerId
        : customers.find((customer) => rawOrders.some((order) => order.createdByCurrentCustomer && order.customerName === customer.name))?.id ?? baseline.currentCustomerId,
      customers,
      staff,
      staffAuditEvents: Array.isArray(saved.staffAuditEvents)
        ? saved.staffAuditEvents.filter((event): event is DemoStaffAuditEvent => Boolean(
            event && typeof event.id === "string" && typeof event.staffId === "string"
            && typeof event.staffName === "string" && typeof event.detail === "string"
            && typeof event.createdAt === "string",
          ))
        : baseline.staffAuditEvents ?? [],
      deletedWorkerIds,
      workers: savedWorkers,
      orders: savedOrders,
      returnTasks: Array.isArray(saved.returnTasks) ? saved.returnTasks : baseline.returnTasks,
      services,
      promotions: Array.isArray(saved.promotions)
        ? saved.promotions.map((promotion, index) => ({
            ...promotion,
            sortOrder: Number.isSafeInteger(promotion.sortOrder) && (promotion.sortOrder ?? 0) > 0 ? promotion.sortOrder : index + 1,
            href: safeDemoPromotionHref(promotion.href),
            imageUrl: safeDemoPromotionImage(promotion.imageUrl),
          }))
        : baseline.promotions,
      supportConversations: Array.isArray(saved.supportConversations) ? saved.supportConversations : baseline.supportConversations,
      documentReviews: Array.isArray(saved.documentReviews) ? saved.documentReviews : initialDocumentReviews,
    };
    return rebaseDemoStateDate(restored, getDemoDate());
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
  input: { name: string; department: string; role: string; scope?: string; permissions?: DemoStaffPermission[] },
): DemoState {
  const name = input.name.trim().slice(0, 80);
  const department = input.department.trim().slice(0, 60);
  if (!name || !department) return state;
  const member: DemoState["staff"][number] = {
    id: nextSequence("staff-", state.staff),
    name,
    department,
    role: input.role.trim().slice(0, 60) || "منسقة",
    status: "active" as const,
    scope: input.scope?.trim().slice(0, 120) || "",
    permissions: normalizeStaffPermissions(input.permissions),
  };
  const event = createStaffAuditEvent(state, member.id, member.name, "created", "إضافة سجل موظف جديد.");
  return { ...state, staff: [member, ...state.staff], staffAuditEvents: [event, ...(state.staffAuditEvents ?? [])] };
}

export function updateDemoStaffMember(
  state: DemoState,
  staffId: string,
  changes: Partial<Pick<DemoState["staff"][number], "name" | "department" | "role" | "status" | "scope" | "permissions">>,
): DemoState {
  const previous = state.staff.find((member) => member.id === staffId);
  if (!previous) return state;
  const safeChanges = { ...changes };
  if (changes.permissions) safeChanges.permissions = normalizeStaffPermissions(changes.permissions);
  const updated = { ...previous, ...safeChanges };
  const events: DemoStaffAuditEvent[] = [];
  const pushEvent = (action: DemoStaffAuditAction, detail: string) => {
    events.push(createStaffAuditEvent(state, staffId, previous.name, action, detail));
  };

  const changedFields = (["name", "department", "role", "scope"] as const)
    .filter((field) => safeChanges[field] !== undefined && safeChanges[field] !== previous[field]);
  if (changedFields.length) pushEvent("updated", `تحديث بيانات الموظف: ${changedFields.map((field) => ({
    name: "الاسم",
    department: "القسم",
    role: "المسمى الوظيفي",
    scope: "نطاق العمل",
  }[field])).join("، ")}.`);

  if (previous.status !== updated.status) {
    pushEvent(updated.status === "suspended" ? "deactivated" : "reactivated", updated.status === "suspended" ? "إيقاف وصول الموظف في سجل الشركة." : "إعادة تفعيل وصول الموظف في سجل الشركة.");
  }

  const previousPermissions = new Set(previous.permissions);
  const nextPermissions = new Set(updated.permissions);
  for (const permission of nextPermissions) {
    if (!previousPermissions.has(permission)) pushEvent("permission_granted", `منح صلاحية: ${staffPermissionLabels[permission]}.`);
  }
  for (const permission of previousPermissions) {
    if (!nextPermissions.has(permission)) pushEvent("permission_revoked", `سحب صلاحية: ${staffPermissionLabels[permission]}.`);
  }

  if (!events.length) return state;
  return {
    ...state,
    staff: state.staff.map((member) => member.id === staffId ? updated : member),
    staffAuditEvents: [...events.reverse(), ...(state.staffAuditEvents ?? [])].slice(0, 120),
  };
}

function createStaffAuditEvent(
  state: DemoState,
  staffId: string,
  staffName: string,
  action: DemoStaffAuditAction,
  detail: string,
): DemoStaffAuditEvent {
  const events = state.staffAuditEvents ?? [];
  return {
    id: nextSequence("STA-", events),
    staffId,
    staffName,
    action,
    detail,
    actor: state.role,
    createdAt: new Date().toISOString(),
  };
}

export function toggleDemoStaffPermission(state: DemoState, staffId: string, permission: DemoStaffPermission): DemoState {
  const member = state.staff.find((item) => item.id === staffId);
  if (!member || member.status !== "active" || !DEMO_STAFF_PERMISSION_KEYS.includes(permission)) return state;
  const permissions = member.permissions.includes(permission)
    ? member.permissions.filter((item) => item !== permission)
    : [...member.permissions, permission];
  return updateDemoStaffMember(state, staffId, { permissions });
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
    countryPreference?: string;
    periodStart: string;
    periodEnd: string;
    note: string;
    customerName: string;
    customerContact: string;
    paymentMethod?: "mada" | "visa" | "apple_pay";
    durationAmount?: number;
    serviceStartTime?: string;
    serviceAddress?: string;
    handoverDate?: string;
    handoverTime?: string;
    returnAppointmentDate?: string;
    returnAppointmentTime?: string;
  },
): DemoState {
  const service = state.services.find((item) => item.id === input.serviceId && item.visible);
  if (!service) return state;
  const isRecruitment = service.category === "recruitment";
  if (!input.customerName.trim() || !input.customerContact.trim()) return state;
  const countryPreference = input.countryPreference?.trim().slice(0, 80) ?? "";
  if (isRecruitment && (!countryPreference || input.workerId)) return state;
  const servicePeriod = isRecruitment
    ? null
    : calculateServicePeriod(service.category, input.periodStart, input.durationAmount ?? Number.NaN, input.serviceStartTime);
  if (!isRecruitment && (!input.periodStart || !input.periodEnd || input.periodStart < getDemoDate() || input.periodStart > input.periodEnd)) return state;
  if (!isRecruitment && (!servicePeriod || servicePeriod.end !== input.periodEnd)) return state;
  if (!isRecruitment && !validateBookingAppointments({
    serviceAddress: input.serviceAddress ?? "",
    serviceStart: input.periodStart,
    serviceEnd: input.periodEnd,
    handoverDate: input.handoverDate ?? "",
    handoverTime: input.handoverTime ?? "",
    returnAppointmentDate: input.returnAppointmentDate ?? "",
    returnAppointmentTime: input.returnAppointmentTime ?? "",
  }).valid) return state;
  const requestedWorker = input.workerId ? state.workers.find((worker) => worker.id === input.workerId) : undefined;
  if (input.workerId && !requestedWorker) return state;
  if (requestedWorker) {
    const eligibility = checkWorkerEligibility(requestedWorker, input.serviceId, input.periodStart, input.periodEnd);
    if (!eligibility.eligible) return state;
  }

  const orderId = nextOrderId(state.orders);
  const signedInCustomer = state.role === "customer" && state.signedIn
    ? state.customers.find((item) => item.id === state.currentCustomerId && !item.archived)
    : undefined;
  const customer = signedInCustomer ?? state.customers.find((item) => !item.archived && item.contact === input.customerContact.trim());
  const nextCustomer = customer ?? {
    id: nextSequence("customer-", state.customers),
    name: input.customerName.trim().slice(0, 80),
    contact: input.customerContact.trim().slice(0, 30),
    createdLabel: "الآن",
  };
  const order: DemoOrder = {
    id: orderId,
    customerId: nextCustomer.id,
    customerName: input.customerName.trim().slice(0, 80),
    customerContact: input.customerContact.trim().slice(0, 30),
    serviceId: input.serviceId,
    requestedWorkerId: requestedWorker?.id,
    countryPreference: isRecruitment ? countryPreference : undefined,
    recruitmentUpdates: isRecruitment ? [{
      id: `${orderId}-UPDATE-01`,
      title: "تم استلام طلب الاستقدام",
      message: "حُفظ الطلب في سجل المتابعة. ستظهر هنا التحديثات التي يضيفها فريق الشركة.",
      createdAt: new Date().toISOString(),
    }] : undefined,
    periodStart: isRecruitment ? "" : input.periodStart,
    periodEnd: isRecruitment ? "" : input.periodEnd,
    durationAmount: isRecruitment ? undefined : input.durationAmount,
    durationUnit: servicePeriod?.unit,
    serviceStartTime: input.serviceStartTime,
    serviceAddress: isRecruitment ? undefined : input.serviceAddress?.trim().slice(0, 240),
    handoverDate: isRecruitment ? undefined : input.handoverDate,
    handoverTime: isRecruitment ? undefined : input.handoverTime,
    returnAppointmentDate: isRecruitment ? undefined : input.returnAppointmentDate,
    returnAppointmentTime: isRecruitment ? undefined : input.returnAppointmentTime,
    status: "submitted",
    contractStatus: "none",
    paymentStatus: "not_started",
    paymentSimulationStatus: "not_started",
    paymentMethod: isRecruitment ? undefined : input.paymentMethod,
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
    currentCustomerId: signedInCustomer?.id ?? nextCustomer.id,
    role: "customer",
    signedIn: true,
    customers: customer ? state.customers : [nextCustomer, ...state.customers],
    orders: [order, ...state.orders],
  };
}

export function requestDemoCancellationFollowUp(state: DemoState, orderId: string, note = "") {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || ["cancelled", "finished"].includes(order.status) || order.cancellationFollowUp?.status === "requested") return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId
      ? { ...item, cancellationFollowUp: { status: "requested" as const, note: note.trim().slice(0, 160) } }
      : item),
  };
}

export function requestDemoExtensionFollowUp(state: DemoState, orderId: string, requestedEnd: string): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order || order.assignmentStatus !== "active" || order.actualReturnStatus !== "with_customer" || !order.periodEnd || requestedEnd <= order.periodEnd) return state;
  const worker = order.requestedWorkerId ? state.workers.find((item) => item.id === order.requestedWorkerId) : undefined;
  const extensionStart = new Date(`${order.periodEnd}T12:00:00.000Z`);
  extensionStart.setUTCDate(extensionStart.getUTCDate() + 1);
  const extensionStartDate = extensionStart.toISOString().slice(0, 10);
  const hasReservationConflict = Boolean(worker?.reservations.some((reservation) =>
    reservation.id !== order.id
    && reservation.status === "confirmed"
    && intervalsOverlap(extensionStartDate, requestedEnd, reservation.start, reservation.end),
  ));
  const hasOrderConflict = Boolean(worker && state.orders.some((other) =>
    other.id !== order.id
    && other.requestedWorkerId === worker.id
    && other.status !== "cancelled"
    && other.periodStart
    && other.periodEnd
    && intervalsOverlap(extensionStartDate, requestedEnd, other.periodStart, other.periodEnd),
  ));
    const status: "conflict" | "requested" = hasReservationConflict || hasOrderConflict ? "conflict" : "requested";
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId
      ? { ...item, extensionFollowUp: { requestedEnd, status } }
      : item),
  };
}

export function markDemoFollowUpUnderReview(state: DemoState, orderId: string, kind: "cancellation" | "extension"): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return state;
  if (kind === "cancellation" && order.cancellationFollowUp?.status === "requested") {
      return { ...state, orders: state.orders.map((item) => item.id === orderId ? { ...item, cancellationFollowUp: { ...item.cancellationFollowUp!, status: "under_review" as const } } : item) };
  }
  if (kind === "extension" && order.extensionFollowUp?.status === "requested") {
      return { ...state, orders: state.orders.map((item) => item.id === orderId ? { ...item, extensionFollowUp: { ...item.extensionFollowUp!, status: "under_review" as const } } : item) };
  }
  return state;
}

export function getDemoDashboardMetrics(state: DemoState, serviceId: string, periodStart: string, periodEnd: string, today = getDemoDate()) {
  const overlap = (start: string, end: string) => Boolean(start && end && intervalsOverlap(periodStart, periodEnd, start, end));
  const periodOrders = state.orders.filter((order) => overlap(order.periodStart, order.periodEnd));
  const overdueWorkerIds = new Set(state.workers.filter((worker) => worker.activeAssignment && worker.activeAssignment.expectedReturn < today).map((worker) => worker.id));
  const atRisk = periodOrders.filter((order) => {
    if (!order.requestedWorkerId) return false;
    const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
    return Boolean(worker && (overdueWorkerIds.has(worker.id) || worker.reservations.some((item) => item.risk && item.status === "confirmed" && overlap(item.start, item.end))));
  });
  const eligibleWorkers = state.workers.filter((worker) => checkWorkerEligibility(worker, serviceId, periodStart, periodEnd, undefined, today).eligible).length;
  const readinessPending = state.workers.filter((worker) => worker.physicalStatus === "returned_verified" && worker.readiness === "pending_review").length;
  const reviews = state.documentReviews ?? [];
  const reviewLimit = new Date(`${today}T12:00:00.000Z`);
  reviewLimit.setUTCDate(reviewLimit.getUTCDate() + 30);
  const reviewLimitDate = reviewLimit.toISOString().slice(0, 10);
  return {
    orderStages: Object.fromEntries(["submitted", "under_review", "approved", "active", "finished", "cancelled"].map((status) => [status, state.orders.filter((order) => order.status === status).length])) as Record<RequestStatus, number>,
    requestsToReview: state.orders.filter((order) => order.status === "submitted" || order.status === "under_review").length,
    activeAssignments: state.orders.filter((order) => order.assignmentStatus === "active").length,
    overdueAssignments: overdueWorkerIds.size,
    pendingReturns: state.returnTasks.filter((task) => task.status === "pending").length,
    riskReservations: atRisk.length,
    eligibleWorkers,
    readinessPending,
    openSupport: state.supportConversations.filter((conversation) => conversation.status === "open").length,
    documentReviewsDue: reviews.filter((item) => item.status === "pending" && item.reviewDate <= reviewLimitDate).length,
    documentReviewsOverdue: reviews.filter((item) => item.status === "pending" && item.reviewDate < today).length,
    periodOrderCount: periodOrders.length,
  };
}

export function createDemoOrderForCustomer(
  state: DemoState,
  input: { customerId: string; serviceId: string; workerId?: string; countryPreference?: string; periodStart: string; periodEnd: string; durationAmount?: number; serviceStartTime?: string; note: string },
): DemoState {
  const customer = state.customers.find((item) => item.id === input.customerId && !item.archived);
  const service = state.services.find((item) => item.id === input.serviceId && item.visible);
  const worker = input.workerId ? state.workers.find((item) => item.id === input.workerId && !item.archived) : undefined;
  if (!customer || !service || input.workerId && !worker) return state;
  if (service.category === "recruitment" && input.workerId) return state;
  const countryPreference = input.countryPreference?.trim().slice(0, 80) ?? "";
  if (service.category === "recruitment" && !countryPreference) return state;
  const period = service.category === "recruitment" ? null : calculateServicePeriod(service.category, input.periodStart, input.durationAmount ?? Number.NaN, input.serviceStartTime);
  if (service.category !== "recruitment" && (!input.periodStart || input.periodStart < getDemoDate() || !period || period.end !== input.periodEnd)) return state;
  if (worker && !checkWorkerEligibility(worker, service.id, input.periodStart, input.periodEnd).eligible) return state;
  const orderId = nextOrderId(state.orders);
  const order: DemoOrder = {
    id: orderId,
    customerId: customer.id,
    customerName: customer.name,
    customerContact: customer.contact,
    serviceId: service.id,
    requestedWorkerId: worker?.id,
    countryPreference: service.category === "recruitment" ? countryPreference : undefined,
    recruitmentUpdates: service.category === "recruitment" ? [{
      id: `${orderId}-UPDATE-01`,
      title: "تم استلام طلب الاستقدام",
      message: "حُفظ الطلب في سجل المتابعة. ستظهر هنا التحديثات التي يضيفها فريق الشركة.",
      createdAt: new Date().toISOString(),
    }] : undefined,
    periodStart: service.category === "recruitment" ? "" : input.periodStart,
    periodEnd: service.category === "recruitment" ? "" : input.periodEnd,
    durationAmount: period?.amount,
    durationUnit: period?.unit,
    serviceStartTime: service.category === "hourly" ? input.serviceStartTime : undefined,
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
  changes: { serviceId: string; workerId?: string; countryPreference?: string; periodStart: string; periodEnd: string; durationAmount?: number; serviceStartTime?: string; note: string },
): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  const service = state.services.find((item) => item.id === changes.serviceId && item.visible);
  const worker = changes.workerId ? state.workers.find((item) => item.id === changes.workerId && !item.archived) : undefined;
  if (!order || !service || !["submitted", "under_review"].includes(order.status)
    || order.assignmentStatus !== "not_assigned" || order.contractStatus !== "none" || order.paymentStatus !== "not_started") return state;
  if (service.category === "recruitment" && changes.workerId) return state;
  const currentService = state.services.find((item) => item.id === order.serviceId);
  const countryPreference = changes.countryPreference?.trim().slice(0, 80) ?? "";
  if (service.category === "recruitment" && !countryPreference) return state;
  if (order.recruitmentUpdates?.length && currentService?.category !== service.category) return state;
  const period = service.category === "recruitment" ? null : calculateServicePeriod(service.category, changes.periodStart, changes.durationAmount ?? Number.NaN, changes.serviceStartTime);
  if (service.category !== "recruitment" && (!changes.periodStart || changes.periodStart < getDemoDate() || !period || period.end !== changes.periodEnd)) return state;
  if (changes.workerId && !worker) return state;
  if (worker && !checkWorkerEligibility(worker, service.id, changes.periodStart, changes.periodEnd).eligible) return state;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? {
      ...item,
      serviceId: service.id,
      requestedWorkerId: worker?.id,
      countryPreference: service.category === "recruitment" ? countryPreference : undefined,
      recruitmentUpdates: service.category === "recruitment" ? item.recruitmentUpdates : undefined,
       periodStart: service.category === "recruitment" ? "" : changes.periodStart,
       periodEnd: service.category === "recruitment" ? "" : changes.periodEnd,
       durationAmount: period?.amount,
       durationUnit: period?.unit,
       serviceStartTime: service.category === "hourly" ? changes.serviceStartTime : undefined,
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
  const isRecruitment = state.services.some((service) => service.id === order.serviceId && service.category === "recruitment");
  const recruitmentStatusUpdate = isRecruitment ? {
    id: `${order.id}-UPDATE-${String((order.recruitmentUpdates?.length ?? 0) + 1).padStart(2, "0")}`,
    title: status === "under_review" ? "بدأت الشركة مراجعة الطلب" : "تم تسجيل نتيجة المراجعة",
    message: status === "under_review"
      ? "بدأ الفريق مراجعة التفاصيل. ستظهر هنا أي معلومة إضافية يشاركها الفريق."
      : "سجل الفريق نتيجة مراجعة الطلب. لا يعني ذلك اكتمال الاستقدام أو إنشاء عقد أو تحصيل دفعة.",
    createdAt: new Date().toISOString(),
  } : undefined;
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? {
      ...item,
      status,
      recruitmentUpdates: recruitmentStatusUpdate ? [...(item.recruitmentUpdates ?? []), recruitmentStatusUpdate] : item.recruitmentUpdates,
    } : item),
  };
}

export function addRecruitmentProgressUpdate(state: DemoState, orderId: string, input: { title: string; message: string }): DemoState {
  const order = state.orders.find((item) => item.id === orderId);
  const isRecruitment = order && state.services.some((service) => service.id === order.serviceId && service.category === "recruitment");
  const title = input.title.trim().slice(0, 80);
  const message = input.message.trim().slice(0, 500);
  if (!order || !isRecruitment || !title || !message || ["finished", "cancelled"].includes(order.status)) return state;
  const update = {
    id: `${order.id}-UPDATE-${String((order.recruitmentUpdates?.length ?? 0) + 1).padStart(2, "0")}`,
    title,
    message,
    createdAt: new Date().toISOString(),
  };
  return {
    ...state,
    orders: state.orders.map((item) => item.id === orderId ? { ...item, recruitmentUpdates: [...(item.recruitmentUpdates ?? []), update] } : item),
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
  input: Pick<Promotion, "title" | "copy" | "kind" | "cta"> & Partial<Pick<Promotion, "href" | "imageUrl" | "sortOrder" | "start" | "end">>,
): DemoState {
  const title = input.title.trim().slice(0, 64);
  const start = input.start ?? getDemoDate();
  const end = input.end ?? start;
  if (!title || !isValidDateKey(start) || !isValidDateKey(end) || end < start) return state;
  const promotion: Promotion = {
    id: nextSequence("promo-", state.promotions),
    title,
    copy: input.copy.trim().slice(0, 120),
    kind: input.kind,
    enabled: false,
    start,
    end,
    cta: input.cta.trim().slice(0, 50) || "استكشاف الخدمات",
    href: safeDemoPromotionHref(input.href),
    imageUrl: safeDemoPromotionImage(input.imageUrl),
    sortOrder: Number.isSafeInteger(input.sortOrder) && (input.sortOrder ?? 0) > 0 ? input.sortOrder : state.promotions.length + 1,
  };
  return { ...state, promotions: [promotion, ...state.promotions] };
}

export function updateDemoPromotion(state: DemoState, promotionId: string, changes: Partial<Promotion>): DemoState {
  const current = state.promotions.find((item) => item.id === promotionId);
  if (!current) return state;
  const next = { ...current, ...changes };
  if (!next.title.trim() || !isValidDateKey(next.start) || !isValidDateKey(next.end) || next.end < next.start) return state;
  return {
    ...state,
    promotions: state.promotions.map((item) => item.id === promotionId ? {
      ...next,
      title: next.title.trim().slice(0, 64),
      copy: next.copy.trim().slice(0, 120),
      cta: next.cta.trim().slice(0, 50),
      href: safeDemoPromotionHref(next.href),
      imageUrl: safeDemoPromotionImage(next.imageUrl),
      sortOrder: Number.isSafeInteger(next.sortOrder) && (next.sortOrder ?? 0) > 0 ? next.sortOrder : item.sortOrder ?? 1,
    } : item),
  };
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
    overdue: order.periodEnd < getDemoDate(),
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
  const start = getDemoDate();
  const end = new Date(`${start}T12:00:00.000Z`);
  end.setUTCDate(end.getUTCDate() + 2);
  return { start, end: end.toISOString().slice(0, 10) };
}

export function isAfterDemoDate(value: string) {
  return value > getDemoDate();
}

export function findTaskForOrder(tasks: ReturnTask[], orderId: string) {
  return tasks.find((task) => task.orderId === orderId && task.status === "pending");
}
