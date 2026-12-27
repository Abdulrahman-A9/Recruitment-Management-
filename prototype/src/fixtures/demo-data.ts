import type {
  DemoOrder,
  DemoState,
  DemoCustomer,
  DemoStaffMember,
  DemoStaffAuditEvent,
  DemoDocumentReview,
  DemoWorker,
  Promotion,
  ServiceOffering,
} from "@/types/demo";
import { DEFAULT_DASHBOARD_COLORS } from "@/types/dashboard-branding";

export const DEMO_BASE_DATE = "2026-12-18";

export function getDemoDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export const DEMO_DATE = getDemoDate();

const DATE_FIELDS = new Set(["start", "end", "periodStart", "periodEnd", "expectedReturn", "reviewDate", "handoverDate", "returnAppointmentDate", "requestedEnd"]);

function shiftDate(value: string, offsetDays: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value || !Number.isSafeInteger(offsetDays)) return value;
  date.setUTCDate(date.getUTCDate() + offsetDays);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toISOString().slice(0, 10);
}

function shiftDateFields(value: unknown, offsetDays: number, field = ""): unknown {
  if (typeof value === "string" && DATE_FIELDS.has(field)) return shiftDate(value, offsetDays);
  if (Array.isArray(value)) return value.map((item) => shiftDateFields(item, offsetDays));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shiftDateFields(item, offsetDays, key)]));
  }
  return value;
}

export function rebaseDemoStateDate(state: DemoState, demoDate = getDemoDate()): DemoState {
  const sourceDate = state.demoDate ?? DEMO_BASE_DATE;
  if (sourceDate === demoDate) return { ...state, demoDate };
  const source = new Date(`${sourceDate}T00:00:00.000Z`);
  const target = new Date(`${demoDate}T00:00:00.000Z`);
  if (!Number.isFinite(source.getTime()) || !Number.isFinite(target.getTime()) || source.toISOString().slice(0, 10) !== sourceDate || target.toISOString().slice(0, 10) !== demoDate) return { ...state, demoDate };
  const offsetDays = Math.round((target.getTime() - source.getTime()) / 86_400_000);
  if (!Number.isSafeInteger(offsetDays)) return { ...state, demoDate };
  return { ...(shiftDateFields(structuredClone(state), offsetDays) as DemoState), demoDate };
}

export const initialServices: ServiceOffering[] = [
  {
    id: "recruitment",
    name: "استقدام",
    category: "recruitment",
    duration: "طلب حسب الاحتياج",
    description: "ابدأ طلبك بمواصفات واضحة وتابع مراحله في مكان واحد.",
    illustrativePrice: 0,
    visible: true,
  },
  {
    id: "hourly",
    name: "تأجير بالساعة",
    category: "hourly",
    duration: "ساعات مرنة",
    description: "خيار مرن للمساعدة المنزلية خلال ساعات محددة.",
    illustrativePrice: 0,
    visible: true,
  },
  {
    id: "daily",
    name: "تأجير يومي",
    category: "daily",
    duration: "يوم واحد",
    description: "طلب يومي بفترة ومواعيد واضحة للمراجعة.",
    illustrativePrice: 0,
    visible: true,
  },
  {
    id: "weekly",
    name: "تأجير أسبوعي",
    category: "weekly",
    duration: "أسبوع واحد أو مدة يراجعها الفريق",
    description: "خدمة قصيرة المدة بطلب واضح وفترة يراجعها الفريق قبل التأكيد.",
    illustrativePrice: 0,
    visible: true,
  },
  {
    id: "monthly",
    name: "تأجير شهري",
    category: "monthly",
    duration: "مدة شهرية",
    description: "خدمة شهرية مع متابعة واضحة للطلب والفترة.",
    illustrativePrice: 0,
    visible: true,
  },
  {
    id: "long-term",
    name: "تأجير طويل المدة",
    category: "long_term",
    duration: "مدد قد تمتد لسنوات؛ التفاصيل بعد مراجعة الطلب",
    description: "خدمة طويلة المدة، وتُراجع تفاصيلها ومدتها قبل اعتماد أي التزام.",
    illustrativePrice: 0,
    visible: true,
  },
];

