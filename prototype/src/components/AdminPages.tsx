"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { calculateServicePeriod, checkWorkerEligibility, defaultPeriod, formatDemoDate, canDeleteDemoOrder, canDeleteDemoService, canDeleteDemoWorker, getDemoDashboardMetrics, DEMO_PROMOTION_IMAGES, safeDemoPromotionImage } from "@/lib/demo-state";
import { getDemoDate } from "@/fixtures/demo-data";
import { canAccessDemoRoute, demoLandingPath } from "@/lib/demo-access";
import type { DemoCustomer, DemoMessageInput, DemoOrder, DemoRole, DemoStaffAuditAction, DemoStaffMember, DemoStaffPermission, DemoState, DemoSupportConversation, DemoWorker, Promotion, ReadinessStatus, RequestStatus, ServiceOffering, SiteSettings } from "@/types/demo";
import { DASHBOARD_COLOR_LABELS, DEFAULT_DASHBOARD_COLORS } from "@/types/dashboard-branding";
import { Badge, EmptyState, Icon, MetricCard, Notice, PageIntro, Portrait, SectionHeading } from "@/components/ui";
import { DemoOrderPreview } from "@/components/DemoOrderPreview";

export interface AdminPageProps {
  path: string;
  state: DemoState;
  onUpdateOrderStatus: (orderId: string, status: RequestStatus) => void;
  onAssignWorker: (orderId: string, workerId: string) => void;
  onCreateOrderForCustomer: (input: { customerId: string; serviceId: string; workerId?: string; countryPreference?: string; periodStart: string; periodEnd: string; durationAmount?: number; serviceStartTime?: string; note: string }) => void;
  onUpdateOrderRequest: (orderId: string, changes: { serviceId: string; workerId?: string; countryPreference?: string; periodStart: string; periodEnd: string; durationAmount?: number; serviceStartTime?: string; note: string }) => void;
  onAddRecruitmentProgressUpdate: (orderId: string, input: { title: string; message: string }) => void;
  onDeleteOrder: (orderId: string) => void;
  onRecordContractDraft: (orderId: string) => void;
  onScheduleDelivery: (orderId: string) => void;
  onConfirmHandover: (orderId: string) => void;
  onMarkFollowUpUnderReview: (orderId: string, kind: "cancellation" | "extension") => void;
  onConfirmReceipt: (taskId: string) => void;
  onRejectReturn: (taskId: string, reason: string) => void;
  onClearReadiness: (workerId: string) => void;
  onSettingsChange: (changes: Partial<SiteSettings>) => void;
  onToggleService: (serviceId: string, visible: boolean) => void;
  onCreateService: (input: { name: string; category: ServiceOffering["category"]; duration: string; description: string }) => void;
  onUpdateService: (serviceId: string, changes: Partial<Pick<ServiceOffering, "name" | "category" | "duration" | "description" | "illustrativePrice" | "visible">>) => void;
  onDeleteService: (serviceId: string) => void;
  onUpdatePromotion: (promotionId: string, changes: Partial<Promotion>) => void;
  onCreatePromotion: (input: Pick<Promotion, "title" | "copy" | "kind" | "cta"> & Partial<Pick<Promotion, "href" | "imageUrl" | "sortOrder" | "start" | "end">>) => void;
  onDeletePromotion: (promotionId: string) => void;
  onUpdateContractNote: (orderId: string, note: string) => void;
  onDeleteContractDraft: (orderId: string) => void;
  onCreateCustomer: (input: { name: string; contact: string; email?: string }) => boolean;
  onUpdateCustomer: (customerId: string, changes: { name?: string; contact?: string; email?: string; archived?: boolean }) => void;
  onDeleteCustomer: (customerId: string) => void;
  onCreateWorker: (input: Pick<DemoWorker, "name" | "nationality" | "languages" | "experienceYears" | "skills" | "serviceIds" | "bio">) => void;
  onUpdateWorker: (workerId: string, changes: Partial<Pick<DemoWorker, "name" | "nationality" | "languages" | "experienceYears" | "skills" | "serviceIds" | "bio" | "archived">>) => void;
  onDeleteWorker: (workerId: string) => void;
  onCreateStaff: (input: { name: string; department: string; role: string; scope?: string; permissions: DemoStaffPermission[] }) => void;
  onUpdateStaff: (staffId: string, changes: Partial<Pick<DemoStaffMember, "name" | "department" | "role" | "status" | "scope" | "permissions">>) => void;
  onToast: (message: string) => void;
  onSendMessage: (input: DemoMessageInput) => void;
  onUpdateSupportStatus: (conversationId: string, status: DemoSupportConversation["status"]) => void;
}

