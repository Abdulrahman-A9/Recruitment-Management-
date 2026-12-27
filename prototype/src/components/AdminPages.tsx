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
      <label className="field"><span>العميلة المسجلة</span><select disabled={Boolean(order)} value={customerId} onChange={(event) => setCustomerId(event.target.value)} required><option value="">اختاري عميلة</option>{availableCustomers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
      <label className="field"><span>الخدمة</span><select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setWorkerId(""); setDurationAmount(1); setServiceStartTime("09:00"); }} required>{visibleServices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {service?.category !== "recruitment" ? <>
        <label className="field"><span>ملف العاملة المطلوب، اختياري</span><select value={workerId} onChange={(event) => setWorkerId(event.target.value)}><option value="">دون اختيار ملف</option>{eligibleWorkers.map((worker) => <option key={worker.id} value={worker.id}>{worker.name} · {worker.archived ? "مؤرشف" : readinessText(worker.readiness)}</option>)}</select></label>
        <div className="form-grid-two"><label className="field"><span>بداية الفترة</span><input type="date" value={periodStart} min={getDemoDate()} onChange={(event) => setPeriodStart(event.target.value)} required /></label><label className="field"><span>المدة ({period?.unit === "hour" ? "ساعة" : period?.unit === "day" ? "يوم" : period?.unit === "week" ? "أسبوع" : period?.unit === "month" ? "شهر" : period?.unit === "year" ? "سنة" : "وحدة"})</span><input type="number" min="1" step="1" value={durationAmount} onChange={(event) => setDurationAmount(Number(event.target.value))} required /></label>{service?.category === "hourly" ? <label className="field"><span>وقت بداية الخدمة</span><input type="time" value={serviceStartTime} onChange={(event) => setServiceStartTime(event.target.value)} required /></label> : null}<label className="field"><span>نهاية الفترة المحسوبة</span><input type="date" value={periodEnd} readOnly aria-label="نهاية الفترة المحسوبة" /></label></div>
        {period ? <p className="field-hint">الفترة محسوبة بوحدة الخدمة المختارة، وتبقى طلبًا للمراجعة ولا تنشئ التزامًا.</p> : <p className="form-error" role="status">أدخلي تاريخ بداية ووحدة مدة صالحة؛ وللخدمة بالساعة أدخلي وقتًا صحيحًا.</p>}
        {result ? <Notice tone={result.eligible ? "success" : "warning"}>{result.reason} النتيجة مرتبطة بهذه الفترة فقط ولا تؤكد حجزًا.</Notice> : null}
      </> : <><label className="field"><span>الدولة المفضلة لدى العميلة</span><input value={countryPreference} maxLength={80} onChange={(event) => setCountryPreference(event.target.value)} required /></label><p className="field-hint">تفضيل أولي لا يؤكد توفر مرشحة أو موعد استقدام.</p><Notice>يُسجل الطلب دون تاريخ أو تعهد إجرائي؛ يضيف الفريق تحديثات المتابعة القابلة للمشاركة.</Notice></>}
      <label className="field"><span>ملاحظة الطلب</span><textarea rows={3} maxLength={280} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="button-row"><button type="button" className="button button-outline" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary">{order ? "حفظ التعديل" : "إضافة طلب للمراجعة"}</button></div>
    </form>
  </ManageModal>;
}

function ManagerDashboard({ state }: { state: DemoState }) {
  const reviewOrders = state.orders.filter((order) => order.status === "submitted" || order.status === "under_review");
  const riskOrders = state.orders.filter((order) => orderRisk(order, state));
  const pendingReturns = state.returnTasks.filter((task) => task.status === "pending").length;
  const activeStaff = state.staff.filter((member) => member.status === "active").length;
  const readyProfiles = state.workers.filter((worker) => !worker.archived && worker.readiness === "ready").length;
  const priorityOrders = [...riskOrders, ...reviewOrders.filter((order) => !riskOrders.some((risk) => risk.id === order.id))].slice(0, 6);
  const departments = Array.from(state.staff.reduce((counts, member) => counts.set(member.department, (counts.get(member.department) ?? 0) + 1), new Map<string, number>()).entries()).sort((a, b) => b[1] - a[1]);
  return <main className="manager-dashboard">
    <header className="manager-welcome"><div><span className="eyebrow">لوحة مدير العمليات · بيانات العرض</span><h1>الصورة التشغيلية في مكان واحد</h1><p>رتّبي الأولويات بين الطلبات والعودة والتسليم والفريق قبل أي خطوة يدوية.</p></div><Link href="/demo/orders" className="button button-primary">مراجعة الطلبات <Icon name="arrow" size={15} /></Link></header>
    <section className="metric-grid" aria-label="مؤشرات مدير العمليات"><MetricCard label="طلبات بانتظار المراجعة" value={reviewOrders.length} note="حالة الطلب فقط؛ لا تنشئ عقدًا أو تسليمًا" icon="file" /><MetricCard label="التزامات معرضة للخطر" value={riskOrders.length} note="تبقى الحجوزات المؤكدة محفوظة" icon="warning" tone="dark" /><MetricCard label="عودة تنتظر تحققًا فعليًا" value={pendingReturns} note="طلب العميل لا يثبت الاستلام" icon="shield" tone="sand" /><MetricCard label="فريق نشط في سجل العرض" value={activeStaff} note={`${state.staff.length} سجل موظف إجمالًا`} icon="users" /></section>
    <div className="manager-workspace-grid">
      <section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">قائمة الأولوية</span><h2>طلبات تحتاج قرارًا أو متابعة</h2><p>المخاطر أولًا، ثم الطلبات التي ما زالت في المراجعة.</p></div><Link href="/demo/orders" className="text-link">كل الطلبات <Icon name="arrow" size={15} /></Link></div>{priorityOrders.length ? <div className="manager-queue-list">{priorityOrders.map((order) => <Link href={`/demo/orders/${order.id}`} className="manager-queue-row" key={order.id}><span className="manager-queue-mark"><Icon name={orderRisk(order, state) ? "warning" : "file"} size={17} /></span><span><strong>{order.customerName}</strong><small>{order.id} · {serviceName(state, order.serviceId)} · {formatDemoDate(order.periodStart)}</small></span><Badge tone={orderRisk(order, state) ? "danger" : "neutral"}>{orderRisk(order, state) ? "خطر تسليم" : requestText(order.status)}</Badge><Icon name="chevron" size={15} /></Link>)}</div> : <EmptyState title="لا توجد أولوية مفتوحة" description="ستظهر هنا المخاطر والطلبات الجديدة." />}</section>
      <section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">توزيع الفريق</span><h2>القوى العاملة والموظفون</h2><p>مؤشرات حجم السجل لا تعني توفرًا لفترة بعينها.</p></div></div><div className="executive-finance-list"><div><span>ملفات العاملات</span><strong>{state.workers.length}</strong></div><div><span>جاهزية مكتملة</span><strong>{readyProfiles}</strong></div><div><span>موظفون نشطون</span><strong>{activeStaff}</strong></div></div>{departments.length ? <div className="manager-department-list">{departments.slice(0, 5).map(([department, count]) => <div key={department}><span>{department}</span><strong>{count}</strong></div>)}</div> : null}<div className="button-stack"><Link href="/demo/workforce" className="button button-outline button-small">إدارة العاملات</Link><Link href="/demo/staff" className="button button-outline button-small">إدارة الموظفين</Link></div></section>
    </div>
    <nav className="manager-shortcut-grid" aria-label="اختصارات مدير العمليات"><Link href="/demo/schedule"><Icon name="calendar" /><span><strong>جدولة الخدمات</strong><small>خدمة وفترة وتعارض</small></span></Link><Link href="/demo/returns"><Icon name="shield" /><span><strong>العودة والجاهزية</strong><small>الاستلام ثم فحص منفصل</small></span></Link><Link href="/demo/customers"><Icon name="users" /><span><strong>سجل العملاء</strong><small>إنشاء طلب لعميل مسجل</small></span></Link><Link href="/demo/owner"><Icon name="grid" /><span><strong>الملخص التنفيذي</strong><small>اتجاهات سجلات العرض</small></span></Link></nav>
    <Notice tone="warning">هذه مساحة عرض محلية بلا صلاحيات أو فريق متصل. لا تمثل أرقامها تشغيل شركة حقيقيًا.</Notice>
  </main>;
}