const featuredWorkers: DemoWorker[] = [
  {
    id: "w-201",
    reference: "AN-W-201",
    name: "Maria Santos",
    nationality: "الفلبين",
    languages: ["العربية الأساسية", "الإنجليزية", "الفلبينية"],
    experienceYears: 4,
    skills: ["العناية بالمنزل", "ترتيب المساحات"],
    serviceIds: ["hourly", "daily", "weekly", "monthly"],
    portraitIndex: 0,
    previouslyAssigned: true,
    physicalStatus: "with_customer",
    readiness: "blocked",
    activeAssignment: { start: "2026-11-28", expectedReturn: "2026-12-08", overdue: true },
    reservations: [
      { id: "res-201", start: "2026-12-19", end: "2026-12-24", status: "confirmed", label: "حجز مستقبلي مؤكد", risk: true },
    ],
    bio: "خبرة في ترتيب المنزل والعناية بالتفاصيل اليومية، مع اهتمام بروتين الأسرة وخصوصيتها.",
  },
  {
    id: "w-202",
    reference: "AN-W-202",
    name: "Josephine Reyes",
    nationality: "الفلبين",
    languages: ["العربية", "الإنجليزية", "الفلبينية"],
    experienceYears: 6,
    skills: ["تنظيم المنزل", "العناية بالملابس"],
    serviceIds: ["daily", "weekly", "monthly", "long-term"],
    portraitIndex: 1,
    previouslyAssigned: true,
    physicalStatus: "returned_verified",
    readiness: "ready",
    reservations: [],
    bio: "خبرة في تنظيم المساحات والعناية بالملابس، وتفضّل العمل بخطة يومية مرتبة.",
  },
  {
    id: "w-203",
    reference: "AN-W-203",
    name: "Grace Nakuto",
    nationality: "أوغندا",
    languages: ["الإنجليزية", "العربية الأساسية"],
    experienceYears: 3,
    skills: ["تنظيف يومي", "ترتيب"],
    serviceIds: ["hourly", "daily", "weekly"],
    portraitIndex: 2,
    previouslyAssigned: true,
    physicalStatus: "returned_verified",
    readiness: "pending_review",
    reservations: [],
    bio: "تجيد الأعمال اليومية والترتيب، مع خبرة في المحافظة على بيئة منزلية منظمة.",
  },
  {
    id: "w-204",
    reference: "AN-W-204",
    name: "Faith Wanjiku",
    nationality: "كينيا",
    languages: ["الإنجليزية", "السواحيلية"],
    experienceYears: 2,
    skills: ["العناية بالمنزل", "تحضير يومي"],
    serviceIds: ["hourly", "daily", "weekly", "monthly", "long-term"],
    portraitIndex: 3,
    previouslyAssigned: false,
    physicalStatus: "not_assigned",
    readiness: "ready",
    reservations: [],
    bio: "ملف جديد ضمن القوى العاملة؛ يخضع فحص كل طلب للخدمة والفترة والجاهزية والتعارض.",
  },
  {
    id: "w-205",
    reference: "AN-W-205",
    name: "Helen Namuti",
    nationality: "أوغندا",
    languages: ["الإنجليزية"],
    experienceYears: 5,
    skills: ["ترتيب", "العناية بالمنزل"],
    serviceIds: ["daily", "weekly", "monthly", "long-term"],
    portraitIndex: 4,
    previouslyAssigned: false,
    physicalStatus: "not_assigned",
    readiness: "pending_review",
    reservations: [],
    bio: "تملك خبرة في ترتيب المنزل والعناية بالتفاصيل اليومية.",
  },
  {
    id: "w-206",
    reference: "AN-W-206",
    name: "Anya Tadesse",
    nationality: "إثيوبيا",
    languages: ["الأمهرية", "العربية الأساسية"],
    experienceYears: 7,
    skills: ["تنظيم المنزل", "العناية بالملابس"],
    serviceIds: ["daily", "weekly", "monthly", "long-term"],
    portraitIndex: 5,
    previouslyAssigned: true,
    physicalStatus: "with_customer",
    readiness: "ready",
    activeAssignment: { start: "2026-12-10", expectedReturn: "2026-12-20", overdue: false },
    reservations: [],
    bio: "لديها تخصيص حالي؛ يظل وضعها مرتبطًا بالعودة الفعلية ومراجعة الجاهزية.",
  },
  {
    id: "w-207",
    reference: "AN-W-207",
    name: "Carla Mendoza",
    nationality: "الفلبين",
    languages: ["الإنجليزية", "الفلبينية"],
    experienceYears: 5,
    skills: ["العناية بالمنزل", "تنظيم"],
    serviceIds: ["hourly", "daily", "weekly", "monthly", "long-term"],
    portraitIndex: 6,
    previouslyAssigned: true,
    physicalStatus: "returned_verified",
    readiness: "ready",
    reservations: [
      { id: "res-207", start: "2026-12-15", end: "2026-12-19", status: "confirmed", label: "حجز مؤكد للفترة" },
    ],
    bio: "لديها حجز مؤكد لفترة محددة؛ راجعي التواريخ قبل إرسال طلب جديد.",
  },
  {
    id: "w-208",
    reference: "AN-W-208",
    name: "Ruth Wangari",
    nationality: "كينيا",
    languages: ["الإنجليزية", "السواحيلية", "العربية الأساسية"],
    experienceYears: 3,
    skills: ["ترتيب المساحات", "تنظيف يومي"],
    serviceIds: ["hourly", "daily", "weekly", "monthly", "long-term"],
    portraitIndex: 7,
    previouslyAssigned: false,
    physicalStatus: "not_assigned",
    readiness: "ready",
    reservations: [],
    bio: "خبرة في ترتيب المساحات والتنظيف اليومي مع اهتمام بالتفاصيل.",
  },
];