function serviceName(state: DemoState, id: string) {
  return state.services.find((service) => service.id === id)?.name ?? "خدمة غير محددة";
}

function ManageModal({ title, description, children, onClose }: { title: string; description: string; children: ReactNode; onClose: () => void }) {
  return <div className="manage-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="manage-dialog" role="dialog" aria-modal="true" aria-labelledby="manage-dialog-title"><header><div><span className="eyebrow">إدارة محلية للمعاينة</span><h2 id="manage-dialog-title">{title}</h2><p>{description}</p></div><button type="button" className="round-button" aria-label="إغلاق" onClick={onClose}><Icon name="close" /></button></header>{children}</section></div>;
}

function requestText(status: RequestStatus) {
  const values: Record<RequestStatus, string> = {
    submitted: "وارد",
    under_review: "قيد المراجعة",
    approved: "تمت المراجعة",
    active: "نشط",
    finished: "منتهٍ",
    cancelled: "ملغى",
  };
  return values[status];
}

function progressTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "وقت غير متاح"
    : new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function readinessText(status: ReadinessStatus) {
  return status === "ready" ? "جاهزية مكتملة" : status === "pending_review" ? "قيد المراجعة" : "محجوبة";
}

function contractText(status: DemoOrder["contractStatus"]) {
  const values: Record<DemoOrder["contractStatus"], string> = {
    draft: "مسودة",
    issued: "إصدار مسجل",
    approved: "مراجعة مسجلة",
    expired: "منتهي",
    none: "لا يوجد عقد",
  };
  return values[status];
}

function paymentText(status: DemoOrder["paymentStatus"]) {
  const values: Record<DemoOrder["paymentStatus"], string> = {
    not_started: "لم يبدأ التحصيل",
    pending: "قيد المعالجة",
    paid: "مسجل في الحالة",
    failed: "غير مكتمل",
  };
  return values[status];
}

function deliveryText(status: DemoOrder["deliveryStatus"]) {
  const values: Record<DemoOrder["deliveryStatus"], string> = {
    not_scheduled: "غير مجدول",
    scheduled: "موعد مجدول",
  };
  return values[status];
}

function handoverText(status: DemoOrder["handoverStatus"]) {
  return status === "handed_over" ? "تم تسجيل التسليم الفعلي" : "لم يُسجل التسليم الفعلي";
}

function assignmentText(status: DemoOrder["assignmentStatus"]) {
  const values: Record<DemoOrder["assignmentStatus"], string> = {
    not_assigned: "لا يوجد تخصيص",
    planned: "تخصيص مخطط",
    active: "تخصيص قائم",
    ended: "انتهى التخصيص",
  };
  return values[status];
}

function physicalReturnText(status: DemoOrder["actualReturnStatus"]) {
  const values: Record<DemoOrder["actualReturnStatus"], string> = {
    not_assigned: "لا يوجد تخصيص سابق",
    with_customer: "الحيازة مع العميلة",
    returned_verified: "عودة فعلية موثقة",
  };
  return values[status];
}

function orderRisk(order: DemoOrder, state: DemoState) {
  const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
  if (!worker || order.assignmentStatus !== "planned") return false;
  const periodConflictsWithRisk = worker.reservations.some((reservation) =>
    reservation.status === "confirmed"
    && reservation.risk
    && order.periodStart <= reservation.end
    && reservation.start <= order.periodEnd,
  );
  return Boolean((worker.activeAssignment && worker.activeAssignment.expectedReturn < getDemoDate()) || periodConflictsWithRisk);
}