function OrdersPage({ state, onCreateOrderForCustomer, onUpdateOrderRequest, onDeleteOrder, onToast }: Pick<AdminPageProps, "state" | "onCreateOrderForCustomer" | "onUpdateOrderRequest" | "onDeleteOrder" | "onToast">) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [editingOrder, setEditingOrder] = useState<DemoOrder | null>(null);
  const [createCustomerId, setCreateCustomerId] = useState<string | undefined>();
  const orders = useMemo(() => state.orders.filter((order) => {
    const matchesText = `${order.id} ${order.customerName} ${serviceName(state, order.serviceId)}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (filter === "all" || order.status === filter);
  }), [state, search, filter]);
  return <>
    <PageIntro eyebrow="سجل الطلبات" title="الطلبات وطلبات الخدمة" description="أنشئي طلبًا لعميلة مسجلة، وعدلي الطلبات الأولية مع إبقاء حالات العقد والدفع والتسليم مستقلة." side={<button type="button" className="button button-primary" onClick={() => setCreateCustomerId(state.customers.find((customer) => !customer.archived)?.id)}>طلب جديد لعميلة مسجلة <Icon name="plus" size={15} /></button>} />
    <div className="list-toolbar"><label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالرقم أو الاسم" aria-label="البحث في الطلبات" /></label><label className="toolbar-select"><span className="sr-only">تصفية حسب الحالة</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">كل الحالات</option><option value="submitted">وارد</option><option value="under_review">قيد المراجعة</option><option value="approved">تمت الموافقة</option><option value="active">نشط</option><option value="finished">منتهٍ</option><option value="cancelled">ملغى</option></select></label></div>
    <section className="panel-card table-panel"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>رقم الطلب</th><th>العميلة</th><th>الخدمة والفترة</th><th>الطلب</th><th>العقد</th><th>الدفع</th><th>التخصيص / العودة</th><th>الإدارة</th></tr></thead><tbody>{orders.map((order) => { const worker = state.workers.find((item) => item.id === order.requestedWorkerId); const editable = ["submitted", "under_review"].includes(order.status) && order.assignmentStatus === "not_assigned" && order.contractStatus === "none" && order.paymentStatus === "not_started"; const deletable = canDeleteDemoOrder(order, state); return <tr key={order.id}><td><strong>{order.id}</strong><small>{order.createdLabel}</small></td><td>{order.customerName}<small>{order.customerContact}</small></td><td>{serviceName(state, order.serviceId)}<small>{order.periodStart ? `${formatDemoDate(order.periodStart)} — ${formatDemoDate(order.periodEnd)}` : "الفترة تحدد بعد المراجعة"}</small></td><td><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : "neutral"}>{requestText(order.status)}</Badge></td><td>{contractText(order.contractStatus)}</td><td>{paymentText(order.paymentStatus)}</td><td>{worker?.name ?? "غير محدد"}<small>{physicalReturnText(order.actualReturnStatus)}</small></td><td><div className="row-actions"><Link className="table-link" href={`/demo/orders/${order.id}`}>فتح</Link>{editable ? <button type="button" className="button button-outline button-compact" onClick={() => setEditingOrder(order)}>تعديل</button> : null}<button type="button" className="button button-danger button-compact" disabled={!deletable} title={deletable ? "حذف طلب أولي من المعاينة" : "لا يُحذف سجل مرتبط بتخصيص أو عقد أو دفع أو تحقق عودة"} onClick={() => { if (window.confirm(`حذف الطلب ${order.id} من بيانات هذا الجهاز؟`)) { onDeleteOrder(order.id); onToast("حُذف الطلب الأولي من المعاينة فقط."); } }}>حذف</button></div></td></tr>; })}</tbody></table></div>{orders.length === 0 ? <EmptyState title="لا توجد نتائج" description="عدّل عوامل البحث أو التصفية." /> : null}<div className="table-footnote">{orders.length} طلب في هذه القائمة · الحذف متاح فقط للسجلات الأولية غير المرتبطة بحقائق تشغيلية.</div></section>
    {createCustomerId ? <RequestEditorModal state={state} defaultCustomerId={createCustomerId} onClose={() => setCreateCustomerId(undefined)} onSave={(input) => { onCreateOrderForCustomer(input); setCreateCustomerId(undefined); onToast("أُضيف طلب للمراجعة إلى سجل العميلة."); }} /> : null}
    {editingOrder ? <RequestEditorModal state={state} order={editingOrder} onClose={() => setEditingOrder(null)} onSave={(input) => { onUpdateOrderRequest(editingOrder.id, input); setEditingOrder(null); onToast("حُفظ تعديل الطلب الأولي في المعاينة."); }} /> : null}
  </>;
}

function RecruitmentQueuePage({ state }: Pick<AdminPageProps, "state">) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const recruitmentOrders = state.orders.filter((order) => state.services.some((service) => service.id === order.serviceId && service.category === "recruitment"));
  const query = search.trim().toLocaleLowerCase("ar");
  const filteredOrders = recruitmentOrders.filter((order) => {
    const searchable = `${order.id} ${order.customerName} ${order.countryPreference ?? ""}`.toLocaleLowerCase("ar");
    return searchable.includes(query) && (filter === "all" || order.status === filter);
  });
  const newCount = recruitmentOrders.filter((order) => order.status === "submitted").length;
  const reviewCount = recruitmentOrders.filter((order) => order.status === "under_review").length;
  const resolvedCount = recruitmentOrders.filter((order) => order.status === "approved").length;
  return <>
    <PageIntro eyebrow="متابعة طلبات الاستقدام" title="مسار واضح لكل طلب" description="راجعي تفضيل الدولة، سجلي نتيجة مراجعة الطلب، وأضيفي تحديثات يراها العميل في سجل طلبه." />
    <div className="metric-grid recruitment-queue-metrics"><MetricCard label="طلبات جديدة" value={newCount} note="بانتظار بدء المراجعة" icon="file" /><MetricCard label="قيد المراجعة" value={reviewCount} note="تظهر تحديثاتها للعميل" icon="calendar" /><MetricCard label="سُجلت مراجعتها" value={resolvedCount} note="لا تعني اكتمال الاستقدام" icon="check" /></div>
    <section className="panel-card recruitment-queue-panel">
      <div className="recruitment-queue-heading"><div><span className="eyebrow">سجل الاستقدام</span><h2>طلبات العملاء</h2><p>التحديثات هنا يكتبها الفريق وتظهر في صفحة الطلب نفسها.</p></div><span className="recruitment-queue-total">{recruitmentOrders.length} طلب</span></div>
      <div className="list-toolbar"><label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحثي برقم الطلب أو العميل أو الدولة" aria-label="البحث في طلبات الاستقدام" /></label><label className="toolbar-select"><span className="sr-only">تصفية حسب الحالة</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">كل الطلبات</option><option value="submitted">وارد</option><option value="under_review">قيد المراجعة</option><option value="approved">سُجلت مراجعتها</option></select></label></div>
      {filteredOrders.length ? <div className="recruitment-case-list">{filteredOrders.map((order) => { const latestUpdate = order.recruitmentUpdates?.at(-1); return <Link className="recruitment-case-row" href={`/demo/orders/${order.id}`} key={order.id}><span className="recruitment-case-icon"><Icon name="file" size={18} /></span><span className="recruitment-case-main"><span><strong>{order.customerName}</strong><small>{order.id} · {order.createdLabel}</small></span><span className="recruitment-case-detail"><small>الدولة المفضلة</small><strong>{order.countryPreference || "غير مسجلة"}</strong></span><span className="recruitment-case-detail"><small>آخر تحديث للعميل</small><strong>{latestUpdate?.title ?? "لم يضف الفريق تحديثًا بعد"}</strong></span></span><Badge tone={order.status === "approved" ? "success" : order.status === "under_review" ? "warning" : "neutral"}>{requestText(order.status)}</Badge><Icon name="chevron" size={16} /></Link>; })}</div> : <EmptyState title="لا توجد طلبات مطابقة" description={search ? "عدلي البحث أو اختاري حالة أخرى." : "ستظهر طلبات الاستقدام هنا بعد إرسالها أو إضافتها من سجل عميلة."} />}
      <Notice>هذه محاكاة محلية. تفاصيل المراحل والإجراءات الرسمية تُحدد خارج النموذج ولا تُفترض هنا.</Notice>
    </section>
  </>;
}

function CustomerEditorModal({ customer, onClose, onSave }: {
  customer?: DemoCustomer;
  onClose: () => void;
  onSave: (input: { name: string; contact: string; email?: string }) => boolean | void;
}) {
  const [name, setName] = useState(customer?.name ?? "");
  const [contact, setContact] = useState(customer?.contact ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  return <ManageModal title={customer ? "تعديل سجل العميلة" : "إضافة عميلة إلى المعاينة"} description="تُحفظ بيانات اصطناعية على هذا الجهاز فقط؛ لا يُنشأ حساب دخول أو سجل إنتاجي." onClose={onClose}>
    <form className="manage-form" onSubmit={(event) => { event.preventDefault(); if (onSave({ name, contact, email: email || undefined }) !== false) onClose(); }}>
      <label className="field"><span>الاسم</span><input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} required /></label>
      <label className="field"><span>رقم التواصل</span><input value={contact} maxLength={30} dir="ltr" onChange={(event) => setContact(event.target.value)} required /></label>
      <label className="field"><span>البريد الإلكتروني، اختياري</span><input type="email" value={email} maxLength={120} dir="ltr" onChange={(event) => setEmail(event.target.value)} /></label>
      <div className="button-row"><button type="button" className="button button-outline" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary">{customer ? "حفظ التعديل" : "إضافة عميلة"}</button></div>
    </form>
  </ManageModal>;
}

function CustomerDirectoryPage({ state, onCreateCustomer, onUpdateCustomer, onDeleteCustomer, onCreateOrderForCustomer, onToast }: Pick<AdminPageProps, "state" | "onCreateCustomer" | "onUpdateCustomer" | "onDeleteCustomer" | "onCreateOrderForCustomer" | "onToast">) {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<DemoCustomer | null>(null);
  const [creating, setCreating] = useState(false);
  const [orderCustomerId, setOrderCustomerId] = useState<string>();
  const customers = state.customers.filter((customer) => showArchived || !customer.archived);
  const ordersFor = (customer: DemoCustomer) => state.orders.filter((order) => order.customerId === customer.id || (!order.customerId && order.customerName === customer.name));
  const filtered = customers.filter((customer) => `${customer.name} ${customer.contact} ${ordersFor(customer).map((order) => order.id).join(" ")}`.toLowerCase().includes(search.trim().toLowerCase()));
  const activeCustomers = customers.filter((customer) => ordersFor(customer).some((order) => order.assignmentStatus === "active")).length;
  const openTasks = state.returnTasks.filter((task) => task.status === "pending").length;

  return <>
    <PageIntro eyebrow="إدارة العملاء" title="سجل العملاء" description="إدارة سجلات العميلات ومراجعة طلباتهن وإضافة طلب جديد إلى عميلة مسجلة." side={<button type="button" className="button button-primary" onClick={() => setCreating(true)}>إضافة عميلة <Icon name="plus" size={15} /></button>} />
    <Notice>بيانات اصطناعية للمعاينة المحلية فقط. لا يوجد تسجيل دخول فعلي أو تخزين خارج هذا المتصفح.</Notice>
    <div className="customer-directory-metrics"><MetricCard label="سجلات العميلات" value={customers.length} note="محفوظة في المعاينة المحلية" icon="users" /><MetricCard label="لديهن خدمة جارية" value={activeCustomers} note="تخصيص فعلي مسجل في بيانات العرض" icon="check" tone="sand" /><MetricCard label="مهام عودة معلقة" value={openTasks} note="تحتاج تحقق الفريق" icon="shield" /></div>
    <div className="list-toolbar"><label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحثي بالاسم أو رقم التواصل أو الطلب" aria-label="البحث في العملاء" /></label><label className="toolbar-select"><input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} /> إظهار المؤرشفات</label><span>{filtered.length} من {customers.length} عميلات</span></div>
    <section className="panel-card table-panel"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>العميلة</th><th>التواصل</th><th>الطلبات</th><th>الخدمات الجارية</th><th>المتابعة</th><th>الإدارة</th></tr></thead><tbody>{filtered.map((customer) => {
      const customerOrders = ordersFor(customer);
      const activeOrders = customerOrders.filter((order) => order.assignmentStatus === "active");
      const latest = customerOrders[0];
      const hasReturnTask = state.returnTasks.some((task) => task.status === "pending" && customerOrders.some((order) => order.id === task.orderId));
      return <tr key={customer.id}><td><strong>{customer.name}</strong><small>{customer.archived ? "مؤرشفة" : customer.id}</small></td><td dir="ltr">{customer.contact}<small>{customer.email || "لا يوجد بريد"}</small></td><td>{customerOrders.length}<small>{latest?.id ?? "لا توجد طلبات"}</small></td><td>{activeOrders.length ? `${activeOrders.length} خدمة` : "لا توجد خدمة جارية"}</td><td><Badge tone={customer.archived ? "neutral" : hasReturnTask ? "warning" : "neutral"}>{customer.archived ? "مؤرشفة" : hasReturnTask ? "متابعة عودة" : "لا توجد مهمة معلقة"}</Badge></td><td><div className="row-actions">{latest ? <Link className="table-link" href={`/demo/orders/${latest.id}`}>فتح الطلب</Link> : null}{!customer.archived ? <><button type="button" className="button button-outline button-compact" onClick={() => setOrderCustomerId(customer.id)}>طلب جديد</button><button type="button" className="button button-outline button-compact" onClick={() => setEditing(customer)}>تعديل</button><button type="button" className="button button-danger button-compact" onClick={() => { const verb = customerOrders.length ? "أرشفة" : "حذف"; if (window.confirm(`${verb} سجل ${customer.name} من المعاينة المحلية؟`)) { onDeleteCustomer(customer.id); onToast(customerOrders.length ? "أُرشف سجل العميلة مع الاحتفاظ بالطلبات المرتبطة." : "حُذف سجل العميلة غير المرتبط بطلبات."); } }}>{customerOrders.length ? "أرشفة" : "حذف"}</button></> : <button type="button" className="button button-outline button-compact" onClick={() => { onUpdateCustomer(customer.id, { archived: false }); onToast("أُعيد إدراج العميلة في سجلات المعاينة."); }}>استعادة</button>}</div></td></tr>;
    })}</tbody></table></div>{filtered.length === 0 ? <EmptyState title="لا توجد نتائج" description="عدّلي عوامل البحث أو أضيفي سجلًا جديدًا." action={<button type="button" className="button button-outline" onClick={() => setSearch("")}>مسح البحث</button>} /> : null}<div className="table-footnote">تُحتفظ بسجلات العميلات المرتبطة بطلبات عبر الأرشفة، ولا تحذف الوقائع المرتبطة.</div></section>
    {creating ? <CustomerEditorModal onClose={() => setCreating(false)} onSave={(input) => { const created = onCreateCustomer(input); if (created) { setCreating(false); onToast("أُضيفت عميلة إلى المعاينة المحلية."); } return created; }} /> : null}
    {editing ? <CustomerEditorModal customer={editing} onClose={() => setEditing(null)} onSave={(input) => { onUpdateCustomer(editing.id, input); setEditing(null); onToast("حُفظ تعديل بيانات العميلة في المعاينة."); return true; }} /> : null}
    {orderCustomerId ? <RequestEditorModal state={state} defaultCustomerId={orderCustomerId} onClose={() => setOrderCustomerId(undefined)} onSave={(input) => { onCreateOrderForCustomer(input); setOrderCustomerId(undefined); onToast("أُضيف طلب للمراجعة إلى سجل العميلة."); }} /> : null}
  </>;
}

function StaffOrderDetail({ state, path, onUpdateOrderStatus, onAddRecruitmentProgressUpdate, onAssignWorker, onRecordContractDraft, onScheduleDelivery, onConfirmHandover, onMarkFollowUpUnderReview, onToast }: Pick<AdminPageProps, "state" | "path" | "onUpdateOrderStatus" | "onAddRecruitmentProgressUpdate" | "onAssignWorker" | "onRecordContractDraft" | "onScheduleDelivery" | "onConfirmHandover" | "onMarkFollowUpUnderReview" | "onToast">) {
  const [assignmentWorkerId, setAssignmentWorkerId] = useState("");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [recruitmentTitle, setRecruitmentTitle] = useState("");
  const [recruitmentMessage, setRecruitmentMessage] = useState("");
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return <EmptyState title="الطلب غير موجود" description="السجل غير موجود ضمن البيانات المحلية." action={<Link href="/demo/orders" className="button button-primary">العودة للطلبات</Link>} />;
  const isRecruitment = state.services.some((service) => service.id === order.serviceId && service.category === "recruitment");
  const recruitmentUpdates = order.recruitmentUpdates ?? [];
  const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
  const handoverEligibility = worker ? checkWorkerEligibility(worker, order.serviceId, order.periodStart, order.periodEnd, order.id) : null;
  const assignableWorkers = state.workers.filter((item) =>
    !item.archived
    && checkWorkerEligibility(item, order.serviceId, order.periodStart, order.periodEnd, order.id).eligible
    && (item.name + " " + item.reference + " " + item.nationality).toLocaleLowerCase("ar").includes(assignmentSearch.trim().toLocaleLowerCase("ar")),
  );
  const selectedAssignmentWorkerId = assignmentWorkerId || (handoverEligibility?.eligible ? worker?.id ?? "" : "");
  const returnTask = state.returnTasks.find((task) => task.orderId === order.id);
  const risk = orderRisk(order, state);
  const requestSteps = [
    { title: "استلام الطلب", done: true, note: order.createdLabel },
    { title: "مراجعة الفريق", done: ["approved", "active", "finished"].includes(order.status), current: order.status === "submitted" || order.status === "under_review", note: order.status === "submitted" ? "بانتظار بدء المراجعة" : order.status === "under_review" ? "قيد المراجعة" : order.status === "cancelled" ? "أُلغي الطلب قبل اكتمال المراجعة" : "تم تجاوز مرحلة المراجعة" },
    { title: "نتيجة مراجعة الطلب", done: ["approved", "active", "finished", "cancelled"].includes(order.status), current: false, note: order.status === "cancelled" ? "أُلغي الطلب" : ["approved", "active", "finished"].includes(order.status) ? "تم تسجيل حالة الطلب" : "لم تُسجل النتيجة بعد" },
  ];
  const states = [
    { title: "الطلب", value: requestText(order.status), note: `أُنشئ في ${order.createdLabel}`, icon: "file" },
    { title: "العقد", value: contractText(order.contractStatus), note: "سجل منفصل عن الطلب", icon: "file" },
    { title: "الدفع", value: paymentText(order.paymentStatus), note: order.totalLabel, icon: "wallet" },
    { title: "موعد التسليم", value: deliveryText(order.deliveryStatus), note: "الفترة المخططة مستقلة عن التسليم الفعلي", icon: "calendar" },
    { title: "التسليم الفعلي", value: handoverText(order.handoverStatus), note: "لا يثبت بمجرد تحديد موعد", icon: "check" },
    { title: "تخصيص العاملة", value: assignmentText(order.assignmentStatus), note: worker ? `الاختيار في الطلب: ${worker.name}` : "لم يُطلب ملف بعينه", icon: "users" },
    { title: "العودة الفعلية", value: physicalReturnText(order.actualReturnStatus), note: "طلب العميل وحده لا يثبت الاستلام", icon: "shield" },
    { title: "الجاهزية", value: readinessText(order.readinessStatus), note: "حقيقة تشغيلية مستقلة", icon: "check" },
  ];
  const nextAction = order.status === "submitted" ? "start" : order.status === "under_review" ? "review" : "none";
  const saveRecruitmentUpdate = () => {
    if (!recruitmentTitle.trim() || !recruitmentMessage.trim()) return;
    onAddRecruitmentProgressUpdate(order.id, { title: recruitmentTitle, message: recruitmentMessage });
    setRecruitmentTitle("");
    setRecruitmentMessage("");
    onToast("أُضيف تحديث إلى سجل العميل في هذه المعاينة.");
  };
  return <div className="staff-order-workspace">
    <div className="breadcrumbs"><Link href="/demo/orders">الطلبات</Link><Icon name="chevron" size={14} /><span>{order.id}</span></div>
    <header className="staff-order-heading"><div><span className="eyebrow">سجل الطلب · {order.id}</span><h1>{order.customerName}</h1><p>{serviceName(state, order.serviceId)}{order.periodStart ? ` · ${formatDemoDate(order.periodStart)} — ${formatDemoDate(order.periodEnd)}` : " · الفترة تحدد بعد المراجعة"}</p><div className="staff-order-tags"><Badge tone="neutral">{requestText(order.status)}</Badge>{order.createdByCurrentCustomer ? <Badge tone="success">وصل من مسار العميل</Badge> : null}{risk ? <Badge tone="danger">مخاطرة تشغيلية</Badge> : null}</div></div><div className="staff-order-heading-actions"><Link href={`/account/orders/${order.id}`} className="button button-outline">فتح عرض العميل <Icon name="arrow" /></Link></div></header>
    {risk ? <Notice tone="warning"><strong>الحجز المستقبلي محفوظ مع إشارة خطر.</strong> {worker?.activeAssignment?.overdue ? "الحيازة الفعلية ما زالت قائمة بسبب تأخر العودة." : "العودة موثقة لكن الجاهزية التشغيلية ما زالت قيد المراجعة."} لا يُستكمل التسليم المتعارض قبل استيفاء العودة والجاهزية.</Notice> : null}
    <div className="staff-order-layout">
      <main className="staff-order-main">
        {isRecruitment ? <section className="panel-card staff-recruitment-panel">
          <div className="panel-heading"><div><span className="eyebrow">ملف الاستقدام · {order.id}</span><h2>متابعة حالة الطلب</h2><p>أضيفي تحديثًا واضحًا يراه العميل في صفحة طلبه نفسها.</p></div><Badge>{requestText(order.status)}</Badge></div>
          <div className="recruitment-case-summary"><div><span>الدولة المفضلة</span><strong>{order.countryPreference || "غير مسجلة"}</strong></div><div><span>العميل</span><strong>{order.customerName}</strong></div></div>
          <div className="recruitment-update-composer"><label className="field"><span>عنوان التحديث الظاهر للعميل</span><input value={recruitmentTitle} maxLength={80} onChange={(event) => setRecruitmentTitle(event.target.value)} placeholder="اكتبي عنوانًا موجزًا" /></label><label className="field"><span>التفاصيل الظاهرة للعميل</span><textarea rows={3} maxLength={500} value={recruitmentMessage} onChange={(event) => setRecruitmentMessage(event.target.value)} placeholder="اكتبي فقط ما يمكن مشاركته مع العميل" /></label><button type="button" className="button button-primary" disabled={!recruitmentTitle.trim() || !recruitmentMessage.trim() || ["finished", "cancelled"].includes(order.status)} onClick={saveRecruitmentUpdate}>إضافة إلى سجل العميل <Icon name="arrow" size={15} /></button></div>
          {recruitmentUpdates.length ? <ol className="recruitment-update-timeline">{recruitmentUpdates.map((update) => <li key={update.id}><span className="recruitment-update-marker"><Icon name="check" size={15} /></span><div><div className="recruitment-update-heading"><strong>{update.title}</strong><time dateTime={update.createdAt}>{progressTimestamp(update.createdAt)}</time></div><p>{update.message}</p></div></li>)}</ol> : <p className="recruitment-updates-empty">لم يسجل الفريق تحديثًا تفصيليًا بعد.</p>}
          <Notice>هذا السجل محلي على هذا الجهاز. لا يفترض خطوات حكومية أو مددًا أو قرارات غير موثقة.</Notice>
        </section> : <section className="panel-card staff-request-progress"><div className="panel-heading"><div><span className="eyebrow">تقدم الطلب فقط</span><h2>مراجعة الطلب</h2><p>هذا المسار لا يحدّث العقد أو الدفع أو التسليم أو التخصيص.</p></div><Badge>{requestText(order.status)}</Badge></div><ol className="staff-request-timeline">{requestSteps.map((step, index) => <li key={step.title} className={(step.done ? "step-done " : "") + (step.current ? "step-current" : "")}><span>{step.done ? <Icon name="check" size={16} /> : String(index + 1).padStart(2, "0")}</span><div><strong>{step.title}</strong><small>{step.note}</small></div></li>)}</ol></section>}
        <section className="staff-order-state-section"><div className="panel-heading"><div><span className="eyebrow">حقائق تشغيلية مستقلة</span><h2>حالة كل جزء من الطلب</h2><p>لا تعني حالة أي جزء تلقائيًا اكتمال الأجزاء الأخرى.</p></div></div><div className="staff-order-state-list">{states.map((item) => <article className="staff-order-state-row" key={item.title}><span className="staff-state-icon"><Icon name={item.icon} size={18} /></span><div><strong>{item.title}</strong><small>{item.note}</small></div><b>{item.value}</b></article>)}</div></section>
        <details className="staff-order-preview"><summary>فتح معاينة ملخص الطلب غير التعاقدية</summary><DemoOrderPreview order={order} serviceName={serviceName(state, order.serviceId)} workerName={worker?.name} /></details>
        {order.cancellationFollowUp || order.extensionFollowUp ? <section className="panel-card staff-follow-up-review"><div className="panel-heading"><div><span className="eyebrow">طلبات العميل</span><h2>مراجعة التغيير المقترح</h2><p>تسجيل بدء المراجعة لا يعني الموافقة ولا يغيّر التزامًا أو حيازة.</p></div></div>{order.cancellationFollowUp ? <div className="staff-follow-up-row"><div><strong>طلب مراجعة الإلغاء</strong><small>{order.cancellationFollowUp.note || "لم يُرفق سبب"} · {order.cancellationFollowUp.status === "requested" ? "وصل للفريق" : "قيد المراجعة"}</small></div><button type="button" className="button button-outline button-compact" disabled={order.cancellationFollowUp.status === "under_review"} onClick={() => onMarkFollowUpUnderReview(order.id, "cancellation")}>{order.cancellationFollowUp.status === "under_review" ? "قيد المراجعة" : "بدء المراجعة"}</button></div> : null}{order.extensionFollowUp ? <div className="staff-follow-up-row"><div><strong>طلب تمديد إلى {formatDemoDate(order.extensionFollowUp.requestedEnd)}</strong><small>{order.extensionFollowUp.status === "conflict" ? "يتعارض مع حجز محفوظ؛ لم تتغير الفترة الحالية." : order.extensionFollowUp.status === "requested" ? "بانتظار مراجعة بشرية؛ لم تتغير الفترة الحالية." : "قيد المراجعة؛ لم تتغير الفترة الحالية."}</small></div>{order.extensionFollowUp.status === "conflict" ? <Badge tone="danger">تعارض</Badge> : <button type="button" className="button button-outline button-compact" disabled={order.extensionFollowUp.status === "under_review"} onClick={() => onMarkFollowUpUnderReview(order.id, "extension")}>{order.extensionFollowUp.status === "under_review" ? "قيد المراجعة" : "بدء المراجعة"}</button>}</div> : null}<Notice>أي تغيير فعلي في الإلغاء أو المدة يحتاج قرارًا تشغيليًا موثقًا خارج هذا النموذج.</Notice></section> : null}
        {worker ? <section className="panel-card staff-selected-worker"><div className="staff-worker-identity"><Portrait worker={worker} size="small" /><div><span className="eyebrow">ملف العاملـة المختارة</span><h2>{worker.name}</h2><p>{worker.nationality} · {worker.reference} · {worker.experienceYears} سنوات خبرة</p></div><Link href={`/workers/${worker.id}`} className="text-link">الملف العام <Icon name="arrow" size={15} /></Link></div><div className="staff-worker-eligibility"><span><strong>{worker.previouslyAssigned ? "سبق تخصيصها" : "لم يسبق تخصيصها"}</strong><small>{worker.physicalStatus === "with_customer" ? "الحيازة مع العميلة" : worker.physicalStatus === "returned_verified" ? "العودة موثقة" : "لا توجد حيازة سابقة"}</small></span><span><strong>{readinessText(worker.readiness)}</strong><small>يلزم فحص الخدمة والفترة والتعارض قبل التخصيص.</small></span></div>{risk ? <Notice tone="warning">إشارة الخطر تحفظ الحجز المؤكد وتمنع التسليم المتعارض. لا تغيّر حالة هذا الطلب أو الحيازة.</Notice> : null}</section> : null}
      </main>
      <aside className="staff-order-aside">
        <section className="panel-card staff-order-action-card">
          <span className="eyebrow">مراجعة الطلب</span>
          <h2>{nextAction === "start" ? "بدء مراجعة الطلب" : nextAction === "review" ? "تسجيل نتيجة المراجعة" : "حالة المراجعة مسجلة"}</h2>
          <p>{nextAction === "none" ? "سجل المراجعة مستقل عن العقد والدفع والتسليم والتخصيص." : "تحديث المراجعة يغيّر حالة الطلب فقط."}</p>
          {nextAction === "start" ? <button type="button" className="button button-primary button-wide" onClick={() => { onUpdateOrderStatus(order.id, "under_review"); onToast("بدأت مراجعة الطلب في المعاينة."); }}>بدء المراجعة</button> : null}
          {nextAction === "review" ? <button type="button" className="button button-primary button-wide" disabled={Boolean(worker && !handoverEligibility?.eligible)} title={worker && !handoverEligibility?.eligible ? handoverEligibility?.reason : undefined} onClick={() => { onUpdateOrderStatus(order.id, "approved"); onToast("سُجلت نتيجة مراجعة الطلب في المعاينة."); }}>تسجيل قرار المراجعة</button> : null}
          {isRecruitment ? <Notice>تظل حقائق العقد والدفع والتسليم مستقلة؛ لا يُفترض ترتيب إجراءات الاستقدام في هذا النموذج.</Notice> : <div className="staff-demo-workflow">
            <div className="staff-demo-workflow-heading"><span className="eyebrow">المسار المتصل في العرض</span><strong>سجل كل مرحلة على حدة</strong></div>
            <div className="staff-demo-stage-list">
              <div><span>العقد</span><strong>{contractText(order.contractStatus)}</strong></div>
              <div><span>الدفع</span><strong>{paymentText(order.paymentStatus)}</strong></div>
              <div><span>موعد التسليم</span><strong>{deliveryText(order.deliveryStatus)}</strong></div>
              <div><span>تخطيط التخصيص</span><strong>{assignmentText(order.assignmentStatus)}</strong></div>
              <div><span>التسليم الفعلي</span><strong>{handoverText(order.handoverStatus)}</strong></div>
            </div>
            {order.status === "approved" && order.assignmentStatus === "not_assigned" && order.deliveryStatus === "not_scheduled" && state.services.find((item) => item.id === order.serviceId)?.category !== "recruitment" ? <div className="assignment-planning"><div><strong>تخطيط تعيين لعاملة</strong><p>اختاري ملفًا صالحًا لهذه الخدمة والفترة. يبقى التسليم الفعلي مرحلة منفصلة.</p></div><label className="field"><span>ابحثي عن ملف مؤهل ({assignableWorkers.length})</span><input value={assignmentSearch} onChange={(event) => setAssignmentSearch(event.target.value)} placeholder="اسم أو رقم ملف" /></label><label className="field"><span>ملف العاملة</span><select value={selectedAssignmentWorkerId} onChange={(event) => setAssignmentWorkerId(event.target.value)}><option value="">اختاري ملفًا مؤهلًا</option>{assignableWorkers.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.reference} · {item.nationality}</option>)}</select></label>{assignableWorkers.length ? <button type="button" className="button button-outline button-wide" disabled={!selectedAssignmentWorkerId} onClick={() => { onAssignWorker(order.id, selectedAssignmentWorkerId); onToast("سُجل التخصيص المخطط والفترة المحجوزة في العرض؛ لم يُسجل تسليم فعلي."); }}>تخطيط التخصيص للفترة</button> : <Notice tone="warning">لا توجد ملفات مؤهلة لهذه الخدمة والفترة. راجعي الفترة أو تفاصيل الطلب.</Notice>}</div> : null}
            {order.status === "approved" && order.contractStatus === "none" ? <button type="button" className="button button-outline button-wide" onClick={() => { onRecordContractDraft(order.id); onToast("سُجلت مسودة عرض غير معتمدة؛ لا يوجد توقيع أو إجراء قانوني."); }}>إضافة مسودة عقد للمعاينة</button> : null}
            {order.status === "approved" && order.assignmentStatus === "planned" && order.deliveryStatus === "not_scheduled" ? <button type="button" className="button button-outline button-wide" disabled={!handoverEligibility?.eligible} onClick={() => { onScheduleDelivery(order.id); onToast("سُجل موعد التسليم في بيانات العرض. لم يُسجل تسليم فعلي."); }}>تسجيل موعد التسليم</button> : null}
            {order.status === "approved" && order.deliveryStatus === "scheduled" && order.handoverStatus === "not_handed_over" ? <button type="button" className="button button-primary button-wide" disabled={!handoverEligibility?.eligible} onClick={() => { onConfirmHandover(order.id); onToast("سُجل التسليم الفعلي في المعاينة. بقيت حالة العقد والدفع كما هي."); }}>تأكيد التسليم الفعلي في المعاينة</button> : null}
            {order.assignmentStatus === "active" ? <Notice tone="info">تخصيص فعلي مسجل في بيانات العرض. تنتهي الحيازة بعد تأكيد الاستلام الفعلي ومراجعة الجاهزية.</Notice> : order.status === "approved" && !handoverEligibility?.eligible ? <Notice tone="warning">{worker ? handoverEligibility?.reason ?? "تعذر التحقق من جاهزية العاملة في المعاينة." : "اختاري ملف عاملة قبل تسجيل موعد التسليم في المعاينة."}</Notice> : null}
            <Notice>متطلبات العقد والدفع وترتيبها غير محددة هنا. لا تنشئ هذه الأزرار عقدًا ملزمًا أو دفعة.</Notice>
          </div>}
          <div className="staff-order-quick-links"><Link href="/demo/returns">متابعة العودة والتحقق <Icon name="arrow" size={14} /></Link><Link href="/demo/contracts">سجلات العقود <Icon name="arrow" size={14} /></Link></div>
          {returnTask ? <div className="task-reference"><span>مهمة العودة</span><Link href="/demo/returns">{returnTask.id} · {returnTask.status === "pending" ? "بانتظار التحقق" : returnTask.status === "verified" ? "استلام مسجل" : "مرفوضة"}</Link></div> : null}
        </section>
        <section className="panel-card staff-customer-card"><span className="eyebrow">بيانات الطلب</span><h2>{order.customerName}</h2><p dir="ltr">{order.customerContact}</p><p>{order.note}</p><div className="staff-customer-links"><Link href={`/account/orders/${order.id}`}>مساحة العميل <Icon name="arrow" size={14} /></Link><Link href="/demo/support">رسائل الفريق <Icon name="arrow" size={14} /></Link></div></section>
        <Notice>البيانات في هذا السجل محلية. لا يوجد إرسال أو تعديل في نظام إنتاجي.</Notice>
      </aside>
    </div>
  </div>;
}

function WorkerEditorModal({ worker, services, onClose, onSave }: {
  worker?: DemoWorker;
  services: ServiceOffering[];
  onClose: () => void;
  onSave: (input: Pick<DemoWorker, "name" | "nationality" | "languages" | "experienceYears" | "skills" | "serviceIds" | "bio">) => void;
}) {
  const [name, setName] = useState(worker?.name ?? "");
  const [nationality, setNationality] = useState(worker?.nationality ?? "");
  const [languages, setLanguages] = useState(worker?.languages.join(", ") ?? "");
  const [experienceYears, setExperienceYears] = useState(String(worker?.experienceYears ?? 0));
  const [skills, setSkills] = useState(worker?.skills.join(", ") ?? "");
  const [serviceIds, setServiceIds] = useState<string[]>(worker?.serviceIds ?? []);
  const [bio, setBio] = useState(worker?.bio ?? "");
  const [error, setError] = useState("");
  const split = (value: string, limit: number) => value.split(",").map((item) => item.trim()).filter(Boolean).slice(0, limit);
  return <ManageModal title={worker ? "تعديل ملف العاملة" : "إضافة ملف عاملة"} description="تعديل البيانات التعريفية لا يغيّر سجل التخصيص أو العودة الفعلية أو الجاهزية التشغيلية." onClose={onClose}>
    <form className="manage-form" onSubmit={(event) => { event.preventDefault(); if (!serviceIds.length) { setError("اختاري خدمة واحدة على الأقل لهذا الملف."); return; } onSave({ name, nationality, languages: split(languages, 6), experienceYears: Math.max(0, Math.min(60, Number(experienceYears) || 0)), skills: split(skills, 8), serviceIds, bio }); }}>
      <div className="form-grid-two"><label className="field"><span>الاسم</span><input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} required /></label><label className="field"><span>الجنسية كما ستُعرض</span><input value={nationality} maxLength={60} onChange={(event) => setNationality(event.target.value)} required /></label></div>
      <div className="form-grid-two"><label className="field"><span>سنوات الخبرة</span><input type="number" min="0" max="60" value={experienceYears} onChange={(event) => setExperienceYears(event.target.value)} /></label><label className="field"><span>اللغات، افصلي بينها بفاصلة</span><input value={languages} maxLength={120} onChange={(event) => setLanguages(event.target.value)} /></label></div>
      <label className="field"><span>المهارات، افصلي بينها بفاصلة</span><input value={skills} maxLength={180} onChange={(event) => setSkills(event.target.value)} /></label>
      <fieldset className="manage-checkbox-list"><legend>الخدمات المرتبطة</legend>{services.map((service) => <label key={service.id}><input type="checkbox" checked={serviceIds.includes(service.id)} onChange={(event) => setServiceIds((current) => event.target.checked ? [...current, service.id] : current.filter((id) => id !== service.id))} /><span>{service.name}</span></label>)}</fieldset>
      <label className="field"><span>نبذة عامة</span><textarea rows={3} maxLength={300} value={bio} onChange={(event) => setBio(event.target.value)} /></label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="button-row"><button type="button" className="button button-outline" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary">{worker ? "حفظ البيانات" : "إضافة الملف"}</button></div>
    </form>
  </ManageModal>;
}

function WorkforcePage({ state, onCreateWorker, onUpdateWorker, onDeleteWorker, onToast }: Pick<AdminPageProps, "state" | "onCreateWorker" | "onUpdateWorker" | "onDeleteWorker" | "onToast">) {
  const period = defaultPeriod();
  const [serviceId, setServiceId] = useState("monthly");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<DemoWorker | null>(null);
  const [creating, setCreating] = useState(false);
  const query = search.trim().toLocaleLowerCase();
  const services = state.services.filter((service) => service.category !== "recruitment");
  const selectedServiceId = services.some((service) => service.id === serviceId) ? serviceId : services[0]?.id ?? "";
  const visibleWorkers = state.workers.filter((worker) => showArchived || !worker.archived);
  const filteredWorkers = visibleWorkers.filter((worker) =>
    (worker.name + " " + worker.reference + " " + worker.nationality + " " + worker.skills.join(" ")).toLocaleLowerCase().includes(query),
  );
  const pageSize = 15;
  const pageCount = Math.max(1, Math.ceil(filteredWorkers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageWorkers = filteredWorkers.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const saveWorker = (worker: DemoWorker | null, input: Pick<DemoWorker, "name" | "nationality" | "languages" | "experienceYears" | "skills" | "serviceIds" | "bio">) => {
    if (worker) { onUpdateWorker(worker.id, input); onToast("حُفظت بيانات الملف في المعاينة."); }
    else { onCreateWorker(input); onToast("أُضيف ملف عاملة إلى المعاينة."); }
    setEditing(null); setCreating(false);
  };
  return <>
    <PageIntro eyebrow="ملفات الفريق" title="سجل القوى العاملة" description="إدارة الملفات التعريفية ومراجعة ملاءمتها للخدمة والفترة والجاهزية والتعارض." side={<div className="row-actions"><Link href="/demo/import" className="button button-outline">معاينة الاستيراد</Link><button type="button" className="button button-primary" onClick={() => setCreating(true)}>إضافة عاملة <Icon name="plus" size={15} /></button></div>} />
    <Notice>إدارة الملفات هنا محلية. لا تغيّر الأزرار حالة الحيازة أو العودة أو الجاهزية؛ ونتيجة الأهلية مرتبطة بالخدمة والفترة الظاهرة فقط.</Notice>
    <div className="metric-grid workforce-summary"><MetricCard label="ملفات القوى العاملة" value={state.workers.length} note="سجل اصطناعي موسع للعرض" icon="users" /><MetricCard label="تخصيص فعلي قائم" value={state.workers.filter((worker) => worker.physicalStatus === "with_customer").length} note="الحيازة لم تنته بالتاريخ وحده" icon="warning" tone="dark" /><MetricCard label="عودة موثقة" value={state.workers.filter((worker) => worker.physicalStatus === "returned_verified").length} note="الجاهزية تفحص على حدة" icon="shield" tone="sand" /><MetricCard label="جاهزية بانتظار مراجعة" value={state.workers.filter((worker) => worker.readiness === "pending_review").length} note="ليست مؤهلة حتى اكتمالها" icon="clock" /></div>
    <div className="filter-strip workforce-filters">
      <label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="الاسم أو الرقم المرجعي أو المهارة" aria-label="البحث في ملفات القوى العاملة" /></label>
      <label className="field field-inline"><span>الخدمة</span><select value={selectedServiceId} onChange={(event) => { setServiceId(event.target.value); setPage(1); }}>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
      <div className="filter-context"><Icon name="calendar" /> نتيجة الفترة {formatDemoDate(period.start)} — {formatDemoDate(period.end)}</div>
      <label className="toolbar-select"><input type="checkbox" checked={showArchived} onChange={(event) => { setShowArchived(event.target.checked); setPage(1); }} /> إظهار المؤرشفات</label>
      <span className="badge">{filteredWorkers.length} من {visibleWorkers.length} ملفات</span>
    </div>
    <section className="panel-card table-panel">
      {filteredWorkers.length ? <><div className="data-table-wrap"><table className="data-table workforce-table"><thead><tr><th>الملف</th><th>الخدمات والمهارات</th><th>التخصيص والعودة</th><th>الجاهزية</th><th>نتيجة الفترة</th><th>الإدارة</th></tr></thead><tbody>{pageWorkers.map((worker) => { const result = selectedServiceId ? checkWorkerEligibility(worker, selectedServiceId, period.start, period.end) : { eligible: false, reason: "لا توجد خدمة محددة." }; const deletable = canDeleteDemoWorker(worker, state); return <tr key={worker.id}><td><div className="table-worker"><Portrait worker={worker} size="small" /><span><strong>{worker.name}</strong><small>{worker.reference} · {worker.nationality}</small>{worker.archived ? <Badge>مؤرشفة</Badge> : null}</span></div></td><td>{worker.serviceIds.map((id) => serviceName(state, id)).slice(0, 2).join("، ")}<small>{worker.skills.slice(0, 2).join("، ")}</small></td><td>{worker.previouslyAssigned ? "سبق تخصيصها" : "لم يسبق تخصيصها"}<small>{worker.physicalStatus === "with_customer" ? "الحيازة مع العميلة" : worker.physicalStatus === "returned_verified" ? "العودة موثقة" : "لا يوجد تخصيص سابق"}</small></td><td><Badge tone={worker.readiness === "ready" ? "success" : worker.readiness === "pending_review" ? "warning" : "danger"}>{readinessText(worker.readiness)}</Badge></td><td><span className={result.eligible ? "table-result-good" : "table-result-blocked"}>{result.eligible ? "مؤهلة للفترة" : "غير مؤهلة للفترة"}</span><small>{result.reason}</small></td><td><div className="row-actions">{!worker.archived ? <><button type="button" className="button button-outline button-compact" onClick={() => setEditing(worker)}>تعديل</button><button type="button" className="button button-outline button-compact" onClick={() => { if (window.confirm(`أرشفة ملف ${worker.name} من خيارات الطلبات؟ تبقى حقائق التخصيص محفوظة.`)) { onUpdateWorker(worker.id, { archived: true }); onToast("أُرشف الملف مع إبقاء سجل التشغيل محفوظًا."); } }}>أرشفة</button><button type="button" className="button button-danger button-compact" disabled={!deletable} title={deletable ? "حذف ملف غير مرتبط" : "لا يحذف ملف له تاريخ تخصيص أو سجل تشغيلي؛ استخدمي الأرشفة"} onClick={() => { if (window.confirm(`حذف ملف ${worker.name} نهائيًا من المعاينة؟`)) { onDeleteWorker(worker.id); onToast("حُذف ملف غير مرتبط بسجل تشغيلي."); } }}>حذف</button></> : <button type="button" className="button button-outline button-compact" onClick={() => { onUpdateWorker(worker.id, { archived: false }); onToast("أُعيد إدراج الملف؛ وتظل الأهلية مرتبطة بفحص الخدمة والفترة."); }}>إعادة الإدراج</button>}</div></td></tr>; })}</tbody></table></div>{pageCount > 1 ? <nav className="record-pagination" aria-label="صفحات القوى العاملة"><button type="button" className="button button-outline button-small" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>السابق</button><span>صفحة <strong>{currentPage}</strong> من {pageCount} · {filteredWorkers.length} سجلًا</span><button type="button" className="button button-outline button-small" disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>التالي</button></nav> : null}</> : <EmptyState title="لا توجد ملفات مطابقة" description="جرّبي اسمًا أو مهارة أو رقمًا مرجعيًا آخر." action={<button type="button" className="button button-outline" onClick={() => setSearch("")}>مسح البحث</button>} />}
      <div className="table-footnote">الأهلية مرتبطة بالخدمة والتاريخ المحددين أعلاه. تعديل الملف التعريفي لا ينشئ تخصيصًا.</div>
    </section>
    {creating ? <WorkerEditorModal services={services} onClose={() => setCreating(false)} onSave={(input) => saveWorker(null, input)} /> : null}
    {editing ? <WorkerEditorModal worker={editing} services={services} onClose={() => setEditing(null)} onSave={(input) => saveWorker(editing, input)} /> : null}
  </>;
}
function SchedulePage({ state }: { state: DemoState }) {
  const initial = defaultPeriod();
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [serviceId, setServiceId] = useState("monthly");
  const [search, setSearch] = useState("");
  const [eligibilityFilter, setEligibilityFilter] = useState<"all" | "eligible" | "blocked">("all");
  const [page, setPage] = useState(1);
  const services = state.services.filter((service) => service.category !== "recruitment");
  const selectedServiceId = services.some((service) => service.id === serviceId) ? serviceId : services[0]?.id ?? "";
  const service = services.find((item) => item.id === selectedServiceId);
  const scheduleAnchor = start || getDemoDate();
  const days = Array.from({ length: 10 }, (_, index) => {
    const date = new Date(scheduleAnchor + "T12:00:00");
    date.setDate(date.getDate() + index);
    return date.toISOString().slice(0, 10);
  });
  const matchingWorkers = state.workers.filter((worker) => {
    const matchesText = (worker.name + " " + worker.reference + " " + worker.nationality).toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar"));
    const result = selectedServiceId ? checkWorkerEligibility(worker, selectedServiceId, start, end) : { eligible: false, reason: "" };
    return matchesText && (eligibilityFilter === "all" || (eligibilityFilter === "eligible" ? result.eligible : !result.eligible));
  });
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(matchingWorkers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageWorkers = matchingWorkers.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const riskOrder = state.orders.find((order) => orderRisk(order, state));
  const riskWorker = riskOrder ? state.workers.find((worker) => worker.id === riskOrder.requestedWorkerId) : undefined;
  const setStartDate = (value: string) => {
    if (!value) return;
    setStart(value);
    if (value > end) setEnd(value);
    setPage(1);
  };
  const overlaps = (a: string, b: string, c: string, d: string) => a <= d && c <= b;

  return <>
    <PageIntro eyebrow="تقويم تشغيلي" title="الجدولة مرتبطة بالخدمة والفترة والحيازة" description="راجعي السجل على نطاق محدد. النتيجة إرشادية للعرض ولا تُنشئ حجزًا أو تعيينًا." />
    <section className="panel-card schedule-panel">
      <div className="schedule-controls">
        <label className="field"><span>الخدمة المطلوبة</span><select value={selectedServiceId} onChange={(event) => { setServiceId(event.target.value); setPage(1); }}>{services.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label className="field"><span>بداية الفترة</span><input type="date" min={getDemoDate()} value={start} onChange={(event) => setStartDate(event.target.value)} /></label>
        <label className="field"><span>نهاية الفترة</span><input type="date" min={start} value={end} onChange={(event) => { setEnd(event.target.value); setPage(1); }} /></label>
        <label className="field"><span>بحث في السجل</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="اسم أو رقم الملف" /></label>
      </div>
      <div className="schedule-toolbar"><div><div className="eyebrow">{service?.name ?? "الخدمة غير محددة"}</div><strong>{formatDemoDate(start)} — {formatDemoDate(days[days.length - 1] ?? end)}</strong></div><div className="legend"><span><i className="legend-active" /> حيازة فعلية</span><span><i className="legend-reserved" /> حجز مؤكد</span><span><i className="legend-risk" /> خطر تشغيلي</span></div></div>
      <div className="filter-strip workforce-filters"><label className="toolbar-select"><span>نتيجة الخدمة والفترة</span><select value={eligibilityFilter} onChange={(event) => { setEligibilityFilter(event.target.value as typeof eligibilityFilter); setPage(1); }}><option value="all">كل الملفات</option><option value="eligible">لا يظهر تعارض</option><option value="blocked">تحتاج مراجعة أو يوجد تعارض</option></select></label><span className="badge">{matchingWorkers.length} ملفًا مطابقًا من {state.workers.length}</span><span className="schedule-filter-note">لا تعني الأهلية الظاهرة تأكيد توفر نهائيًا.</span></div>
      <div className="schedule-scroll" role="region" aria-label="جدول التخصيصات والحجوزات للعشرة أيام القادمة" tabIndex={0}>
        <div className="schedule-grid"><div className="schedule-corner">الملف</div>{days.map((day) => <div className="schedule-day" key={day}><small>{new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { month: "short" }).format(new Date(day + "T12:00:00"))}</small><strong>{day.slice(-2)}</strong></div>)}{pageWorkers.map((worker) => {
          const eligibility = checkWorkerEligibility(worker, selectedServiceId, start, end);
          return <div className="schedule-row" key={worker.id}><div className="schedule-worker"><span>{worker.name}</span><small>{worker.reference} · {worker.nationality}</small><span className={eligibility.eligible ? "schedule-eligibility" : "schedule-eligibility schedule-eligibility-blocked"}>{eligibility.eligible ? "لا يظهر تعارض للفترة" : "تحتاج مراجعة"}</span></div>{days.map((day) => {
            const assignment = worker.activeAssignment;
            const assigned = Boolean(worker.physicalStatus === "with_customer" && assignment && day >= assignment.start);
            const reservation = worker.reservations.find((item) => item.status === "confirmed" && day >= item.start && day <= item.end);
            const atRisk = Boolean(assignment?.overdue && reservation && overlaps(assignment.expectedReturn, assignment.expectedReturn, reservation.start, reservation.end)) || Boolean(reservation?.risk);
            return <div className="schedule-cell" key={worker.id + "-" + day}>{assigned ? <span className={assignment?.overdue ? "schedule-block schedule-block-risk" : "schedule-block schedule-block-active"} title={assignment?.overdue ? "عودة متأخرة؛ الحيازة الفعلية ما زالت قائمة" : "تخصيص فعلي قائم"}>{day === assignment?.start ? "خدمة" : ""}</span> : reservation ? <span className={atRisk ? "schedule-block schedule-block-risk" : "schedule-block schedule-block-reserved"} title={atRisk ? "حجز مؤكد محفوظ ومعرض لخطر تشغيلي" : "حجز مؤكد"}>{day === reservation.start ? "حجز" : ""}</span> : null}</div>;
          })}</div>;
        })}</div>
      </div>
      {pageCount > 1 ? <nav className="record-pagination" aria-label="صفحات الجدولة"><button type="button" className="button button-outline button-small" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>السابق</button><span>صفحة <strong>{currentPage}</strong> من {pageCount}</span><button type="button" className="button button-outline button-small" disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>التالي</button></nav> : null}
      {riskOrder ? <div className="schedule-risk-card"><span className="risk-symbol"><Icon name="warning" /></span><div><strong>{riskWorker?.name ?? "ملف عاملة"}: العودة الفعلية لم تُوثق</strong><p>الحجز المؤكد {riskOrder.id} محفوظ ومعرض لخطر تشغيلي. لا يسمح العرض بتسليم متعارض حتى التحقق من العودة الفعلية ومراجعة الجاهزية.</p></div><Link href={"/demo/orders/" + riskOrder.id}>فتح الطلب <Icon name="arrow" size={15} /></Link></div> : null}
      <Notice>لا تُزال الحجوزات القائمة تلقائيًا. وطلب العميل أو انتهاء التاريخ المتوقع لا يثبت عودة العاملة أو يحررها لتخصيص جديد.</Notice>
    </section>
  </>;
}function ReturnsPage({ state, onConfirmReceipt, onRejectReturn, onClearReadiness, onToast }: Pick<AdminPageProps, "state" | "onConfirmReceipt" | "onRejectReturn" | "onClearReadiness" | "onToast">) {
  const [tab, setTab] = useState<"pending" | "verified" | "rejected">("pending");
  const tasks = state.returnTasks.filter((task) => task.status === tab);
  const receive = (taskId: string) => {
    if (window.confirm("هل استلم الفريق العاملة فعليًا فعليًا؟ ستغيّر هذه الخطوة بيانات هذا الجهاز فقط.")) {
      onConfirmReceipt(taskId);
      onToast("سُجل الاستلام المادي، والجاهزية ما زالت تتطلب مراجعة منفصلة.");
    }
  };
  return <><PageIntro eyebrow="التحقق من العودة" title="طلب العميل، ثم تحقق الفريق، ثم الجاهزية" description="الرمز أو الطلب وحده لا يثبت عودة مادية. هذا العرض يفصل ادعاء العميل عن إقرار الاستلام ومراجعة الجاهزية." /><div className="return-steps"><div className="return-step"><span>01</span><strong>طلب العميل</strong><small>يسجل مطالبة فقط</small></div><i /><div className="return-step"><span>02</span><strong>الاستلام الفعلي</strong><small>إقرار مستقل من الفريق</small></div><i /><div className="return-step"><span>03</span><strong>الجاهزية</strong><small>مراجعة تشغيلية منفصلة</small></div></div><div className="tabs" role="tablist" aria-label="حالات طلبات العودة">{(["pending", "verified", "rejected"] as const).map((status) => <button role="tab" aria-selected={tab === status} className={tab === status ? "tab-active" : ""} key={status} onClick={() => setTab(status)}>{status === "pending" ? "بانتظار التحقق" : status === "verified" ? "تم تسجيل الاستلام" : "مرفوض"}<span>{state.returnTasks.filter((task) => task.status === status).length}</span></button>)}</div>{tasks.length ? <div className="return-task-list">{tasks.map((task) => { const order = state.orders.find((item) => item.id === task.orderId); const worker = state.workers.find((item) => item.id === task.workerId); return <article className="return-task-card" key={task.id}><div className="task-card-header"><span className={`task-state-dot task-${task.status}`} /><div><span className="micro-label">{task.id} · {task.customerClaimed ? "طلب عميل" : "مراجعة داخلية"}</span><h2>{worker?.name ?? "ملف"} · {order?.customerName ?? "عميلة"}</h2><p>{order?.id} · {serviceName(state, order?.serviceId ?? "")}</p></div><Badge tone={task.status === "verified" ? "success" : task.status === "rejected" ? "danger" : "warning"}>{task.status === "verified" ? "تم تسجيل الاستلام" : task.status === "rejected" ? "لم يثبت الاستلام" : "بانتظار تحقق الفريق"}</Badge></div><div className="task-evidence-grid"><div><span>ادعاء العميل</span><strong>{task.customerClaimed ? "طلب تأكيد الإرجاع" : "لا يوجد"}</strong></div><div><span>الحيازة</span><strong>{worker?.physicalStatus === "returned_verified" ? "عودة موثقة" : "لم يثبت الاستلام المادي"}</strong></div><div><span>الجاهزية</span><strong>{worker ? readinessText(worker.readiness) : "—"}</strong></div></div>{task.reason ? <p className="task-reason">سبب المراجعة: {task.reason}</p> : null}{worker?.physicalStatus === "returned_verified" && worker.readiness === "pending_review" ? <div className="readiness-review"><div><strong>الاستلام موثق، لكن لا يوجد تصريح لإعادة التخصيص بعد.</strong><small>أكمل مراجعة الجاهزية التشغيلية كخطوة منفصلة في العرض.</small></div><button type="button" className="button button-outline" onClick={() => { onClearReadiness(worker.id); onToast("اكتملت مراجعة الجاهزية لهذا الملف."); }}>اعتماد الجاهزية</button></div> : null}{task.status === "pending" ? <div className="button-row task-actions"><button type="button" className="button button-outline" onClick={() => { onRejectReturn(task.id, "لم يتم تأكيد الاستلام الفعلي في هذا السيناريو."); onToast("حُفظ رفض المراجعة؛ ولم تتغير الحيازة أو الجاهزية."); }}>رفض لعدم تحقق الاستلام</button><button type="button" className="button button-primary" onClick={() => receive(task.id)}>تأكيد استلام مادي فعلي <Icon name="check" /></button></div> : null}<div className="task-note"><Icon name="shield" size={16} />{task.status === "verified" ? "العودة الفعلية والجاهزية حقيقتان منفصلتان." : "طلب العميل أو رمز التحقق لا يثبتان الاستلام المادي."}</div></article>; })}</div> : <EmptyState title="لا توجد مهام في هذه القائمة" description="لا توجد مهام ضمن الحالة المختارة." action={<Link href="/account" className="button button-outline">فتح حساب العرض</Link>} />}</>;
}

function ContractDraftModal({ order, onClose, onSave }: { order: DemoOrder; onClose: () => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState(order.contractNote ?? "");
  return <ManageModal title={`ملاحظة المسودة · ${order.id}`} description="ملاحظة داخلية تجريبية فقط؛ ليست بندًا تعاقديًا ولا تُوقّع أو تُرسل." onClose={onClose}>
    <form className="manage-form" onSubmit={(event) => { event.preventDefault(); onSave(note); }}><label className="field"><span>ملاحظة للمعاينة</span><textarea rows={5} maxLength={280} value={note} onChange={(event) => setNote(event.target.value)} /></label><div className="button-row"><button type="button" className="button button-outline" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary">حفظ الملاحظة</button></div></form>
  </ManageModal>;
}

function ContractsPage({ state, onRecordContractDraft, onUpdateContractNote, onDeleteContractDraft, onToast }: Pick<AdminPageProps, "state" | "onRecordContractDraft" | "onUpdateContractNote" | "onDeleteContractDraft" | "onToast">) {
  const [editing, setEditing] = useState<DemoOrder | null>(null);
  const orders = state.orders.filter((order) => order.contractStatus !== "none" || order.status === "approved");
  return <><PageIntro eyebrow="مستندات الطلب" title="العقود وإصداراتها" description="أنشئي مسودة داخلية للطلبات المعتمدة، وراجعي حالة السجل وملاحظته." /><Notice tone="warning">المسودة وملاحظتها للمعاينة فقط؛ ليست عقدًا أو مشورة أو سياسة معتمدة، ولا تُوقّع أو تُرسل.</Notice><section className="panel-card table-panel"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>رقم الطلب</th><th>العميلة</th><th>الخدمة والفترة</th><th>الحالة</th><th>ملاحظة المعاينة</th><th>الإدارة</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><strong>{order.id}</strong><small>سجل عرض محلي</small></td><td>{order.customerName}</td><td>{serviceName(state, order.serviceId)}<small>{order.periodStart ? `${formatDemoDate(order.periodStart)} — ${formatDemoDate(order.periodEnd)}` : "الفترة تحدد بعد مراجعة الطلب"}</small></td><td><Badge tone="neutral">{contractText(order.contractStatus)}</Badge></td><td>{order.contractNote || "لا توجد ملاحظة"}</td><td><div className="row-actions">{order.contractStatus === "none" && order.status === "approved" ? <button type="button" className="button button-primary button-compact" onClick={() => { onRecordContractDraft(order.id); onToast("أُنشئت مسودة غير قانونية للمعاينة."); }}>إنشاء مسودة</button> : null}{order.contractStatus === "draft" ? <><button type="button" className="button button-outline button-compact" onClick={() => setEditing(order)}>تعديل الملاحظة</button><button type="button" className="button button-danger button-compact" disabled={order.handoverStatus === "handed_over"} onClick={() => { if (window.confirm(`إزالة مسودة المعاينة للطلب ${order.id}؟`)) { onDeleteContractDraft(order.id); onToast("أُزيلت حالة مسودة المعاينة."); } }}>حذف المسودة</button></> : null}<Link href={`/account/contracts/${order.id}`} className="table-link">فتح المعاينة</Link></div></td></tr>)}</tbody></table></div>{orders.length === 0 ? <EmptyState title="لا توجد سجلات عقود" description="تظهر هنا الطلبات المعتمدة أو التي لها مسودة في المعاينة." /> : null}<div className="table-footnote">إنشاء المسودة يغيّر حالة العقد فقط؛ ولا يغيّر الطلب أو الدفع أو التسليم أو التخصيص.</div></section>{editing ? <ContractDraftModal order={editing} onClose={() => setEditing(null)} onSave={(note) => { onUpdateContractNote(editing.id, note); setEditing(null); onToast("حُفظت ملاحظة المسودة محليًا."); }} /> : null}</>;
}

function FinancePage({ state }: { state: DemoState }) {
  const pendingPayments = state.orders.filter((order) => order.paymentStatus === "pending").length;
  const paymentOrders = state.orders.filter((order) => order.paymentStatus !== "not_started");
  return <><PageIntro eyebrow="الدفع والتحصيل" title="حالة المدفوعات" description="اختيار وسيلة الدفع لا ينفذ عملية مالية. لا توجد بوابة دفع متصلة." /><div className="metric-grid"><MetricCard label="المبالغ المحصلة" value="0 ر.س" note="لا توجد عمليات تحصيل" icon="wallet" tone="sand" /><MetricCard label="مدفوعات قيد المعالجة" value={pendingPayments} note="لا توجد بوابة دفع" icon="clock" /><MetricCard label="طلبات الدفع" value={paymentOrders.length} note="لم تُسجل دفعات متصلة" icon="file" /><MetricCard label="الاستردادات" value="—" note="إجراء غير متاح" icon="reset" /></div><div className="dashboard-lower-grid"><section className="panel-card"><SectionHeading eyebrow="متابعة مالية" title="سجل الدفع" description="حالة الدفع مستقلة عن حالة الطلب والعقد والتسليم." />{paymentOrders.length ? <div className="compact-list">{paymentOrders.map((order) => <Link href={`/demo/orders/${order.id}`} className="compact-row" key={order.id}><span className="compact-icon"><Icon name="wallet" /></span><span><strong>{order.id} · {order.customerName}</strong><small>{serviceName(state, order.serviceId)}</small></span><Badge>{order.paymentStatus === "paid" ? "مسجل" : order.paymentStatus === "pending" ? "قيد المعالجة" : "لم يكتمل"}</Badge></Link>)}</div> : <EmptyState title="لا توجد دفعات مسجلة" description="لن تُحصّل مبالغ من الطلبات في هذه الواجهة." />}</section><section className="panel-card"><div className="eyebrow">حدود الدفع</div><h2>لا خصم ولا تحويل</h2><p>وسائل الدفع في مسار العميل للعرض فقط. لا تُرسل بيانات البطاقة أو المحفظة ولا تتصل هذه الشاشة ببنك أو مزود دفع.</p><div className="finance-facts"><div><span>قيمة التحصيل</span><strong>0 ر.س</strong></div><div><span>وسائل الدفع</span><strong>غير متصلة</strong></div><div><span>الإيراد المحاسبي</span><strong>غير متاح</strong></div></div></section></div></>;
}

function SupportOpsPage({ state, onToast, onSendMessage, onUpdateSupportStatus }: Pick<AdminPageProps, "state" | "onToast" | "onSendMessage" | "onUpdateSupportStatus">) {
  const [reply, setReply] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | DemoSupportConversation["status"]>("open");
  const conversations = state.supportConversations.filter((conversation) => statusFilter === "all" || conversation.status === statusFilter);
  const selected = conversations.find((conversation) => conversation.id === selectedId) ?? conversations[0];
  const customer = selected ? state.customers.find((item) => item.id === selected.customerId) : undefined;
  const linkedOrder = selected?.orderId ? state.orders.find((order) => order.id === selected.orderId) : undefined;
  const sendReply = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reply.trim() || !selected || selected.status === "closed") return;
    onSendMessage({ conversationId: selected.id, sender: "staff", message: reply });
    setReply("");
    onToast("أُضيف الرد إلى المحادثة المحلية.");
  };
  return <>
    <PageIntro eyebrow="مركز التواصل" title="رسائل العملاء" description="راجعي محادثات العرض وردّي عليها من سجل محلي مشترك مع مساحة العميل." />
    <Notice>المحادثات والردود محفوظة في هذا المتصفح فقط. لا يوجد اتصال بعميل أو خدمة مراسلة خارجية.</Notice>
    <section className="panel-card support-ops-panel">
      <div className="support-list">
        <div className="support-list-heading"><strong>المحادثات</strong><label className="sr-only" htmlFor="support-status-filter">تصفية المحادثات</label><select id="support-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | DemoSupportConversation["status"])}><option value="open">المفتوحة</option><option value="closed">المغلقة</option><option value="all">الكل</option></select></div>
        {conversations.length ? conversations.map((conversation) => {
          const threadCustomer = state.customers.find((item) => item.id === conversation.customerId);
          const active = selected?.id === conversation.id;
          return <button type="button" className={`support-thread support-thread-button ${active ? "selected" : ""}`} aria-current={active ? "true" : undefined} key={conversation.id} onClick={() => setSelectedId(conversation.id)}><span className="chat-avatar">{threadCustomer?.name.slice(0, 1) ?? "ع"}</span><span><strong>{conversation.subject}</strong><small>{threadCustomer?.name ?? "عميلة"} · {conversation.orderId ?? "استفسار عام"}</small></span><Badge tone={conversation.status === "open" ? "warning" : "neutral"}>{conversation.status === "open" ? "مفتوحة" : "مغلقة"}</Badge></button>;
        }) : <EmptyState title="لا توجد محادثات هنا" description={statusFilter === "open" ? "لا توجد رسائل مفتوحة في بيانات العرض." : "غيّري التصفية لعرض محادثات أخرى."} />}
      </div>
      {selected ? <div className="support-ops-chat">
        <div className="chat-heading"><span className="chat-avatar">{customer?.name.slice(0, 1) ?? "ع"}</span><div><strong>{selected.subject}</strong><small>{customer?.name ?? "عميلة"}{linkedOrder ? ` · ${linkedOrder.id} · ${serviceName(state, linkedOrder.serviceId)}` : " · استفسار عام"}</small></div><div className="support-thread-actions"><Badge tone={selected.status === "open" ? "warning" : "neutral"}>{selected.status === "open" ? "مفتوحة" : "مغلقة"}</Badge><button type="button" className="button button-outline button-compact" onClick={() => { const nextStatus = selected.status === "open" ? "closed" : "open"; onUpdateSupportStatus(selected.id, nextStatus); onToast(nextStatus === "closed" ? "أُغلقت المحادثة في المعاينة." : "أُعيد فتح المحادثة في المعاينة."); }}>{selected.status === "open" ? "إغلاق المحادثة" : "إعادة فتح"}</button></div></div>
        <div className="chat-messages" aria-live="polite">{selected.messages.map((message) => <div className={`chat-message ${message.sender === "staff" ? "chat-message-staff" : "chat-message-customer"}`} key={message.id}><p>{message.message}</p><small>{message.sender === "staff" ? "فريق الشركة" : customer?.name ?? "العميلة"} · {message.createdLabel}</small></div>)}</div>
        <form className="chat-form" onSubmit={sendReply}><label htmlFor="support-reply" className="sr-only">رد الموظف</label><input id="support-reply" value={reply} maxLength={500} onChange={(event) => setReply(event.target.value)} placeholder={selected.status === "closed" ? "أعيدي فتح المحادثة للرد" : "اكتب ردك"} disabled={selected.status === "closed"} /><button type="submit" className="button button-outline" disabled={!reply.trim() || selected.status === "closed"}>إرسال</button></form>
      </div> : <div className="support-ops-chat"><EmptyState title="اختاري محادثة" description="ستظهر الرسائل المرتبطة بالعميلة هنا." /></div>}
    </section>
  </>;
}

function ServiceEditorModal({ service, onClose, onSave }: {
  service?: ServiceOffering;
  onClose: () => void;
  onSave: (input: { name: string; category: ServiceOffering["category"]; duration: string; description: string; illustrativePrice?: number }) => void;
}) {
  const [name, setName] = useState(service?.name ?? "");
  const [category, setCategory] = useState<ServiceOffering["category"]>(service?.category ?? "monthly");
  const [duration, setDuration] = useState(service?.duration ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [illustrativePrice, setIllustrativePrice] = useState(String(service?.illustrativePrice ?? 0));
  return <ManageModal title={service ? "تعديل الخدمة" : "إضافة خدمة للمعاينة"} description="الخدمة وسعرها التوضيحي بيانات محلية؛ لا تمثل عرضًا تجاريًا معتمدًا." onClose={onClose}>
    <form className="manage-form" onSubmit={(event) => { event.preventDefault(); onSave({ name, category, duration, description, ...(service ? { illustrativePrice: Math.max(0, Number(illustrativePrice) || 0) } : {}) }); }}>
      <label className="field"><span>اسم الخدمة</span><input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} required /></label>
      <div className="form-grid-two"><label className="field"><span>الفئة</span><select value={category} onChange={(event) => setCategory(event.target.value as ServiceOffering["category"])}><option value="recruitment">استقدام</option><option value="long_term">تأجير طويل المدة</option><option value="monthly">تأجير شهري</option><option value="weekly">تأجير أسبوعي</option><option value="daily">تأجير يومي</option><option value="hourly">تأجير بالساعة</option></select></label><label className="field"><span>المدة المعروضة</span><input value={duration} maxLength={80} onChange={(event) => setDuration(event.target.value)} required /></label></div>
      <label className="field"><span>وصف عام</span><textarea rows={3} maxLength={240} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      {service ? <label className="field"><span>قيمة توضيحية فقط، ليست مبلغًا مستحقًا</span><input type="number" min="0" step="1" value={illustrativePrice} onChange={(event) => setIllustrativePrice(event.target.value)} /></label> : <Notice>تُضاف الخدمة الجديدة بسعر توضيحي قدره صفر حتى يُراجع محتواها؛ لن تُعرض كرسوم مؤكدة.</Notice>}
      <div className="button-row"><button type="button" className="button button-outline" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary">{service ? "حفظ الخدمة" : "إضافة الخدمة"}</button></div>
    </form>
  </ManageModal>;
}

function PromotionEditorModal({ onClose, onSave }: {
  onClose: () => void;
  onSave: (input: Pick<Promotion, "title" | "copy" | "kind" | "cta"> & Partial<Pick<Promotion, "href" | "imageUrl" | "sortOrder" | "start" | "end">>) => void;
}) {
  const [title, setTitle] = useState("");
  const [copy, setCopy] = useState("");
  const [kind, setKind] = useState<Promotion["kind"]>("text");
  const [cta, setCta] = useState("استكشاف الخدمات");
  const [href, setHref] = useState<Promotion["href"]>("/services");
  const [imageUrl, setImageUrl] = useState<string>(DEMO_PROMOTION_IMAGES[0]);
  const [start, setStart] = useState(getDemoDate());
  const [end, setEnd] = useState(() => { const date = new Date(`${getDemoDate()}T12:00:00.000Z`); date.setUTCDate(date.getUTCDate() + 14); return date.toISOString().slice(0, 10); });
  const [sortOrder, setSortOrder] = useState("1");
  const [error, setError] = useState("");
  return <ManageModal title="إضافة محتوى ترويجي" description="اختيار صورة محلية وترتيب ومدة عرض داخل المعاينة؛ لا يوجد رفع أو نشر خارجي." onClose={onClose}>
    <form className="manage-form" onSubmit={(event) => { event.preventDefault(); if (end < start) { setError("تاريخ النهاية يسبق تاريخ البداية."); return; } onSave({ title, copy, kind, cta, href, imageUrl, sortOrder: Number(sortOrder), start, end }); }}>
      <label className="field"><span>العنوان</span><input value={title} maxLength={64} onChange={(event) => setTitle(event.target.value)} required /></label>
      <label className="field"><span>النص</span><textarea rows={3} maxLength={120} value={copy} onChange={(event) => setCopy(event.target.value)} /></label>
      <div className="form-grid-two"><label className="field"><span>نوع الشريحة</span><select value={kind} onChange={(event) => setKind(event.target.value as Promotion["kind"])}><option value="text">نصية</option><option value="image">صورة فقط</option><option value="mixed">صورة ونص</option></select></label><label className="field"><span>نص الزر</span><input value={cta} maxLength={50} onChange={(event) => setCta(event.target.value)} /></label></div>
      <div className="form-grid-two"><label className="field"><span>الصورة من مكتبة المعاينة</span><select value={imageUrl} onChange={(event) => setImageUrl(event.target.value)}>{DEMO_PROMOTION_IMAGES.map((image, index) => <option key={image} value={image}>{["مساحة منزلية", "مشاهد الخدمة", "الواجهة الداخلية"][index]}</option>)}</select></label><label className="field"><span>وجهة الزر الداخلية</span><select value={href} onChange={(event) => setHref(event.target.value as Promotion["href"])}><option value="/services">الخدمات</option><option value="/workers">ملفات العاملات</option><option value="/book">بدء الطلب</option></select></label></div>
      <div className="form-grid-two"><label className="field"><span>تاريخ بدء العرض</span><input type="date" min={getDemoDate()} value={start} onChange={(event) => { setStart(event.target.value); setError(""); }} required /></label><label className="field"><span>تاريخ انتهاء العرض</span><input type="date" min={start || getDemoDate()} value={end} onChange={(event) => { setEnd(event.target.value); setError(""); }} required /></label></div>
      <label className="field"><span>ترتيب الشريحة</span><input type="number" min="1" step="1" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} required /></label>
      <div className="promotion-media-preview"><Image src={safeDemoPromotionImage(imageUrl)} alt="معاينة صورة العرض المحددة" fill sizes="(max-width: 640px) 90vw, 420px" /></div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="button-row"><button type="button" className="button button-outline" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary">إضافة الشريحة</button></div>
    </form>
  </ManageModal>;
}

function CmsPage({ state, onSettingsChange, onToggleService, onCreateService, onUpdateService, onDeleteService, onUpdatePromotion, onCreatePromotion, onDeletePromotion, onToast }: Pick<AdminPageProps, "state" | "onSettingsChange" | "onToggleService" | "onCreateService" | "onUpdateService" | "onDeleteService" | "onUpdatePromotion" | "onCreatePromotion" | "onDeletePromotion" | "onToast">) {
  const palette = ["#67442E", "#496052", "#75513E"];
  const [saved, setSaved] = useState(false);
  const [editingService, setEditingService] = useState<ServiceOffering | null>(null);
  const [creatingService, setCreatingService] = useState(false);
  const [creatingPromotion, setCreatingPromotion] = useState(false);
  const previewPromotion = [...state.promotions].filter((promotion) => promotion.enabled && promotion.start <= getDemoDate() && getDemoDate() <= promotion.end).sort((left, right) => (left.sortOrder ?? 999) - (right.sortOrder ?? 999))[0];
  return <>
    <PageIntro eyebrow="إدارة محتوى الموقع" title="الموقع والعروض الترويجية" description="تغييرات المحتوى تظهر محليًا على الصفحة الرئيسية، ولا تُنشر إلى موقع شركة." side={<button type="button" className="button button-outline" onClick={() => { setSaved(true); onToast("تم تحديث معاينة المحتوى محليًا فقط."); }}>تحديث المعاينة</button>} />
    {saved ? <Notice tone="success">المعاينة محدّثة على هذا الجهاز فقط. لم يتم النشر إلى موقع حقيقي.</Notice> : null}
    <div className="cms-layout">
      <section className="panel-card cms-editor">
        <div className="eyebrow">الهوية ومقدمة الصفحة</div>
        <label className="field"><span>اسم العرض</span><input value={state.settings.displayName} maxLength={24} onChange={(event) => onSettingsChange({ displayName: event.target.value.slice(0, 24) })} /></label>
        <label className="field"><span>عنوان الواجهة</span><input value={state.settings.heroTitle} maxLength={90} onChange={(event) => onSettingsChange({ heroTitle: event.target.value.slice(0, 90) })} /></label>
        <label className="field"><span>النص المساند</span><textarea rows={3} maxLength={180} value={state.settings.heroCopy} onChange={(event) => onSettingsChange({ heroCopy: event.target.value.slice(0, 180) })} /></label>
        <label className="field"><span>تذييل الموقع</span><textarea rows={2} maxLength={180} value={state.settings.footerCopy} onChange={(event) => onSettingsChange({ footerCopy: event.target.value.slice(0, 180) })} /></label>
        <div className="field"><span>لون أساسي من لوحة محدودة</span><div className="palette-list">{palette.map((color) => <button key={color} aria-label={`اختيار لون ${color}`} type="button" aria-pressed={state.settings.primaryColor === color} className={`palette-swatch ${state.settings.primaryColor === color ? "palette-selected" : ""}`} style={{ backgroundColor: color }} onClick={() => onSettingsChange({ primaryColor: color })} />)}</div></div>
        <div className="cms-section-divider" />
        <div className="cms-section-title"><div><div className="eyebrow">إدارة الخدمات</div><p>الإخفاء يحافظ على السجلات المرتبطة بالخدمة.</p></div><button type="button" className="button button-outline button-compact" onClick={() => setCreatingService(true)}>إضافة خدمة</button></div>
        {state.services.map((service) => <div className="cms-managed-row" key={service.id}><label className="toggle-row"><span><strong>{service.name}</strong><small>{service.category} · {service.visible ? "ظاهرة" : "مخفية"}</small></span><input type="checkbox" checked={service.visible} onChange={(event) => onToggleService(service.id, event.target.checked)} /></label><div className="row-actions"><button type="button" className="button button-outline button-compact" onClick={() => setEditingService(service)}>تعديل</button><button type="button" className="button button-danger button-compact" disabled={!canDeleteDemoService(state, service.id)} title={canDeleteDemoService(state, service.id) ? "حذف خدمة غير مرتبطة" : "تُخفى الخدمة بدل حذفها لوجود طلبات أو ملفات عاملة مرتبطة"} onClick={() => { if (window.confirm(`حذف الخدمة ${service.name} من المعاينة؟`)) { onDeleteService(service.id); onToast("حُذفت خدمة غير مرتبطة بسجلات."); } }}>حذف</button></div></div>)}
      </section>
      <section className="cms-right">
        <div className="panel-card"><div className="cms-section-title"><SectionHeading eyebrow="العروض" title="محتوى الترويج" description="إدارة ترتيب الشرائح وصورها ومواعيد عرضها، محليًا فقط." /><button type="button" className="button button-outline button-compact" onClick={() => setCreatingPromotion(true)}>إضافة شريحة</button></div>{[...state.promotions].sort((left, right) => (left.sortOrder ?? 999) - (right.sortOrder ?? 999)).map((promotion) => <div className="cms-promotion-row" key={promotion.id}><PromotionEditor promotion={promotion} onUpdate={onUpdatePromotion} /><button type="button" className="button button-danger button-compact" onClick={() => { if (window.confirm(`حذف الشريحة ${promotion.title} من المعاينة؟`)) { onDeletePromotion(promotion.id); onToast("حُذفت الشريحة من المعاينة المحلية."); } }}>حذف الشريحة</button></div>)}<p className="cms-local-hint">الصور اختيار من مكتبة ملفات محلية ثابتة. لا يوجد رفع ملفات أو نشر خارجي.</p></div>
        <div className="live-preview"><div className="preview-topline"><span>معاينة مباشرة من بيانات العرض</span><span className="live-preview-dot">● غير منشور</span></div><div className="preview-brand"><span className="brand-mark">{state.settings.displayName || "AN"}</span><span>الرئيسية　 الخدمات　 العاملات</span></div><div className="preview-copy"><small>مقدمة الموقع</small><strong>{state.settings.heroTitle || "عنوان الصفحة"}</strong><p>{state.settings.heroCopy || "نص مساند"}</p><button type="button" style={{ backgroundColor: state.settings.primaryColor }}>استعرض الخدمات</button></div><div className="preview-service-list">{state.services.filter((service) => service.visible).slice(0, 3).map((service) => <span key={service.id}>{service.name}</span>)}{!state.services.some((service) => service.visible) ? <span>لا توجد خدمات ظاهرة</span> : null}</div><div className="preview-promotion">{previewPromotion ? <><small>الشريحة النشطة · الترتيب {previewPromotion.sortOrder ?? "—"}</small><strong>{previewPromotion.title}</strong><span>{previewPromotion.kind === "image" ? "شريحة صورة" : previewPromotion.copy}</span><small>{previewPromotion.start} — {previewPromotion.end}</small></> : <span>لا توجد شريحة نشطة ضمن التاريخ الحالي.</span>}</div><div className="preview-footer">{state.settings.footerCopy}</div></div>
      </section>
    </div>
    {creatingService ? <ServiceEditorModal onClose={() => setCreatingService(false)} onSave={(input) => { onCreateService(input); setCreatingService(false); onToast("أُضيفت خدمة إلى المعاينة المحلية."); }} /> : null}
    {editingService ? <ServiceEditorModal service={editingService} onClose={() => setEditingService(null)} onSave={(input) => { onUpdateService(editingService.id, input); setEditingService(null); onToast("حُفظت تغييرات الخدمة محليًا."); }} /> : null}
    {creatingPromotion ? <PromotionEditorModal onClose={() => setCreatingPromotion(false)} onSave={(input) => { onCreatePromotion({ ...input, sortOrder: state.promotions.length + 1 }); setCreatingPromotion(false); onToast("أُضيفت شريحة غير منشورة إلى المعاينة."); }} /> : null}
  </>;
}

function PromotionEditor({ promotion, onUpdate }: { promotion: Promotion; onUpdate: (id: string, changes: Partial<Promotion>) => void }) {
  const today = getDemoDate();
  const scheduleLabel = !promotion.enabled ? "متوقفة" : promotion.start > today ? "مجدولة" : promotion.end < today ? "انتهت" : "ظاهرة الآن";
  return <article className="promotion-editor"><div className="promotion-editor-head"><div><span className="micro-label">{promotion.kind === "text" ? "نص" : promotion.kind === "image" ? "صورة" : "صورة ونص"} · الترتيب {promotion.sortOrder ?? "—"} · {scheduleLabel}</span><strong>{promotion.title}</strong></div><input aria-label={`تفعيل ${promotion.title} في المعاينة`} type="checkbox" checked={promotion.enabled} onChange={(event) => onUpdate(promotion.id, { enabled: event.target.checked })} /></div>
    <div className="promotion-editor-preview"><Image src={safeDemoPromotionImage(promotion.imageUrl)} alt="معاينة صورة الشريحة" fill sizes="(max-width: 640px) 90vw, 360px" /><span>{promotion.kind === "image" ? "صورة فقط" : promotion.title}</span></div>
    <label className="field"><span>العنوان</span><input value={promotion.title} maxLength={64} onChange={(event) => onUpdate(promotion.id, { title: event.target.value })} /></label>
    {promotion.kind !== "image" ? <label className="field"><span>النص</span><input value={promotion.copy} maxLength={120} onChange={(event) => onUpdate(promotion.id, { copy: event.target.value })} /></label> : null}
    <div className="form-grid-two"><label className="field"><span>الصورة المحلية</span><select value={safeDemoPromotionImage(promotion.imageUrl)} onChange={(event) => onUpdate(promotion.id, { imageUrl: event.target.value })}>{DEMO_PROMOTION_IMAGES.map((image, index) => <option key={image} value={image}>{["مساحة منزلية", "مشاهد الخدمة", "الواجهة الداخلية"][index]}</option>)}</select></label><label className="field"><span>وجهة الزر الداخلية</span><select value={promotion.href ?? "/services"} onChange={(event) => onUpdate(promotion.id, { href: event.target.value as Promotion["href"] })}><option value="/services">الخدمات</option><option value="/workers">ملفات العاملات</option><option value="/book">بدء الطلب</option></select></label></div>
    <label className="field"><span>نص الزر</span><input value={promotion.cta} maxLength={50} onChange={(event) => onUpdate(promotion.id, { cta: event.target.value })} /></label>
    <div className="form-grid-two"><label className="field"><span>بداية العرض</span><input type="date" min={today} value={promotion.start} onChange={(event) => onUpdate(promotion.id, { start: event.target.value, end: promotion.end < event.target.value ? event.target.value : promotion.end })} /></label><label className="field"><span>نهاية العرض</span><input type="date" min={promotion.start} value={promotion.end} onChange={(event) => onUpdate(promotion.id, { end: event.target.value })} /></label></div>
    <label className="field"><span>ترتيب الظهور</span><input type="number" min="1" step="1" value={promotion.sortOrder ?? 1} onChange={(event) => onUpdate(promotion.id, { sortOrder: Number(event.target.value) })} /></label>
  </article>;
}

function OwnerPage({ state }: { state: DemoState }) {
  const [period, setPeriod] = useState("all");
  const today = getDemoDate();
  const [eligibilityServiceId, setEligibilityServiceId] = useState(state.services.find((service) => service.category === "monthly")?.id ?? state.services.find((service) => service.category !== "recruitment")?.id ?? "");
  const month = new Date(`${today}T12:00:00.000Z`);
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthEnd = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  const weekEndDate = new Date(`${today}T12:00:00.000Z`);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
  const weekEnd = weekEndDate.toISOString().slice(0, 10);
  const dateRange = period === "month" ? { start: monthStart, end: monthEnd } : period === "week" ? { start: today, end: weekEnd } : undefined;
  const periodOrders = state.orders.filter((order) => !dateRange || Boolean(order.periodStart && order.periodEnd && order.periodStart <= dateRange.end && order.periodEnd >= dateRange.start));
  const submitted = periodOrders.filter((order) => order.status === "submitted" || order.status === "under_review").length;
  const active = periodOrders.filter((order) => order.assignmentStatus === "active").length;
  const eligibilityEnd = new Date(`${today}T12:00:00.000Z`);
  eligibilityEnd.setUTCDate(eligibilityEnd.getUTCDate() + 29);
  const eligibilityEndDate = eligibilityEnd.toISOString().slice(0, 10);
  const metrics = getDemoDashboardMetrics(state, eligibilityServiceId, today, eligibilityEndDate, today);
  const reservationsAtRisk = periodOrders.filter((order) => orderRisk(order, state));
  const recentOrders = periodOrders.slice(0, 5);
  const paymentCounts = {
    received: periodOrders.filter((order) => order.paymentStatus === "paid").length,
    pending: periodOrders.filter((order) => order.paymentStatus === "pending").length,
    notStarted: periodOrders.filter((order) => order.paymentStatus === "not_started").length,
  };
  const serviceBreakdown = state.services.map((service) => ({ id: service.id, name: service.name, count: periodOrders.filter((order) => order.serviceId === service.id).length })).filter((item) => item.count > 0);
  const maxServiceCount = Math.max(1, ...serviceBreakdown.map((item) => item.count));
  const departmentCoverage = [...state.staff.reduce((counts, member) => counts.set(member.department, (counts.get(member.department) ?? 0) + (member.status === "active" ? 1 : 0)), new Map<string, number>()).entries()].sort((left, right) => right[1] - left[1]);
  const recentStaffChanges = (state.staffAuditEvents ?? []).slice(0, 4);
  const monthLabel = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { month: "long", year: "numeric" }).format(month);
  const periodLabel = period === "week" ? `${formatDemoDate(today)} – ${formatDemoDate(weekEnd)}` : period === "month" ? monthLabel : "جميع الفترات المسجلة";
  const stageLabels: Record<RequestStatus, string> = { submitted: "وصل", under_review: "قيد المراجعة", approved: "تمت المراجعة", active: "نشط", finished: "منتهٍ", cancelled: "ملغي" };
  return (
    <main className="owner-dashboard">
      <header className="owner-welcome-band"><div><span className="eyebrow">نظرة تنفيذية · بيانات العرض</span><h1>قرارات واضحة تبدأ من الحالة الفعلية</h1><p>المؤشرات مرتبطة بالسجلات المحلية، ولا تمثل حسابات مالية أو تشغيلًا حيًا.</p></div><div className="owner-range-control"><label htmlFor="owner-period">نطاق الطلبات حسب فترة الخدمة</label><select id="owner-period" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">جميع الفترات</option><option value="month">الشهر الحالي · {monthLabel}</option><option value="week">الأيام السبعة القادمة</option></select><label htmlFor="owner-service">فحص الأهلية لمدة 30 يومًا</label><select id="owner-service" value={eligibilityServiceId} onChange={(event) => setEligibilityServiceId(event.target.value)}>{state.services.filter((service) => service.visible && service.category !== "recruitment").map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></div></header>
      <div className="metric-grid owner-kpis"><MetricCard label="طلبات بانتظار المراجعة" value={submitted} note={periodLabel} icon="file" /><MetricCard label="تخصيصات فعلية" value={active} note="ضمن نطاق الطلبات المحدد" icon="users" tone="sand" /><MetricCard label="أهلية مبدئية" value={metrics.eligibleWorkers} note={`${serviceName(state, eligibilityServiceId)} · ${formatDemoDate(today)} – ${formatDemoDate(eligibilityEndDate)}`} icon="check" /><MetricCard label="عودات متأخرة" value={metrics.overdueAssignments} note="حسب موعد العودة المسجل وتاريخ اليوم" icon="warning" tone="dark" /><MetricCard label="حجوزات معرّضة للخطر" value={reservationsAtRisk.length} note="الحجز محفوظ والتسليم المتعارض متوقف" icon="warning" tone="sand" /></div>
      <section className="owner-stage-summary"><div className="panel-heading"><div><span className="eyebrow">تدفق الطلبات</span><h2>السجلات حسب المرحلة</h2><p>{periodLabel} · الطلب والعقد والدفع والتسليم حقائق منفصلة.</p></div><Badge>{periodOrders.length} طلب</Badge></div><div className="owner-stage-grid">{(Object.keys(stageLabels) as RequestStatus[]).map((status) => <div key={status}><strong>{periodOrders.filter((order) => order.status === status).length}</strong><span>{stageLabels[status]}</span></div>)}</div></section>
      <div className="executive-insight-grid">
        <section className="panel-card executive-service-panel"><div className="panel-heading"><div><span className="eyebrow">توزيع الطلبات</span><h2>حسب الخدمة</h2><p>عدد السجلات في بيانات العرض، وليس إيرادًا أو طلبًا مؤكدًا.</p></div><Badge>{periodOrders.length} سجل</Badge></div>{serviceBreakdown.length ? <div className="executive-bars" role="img" aria-label={`توزيع ${periodOrders.length} سجلات طلب حسب الخدمة`}>{serviceBreakdown.map((service) => <div className="executive-bar-row" key={service.id}><span>{service.name}</span><div className="executive-bar-track"><i style={{ width: `${(service.count / maxServiceCount) * 100}%` }} /></div><strong>{service.count}</strong></div>)}</div> : <EmptyState title="لا توجد طلبات في هذه الفترة" description="اختاري فترة أخرى لعرض السجلات المتاحة." />}</section>
        <section className="panel-card executive-finance-panel"><div className="panel-heading"><div><span className="eyebrow">حالة مالية محدودة</span><h2>حالات الدفع المسجلة</h2></div><Icon name="wallet" /></div><div className="executive-finance-list"><div><span>موسوم كمدفوع في البيانات</span><strong>{paymentCounts.received}</strong></div><div><span>قيد المعالجة في البيانات</span><strong>{paymentCounts.pending}</strong></div><div><span>لم يبدأ</span><strong>{paymentCounts.notStarted}</strong></div></div><Notice>هذه سجلات نموذجية محلية؛ الوسم لا يثبت تحصيلًا حقيقيًا. لا توجد بوابة دفع أو سجل مصروفات أو ربح.</Notice></section>
      </div>
      <div className="owner-dashboard-grid">
        <section className="panel-card owner-recent-panel"><div className="panel-heading"><div><span className="eyebrow">{periodLabel}</span><h2>الطلبات والالتزامات</h2></div><Link href="/demo/orders" className="text-link">سجل الطلبات <Icon name="arrow" size={15} /></Link></div>{recentOrders.length ? <div className="owner-recent-list">{recentOrders.map((order) => <Link href={"/demo/orders/" + order.id} className="owner-recent-row" key={order.id}><span className="order-id-mark"><Icon name="file" /></span><span><strong>{order.customerName}</strong><small>{order.id} · {serviceName(state, order.serviceId)}</small></span><Badge tone={orderRisk(order, state) ? "danger" : order.status === "active" ? "warning" : "neutral"}>{orderRisk(order, state) ? "مخاطرة تشغيلية" : requestText(order.status)}</Badge><Icon name="chevron" size={16} /></Link>)}</div> : <EmptyState title="لا توجد سجلات للفترة" description="غيّري الفترة لرؤية طلبات العرض." />}</section>
        <aside className="owner-action-panel"><span className="eyebrow">مهام تحتاج متابعة</span><h2>التزامات لا تُغلق تلقائيًا</h2><div className="owner-action-counts"><Link href="/demo/returns"><span>{metrics.pendingReturns}</span><strong>طلبات عودة بانتظار تحقق الاستلام</strong><Icon name="arrow" size={15} /></Link><Link href="/demo/orders"><span>{metrics.riskReservations}</span><strong>حجوزات محفوظة مع إشارة مخاطرة</strong><Icon name="arrow" size={15} /></Link><Link href="/demo/workforce"><span>{metrics.readinessPending}</span><strong>ملفات عودة تنتظر مراجعة الجاهزية</strong><Icon name="arrow" size={15} /></Link><Link href="/demo/operations"><span>{metrics.documentReviewsDue}</span><strong>تواريخ وثائق العينة خلال 30 يومًا</strong><Icon name="arrow" size={15} /></Link><Link href="/demo/support"><span>{metrics.openSupport}</span><strong>محادثات دعم مفتوحة</strong><Icon name="arrow" size={15} /></Link></div>{reservationsAtRisk.length ? <Notice tone="warning">يبقى الحجز المؤكد محفوظًا، ويتوقف التسليم المتعارض حتى إثبات العودة الفعلية ومراجعة الجاهزية.</Notice> : null}</aside>
      </div>
      <section className="owner-management-section"><div className="panel-heading"><div><span className="eyebrow">إدارة الشركة</span><h2>الوصول إلى المساحات</h2></div></div><div className="owner-shortcut-grid"><Link href="/demo/operations"><span className="owner-shortcut-icon"><Icon name="grid" /></span><strong>العمليات</strong><small>قائمة المهام اليومية</small><Icon name="arrow" /></Link><Link href="/demo/workforce"><span className="owner-shortcut-icon"><Icon name="users" /></span><strong>القوى العاملة</strong><small>المهارات والجاهزية</small><Icon name="arrow" /></Link><Link href="/demo/schedule"><span className="owner-shortcut-icon"><Icon name="calendar" /></span><strong>الجدولة</strong><small>الفترات والتعارضات</small><Icon name="arrow" /></Link><Link href="/demo/finance"><span className="owner-shortcut-icon"><Icon name="wallet" /></span><strong>المالية</strong><small>مراجعة السجلات</small><Icon name="arrow" /></Link><Link href="/demo/contracts"><span className="owner-shortcut-icon"><Icon name="file" /></span><strong>العقود</strong><small>المستندات والحالات</small><Icon name="arrow" /></Link><Link href="/demo/cms"><span className="owner-shortcut-icon"><Icon name="sparkle" /></span><strong>المحتوى والهوية</strong><small>إعدادات الموقع</small><Icon name="arrow" /></Link></div></section>
      <section className="owner-team-audit-grid">
        <div className="panel-card owner-team-coverage"><div className="panel-heading"><div><span className="eyebrow">تغطية الفريق</span><h2>الموظفون حسب القسم</h2><p>عدد السجلات النشطة فقط.</p></div><Link href="/demo/staff" className="text-link">إدارة الفريق <Icon name="arrow" size={15} /></Link></div>{departmentCoverage.length ? <div className="owner-team-counts">{departmentCoverage.map(([department, count]) => <div key={department}><span>{department}</span><strong>{count}</strong></div>)}</div> : <EmptyState title="لا توجد سجلات موظفين" description="أضيفي الموظفين من إدارة الفريق." action={<Link href="/demo/staff" className="button button-outline">إدارة الفريق</Link>} />}</div>
        <div className="panel-card owner-staff-activity"><div className="panel-heading"><div><span className="eyebrow">سجل الوصول</span><h2>آخر تغييرات الفريق</h2><p>تغييرات محلية محفوظة مع اسم الموظف وقت الإجراء.</p></div><Link href="/demo/staff" className="owner-audit-link" aria-label="عرض جميع تغييرات الموظفين"><Icon name="arrow" size={16} /></Link></div>{recentStaffChanges.length ? <div className="owner-audit-list">{recentStaffChanges.map((event) => <div className="owner-audit-row" key={event.id}><span><strong>{staffAuditLabels[event.action] ?? "تغيير على الفريق"}</strong><small>{event.staffName}</small></span><Badge>{staffActorLabels[event.actor] ?? "الإدارة"}</Badge></div>)}</div> : <EmptyState title="لا توجد تغييرات حديثة" description="تظهر هنا إضافات الفريق وتغييرات الوصول بعد حفظها." action={<Link href="/demo/staff" className="button button-outline">فتح إدارة الفريق</Link>} />}</div>
      </section>
      <p className="owner-evidence-note">أساس المؤشرات: {periodLabel}، وتاريخ الحالة {formatDemoDate(today)}. بيانات العرض اصطناعية ومحفوظة محليًا.</p>
    </main>
  );
}
const staffPermissionGroups: { title: string; items: { key: DemoStaffPermission; label: string; hint: string }[] }[] = [
  { title: "الطلبات والعملاء", items: [
    { key: "requests.read", label: "عرض الطلبات", hint: "قراءة بيانات الطلبات المرتبطة بالشركة." },
    { key: "requests.review", label: "مراجعة الطلبات", hint: "متابعة حالة الطلب وتحرير ملاحظات المراجعة." },
    { key: "customers.read", label: "عرض العملاء", hint: "فتح ملفات العملاء ضمن نطاق العمل." },
    { key: "customers.update", label: "تعديل بيانات العملاء", hint: "تحديث حقول الملف المسموح بها." },
  ] },
  { title: "القوى العاملة والعودة", items: [
    { key: "workforce.read", label: "عرض ملفات العاملات", hint: "عرض البيانات المهنية وسجل الحركة المتاح." },
    { key: "workforce.update", label: "تعديل ملفات العاملات", hint: "تحديث الملف دون تغيير الإسناد الفعلي." },
    { key: "returns.review", label: "مراجعة طلبات العودة", hint: "متابعة الطلب؛ لا يثبت الطلب أو الرمز حصول الاستلام." },
  ] },
  { title: "العقود والمالية", items: [
    { key: "contracts.read", label: "عرض العقود", hint: "قراءة الإصدارات والمرفقات المصرح بها." },
    { key: "contracts.drafts.manage", label: "إدارة مسودات العقود", hint: "إعداد مسودة دون اعتماد عقد نهائي." },
    { key: "finance.read", label: "عرض السجلات المالية", hint: "قراءة الحالات المسجلة؛ لا ينفذ تحصيلًا أو استردادًا." },
  ] },
  { title: "الدعم والإدارة", items: [
    { key: "support.manage", label: "إدارة محادثات الدعم", hint: "الرد ومتابعة حالة المحادثة." },
    { key: "reports.read", label: "عرض التقارير", hint: "قراءة مؤشرات الشركة ضمن صلاحية العرض." },
    { key: "content.manage", label: "إدارة محتوى الموقع", hint: "تحديث المحتوى والخدمات والإعلانات المعتمدة." },
    { key: "employees.read", label: "عرض الموظفين", hint: "قراءة سجل الفريق ومستوى الوصول المعروض." },
    { key: "employees.manage", label: "إدارة الموظفين والصلاحيات", hint: "تعديل سجلات الفريق وإعدادات وصول العرض." },
  ] },
];

const staffActorLabels: Record<DemoRole, string> = {
  visitor: "زائر",
  customer: "عميل",
  customer_service: "خدمة العملاء",
  operations: "العمليات",
  finance: "المالية",
  administrator: "الإدارة",
  manager: "مدير العمليات",
  owner: "المالك",
};
const staffAuditLabels: Record<DemoStaffAuditAction, string> = {
  created: "إضافة موظف",
  updated: "تحديث بيانات",
  permission_granted: "منح صلاحية",
  permission_revoked: "سحب صلاحية",
  deactivated: "إيقاف الوصول",
  reactivated: "إعادة تفعيل الوصول",
};

function StaffEditorModal({ staff, employees, onClose, onSave }: {
  staff?: DemoStaffMember;
  employees: DemoStaffMember[];
  onClose: () => void;
  onSave: (input: { name: string; department: string; role: string; scope?: string; permissions: DemoStaffPermission[] }) => void;
}) {
  const [name, setName] = useState(staff?.name ?? "");
  const [department, setDepartment] = useState(staff?.department ?? "");
  const [role, setRole] = useState(staff?.role ?? "");
  const [scope, setScope] = useState(staff?.scope ?? "");
  const [permissions, setPermissions] = useState<DemoStaffPermission[]>(staff?.permissions ?? []);
  const [error, setError] = useState("");
  const toggle = (permission: DemoStaffPermission) => setPermissions((current) => current.includes(permission)
    ? current.filter((item) => item !== permission)
    : [...current, permission]);

  return <ManageModal title={staff ? `ملف ${staff.name}` : "إضافة موظف"} description="حددي بيانات العمل ومجالات الوصول التي يحتاجها هذا الدور." onClose={onClose}>
    <form className="manage-form staff-editor-form" onSubmit={(event) => {
      event.preventDefault();
      const normalizedName = name.trim().replace(/\s+/g, " ");
      const normalizedDepartment = department.trim().replace(/\s+/g, " ");
      if (!normalizedName || !normalizedDepartment || !role.trim()) {
        setError("أكملي الاسم والقسم والمسمى الوظيفي.");
        return;
      }
      const duplicate = employees.find((employee) => employee.id !== staff?.id
        && employee.name.trim().replace(/\s+/g, " ").toLocaleLowerCase("ar") === normalizedName.toLocaleLowerCase("ar")
        && employee.department.trim().replace(/\s+/g, " ").toLocaleLowerCase("ar") === normalizedDepartment.toLocaleLowerCase("ar"));
      if (duplicate) {
        setError(`يوجد موظف بالاسم نفسه في قسم ${duplicate.department}.`);
        return;
      }
      setError("");
      onSave({ name: normalizedName, department: normalizedDepartment, role: role.trim(), scope: scope.trim(), permissions });
    }}>
      <div className="staff-editor-fields">
        <label className="field"><span>اسم الموظف</span><input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} autoFocus required /></label>
        <div className="form-grid-two"><label className="field"><span>القسم</span><input value={department} maxLength={60} onChange={(event) => setDepartment(event.target.value)} placeholder="مثال: العمليات" required /></label><label className="field"><span>المسمى الوظيفي</span><input value={role} maxLength={60} onChange={(event) => setRole(event.target.value)} placeholder="مثال: منسقة عمليات" required /></label></div>
        <label className="field"><span>نطاق العمل</span><textarea rows={2} maxLength={120} value={scope} onChange={(event) => setScope(event.target.value)} placeholder="المساحات والملفات التي يتابعها الموظف" /></label>
      </div>
      <section className="staff-access-editor"><div className="staff-access-editor-heading"><div><span className="eyebrow">الوصول حسب المهمة</span><h3>مجالات الوصول</h3><p>يمكن جمع أكثر من مسؤولية للموظف نفسه.</p></div><span className="staff-access-total">{permissions.length} صلاحية</span></div><div className="staff-access-groups">{staffPermissionGroups.map((group) => <fieldset className="staff-access-group" key={group.title}><legend>{group.title}</legend>{group.items.map((item) => <label className="staff-access-option" key={item.key}><input type="checkbox" checked={permissions.includes(item.key)} onChange={() => toggle(item.key)} /><span className="staff-access-check" aria-hidden="true"><Icon name="check" size={13} /></span><span className="staff-access-copy"><strong>{item.label}</strong><small>{item.hint}</small></span></label>)}</fieldset>)}</div></section>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="button-row"><button type="button" className="button button-outline" onClick={onClose}>إلغاء</button><button type="submit" className="button button-primary">{staff ? "حفظ التغييرات" : "إضافة الموظف"}</button></div>
    </form>
  </ManageModal>;
}

function formatStaffAuditDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }).format(date)
    : "وقت غير محدد";
}

function StaffPage({ state, onCreateStaff, onUpdateStaff, onToast }: Pick<AdminPageProps, "state" | "onCreateStaff" | "onUpdateStaff" | "onToast">) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [pageNumber, setPageNumber] = useState(1);
  const [editing, setEditing] = useState<DemoStaffMember | null>(null);
  const [creating, setCreating] = useState(false);
  const employees = state.staff;
  const departments = useMemo(() => [...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort((left, right) => left.localeCompare(right, "ar")), [employees]);
  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ar");
    return employees.filter((employee) =>
      `${employee.name} ${employee.role} ${employee.department} ${employee.id} ${employee.scope}`.toLocaleLowerCase("ar").includes(query)
      && (statusFilter === "all" || employee.status === statusFilter)
      && (departmentFilter === "all" || employee.department === departmentFilter),
    );
  }, [departmentFilter, employees, search, statusFilter]);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(filteredEmployees.length / pageSize));
  const currentPage = Math.min(pageNumber, pageCount);
  const visibleEmployees = filteredEmployees.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const activeEmployees = employees.filter((member) => member.status === "active").length;
  const accessCount = employees.reduce((count, member) => count + member.permissions.length, 0);
  const auditEvents = (state.staffAuditEvents ?? []).slice(0, 8);
  const clearFilters = () => { setSearch(""); setStatusFilter("all"); setDepartmentFilter("all"); setPageNumber(1); };

  const saveNewStaff = (input: { name: string; department: string; role: string; scope?: string; permissions: DemoStaffPermission[] }) => {
    onCreateStaff(input);
    setCreating(false);
    onToast(`أُضيف ${input.name} إلى سجل الفريق، وحُفظت مجالات الوصول المحددة.`);
  };
  const saveStaffChanges = (input: { name: string; department: string; role: string; scope?: string; permissions: DemoStaffPermission[] }) => {
    if (!editing) return;
    const employeeName = input.name;
    onUpdateStaff(editing.id, input);
    setEditing(null);
    onToast(`حُفظت تغييرات ملف ${employeeName}.`);
  };
  const changeStatus = (employee: DemoStaffMember) => {
    const nextStatus = employee.status === "active" ? "suspended" : "active";
    if (nextStatus === "suspended" && !window.confirm(`سيُوقف وصول ${employee.name} في سجل العرض. هل تريد المتابعة؟`)) return;
    onUpdateStaff(employee.id, { status: nextStatus });
    onToast(nextStatus === "suspended" ? `أُوقف وصول ${employee.name} في سجل الشركة.` : `أُعيد تفعيل وصول ${employee.name}.`);
  };

  return <main className="staff-workspace">
    <header className="staff-workspace-heading"><div><span className="eyebrow">فريق الشركة</span><h1>إدارة الموظفين</h1><p>نظرة واحدة على الفريق، مسؤولياته، ومراجعة تغييرات الوصول.</p></div><div className="staff-heading-actions"><Link href="/demo/owner" className="button button-outline">نظرة الشركة <Icon name="arrow" size={15} /></Link><button type="button" className="button button-primary" onClick={() => setCreating(true)}><Icon name="plus" size={15} /> إضافة موظف</button></div></header>
    <Notice>تُحفظ السجلات والصلاحيات على هذا الجهاز للعرض. لا تنشئ هذه الصفحة حساب دخول أو تفرض صلاحيات فعلية.</Notice>
    <section className="staff-overview-grid" aria-label="ملخص الفريق">
      <article className="staff-overview-card staff-overview-primary"><span className="staff-overview-icon"><Icon name="users" /></span><div><small>إجمالي الفريق</small><strong>{employees.length}</strong><span>سجلات الموظفين الحالية</span></div></article>
      <article className="staff-overview-card"><span className="staff-overview-icon"><Icon name="check" /></span><div><small>نشط</small><strong>{activeEmployees}</strong><span>من أصل {employees.length}</span></div></article>
      <article className="staff-overview-card"><span className="staff-overview-icon"><Icon name="shield" /></span><div><small>موقوف الوصول</small><strong>{employees.length - activeEmployees}</strong><span>سجلات تحتفظ بتاريخها</span></div></article>
      <article className="staff-overview-card"><span className="staff-overview-icon"><Icon name="grid" /></span><div><small>مجالات وصول</small><strong>{accessCount}</strong><span>توزيع محلي حسب الحاجة</span></div></article>
    </section>

    <section className="staff-directory-panel staff-workspace-directory" aria-label="دليل الموظفين">
      <div className="staff-directory-heading"><div><span className="eyebrow">الأشخاص والمسؤوليات</span><h2>دليل الفريق</h2><p>ابحثي عن موظف وافتحي ملفه لإدارة بيانات العمل والوصول.</p></div><span className="staff-result-count">{filteredEmployees.length} من {employees.length}</span></div>
      <div className="staff-toolbar staff-workspace-toolbar">
        <label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPageNumber(1); }} placeholder="اسم، قسم، مسمى وظيفي أو رقم سجل" aria-label="البحث في الموظفين" /></label>
        <label className="toolbar-select"><span className="sr-only">تصفية حسب القسم</span><select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setPageNumber(1); }}><option value="all">كل الأقسام</option>{departments.map((department) => <option key={department} value={department}>{department}</option>)}</select></label>
        <label className="toolbar-select"><span className="sr-only">تصفية حسب حالة الوصول</span><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPageNumber(1); }}><option value="all">كل الحالات</option><option value="active">نشط</option><option value="suspended">موقوف</option></select></label>
        {search || statusFilter !== "all" || departmentFilter !== "all" ? <button type="button" className="staff-clear-filters" onClick={clearFilters}>مسح التصفية</button> : null}
      </div>

      {filteredEmployees.length ? <>
        <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th scope="col">الموظف</th><th scope="col">القسم</th><th scope="col">المسمى</th><th scope="col">مجالات الوصول</th><th scope="col">الحالة</th><th scope="col"><span className="sr-only">الإجراءات</span></th></tr></thead><tbody>{visibleEmployees.map((employee) => (
          <tr key={employee.id}>
            <td><div className="staff-table-person"><span className="staff-initial">{employee.name.slice(0, 1)}</span><span><strong>{employee.name}</strong><small>{employee.id}</small></span></div></td>
            <td>{employee.department}</td><td><strong className="staff-table-role">{employee.role}</strong><small className="staff-table-scope">{employee.scope || "لم يحدد نطاق عمل"}</small></td>
            <td><button type="button" className="staff-access-summary" onClick={() => setEditing(employee)} aria-label={`إدارة مجالات وصول ${employee.name}`}><strong>{employee.permissions.length}</strong><span>مجال وصول</span><Icon name="arrow" size={14} /></button></td>
            <td><Badge tone={employee.status === "active" ? "success" : "danger"}>{employee.status === "active" ? "نشط" : "موقوف"}</Badge></td>
            <td><div className="staff-row-actions"><button type="button" className="button button-outline button-compact" onClick={() => setEditing(employee)}>فتح الملف</button><button type="button" className={employee.status === "active" ? "staff-status-action" : "staff-status-action staff-status-enable"} onClick={() => changeStatus(employee)} aria-label={`${employee.status === "active" ? "إيقاف" : "إعادة تفعيل"} وصول ${employee.name}`}>{employee.status === "active" ? "إيقاف الوصول" : "إعادة تفعيل"}</button></div></td>
          </tr>
        ))}</tbody></table></div>
        <div className="staff-mobile-list" aria-label="قائمة الموظفين">{visibleEmployees.map((employee) => <article className="staff-mobile-card" key={employee.id}><div className="staff-mobile-identity"><span className="staff-initial">{employee.name.slice(0, 1)}</span><div><strong>{employee.name}</strong><small>{employee.department} · {employee.role}</small></div><Badge tone={employee.status === "active" ? "success" : "danger"}>{employee.status === "active" ? "نشط" : "موقوف"}</Badge></div><p>{employee.scope || "لم يحدد نطاق عمل"}</p><div className="staff-mobile-access"><span>{employee.permissions.length} مجال وصول</span><button type="button" onClick={() => setEditing(employee)}>إدارة الوصول</button></div><div className="staff-mobile-actions"><button type="button" className="button button-outline" onClick={() => setEditing(employee)}>فتح الملف</button><button type="button" className={employee.status === "active" ? "button button-outline" : "button button-primary"} onClick={() => changeStatus(employee)}>{employee.status === "active" ? "إيقاف الوصول" : "إعادة التفعيل"}</button></div></article>)}</div>
        {filteredEmployees.length > pageSize ? <nav className="staff-pagination" aria-label="صفحات الموظفين"><span>عرض {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredEmployees.length)} من {filteredEmployees.length}</span><div><button type="button" className="button button-outline button-compact" disabled={currentPage === 1} onClick={() => setPageNumber((page) => Math.max(1, page - 1))}>السابق</button><span aria-live="polite">{currentPage} / {pageCount}</span><button type="button" className="button button-outline button-compact" disabled={currentPage === pageCount} onClick={() => setPageNumber((page) => Math.min(pageCount, page + 1))}>التالي</button></div></nav> : null}
      </> : <EmptyState title="لا توجد نتائج" description="غيّري عبارة البحث أو وسّعي نطاق التصفية لعرض موظفين آخرين." action={<button type="button" className="button button-outline" onClick={clearFilters}>عرض الفريق كاملًا</button>} />}
    </section>

    <section className="staff-activity-panel" aria-labelledby="staff-activity-title"><div className="staff-activity-heading"><div><span className="eyebrow">متابعة الوصول</span><h2 id="staff-activity-title">سجل تغييرات الفريق</h2><p>يوضح من أجرى التغيير وماذا تغيّر ومتى، مع الاحتفاظ باسم الموظف وقت الإجراء.</p></div><Badge>{auditEvents.length} إجراء حديث</Badge></div>{auditEvents.length ? <ol className="staff-audit-list">{auditEvents.map((event) => <li className="staff-audit-row" key={event.id}><span className="staff-audit-mark"><Icon name={event.action === "permission_granted" ? "check" : event.action === "deactivated" ? "shield" : "users"} size={15} /></span><div className="staff-audit-copy"><strong>{staffAuditLabels[event.action] ?? "تغيير على سجل الفريق"} · {event.staffName}</strong><span>{event.detail}</span></div><div className="staff-audit-meta"><strong>{staffActorLabels[event.actor] ?? "الإدارة"}</strong><time dateTime={event.createdAt}>{formatStaffAuditDate(event.createdAt)}</time></div></li>)}</ol> : <div className="staff-activity-empty"><span className="staff-activity-empty-icon"><Icon name="file" /></span><div><strong>لا توجد تغييرات مسجلة بعد</strong><p>ستظهر هنا إضافة الموظف وتعديل البيانات ومنح الوصول أو إيقافه.</p></div></div>}</section>

    {creating ? <StaffEditorModal employees={employees} onClose={() => setCreating(false)} onSave={saveNewStaff} /> : null}
    {editing ? <StaffEditorModal staff={editing} employees={employees} onClose={() => setEditing(null)} onSave={saveStaffChanges} /> : null}
  </main>;
}

function ImportPage({ onToast }: { onToast: (message: string) => void }) {
  const [showPreview, setShowPreview] = useState(false);
  return <><PageIntro eyebrow="استيراد الملفات" title="معاينة ربط الأعمدة" description="مراجعة بنية الأعمدة قبل اعتماد الاستيراد. رفع الملفات غير متاح في هذه الواجهة." /><Notice tone="warning">لا ترفع مستندات أو بيانات هوية حقيقية هنا.</Notice><section className="panel-card import-panel"><div className="import-drop"><div className="import-icon"><Icon name="file" size={26} /></div><h2>ملف العاملات.csv</h2><p>مثال للمعاينة — رفع الملفات غير متاح</p><span className="badge">4 صفوف · 6 أعمدة</span></div><div className="import-mapping"><div><span>عمود العينة</span><strong>worker_name</strong><Icon name="arrow" size={15} /><strong>اسم الملف</strong></div><div><span>عمود العينة</span><strong>nationality_label</strong><Icon name="arrow" size={15} /><strong>الجنسية</strong></div><div><span>عمود العينة</span><strong>service_skills</strong><Icon name="arrow" size={15} /><strong>المهارات</strong></div></div><button type="button" className="button button-primary" onClick={() => { setShowPreview(true); onToast("تم عرض نتيجة الفحص."); }}>معاينة التحقق</button>{showPreview ? <div className="import-results"><div className="result-good"><Icon name="check" /> صفان صالحان</div><div className="result-warning"><Icon name="warning" /> صف مكرر سيحتاج مراجعة</div><div className="result-warning"><Icon name="warning" /> صف ناقص الحقول</div><p>لن يتم حفظ أو تعديل أي سجل؛ خطوة الاستيراد غير متاحة.</p></div> : null}</section></>;
}

function AdminNotFound() {
  return <EmptyState title="مسار العرض غير موجود" description="لم تتم إضافة هذه الصفحة إلى النموذج الحالي." action={<Link href="/demo/operations" className="button button-primary">العودة للعمليات</Link>} />;
}

function DemoDashboardBrandingPage({ state, onSettingsChange }: Pick<AdminPageProps, "state" | "onSettingsChange">) {
  const initialColors = { ...DEFAULT_DASHBOARD_COLORS, ...state.settings.dashboardColors };
  const [displayName, setDisplayName] = useState(state.settings.displayName);
  const [brandMark, setBrandMark] = useState(state.settings.brandMark ?? "AN");
  const [colors, setColors] = useState(initialColors);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const colorKeys = Object.keys(DASHBOARD_COLOR_LABELS) as Array<keyof typeof colors>;

  const save = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!displayName.trim() || !brandMark.trim() || colorKeys.some((key) => !/^#[0-9A-F]{6}$/i.test(colors[key]))) {
      setError("أكملي اسم الشركة والعلامة، واستخدمي رمز HEX صحيحًا لكل لون.");
      setMessage("");
      return;
    }
    onSettingsChange({
      displayName: displayName.trim(),
      brandMark: brandMark.trim(),
      primaryColor: colors.primary,
      dashboardColors: { ...colors },
    });
    setError("");
    setMessage("حُفظت الهوية محليًا وطُبقت على لوحة المالك والموظفين في هذه المعاينة.");
  };

  return <main className="admin-page-content demo-dashboard-branding-page">
    <PageIntro eyebrow="إعدادات المالك" title="هوية لوحة التحكم" description="خصص اسم الشركة وألوان الهيدر والقائمة والأقسام والأزرار. في هذه المعاينة تُحفظ الإعدادات على هذا الجهاز فقط." />
    <form className="demo-dashboard-branding-layout" onSubmit={save}>
      <div className="demo-dashboard-branding-editor">
        <section className="panel-card demo-branding-panel">
          <SectionHeading title="اسم الشركة والعلامة" />
          <div className="demo-branding-identity-grid">
            <label className="field"><span>اسم الشركة</span><input value={displayName} maxLength={100} onChange={(event) => setDisplayName(event.target.value)} required /></label>
            <label className="field"><span>العلامة المختصرة</span><input value={brandMark} maxLength={6} onChange={(event) => setBrandMark(event.target.value)} required /></label>
          </div>
        </section>
        <section className="panel-card demo-branding-panel">
          <SectionHeading title="ألوان لوحة المالك والموظفين" />
          <p className="demo-branding-help">كل لون يغيّر جزءًا واضحًا من اللوحة. استخدمي منتقي اللون أو أدخلي رمز HEX سداسيًا.</p>
          <div className="demo-dashboard-color-grid">{colorKeys.map((key) => <label className="demo-dashboard-color-field" key={key}>
            <span>{DASHBOARD_COLOR_LABELS[key]}</span>
            <span className="demo-dashboard-color-control"><input type="color" value={/^#[0-9A-F]{6}$/i.test(colors[key]) ? colors[key] : DEFAULT_DASHBOARD_COLORS[key]} onChange={(event) => setColors((current) => ({ ...current, [key]: event.target.value.toUpperCase() }))} aria-label={DASHBOARD_COLOR_LABELS[key]} /><input value={colors[key]} maxLength={7} inputMode="text" aria-label={`رمز لون ${DASHBOARD_COLOR_LABELS[key]}`} aria-invalid={!/^#[0-9A-F]{6}$/i.test(colors[key])} onChange={(event) => setColors((current) => ({ ...current, [key]: event.target.value.toUpperCase() }))} /></span>
          </label>)}</div>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {message ? <p className="demo-branding-saved" role="status">{message}</p> : null}
          <div className="demo-branding-actions"><button className="button button-primary">حفظ وتطبيق الهوية</button><button className="button button-outline" type="button" onClick={() => { setColors({ ...DEFAULT_DASHBOARD_COLORS }); setMessage(""); setError(""); }}>استعادة الألوان الافتراضية</button></div>
        </section>
      </div>
      <aside className="demo-branding-preview" style={{ background: colors.page_background, color: colors.text }}>
        <span className="demo-branding-preview-label">معاينة حية</span>
        <header style={{ background: colors.header_background, borderColor: colors.border }}><b style={{ background: colors.primary, color: colors.sidebar_text }}>{brandMark || "AN"}</b><strong>{displayName || "اسم الشركة"}</strong><span style={{ color: colors.muted }}>مالك الشركة</span></header>
        <div className="demo-branding-preview-body"><nav style={{ background: colors.sidebar_background, color: colors.sidebar_text }}><b style={{ background: colors.primary }}>نظرة عامة</b><span>الطلبات</span><span>العاملات</span><span>حسابات الفريق</span></nav><section><strong>ملخص العمليات</strong><div><i style={{ background: colors.primary }} /><i style={{ background: colors.accent }} /><i style={{ background: colors.section_background }} /></div><small style={{ color: colors.muted }}>تتغير الألوان على مساحة المالك والموظفين</small></section></div>
      </aside>
    </form>
  </main>;
}

export function AdminRoute(props: AdminPageProps) {
  const { path } = props;
  if (!canAccessDemoRoute(props.state.role, path)) {
    return <main className="admin-page-content"><EmptyState title="هذه المساحة غير متاحة لهذا الدور" description="الملخص التنفيذي وإدارة الموظفين وهوية لوحة التحكم محصورة بمعاينة المالك." action={<Link href={demoLandingPath(props.state.role)} className="button button-primary">العودة إلى مساحة العمل</Link>} /></main>;
  }
  if (path === "/demo" || path === "/demo/operations") return <OperationsHome state={props.state} />;
  if (path === "/demo/manager") return <ManagerDashboard state={props.state} />;
  if (path === "/demo/recruitment") return <RecruitmentQueuePage state={props.state} />;
  if (path === "/demo/orders") return <OrdersPage {...props} />;
  if (path === "/demo/customers") return <CustomerDirectoryPage {...props} />;
  if (path.startsWith("/demo/orders/")) return <StaffOrderDetail key={path} {...props} />;
  if (path === "/demo/workforce") return <WorkforcePage {...props} />;
  if (path === "/demo/schedule") return <SchedulePage state={props.state} />;
  if (path === "/demo/returns") return <ReturnsPage {...props} />;
  if (path === "/demo/contracts") return <ContractsPage {...props} />;
  if (path === "/demo/finance") return <FinancePage state={props.state} />;
  if (path === "/demo/support") return <SupportOpsPage state={props.state} onToast={props.onToast} onSendMessage={props.onSendMessage} onUpdateSupportStatus={props.onUpdateSupportStatus} />;
  if (path === "/demo/cms") return <CmsPage {...props} />;
  if (path === "/demo/owner") return <OwnerPage state={props.state} />;
  if (path === "/demo/staff") return <StaffPage {...props} />;
  if (path === "/demo/branding") return <DemoDashboardBrandingPage state={props.state} onSettingsChange={props.onSettingsChange} />;
  if (path === "/demo/import") return <ImportPage onToast={props.onToast} />;
  return <AdminNotFound />;
}