const workerCohorts = [
  { nationality: "الفلبين", firstNames: ["Elena", "Beatriz", "Lourdes", "Camila", "Nina", "Isabel", "Jessa", "Liza"], lastNames: ["Dela Cruz", "Garcia"], languages: ["الفلبينية", "الإنجليزية"] },
  { nationality: "كينيا", firstNames: ["Wanjiku", "Akinyi", "Njeri", "Asha", "Zawadi", "Nyambura", "Mumbi", "Atieno"], lastNames: ["Kamau", "Otieno"], languages: ["السواحيلية", "الإنجليزية"] },
  { nationality: "أوغندا", firstNames: ["Amina", "Nabirye", "Grace", "Ruth", "Sarah", "Joan", "Mariam", "Faith"], lastNames: ["Nakato", "Namuli"], languages: ["الإنجليزية", "اللوغندية"] },
  { nationality: "إثيوبيا", firstNames: ["Hana", "Selam", "Marta", "Almaz", "Tigist", "Rahel", "Saba", "Mekdes"], lastNames: ["Tadesse", "Bekele"], languages: ["الأمهرية", "الإنجليزية"] },
  { nationality: "إندونيسيا", firstNames: ["Sari", "Dewi", "Putri", "Ayu", "Rina", "Nia", "Wulan", "Indah"], lastNames: ["Santoso", "Pratama"], languages: ["الإندونيسية", "الإنجليزية"] },
  { nationality: "بنغلاديش", firstNames: ["Fatima", "Ayesha", "Nusrat", "Mariam", "Sadia", "Razia", "Shila", "Farzana"], lastNames: ["Akter", "Begum"], languages: ["البنغالية", "الإنجليزية"] },
  { nationality: "سريلانكا", firstNames: ["Anjali", "Kumari", "Nimali", "Ishara", "Amaya", "Sanduni", "Thilini", "Kavindi"], lastNames: ["Perera", "Silva"], languages: ["السنهالية", "الإنجليزية"] },
] as const;

const demoSkills = ["تنظيف المنزل", "ترتيب المساحات", "العناية بالملابس", "تحضير الوجبات", "رعاية الأطفال", "مساعدة منزلية"];