function OperationsHome({ state }: { state: DemoState }) {
  const today = getDemoDate();
  const next30 = new Date(`${today}T12:00:00.000Z`);
  next30.setUTCDate(next30.getUTCDate() + 30);
  const metrics = getDemoDashboardMetrics(state, "monthly", today, next30.toISOString().slice(0, 10), today);
  const overdue = metrics.overdueAssignments;
  const openReturns = state.returnTasks.filter((task) => task.status === "pending").length;
  const newRequests = state.orders.filter((order) => order.status === "submitted" || order.status === "under_review").length;
  const scheduled = state.orders.filter((order) => order.deliveryStatus === "scheduled" && order.handoverStatus !== "handed_over").length;
  const active = metrics.activeAssignments;
  const documentReviews = (state.documentReviews ?? []).filter((item) => item.status === "pending" && item.reviewDate <= next30.toISOString().slice(0, 10)).sort((left, right) => left.reviewDate.localeCompare(right.reviewDate));
  const openSupport = state.supportConversations.filter((conversation) => conversation.status === "open");
  const riskOrders = state.orders.filter((order) => orderRisk(order, state));
  const actionOrders = state.orders.filter((order) => order.status === "submitted" || order.status === "under_review").slice(0, 5);
  return (
    <main className="operations-dashboard">
      <header className="ops-welcome-band"><div><span className="eyebrow">مساحة العمليات</span><h1>صباح الخير، فريق العمل</h1><p>نظرة على الطلبات والعودة الفعلية والالتزامات القادمة.</p></div><div className="ops-date-block"><span>تاريخ بيانات العرض</span><strong>{formatDemoDate(today)}</strong></div></header>
      <div className="metric-grid ops-kpis"><MetricCard label="طلبات جديدة" value={newRequests} note="تحتاج مراجعة" icon="file" /><MetricCard label="طلبات عودة" value={openReturns} note="بانتظار تحقق الاستلام" icon="shield" tone="sand" /><MetricCard label="تسليمات مجدولة" value={scheduled} note="موعد التسليم منفصل عن الخدمة" icon="calendar" /><MetricCard label="عمليات جارية" value={active} note="تخصيص فعلي" icon="users" /><MetricCard label="حالات متأخرة" value={overdue} note="الحيازة ما زالت قائمة" icon="warning" tone="dark" /></div>
      <div className="ops-dashboard-grid">
        <section className="panel-card ops-work-queue"><div className="panel-heading"><div><span className="eyebrow">ابدئي بهذه المهام</span><h2>طلبات تحتاج مراجعة</h2><p>كل طلب يحتفظ بحالته وتفاصيله بصورة مستقلة.</p></div><Link href="/demo/orders" className="text-link">سجل الطلبات <Icon name="arrow" size={16} /></Link></div>{actionOrders.length ? <div className="ops-task-list">{actionOrders.map((order) => <Link href={"/demo/orders/" + order.id} className="ops-task-row" key={order.id}><span className="ops-task-icon"><Icon name="file" /></span><span className="ops-task-copy"><strong>{order.customerName}</strong><small>{order.id} · {serviceName(state, order.serviceId)}</small></span><span className="ops-task-state">{requestText(order.status)}</span><Icon name="chevron" size={17} /></Link>)}</div> : <EmptyState title="لا توجد طلبات للمراجعة" description="ستظهر هنا الطلبات الجديدة." />}</section>
        <aside className="ops-risk-panel"><div className="ops-risk-heading"><span className="ops-risk-icon"><Icon name="warning" /></span><div><span className="eyebrow">متابعة تشغيلية</span><h2>التزامات معرضة للخطر</h2></div></div>{riskOrders.length ? <div className="ops-risk-list">{riskOrders.map((order) => <Link href={"/demo/orders/" + order.id} key={order.id}><span><strong>{order.id}</strong><small>{order.customerName} · {serviceName(state, order.serviceId)}</small></span><Badge tone="danger">تسليم متوقف</Badge></Link>)}</div> : <p>لا توجد التزامات متعارضة مسجلة.</p>}{overdue ? <Notice tone="warning"><strong>الحجز المؤكد محفوظ.</strong> العودة المتأخرة لا تلغيه، لكن التسليم المتعارض يبقى محجوبًا حتى التحقق من العودة ومراجعة الجاهزية.</Notice> : null}<Link href="/demo/returns" className="text-link">مراجعة طلبات العودة <Icon name="arrow" size={15} /></Link></aside>
      </div>
      <section className="ops-shortcuts"><div className="panel-heading"><div><span className="eyebrow">تنقل سريع</span><h2>مساحات العمل</h2></div></div><div className="ops-shortcut-grid"><Link href="/demo/recruitment"><Icon name="file" /><span><strong>متابعة الاستقدام</strong><small>تقدم الطلبات وتحديثاتها</small></span><Icon name="arrow" /></Link><Link href="/demo/schedule"><Icon name="calendar" /><span><strong>الجدولة</strong><small>الفترات والتعارضات</small></span><Icon name="arrow" /></Link><Link href="/demo/workforce"><Icon name="users" /><span><strong>العاملات</strong><small>الجاهزية والتخصيص</small></span><Icon name="arrow" /></Link><Link href="/demo/returns"><Icon name="shield" /><span><strong>العودة الفعلية</strong><small>التحقق ثم الجاهزية</small></span><Icon name="arrow" /></Link><Link href="/demo/finance"><Icon name="wallet" /><span><strong>المالية</strong><small>سجل الالتزامات</small></span><Icon name="arrow" /></Link></div></section>
      <div className="dashboard-lower-grid"><section className="panel-card"><SectionHeading eyebrow="المواعيد" title="تسليمات قادمة" /><div className="compact-list">{state.orders.filter((order) => order.deliveryStatus === "scheduled" && order.handoverStatus !== "handed_over").slice(0, 3).map((order) => <Link href={"/demo/orders/" + order.id} className="compact-row" key={order.id}><span className="compact-icon"><Icon name="calendar" /></span><span><strong>{order.customerName}</strong><small>{order.periodStart ? formatDemoDate(order.periodStart) : "بانتظار تحديد الفترة"} · {order.id}</small></span><Badge tone={orderRisk(order, state) ? "danger" : "warning"}>{orderRisk(order, state) ? "مخاطرة" : "مطلوب"}</Badge></Link>)}</div></section><section className="panel-card"><SectionHeading eyebrow="الفريق" title="طلبات العودة" /><div className="compact-list">{state.returnTasks.filter((task) => task.status === "pending").slice(0, 3).map((task) => { const worker = state.workers.find((item) => item.id === task.workerId); return <Link href="/demo/returns" className="compact-row" key={task.id}><span className="compact-icon"><Icon name="shield" /></span><span><strong>{worker?.name ?? "عاملة"}</strong><small>{task.id} · يلزم التحقق من الاستلام</small></span><Badge tone="warning">معلّق</Badge></Link>; })}</div></section></div>
      <section className="ops-reference-queues"><div className="panel-heading"><div><span className="eyebrow">متابعة مساندة</span><h2>الوثائق التجريبية والدعم المفتوح</h2><p>تواريخ الوثائق عينة للمراجعة؛ لا تحدد مستندًا حكوميًا أو إجراءً نظاميًا.</p></div></div><div className="ops-reference-grid">
        <section className="panel-card"><div className="ops-reference-title"><span className="compact-icon"><Icon name="file" /></span><div><strong>تواريخ مراجعة وثائق العيّنة</strong><small>{documentReviews.length} سجل خلال الثلاثين يومًا، منها {metrics.documentReviewsOverdue} متأخر</small></div></div>{documentReviews.length ? <div className="compact-list">{documentReviews.slice(0, 4).map((item) => { const worker = state.workers.find((record) => record.id === item.workerId); return <Link href="/demo/workforce" className="compact-row" key={item.id}><span className="compact-icon"><Icon name="calendar" /></span><span><strong>{worker?.name ?? "ملف عاملة"}</strong><small>{item.label} · {formatDemoDate(item.reviewDate)}</small></span><Badge tone={item.reviewDate < today ? "danger" : "warning"}>{item.reviewDate < today ? "متأخر" : "مطلوب قريبًا"}</Badge></Link>; })}</div> : <EmptyState title="لا توجد مراجعات وثائق قريبة" description="لا توجد تواريخ عينة تحتاج متابعة الآن." />}</section>
        <section className="panel-card"><div className="ops-reference-title"><span className="compact-icon"><Icon name="message" /></span><div><strong>محادثات الدعم المفتوحة</strong><small>{openSupport.length} محادثة مفتوحة في سجل العرض</small></div></div>{openSupport.length ? <div className="compact-list">{openSupport.slice(0, 4).map((conversation) => <Link href="/demo/support" className="compact-row" key={conversation.id}><span className="compact-icon"><Icon name="message" /></span><span><strong>{conversation.subject}</strong><small>{conversation.id} · {conversation.messages.length} رسائل</small></span><Badge tone="warning">مفتوحة</Badge></Link>)}</div> : <EmptyState title="لا توجد محادثات مفتوحة" description="لا توجد عناصر دعم تحتاج متابعة في البيانات الحالية." />}</section>
      </div></section>
    </main>
  );
}
function RequestEditorModal({ state, order, defaultCustomerId, onClose, onSave }: {
  state: DemoState;
  order?: DemoOrder;
  defaultCustomerId?: string;
  onClose: () => void;
  onSave: (input: { customerId: string; serviceId: string; workerId?: string; countryPreference?: string; periodStart: string; periodEnd: string; durationAmount?: number; serviceStartTime?: string; note: string }) => void;
}) {
  const defaultDates = defaultPeriod();
  const availableCustomers = state.customers.filter((customer) => !customer.archived);
  const visibleServices = state.services.filter((service) => service.visible);
  const [customerId, setCustomerId] = useState(order?.customerId ?? defaultCustomerId ?? availableCustomers[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(order?.serviceId ?? visibleServices.find((service) => service.category !== "recruitment")?.id ?? visibleServices[0]?.id ?? "");
  const [workerId, setWorkerId] = useState(order?.requestedWorkerId ?? "");
  const [countryPreference, setCountryPreference] = useState(order?.countryPreference ?? "");
  const [periodStart, setPeriodStart] = useState(order?.periodStart ?? defaultDates.start);
  const [durationAmount, setDurationAmount] = useState(order?.durationAmount ?? 1);
  const [serviceStartTime, setServiceStartTime] = useState(order?.serviceStartTime ?? "09:00");
  const [note, setNote] = useState(order?.note ?? "");
  const [error, setError] = useState("");
  const service = state.services.find((item) => item.id === serviceId);
  const period = service && service.category !== "recruitment" ? calculateServicePeriod(service.category, periodStart, durationAmount, serviceStartTime) : null;
  const periodEnd = period?.end ?? "";
  const selectedWorker = state.workers.find((worker) => worker.id === workerId);
  const eligibleWorkers = state.workers.filter((worker) => !worker.archived && worker.serviceIds.includes(serviceId));
  const result = selectedWorker && service?.category !== "recruitment"
    ? checkWorkerEligibility(selectedWorker, serviceId, periodStart, periodEnd)
    : null;
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customerId || !service) { setError("اختاري عميلة وخدمة ظاهرة."); return; }
    if (service.category === "recruitment" && !countryPreference.trim()) { setError("أدخلي الدولة التي تفضلها العميلة."); return; }
    if (service.category !== "recruitment" && (!period || periodStart < getDemoDate())) { setError("راجعي تاريخ البداية ووحدة المدة ووقتها إذا كانت الخدمة بالساعة."); return; }
    if (result && !result.eligible) { setError(result.reason); return; }
    if (order?.recruitmentUpdates?.length && state.services.find((item) => item.id === order.serviceId)?.category !== service.category) { setError("لا يمكن تغيير نوع طلب الاستقدام بعد تسجيل تحديثات يراها العميل."); return; }
    onSave({ customerId, serviceId, workerId: workerId || undefined, countryPreference: service.category === "recruitment" ? countryPreference.trim() : undefined, periodStart: service.category === "recruitment" ? "" : periodStart, periodEnd: service.category === "recruitment" ? "" : periodEnd, durationAmount: service.category === "recruitment" ? undefined : durationAmount, serviceStartTime: service.category === "hourly" ? serviceStartTime : undefined, note });
  };
  return <ManageModal title={order ? `تعديل الطلب ${order.id}` : "إضافة طلب لعميلة مسجلة"} description="يُحفظ كطلب للمراجعة فقط؛ لا ينشئ تخصيصًا أو عقدًا أو دفعة أو موعد تسليم." onClose={onClose}>
    <form className="manage-form" onSubmit={save}>
      <label className="field"><span>العميلة المسجلة</span><select disabled={Boolean(order)} value={customerId} onChange={(event) => setCustomerId(event.target.value)} required><option value="">اختاري عميلة</option>{availableCustomers.map((customer) => <option key={customer.id} value={customer.id}