export const initialWorkers: DemoWorker[] = [
  ...featuredWorkers,
  ...Array.from({ length: 112 }, (_, index): DemoWorker => {
    const cohort = workerCohorts[index % workerCohorts.length];
    const cohortIndex = Math.floor(index / workerCohorts.length);
    const firstName = cohort.firstNames[cohortIndex % cohort.firstNames.length];
    const lastName = cohort.lastNames[Math.floor(cohortIndex / cohort.firstNames.length)];
    const workerNumber = 209 + index;
    const neverAssigned = index % 5 === 4;
    const assignedNow = !neverAssigned && index % 13 === 0;
    const overdue = assignedNow && index % 39 === 0;
    const reservations = assignedNow && overdue
      ? [{ id: `res-${workerNumber}`, start: "2026-12-19", end: "2026-12-24", status: "confirmed" as const, label: "حجز مستقبلي مؤكد", risk: true }]
      : !assignedNow && index % 17 === 3
        ? [{ id: `res-${workerNumber}`, start: "2026-12-23", end: "2027-01-05", status: "confirmed" as const, label: "حجز مستقبلي مؤكد" }]
        : [];
    const serviceIds = index % 3 === 0
      ? ["hourly", "daily", "weekly", "monthly", "long-term"]
      : index % 3 === 1
        ? ["daily", "weekly", "monthly"]
        : ["weekly", "monthly", "long-term"];
    const skillOffset = index % demoSkills.length;
    const skills = [demoSkills[skillOffset], demoSkills[(skillOffset + 2) % demoSkills.length], demoSkills[(skillOffset + 4) % demoSkills.length]];
    return {
      id: `w-${workerNumber}`,
      reference: `AN-W-${workerNumber}`,
      name: `${firstName} ${lastName}`,
      nationality: cohort.nationality,
      languages: [...cohort.languages, ...(index % 4 === 0 ? ["العربية الأساسية"] : [])],
      experienceYears: 1 + ((index * 7) % 11),
      skills,
      serviceIds,
      portraitIndex: 8 + index,
      previouslyAssigned: !neverAssigned,
      physicalStatus: assignedNow ? "with_customer" : neverAssigned ? "not_assigned" : "returned_verified",
      readiness: overdue ? "blocked" : (neverAssigned ? index % 6 === 3 : index % 7 === 1) ? "pending_review" : "ready",
      activeAssignment: assignedNow
        ? { start: "2026-12-10", expectedReturn: overdue ? "2026-12-16" : "2026-12-25", overdue }
        : undefined,
      reservations,
      bio: "ملف تجريبي اصطناعي لعرض البحث والتصفية وإدارة سجل كبير من القوى العاملة.",
    };
  }),
];

export const initialOrders: DemoOrder[] = [
  {
    id: "AN-2504",
    customerName: "سارة العتيبي",
    customerContact: "غير مدرج",
    serviceId: "monthly",
    requestedWorkerId: "w-201",
    periodStart: "2026-11-28",
    periodEnd: "2026-12-08",
    status: "active",
    contractStatus: "approved",
    paymentStatus: "not_started",
    deliveryStatus: "scheduled",
    handoverStatus: "handed_over",
    assignmentStatus: "active",
    actualReturnStatus: "with_customer",
    readinessStatus: "blocked",
    returnRequested: true,
    totalLabel: "يحدد بعد مراجعة الطلب",
    createdLabel: "28 نوفمبر 2026",
    note: "تجاوز موعد الإرجاع المتوقع. الحجز الفعلي لا يثبت انتهاء الحيازة.",
  },
  {
    id: "AN-2503",
    customerName: "نوف الشمري",
    customerContact: "غير مدرج",
    serviceId: "monthly",
    requestedWorkerId: "w-201",
    periodStart: "2026-12-19",
    periodEnd: "2026-12-24",
    status: "approved",
    contractStatus: "issued",
    paymentStatus: "not_started",
    deliveryStatus: "scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "planned",
    actualReturnStatus: "with_customer",
    readinessStatus: "blocked",
    returnRequested: false,
    totalLabel: "يحدد بعد مراجعة الطلب",
    createdLabel: "4 ديسمبر 2026",
    note: "حجز مؤكد محفوظ كما هو؛ عليه إشارة خطر تشغيلية بسبب تأخر الإرجاع السابق.",
  },
  {
    id: "AN-2502",
    customerName: "ريم الدوسري",
    customerContact: "غير مدرج",
    serviceId: "daily",
    requestedWorkerId: "w-202",
    periodStart: "2026-12-03",
    periodEnd: "2026-12-04",
    status: "finished",
    contractStatus: "expired",
    paymentStatus: "not_started",
    deliveryStatus: "scheduled",
    handoverStatus: "handed_over",
    assignmentStatus: "ended",
    actualReturnStatus: "returned_verified",
    readinessStatus: "ready",
    returnRequested: false,
    totalLabel: "يحدد بعد مراجعة الطلب",
    createdLabel: "3 ديسمبر 2026",
    note: "مثال مكتمل تظهر فيه العودة الفعلية والجاهزية كحقيقتين منفصلتين.",
  },
  {
    id: "AN-2501",
    customerName: "هيا القحطاني",
    customerContact: "غير مدرج",
    serviceId: "hourly",
    requestedWorkerId: "w-204",
    periodStart: "2026-12-18",
    periodEnd: "2026-12-18",
    status: "under_review",
    contractStatus: "none",
    paymentStatus: "not_started",
    deliveryStatus: "not_scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "not_assigned",
    actualReturnStatus: "not_assigned",
    readinessStatus: "ready",
    returnRequested: false,
    totalLabel: "يحدد بعد مراجعة الطلب",
    createdLabel: "11 ديسمبر 2026",
    note: "اختيار العاملة طلب مبدئي فقط ولا ينشئ تخصيصًا أو تعهدًا.",
  },
  {
    id: "AN-2500",
    customerName: "جود الحربي",
    customerContact: "غير مدرج",
    serviceId: "daily",
    requestedWorkerId: "w-207",
    periodStart: "2026-11-22",
    periodEnd: "2026-11-23",
    status: "finished",
    contractStatus: "expired",
    paymentStatus: "not_started",
    deliveryStatus: "scheduled",
    handoverStatus: "handed_over",
    assignmentStatus: "ended",
    actualReturnStatus: "returned_verified",
    readinessStatus: "ready",
    returnRequested: false,
    totalLabel: "يحدد بعد مراجعة الطلب",
    createdLabel: "22 نوفمبر 2026",
    note: "اكتمل الطلب بعد توثيق العودة ومراجعة الجاهزية.",
  },
  {
    id: "AN-2499",
    customerName: "منى السبيعي",
    customerContact: "غير مدرج",
    serviceId: "recruitment",
    countryPreference: "الفلبين",
    recruitmentUpdates: [{
      id: "AN-2499-UPDATE-01",
      title: "تم استلام طلب الاستقدام",
      message: "حُفظ الطلب في سجل المتابعة. ستظهر هنا التحديثات التي يضيفها فريق الشركة.",
      createdAt: "2026-12-10T09:00:00+03:00",
    }],
    periodStart: "",
    periodEnd: "",
    status: "submitted",
    contractStatus: "none",
    paymentStatus: "not_started",
    deliveryStatus: "not_scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "not_assigned",
    actualReturnStatus: "not_assigned",
    readinessStatus: "pending_review",
    returnRequested: false,
    totalLabel: "يحدد لاحقًا",
    createdLabel: "10 ديسمبر 2026",
    note: "طلب استقدام بانتظار مراجعة التفاصيل، من دون موعد تسليم.",
  },
  {
    id: "AN-2498",
    customerName: "لمى الغامدي",
    customerContact: "غير مدرج",
    serviceId: "monthly",
    periodStart: "2026-12-01",
    periodEnd: "2026-12-31",
    status: "cancelled",
    contractStatus: "none",
    paymentStatus: "not_started",
    deliveryStatus: "not_scheduled",
    handoverStatus: "not_handed_over",
    assignmentStatus: "not_assigned",
    actualReturnStatus: "not_assigned",
    readinessStatus: "ready",
    returnRequested: false,
    totalLabel: "غير محصل",
    createdLabel: "1 ديسمبر 2026",
    note: "الإلغاء لا يحول حالة الدفع إلى حالة أخرى تلقائيًا.",
  },
  {
    id: "AN-2497",
    customerName: "دلال العنزي",
    customerContact: "غير مدرج",
    serviceId: "daily",
    requestedWorkerId: "w-206",
    periodStart: "2026-12-10",
    periodEnd: "2026-12-20",
    status: "active",
    contractStatus: "none",
    paymentStatus: "not_started",
    deliveryStatus: "scheduled",
    handoverStatus: "handed_over",
    assignmentStatus: "active",
    actualReturnStatus: "with_customer",
    readinessStatus: "ready",
    returnRequested: false,
    totalLabel: "يحدد بعد مراجعة الطلب",
    createdLabel: "10 ديسمبر 2026",
    note: "موعد الإرجاع المتوقع قادم، لكن العاملـة ما زالت في حيازة العميلة.",
  },
];

const customerOrderByName = new Map<string, DemoOrder>();
for (const order of initialOrders) {
  if (!customerOrderByName.has(order.customerName)) customerOrderByName.set(order.customerName, order);
}

export const initialCustomers: DemoCustomer[] = Array.from(customerOrderByName.entries()).map(([name, order], index) => ({
  id: `customer-${String(index + 1).padStart(3, "0")}`,
  name,
  contact: order.customerContact,
  createdLabel: order.createdLabel,
}));

const customerIdByName = new Map(initialCustomers.map((customer) => [customer.name, customer.id]));

export const initialStaff: DemoStaffMember[] = [
  { id: "staff-01", name: "نورة السالم", department: "الإدارة التنفيذية", role: "مالكة الشركة", status: "active", scope: "الإشراف على المساحات والتقارير", permissions: ["requests.read", "requests.review", "customers.read", "customers.update", "workforce.read", "workforce.update", "returns.review", "contracts.read", "contracts.drafts.manage", "finance.read", "support.manage", "reports.read", "content.manage", "employees.read", "employees.manage"] },
  { id: "staff-02", name: "سارة العتيبي", department: "العمليات", role: "مشرفة عمليات", status: "active", scope: "متابعة الطلبات والجدولة وطلبات العودة", permissions: ["requests.read", "requests.review", "customers.read", "workforce.read", "workforce.update", "returns.review", "contracts.read", "reports.read"] },
  { id: "staff-03", name: "ريم الحربي", department: "العمليات", role: "منسقة", status: "active", scope: "متابعة الملفات والطلبات المسندة", permissions: ["requests.read", "requests.review", "customers.read", "workforce.read"] },
  { id: "staff-04", name: "فهد القحطاني", department: "المالية", role: "مالية", status: "suspended", scope: "مراجعة السجلات المالية", permissions: ["requests.read", "contracts.read", "finance.read"] },
  { id: "staff-05", name: "لطيفة الغامدي", department: "خدمة العملاء", role: "مختصة خدمة عملاء", status: "active", scope: "متابعة استفسارات العملاء والطلبات", permissions: ["requests.read", "customers.read", "support.manage"] },
  { id: "staff-06", name: "هند الزهراني", department: "خدمة العملاء", role: "مختصة خدمة عملاء", status: "active", scope: "متابعة استفسارات العملاء والطلبات", permissions: ["requests.read", "customers.read", "support.manage"] },
  { id: "staff-07", name: "لمى الدوسري", department: "خدمة العملاء", role: "مختصة خدمة عملاء", status: "active", scope: "متابعة استفسارات العملاء والطلبات", permissions: ["requests.read", "customers.read", "support.manage"] },
  { id: "staff-08", name: "غادة المطيري", department: "خدمة العملاء", role: "مشرفة خدمة عملاء", status: "active", scope: "متابعة محادثات الفريق والطلبات", permissions: ["requests.read", "requests.review", "customers.read", "support.manage", "reports.read"] },
  { id: "staff-09", name: "مها العنزي", department: "خدمة العملاء", role: "مختصة خدمة عملاء", status: "active", scope: "متابعة استفسارات العملاء والطلبات", permissions: ["requests.read", "customers.read", "support.manage"] },
  { id: "staff-10", name: "رهف الغامدي", department: "خدمة العملاء", role: "مختصة خدمة عملاء", status: "active", scope: "متابعة استفسارات العملاء والطلبات", permissions: ["requests.read", "customers.read", "support.manage"] },
  { id: "staff-11", name: "جواهر الشمري", department: "خدمة العملاء", role: "مختصة خدمة عملاء", status: "active", scope: "متابعة استفسارات العملاء والطلبات", permissions: ["requests.read", "customers.read", "support.manage"] },
  { id: "staff-12", name: "عبدالله الشهري", department: "المالية", role: "محاسب", status: "active", scope: "مراجعة السجلات المالية والعقود", permissions: ["requests.read", "contracts.read", "finance.read"] },
  { id: "staff-13", name: "دانا القحطاني", department: "المالية", role: "محاسبة", status: "active", scope: "مراجعة السجلات المالية", permissions: ["contracts.read", "finance.read", "reports.read"] },
  { id: "staff-14", name: "وليد العتيبي", department: "المالية", role: "مشرف مالي", status: "active", scope: "الإشراف على السجلات المالية", permissions: ["requests.read", "contracts.read", "finance.read", "reports.read"] },
  { id: "staff-15", name: "لينا الهاجري", department: "الإدارة", role: "إدارية", status: "active", scope: "تنظيم سجلات الفريق والمحتوى", permissions: ["employees.read", "content.manage", "reports.read"] },
  { id: "staff-16", name: "ماجد السبيعي", department: "الإدارة", role: "إداري", status: "active", scope: "متابعة سجلات الشركة", permissions: ["requests.read", "customers.read", "workforce.read", "reports.read"] },
  { id: "staff-17", name: "سلمى المطيري", department: "الإدارة", role: "مشرفة إدارية", status: "active", scope: "تنظيم صلاحيات الفريق ومتابعة السجلات", permissions: ["employees.read", "employees.manage", "reports.read", "content.manage"] },
  { id: "staff-18", name: "مشاعل القحطاني", department: "العمليات", role: "منسقة", status: "active", scope: "متابعة الملفات والطلبات المسندة", permissions: ["requests.read", "requests.review", "customers.read", "workforce.read"] },
  { id: "staff-19", name: "هناء الحربي", department: "العمليات", role: "منسقة", status: "active", scope: "متابعة الملفات والطلبات المسندة", permissions: ["requests.read", "requests.review", "customers.read", "workforce.read"] },
  { id: "staff-20", name: "بدر العتيبي", department: "العمليات", role: "مشرف عمليات", status: "active", scope: "متابعة الطلبات والجدولة وطلبات العودة", permissions: ["requests.read", "requests.review", "customers.read", "workforce.read", "workforce.update", "returns.review", "reports.read"] },
];

export const initialStaffAuditEvents: DemoStaffAuditEvent[] = [];

export const initialPromotions: Promotion[] = [
  {
    id: "promo-text",
    title: "كل التفاصيل في مكان واحد",
    copy: "تابع الطلب ومراحله بوضوح من بداية الاختيار.",
    kind: "text",
    enabled: true,
    start: "2026-12-01",
    end: "2026-12-31",
    cta: "اكتشف الخدمات",
    href: "/services",
    imageUrl: "/demo-assets/services-hero.jpg",
    sortOrder: 1,
  },
  {
    id: "promo-image",
    title: "اختيار يناسب احتياجك",
    copy: "استعرض الخدمات واختر ما يناسب احتياجك.",
    kind: "image",
    enabled: true,
    start: "2026-12-01",
    end: "2027-01-15",
    cta: "عرض الملفات",
    href: "/workers",
    imageUrl: "/demo-assets/campaign-banner-wide.png",
    sortOrder: 2,
  },
  {
    id: "promo-mixed",
    title: "تجربة رقمية أكثر وضوحًا",
    copy: "مسار واضح من استكشاف الخدمة إلى متابعة الطلب.",
    kind: "mixed",
    enabled: false,
    start: "2026-12-10",
    end: "2027-01-01",
    cta: "اعرف المزيد",
    href: "/book",
    imageUrl: "/demo-assets/hero-interior.jpg",
    sortOrder: 3,
  },
];

export const initialDocumentReviews: DemoDocumentReview[] = [
  { id: "DR-01", workerId: "w-201", label: "وثيقة عينة · النوع غير محدد", reviewDate: "2026-12-16", status: "pending" },
  { id: "DR-02", workerId: "w-204", label: "وثيقة عينة · النوع غير محدد", reviewDate: "2026-12-22", status: "pending" },
  { id: "DR-03", workerId: "w-207", label: "وثيقة عينة · النوع غير محدد", reviewDate: "2027-01-05", status: "pending" },
];

export function createInitialState(demoDate = getDemoDate()): DemoState {
  const state: DemoState = {
    schemaVersion: 5,
    demoDate: DEMO_BASE_DATE,
    role: "visitor",
    signedIn: false,
    currentCustomerId: customerIdByName.get(initialOrders.find((order) => order.id === "AN-2504")?.customerName ?? ""),
    customers: structuredClone(initialCustomers),
    staff: structuredClone(initialStaff),
    staffAuditEvents: structuredClone(initialStaffAuditEvents),
    deletedWorkerIds: [],
    workers: structuredClone(initialWorkers),
    orders: structuredClone(initialOrders).map((order) => ({ ...order, customerId: customerIdByName.get(order.customerName) })),
    returnTasks: [
      { id: "RT-01", orderId: "AN-2504", workerId: "w-201", customerClaimed: true, status: "pending" },
      { id: "RT-02", orderId: "AN-2502", workerId: "w-202", customerClaimed: true, status: "verified" },
      { id: "RT-03", orderId: "AN-2497", workerId: "w-206", customerClaimed: true, status: "rejected", reason: "لم يتم تأكيد الاستلام الفعلي في السيناريو." },
    ],
    services: structuredClone(initialServices),
    promotions: structuredClone(initialPromotions),
    documentReviews: structuredClone(initialDocumentReviews),
    settings: {
      displayName: "AN",
      brandMark: "AN",
      heroTitle: "خدمات منزلية تُدار بثقة ووضوح",
      heroCopy: "مساحة رقمية تجمع استعراض الخدمات ومتابعة الطلب في تجربة واحدة.",
      footerCopy: "تُحدد تفاصيل الخدمات والأسعار والسياسات بعد مراجعة الشركة.",
      primaryColor: "#67442E",
      dashboardColors: { ...DEFAULT_DASHBOARD_COLORS },
    },
    supportConversations: [
      {
        id: "SC-01",
        customerId: customerIdByName.get("سارة العتيبي") ?? "",
        orderId: "AN-2504",
        subject: "متابعة طلب مراجعة العودة",
        status: "open",
        createdLabel: "اليوم",
        messages: [
          { id: "SC-01-M1", sender: "customer", message: "أرسلت طلب مراجعة العودة وأرغب بمتابعة حالته.", createdLabel: "اليوم" },
          { id: "SC-01-M2", sender: "staff", message: "وصل طلبك للفريق، وستظهر الحالة هنا بعد المراجعة.", createdLabel: "اليوم" },
        ],
      },
      {
        id: "SC-02",
        customerId: customerIdByName.get("هيا القحطاني") ?? "",
        orderId: "AN-2501",
        subject: "استفسار عن الطلب",
        status: "open",
        createdLabel: "أمس",
        messages: [{ id: "SC-02-M1", sender: "customer", message: "أرغب في معرفة الخطوة التالية لطلبي.", createdLabel: "أمس" }],
      },
    ],
  };
  return rebaseDemoStateDate(state, demoDate);
}
