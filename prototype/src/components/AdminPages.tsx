"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { checkWorkerEligibility, defaultPeriod, formatDemoDate } from "@/lib/demo-state";
import type { DemoOrder, DemoState, Promotion, ReadinessStatus, RequestStatus, SiteSettings } from "@/types/demo";
import { Badge, EmptyState, Icon, MetricCard, Notice, PageIntro, Portrait, SectionHeading } from "@/components/ui";

export interface AdminPageProps {
  path: string;
  state: DemoState;
  onUpdateOrderStatus: (orderId: string, status: RequestStatus) => void;
  onConfirmReceipt: (taskId: string) => void;
  onRejectReturn: (taskId: string, reason: string) => void;
  onClearReadiness: (workerId: string) => void;
  onSettingsChange: (changes: Partial<SiteSettings>) => void;
  onToggleService: (serviceId: string, visible: boolean) => void;
  onUpdatePromotion: (promotionId: string, changes: Partial<Promotion>) => void;
  onToast: (message: string) => void;
  onSendMessage: (message: string) => void;
}

function serviceName(state: DemoState, id: string) {
  return state.services.find((service) => service.id === id)?.name ?? "خدمة غير محددة";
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
    handed_over: "تم التسليم",
  };
  return values[status];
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
  return Boolean(worker.activeAssignment?.overdue || periodConflictsWithRisk);
}

function OperationsHome({ state }: { state: DemoState }) {
  const overdue = state.workers.filter((worker) => worker.activeAssignment?.overdue).length;
  const openReturns = state.returnTasks.filter((task) => task.status === "pending").length;
  const newRequests = state.orders.filter((order) => order.status === "submitted" || order.status === "under_review").length;
  const scheduled = state.orders.filter((order) => order.deliveryStatus === "scheduled").length;
  const active = state.orders.filter((order) => order.assignmentStatus === "active").length;
  const riskOrders = state.orders.filter((order) => orderRisk(order, state));
  const actionOrders = state.orders.filter((order) => order.status === "submitted" || order.status === "under_review").slice(0, 5);
  return (
    <main className="operations-dashboard">
      <header className="ops-welcome-band"><div><span className="eyebrow">مساحة العمليات</span><h1>صباح الخير، فريق العمل</h1><p>نظرة على الطلبات والعودة الفعلية والالتزامات القادمة.</p></div><div className="ops-date-block"><span>تاريخ بيانات العرض</span><strong>13 ديسمبر 2026</strong></div></header>
      <div className="metric-grid ops-kpis"><MetricCard label="طلبات جديدة" value={newRequests} note="تحتاج مراجعة" icon="file" /><MetricCard label="طلبات عودة" value={openReturns} note="بانتظار تحقق الاستلام" icon="shield" tone="sand" /><MetricCard label="تسليمات مجدولة" value={scheduled} note="موعد التسليم منفصل عن الخدمة" icon="calendar" /><MetricCard label="عمليات جارية" value={active} note="تخصيص فعلي" icon="users" /><MetricCard label="حالات متأخرة" value={overdue} note="الحيازة ما زالت قائمة" icon="warning" tone="dark" /></div>
      <div className="ops-dashboard-grid">
        <section className="panel-card ops-work-queue"><div className="panel-heading"><div><span className="eyebrow">ابدئي بهذه المهام</span><h2>طلبات تحتاج مراجعة</h2><p>كل طلب يحتفظ بحالته وتفاصيله بصورة مستقلة.</p></div><Link href="/demo/orders" className="text-link">سجل الطلبات <Icon name="arrow" size={16} /></Link></div>{actionOrders.length ? <div className="ops-task-list">{actionOrders.map((order) => <Link href={"/demo/orders/" + order.id} className="ops-task-row" key={order.id}><span className="ops-task-icon"><Icon name="file" /></span><span className="ops-task-copy"><strong>{order.customerName}</strong><small>{order.id} · {serviceName(state, order.serviceId)}</small></span><span className="ops-task-state">{requestText(order.status)}</span><Icon name="chevron" size={17} /></Link>)}</div> : <EmptyState title="لا توجد طلبات للمراجعة" description="ستظهر هنا الطلبات الجديدة." />}</section>
        <aside className="ops-risk-panel"><div className="ops-risk-heading"><span className="ops-risk-icon"><Icon name="warning" /></span><div><span className="eyebrow">متابعة تشغيلية</span><h2>التزامات معرضة للخطر</h2></div></div>{riskOrders.length ? <div className="ops-risk-list">{riskOrders.map((order) => <Link href={"/demo/orders/" + order.id} key={order.id}><span><strong>{order.id}</strong><small>{order.customerName} · {serviceName(state, order.serviceId)}</small></span><Badge tone="danger">تسليم متوقف</Badge></Link>)}</div> : <p>لا توجد التزامات متعارضة مسجلة.</p>}{overdue ? <Notice tone="warning"><strong>الحجز المؤكد محفوظ.</strong> العودة المتأخرة لا تلغيه، لكن التسليم المتعارض يبقى محجوبًا حتى التحقق من العودة ومراجعة الجاهزية.</Notice> : null}<Link href="/demo/returns" className="text-link">مراجعة طلبات العودة <Icon name="arrow" size={15} /></Link></aside>
      </div>
      <section className="ops-shortcuts"><div className="panel-heading"><div><span className="eyebrow">تنقل سريع</span><h2>مساحات العمل</h2></div></div><div className="ops-shortcut-grid"><Link href="/demo/schedule"><Icon name="calendar" /><span><strong>الجدولة</strong><small>الفترات والتعارضات</small></span><Icon name="arrow" /></Link><Link href="/demo/workforce"><Icon name="users" /><span><strong>العاملات</strong><small>الجاهزية والتخصيص</small></span><Icon name="arrow" /></Link><Link href="/demo/returns"><Icon name="shield" /><span><strong>العودة الفعلية</strong><small>التحقق ثم الجاهزية</small></span><Icon name="arrow" /></Link><Link href="/demo/finance"><Icon name="wallet" /><span><strong>المالية</strong><small>سجل الالتزامات</small></span><Icon name="arrow" /></Link></div></section>
      <div className="dashboard-lower-grid"><section className="panel-card"><SectionHeading eyebrow="المواعيد" title="تسليمات قادمة" /><div className="compact-list">{state.orders.filter((order) => order.deliveryStatus === "scheduled").slice(0, 3).map((order) => <Link href={"/demo/orders/" + order.id} className="compact-row" key={order.id}><span className="compact-icon"><Icon name="calendar" /></span><span><strong>{order.customerName}</strong><small>{order.periodStart ? formatDemoDate(order.periodStart) : "بانتظار تحديد الفترة"} · {order.id}</small></span><Badge tone={orderRisk(order, state) ? "danger" : "warning"}>{orderRisk(order, state) ? "مخاطرة" : "مطلوب"}</Badge></Link>)}</div></section><section className="panel-card"><SectionHeading eyebrow="الفريق" title="طلبات العودة" /><div className="compact-list">{state.returnTasks.filter((task) => task.status === "pending").slice(0, 3).map((task) => { const worker = state.workers.find((item) => item.id === task.workerId); return <Link href="/demo/returns" className="compact-row" key={task.id}><span className="compact-icon"><Icon name="shield" /></span><span><strong>{worker?.name ?? "عاملة"}</strong><small>{task.id} · يلزم التحقق من الاستلام</small></span><Badge tone="warning">معلّق</Badge></Link>; })}</div></section></div>
    </main>
  );
}
function OrdersPage({ state }: { state: DemoState }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const orders = useMemo(() => state.orders.filter((order) => {
    const matchesText = `${order.id} ${order.customerName} ${serviceName(state, order.serviceId)}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (filter === "all" || order.status === filter);
  }), [state, search, filter]);
  return <><PageIntro eyebrow="سجل الطلبات" title="الطلبات وطلبات الخدمة" description="كل سجل يعرض حالة الطلب منفصلة عن العقد والدفع والتسليم والتخصيص الفعلي." /><div className="list-toolbar"><label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالرقم أو الاسم" /></label><label className="toolbar-select"><span className="sr-only">تصفية حسب الحالة</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">كل الحالات</option><option value="submitted">وارد</option><option value="under_review">قيد المراجعة</option><option value="approved">تمت الموافقة</option><option value="active">نشط</option><option value="finished">منتهٍ</option><option value="cancelled">ملغى</option></select></label></div><section className="panel-card table-panel"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>رقم الطلب</th><th>العميلة</th><th>الخدمة والفترة</th><th>الطلب</th><th>العقد</th><th>الدفع</th><th>التخصيص / العودة</th><th></th></tr></thead><tbody>{orders.map((order) => { const worker = state.workers.find((item) => item.id === order.requestedWorkerId); return <tr key={order.id}><td><strong>{order.id}</strong><small>{order.createdLabel}</small></td><td>{order.customerName}<small>{order.customerContact}</small></td><td>{serviceName(state, order.serviceId)}<small>{formatDemoDate(order.periodStart)} — {formatDemoDate(order.periodEnd)}</small></td><td><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : "neutral"}>{requestText(order.status)}</Badge></td><td>{contractText(order.contractStatus)}</td><td>{paymentText(order.paymentStatus)}</td><td>{worker ? worker.name : "غير محدد"}<small>{order.actualReturnStatus === "with_customer" ? "الحيازة: مع العميلة" : order.actualReturnStatus === "returned_verified" ? "العودة موثقة" : "لا تخصيص فعلي"}</small></td><td><Link className="table-link" href={`/demo/orders/${order.id}`}>فتح <Icon name="arrow" size={14} /></Link></td></tr>; })}</tbody></table></div>{orders.length === 0 ? <EmptyState title="لا توجد نتائج" description="عدّل عوامل البحث أو التصفية." /> : null}<div className="table-footnote">{orders.length} طلب في هذه القائمة</div></section></>;
}

function StaffOrderDetail({ state, path, onUpdateOrderStatus, onToast }: Pick<AdminPageProps, "state" | "path" | "onUpdateOrderStatus" | "onToast">) {
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return <EmptyState title="الطلب غير موجود" description="السجل غير موجود ضمن البيانات المحلية." action={<Link href="/demo/orders" className="button button-primary">العودة للطلبات</Link>} />;
  const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
  const returnTask = state.returnTasks.find((task) => task.orderId === order.id);
  const risk = orderRisk(order, state);
  return <><div className="breadcrumbs"><Link href="/demo/orders">الطلبات</Link><Icon name="chevron" size={14} /><span>{order.id}</span></div><PageIntro eyebrow={`سجل عرض · ${order.id}`} title={order.customerName} description={`${serviceName(state, order.serviceId)} · ${formatDemoDate(order.periodStart)} — ${formatDemoDate(order.periodEnd)}`} side={<Badge tone={risk ? "danger" : "warning"}>{risk ? "مخاطرة تشغيلية" : requestText(order.status)}</Badge>} />{risk ? <Notice tone="warning"><strong>يُحفظ الحجز المستقبلي كما هو مع إشارة خطر.</strong> {worker?.activeAssignment?.overdue ? "الحيازة الفعلية ما زالت قائمة بسبب تأخر العودة." : "تم التحقق من العودة، وتبقى الجاهزية التشغيلية قيد المراجعة."} يتوقف التسليم المتعارض حتى تكتمل العودة الفعلية والجاهزية.</Notice> : null}<div className="order-truth-grid"><article className="truth-card"><span className="truth-icon"><Icon name="file" /></span><small>الطلب</small><strong>{requestText(order.status)}</strong><span>{order.createdLabel}</span></article><article className="truth-card"><span className="truth-icon"><Icon name="file" /></span><small>العقد</small><strong>{contractText(order.contractStatus)}</strong><span>حالة مستقلة</span></article><article className="truth-card"><span className="truth-icon"><Icon name="wallet" /></span><small>الدفع</small><strong>{paymentText(order.paymentStatus)}</strong><span>{order.totalLabel}</span></article><article className="truth-card"><span className="truth-icon"><Icon name="calendar" /></span><small>التسليم</small><strong>{deliveryText(order.deliveryStatus)}</strong><span>طلب موعد منفصل عن فترة الخدمة</span></article><article className="truth-card"><span className="truth-icon"><Icon name="users" /></span><small>تخصيص العاملة</small><strong>{assignmentText(order.assignmentStatus)}</strong><span>{worker ? `طلب اختيار: ${worker.name}` : "لا يوجد ملف محدد"}</span></article><article className="truth-card"><span className="truth-icon"><Icon name="shield" /></span><small>العودة الفعلية</small><strong>{physicalReturnText(order.actualReturnStatus)}</strong><span>جاهزية: {readinessText(order.readinessStatus)}</span></article></div><div className="dashboard-lower-grid"><section className="panel-card"><div className="eyebrow">العميلة</div><h2>{order.customerName}</h2><p>{order.customerContact}</p><p>{order.note}</p><Link href={`/account/orders/${order.id}`} className="text-link">عرض جهة العميل <Icon name="arrow" size={16} /></Link></section><section className="panel-card"><div className="eyebrow">إجراءات العرض</div><h2>مراجعة الطلب</h2><p>تغيير حالة الطلب هنا لا ينشئ عقدًا أو دفعًا أو تخصيصًا أو تسليمًا.</p><div className="button-stack"><button type="button" className="button button-outline" onClick={() => { onUpdateOrderStatus(order.id, "under_review"); onToast("تم تحديث حالة الطلب."); }}>بدء المراجعة</button><button type="button" className="button button-primary" onClick={() => { onUpdateOrderStatus(order.id, "approved"); onToast("تغيرت حالة الطلب فقط؛ لم ينشأ عقد أو دفع أو تخصيص."); }}>تسجيل المراجعة</button></div>{returnTask ? <div className="task-reference"><span>مهمة الإرجاع</span><Link href="/demo/returns">{returnTask.id} · {returnTask.status}</Link></div> : null}</section></div>{worker ? <section className="panel-card worker-record-panel"><div className="worker-record-identity"><Portrait worker={worker} size="small" /><div><div className="eyebrow">ملف عام · {worker.reference}</div><h2>{worker.name}</h2><p>{worker.nationality} · {worker.experienceYears} سنوات خبرة</p></div></div><div className="worker-record-facts"><div><span>تخصيص سابق</span><strong>{worker.previouslyAssigned ? "نعم" : "لا"}</strong></div><div><span>الحيازة</span><strong>{worker.physicalStatus === "with_customer" ? "مع العميلة" : worker.physicalStatus === "returned_verified" ? "عودة موثقة" : "لم يسبق تخصيصها"}</strong></div><div><span>الجاهزية</span><strong>{readinessText(worker.readiness)}</strong></div></div><Notice>اختيار ملف في طلب جديد لا يعني حدوث تخصيص. تُفحص العودة فقط لمن سبق تخصيصها، مع جاهزية وفترة وتعارضات لكل الملفات.</Notice></section> : null}</>;
}

function WorkforcePage({ state }: { state: DemoState }) {
  const period = defaultPeriod();
  const [serviceId, setServiceId] = useState("monthly");
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const filteredWorkers = state.workers.filter((worker) =>
    (worker.name + " " + worker.reference + " " + worker.nationality + " " + worker.skills.join(" ")).toLocaleLowerCase().includes(query),
  );
  return <>
    <PageIntro eyebrow="ملفات الفريق" title="سجل القوى العاملة" description="ابحثي في الملفات وراجعي ملاءمة كل ملف للخدمة والفترة والجاهزية والتعارض." side={<Link href="/demo/import" className="button button-outline">معاينة الاستيراد</Link>} />
    <div className="filter-strip workforce-filters">
      <label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="الاسم أو الرقم المرجعي أو المهارة" aria-label="البحث في ملفات القوى العاملة" /></label>
      <label className="field field-inline"><span>الخدمة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>{state.services.filter((service) => service.category !== "recruitment").map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
      <div className="filter-context"><Icon name="calendar" /> نتيجة الفترة {formatDemoDate(period.start)} — {formatDemoDate(period.end)}</div>
      <span className="badge">{filteredWorkers.length} من {state.workers.length} ملفات</span>
    </div>
    <section className="panel-card table-panel">
      {filteredWorkers.length ? <div className="data-table-wrap"><table className="data-table workforce-table"><thead><tr><th>الملف</th><th>الخدمات والمهارات</th><th>تخصيص سابق</th><th>العودة الفعلية</th><th>الجاهزية</th><th>نتيجة الفترة</th></tr></thead><tbody>{filteredWorkers.map((worker) => { const result = checkWorkerEligibility(worker, serviceId, period.start, period.end); return <tr key={worker.id}><td><div className="table-worker"><Portrait worker={worker} size="small" /><span><strong>{worker.name}</strong><small>{worker.reference} · {worker.nationality}</small></span></div></td><td>{worker.serviceIds.map((id) => serviceName(state, id)).slice(0, 2).join("، ")}<small>{worker.skills.slice(0, 2).join("، ")}</small></td><td>{worker.previouslyAssigned ? "سبق تخصيصها" : "لم يسبق تخصيصها"}</td><td>{worker.physicalStatus === "with_customer" ? <Badge tone="danger">مع العميلة</Badge> : worker.physicalStatus === "returned_verified" ? <Badge tone="success">موثقة</Badge> : <Badge>لا ينطبق</Badge>}</td><td><Badge tone={worker.readiness === "ready" ? "success" : worker.readiness === "pending_review" ? "warning" : "danger"}>{readinessText(worker.readiness)}</Badge></td><td><span className={result.eligible ? "table-result-good" : "table-result-blocked"}>{result.eligible ? "مؤهلة للفترة" : "موقوفة للفترة"}</span><small>{result.reason}</small></td></tr>; })}</tbody></table></div> : <EmptyState title="لا توجد ملفات مطابقة" description="جرّبي اسمًا أو مهارة أو رقمًا مرجعيًا آخر." action={<button type="button" className="button button-outline" onClick={() => setSearch("")}>مسح البحث</button>} />}
      <div className="table-footnote">نتيجة مرتبطة بالخدمة والتواريخ المحددة أعلاه. الملفات غير قابلة للتخصيص من هذه الشاشة.</div>
    </section>
  </>;
}
function SchedulePage({ state }: { state: DemoState }) {
  const days = ["13", "14", "15", "16", "17", "18", "19", "20", "21", "22"];
  const riskyWorker = state.workers.find((worker) => worker.activeAssignment?.overdue);
  const riskOrder = state.orders.find((order) => order.id === "AN-2503");
  return <><PageIntro eyebrow="تقويم تشغيلي" title="الجدولة مرتبطة بالحيازة الفعلية" description="الفترات الموجودة في التقويم تمثل سجلات منفصلة. نهاية الحجز لا تغلق تخصيصًا فعليًا." /><section className="panel-card schedule-panel"><div className="schedule-toolbar"><div><div className="eyebrow">ديسمبر 2026</div><strong>عرض الفترة المطلوبة</strong></div><div className="legend"><span><i className="legend-active" /> خدمة فعلية</span><span><i className="legend-reserved" /> حجز مؤكد</span><span><i className="legend-risk" /> خطر تشغيلي</span></div></div><div className="schedule-grid"><div className="schedule-corner">الملف</div>{days.map((day) => <div className="schedule-day" key={day}><small>ديسمبر</small><strong>{day}</strong></div>)}{state.workers.slice(0, 6).map((worker) => <div className="schedule-row" key={worker.id}><div className="schedule-worker"><span>{worker.name}</span><small>{worker.reference}</small></div>{days.map((day) => { const date = `2026-12-${day}`; const assigned = worker.activeAssignment && date >= worker.activeAssignment.start && (date <= worker.activeAssignment.expectedReturn || worker.physicalStatus === "with_customer"); const reservation = worker.reservations.find((item) => date >= item.start && date <= item.end); return <div className="schedule-cell" key={`${worker.id}-${day}`}>{assigned ? <span className={`schedule-block ${worker.activeAssignment?.overdue ? "schedule-block-risk" : "schedule-block-active"}`} title={worker.activeAssignment?.overdue ? "تخصيص متأخر — الحيازة لم تنته" : "تخصيص قائم"}>{day === "13" ? "خدمة" : ""}</span> : reservation ? <span className={`schedule-block ${reservation.risk ? "schedule-block-risk" : "schedule-block-reserved"}`} title={reservation.risk ? "حجز محفوظ ومعرض لخطر تشغيلي" : "حجز مؤكد"}>{day === reservation.start.slice(-2) ? "حجز" : ""}</span> : null}</div>; })}</div>)}</div><div className="schedule-risk-card"><span className="risk-symbol"><Icon name="warning" /></span><div><strong>{riskyWorker?.name ?? "ملف متأخر"}: العودة الفعلية لم تُوثق</strong><p>تم حفظ الحجز المستقبلي {riskOrder?.id} وإظهاره كمخاطرة. التسليم المتعارض متوقف في سيناريو العرض حتى اكتمال العودة الفعلية ومراجعة الجاهزية.</p></div><Link href={`/demo/orders/${riskOrder?.id}`}>فتح الحجز <Icon name="arrow" size={15} /></Link></div><Notice>لا تُزال الحجوزات القائمة تلقائيًا. والطلب المبدئي لا يتحول إلى التزام بسبب انتهاء فترة طلب آخر.</Notice></section></>;
}

function ReturnsPage({ state, onConfirmReceipt, onRejectReturn, onClearReadiness, onToast }: Pick<AdminPageProps, "state" | "onConfirmReceipt" | "onRejectReturn" | "onClearReadiness" | "onToast">) {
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

function ContractsPage({ state }: { state: DemoState }) {
  const orders = state.orders.filter((order) => order.contractStatus !== "none");
  return <><PageIntro eyebrow="مستندات الطلب" title="العقود وإصداراتها" description="المعاينات ليست عقودًا قانونية ولا تُوقّع أو تُرسل إلى أي طرف." /><Notice tone="warning">لا تمثل هذه الوثائق نموذجًا معتمدًا أو تكاملًا رسميًا. لا تستعملها في أي معاملة.</Notice><section className="panel-card table-panel"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>رقم الطلب</th><th>العميلة</th><th>الخدمة</th><th>حالة المعاينة</th><th>الفترة</th><th></th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><strong>{order.id}</strong><small>حالة غير معتمدة</small></td><td>{order.customerName}</td><td>{serviceName(state, order.serviceId)}</td><td><Badge tone="neutral">{contractText(order.contractStatus)}</Badge></td><td>{formatDemoDate(order.periodStart)} — {formatDemoDate(order.periodEnd)}</td><td><Link href={`/account/contracts/${order.id}`} className="table-link">معاينة <Icon name="arrow" size={14} /></Link></td></tr>)}</tbody></table></div></section></>;
}

function FinancePage({ state }: { state: DemoState }) {
  const pendingPayments = state.orders.filter((order) => order.paymentStatus === "pending").length;
  const paymentOrders = state.orders.filter((order) => order.paymentStatus !== "not_started");
  return <><PageIntro eyebrow="الدفع والتحصيل" title="حالة المدفوعات" description="اختيار وسيلة الدفع لا ينفذ عملية مالية. لا توجد بوابة دفع متصلة." /><div className="metric-grid"><MetricCard label="المبالغ المحصلة" value="0 ر.س" note="لا توجد عمليات تحصيل" icon="wallet" tone="sand" /><MetricCard label="مدفوعات قيد المعالجة" value={pendingPayments} note="لا توجد بوابة دفع" icon="clock" /><MetricCard label="طلبات الدفع" value={paymentOrders.length} note="لم تُسجل دفعات متصلة" icon="file" /><MetricCard label="الاستردادات" value="—" note="إجراء غير متاح" icon="reset" /></div><div className="dashboard-lower-grid"><section className="panel-card"><SectionHeading eyebrow="متابعة مالية" title="سجل الدفع" description="حالة الدفع مستقلة عن حالة الطلب والعقد والتسليم." />{paymentOrders.length ? <div className="compact-list">{paymentOrders.map((order) => <Link href={`/demo/orders/${order.id}`} className="compact-row" key={order.id}><span className="compact-icon"><Icon name="wallet" /></span><span><strong>{order.id} · {order.customerName}</strong><small>{serviceName(state, order.serviceId)}</small></span><Badge>{order.paymentStatus === "paid" ? "مسجل" : order.paymentStatus === "pending" ? "قيد المعالجة" : "لم يكتمل"}</Badge></Link>)}</div> : <EmptyState title="لا توجد دفعات مسجلة" description="لن تُحصّل مبالغ من الطلبات في هذه الواجهة." />}</section><section className="panel-card"><div className="eyebrow">حدود الدفع</div><h2>لا خصم ولا تحويل</h2><p>وسائل الدفع في مسار العميل للعرض فقط. لا تُرسل بيانات البطاقة أو المحفظة ولا تتصل هذه الشاشة ببنك أو مزود دفع.</p><div className="finance-facts"><div><span>قيمة التحصيل</span><strong>0 ر.س</strong></div><div><span>وسائل الدفع</span><strong>غير متصلة</strong></div><div><span>الإيراد المحاسبي</span><strong>غير متاح</strong></div></div></section></div></>;
}

function SupportOpsPage({ state, onToast, onSendMessage }: { state: DemoState; onToast: (message: string) => void; onSendMessage: (message: string) => void }) {
  const [reply, setReply] = useState("");
  return <><PageIntro eyebrow="مركز التواصل" title="رسائل العملاء" description="تُحفظ الرسائل على هذا الجهاز ولا تُرسل إلى أي جهة." /><section className="panel-card support-ops-panel"><div className="support-list"><div className="support-thread selected"><span className="chat-avatar">س</span><span><strong>استفسار عن حالة طلب</strong><small>طلب #AN-2501</small></span><Badge>اليوم</Badge></div><div className="support-thread"><span className="chat-avatar">ن</span><span><strong>سؤال عن حالة الخدمة</strong><small>رسالة سابقة</small></span></div></div><div className="support-ops-chat"><div className="chat-heading"><span className="chat-avatar">س</span><div><strong>فريق العناية</strong><small>لا يوجد عميل متصل فعليًا</small></div></div><div className="chat-messages">{state.chatMessages.map((message, index) => <div className={`chat-message ${index === 0 ? "chat-message-staff" : "chat-message-customer"}`} key={`${message}-${index}`}><p>{message}</p><small>{index === 0 ? "فريق العناية" : "رسالة محلية"}</small></div>)}</div><form className="chat-form" onSubmit={(event) => { event.preventDefault(); if (!reply.trim()) return; onSendMessage(reply); setReply(""); onToast("أُضيف الرد إلى المحادثة المحلية فقط."); }}><input value={reply} onChange={(event) => setReply(event.target.value)} placeholder="اكتب ردك" /><button type="submit" className="button button-outline" disabled={!reply.trim()}>إرسال</button></form></div></section></>;
}

function CmsPage({ state, onSettingsChange, onToggleService, onUpdatePromotion, onToast }: Pick<AdminPageProps, "state" | "onSettingsChange" | "onToggleService" | "onUpdatePromotion" | "onToast">) {
  const palette = ["#67442E", "#496052", "#75513E"];
  const [saved, setSaved] = useState(false);
  return <><PageIntro eyebrow="إدارة محتوى الموقع" title="الموقع والعروض الترويجية" description="تغييرات المحتوى تظهر محليًا على الصفحة الرئيسية، ولا تُنشر إلى موقع شركة." side={<button type="button" className="button button-outline" onClick={() => { setSaved(true); onToast("تم تحديث معاينة المحتوى محليًا فقط."); }}>تحديث المعاينة</button>} />{saved ? <Notice tone="success">المعاينة محدّثة على هذا الجهاز فقط. لم يتم النشر إلى موقع حقيقي.</Notice> : null}<div className="cms-layout"><section className="panel-card cms-editor"><div className="eyebrow">الهوية ومقدمة الصفحة</div><label className="field"><span>اسم العرض</span><input value={state.settings.displayName} maxLength={24} onChange={(event) => onSettingsChange({ displayName: event.target.value.slice(0, 24) })} /></label><label className="field"><span>عنوان الواجهة</span><input value={state.settings.heroTitle} maxLength={90} onChange={(event) => onSettingsChange({ heroTitle: event.target.value.slice(0, 90) })} /></label><label className="field"><span>النص المساند</span><textarea rows={3} maxLength={180} value={state.settings.heroCopy} onChange={(event) => onSettingsChange({ heroCopy: event.target.value.slice(0, 180) })} /></label><label className="field"><span>تذييل الموقع</span><textarea rows={2} maxLength={180} value={state.settings.footerCopy} onChange={(event) => onSettingsChange({ footerCopy: event.target.value.slice(0, 180) })} /></label><div className="field"><span>لون أساسي من لوحة محدودة</span><div className="palette-list">{palette.map((color) => <button key={color} aria-label={`اختيار لون ${color}`} type="button" aria-pressed={state.settings.primaryColor === color} className={`palette-swatch ${state.settings.primaryColor === color ? "palette-selected" : ""}`} style={{ backgroundColor: color }} onClick={() => onSettingsChange({ primaryColor: color })} />)}</div></div><div className="cms-section-divider" /><div className="eyebrow">ظهور الخدمات</div>{state.services.map((service) => <label className="toggle-row" key={service.id}><span><strong>{service.name}</strong><small>يتغير العرض في صفحات الكتالوج والمعاينة مباشرة.</small></span><input type="checkbox" checked={service.visible} onChange={(event) => onToggleService(service.id, event.target.checked)} /></label>)}</section><section className="cms-right"><div className="panel-card"><SectionHeading eyebrow="العروض" title="محتوى الترويج" description="تتغير حالة الشرائح ونصوصها محليًا في هذا النموذج." />{state.promotions.map((promotion) => <PromotionEditor promotion={promotion} key={promotion.id} onUpdate={onUpdatePromotion} />)}<p className="cms-local-hint">لا تُنشأ شرائح جديدة ولا يُرسل محتوى إلى خدمة خارجية.</p></div><div className="live-preview"><div className="preview-topline"><span>معاينة مباشرة من بيانات العرض</span><span className="live-preview-dot">● غير منشور</span></div><div className="preview-brand"><span className="brand-mark">{state.settings.displayName || "AN"}</span><span>الرئيسية　 الخدمات　 العاملات</span></div><div className="preview-copy"><small>مقدمة الموقع</small><strong>{state.settings.heroTitle || "عنوان الصفحة"}</strong><p>{state.settings.heroCopy || "نص مساند"}</p><button type="button" style={{ backgroundColor: state.settings.primaryColor }}>استعرض الخدمات</button></div><div className="preview-service-list">{state.services.filter((service) => service.visible).slice(0, 3).map((service) => <span key={service.id}>{service.name}</span>)}{!state.services.some((service) => service.visible) ? <span>لا توجد خدمات ظاهرة</span> : null}</div><div className="preview-promotion">{state.promotions.find((promotion) => promotion.enabled) ? <><small>شريحة مفعّلة في المعاينة</small><strong>{state.promotions.find((promotion) => promotion.enabled)?.title}</strong><span>{state.promotions.find((promotion) => promotion.enabled)?.copy}</span></> : <span>لا توجد شريحة ترويجية مفعّلة.</span>}</div><div className="preview-footer">{state.settings.footerCopy}</div></div></section></div></>;
}

function PromotionEditor({ promotion, onUpdate }: { promotion: Promotion; onUpdate: (id: string, changes: Partial<Promotion>) => void }) {
  return <article className="promotion-editor"><div className="promotion-editor-head"><div><span className="micro-label">{promotion.kind === "text" ? "نصي" : promotion.kind === "image" ? "صورة" : "نص وصورة"} · {promotion.start} — {promotion.end}</span><strong>{promotion.title}</strong></div><input aria-label={`تفعيل ${promotion.title} في المعاينة`} type="checkbox" checked={promotion.enabled} onChange={(event) => onUpdate(promotion.id, { enabled: event.target.checked })} /></div><label className="field"><span>العنوان</span><input value={promotion.title} maxLength={64} onChange={(event) => onUpdate(promotion.id, { title: event.target.value })} /></label><label className="field"><span>النص</span><input value={promotion.copy} maxLength={120} onChange={(event) => onUpdate(promotion.id, { copy: event.target.value })} /></label></article>;
}

function OwnerPage({ state }: { state: DemoState }) {
  const [period, setPeriod] = useState("all");
  const periodOrders = state.orders.filter((order) => {
    if (period === "december") return order.periodStart.startsWith("2026-12");
    if (period === "week") return order.periodStart >= "2026-12-13" && order.periodStart <= "2026-12-20";
    return true;
  });
  const submitted = periodOrders.filter((order) => order.status === "submitted" || order.status === "under_review").length;
  const active = periodOrders.filter((order) => order.assignmentStatus === "active").length;
  const overdue = state.workers.filter((worker) => worker.activeAssignment?.overdue).length;
  const pendingReturns = state.returnTasks.filter((task) => task.status === "pending").length;
  const reservationsAtRisk = periodOrders.filter((order) => orderRisk(order, state));
  const recentOrders = periodOrders.slice(0, 5);
  const paymentCounts = {
    received: periodOrders.filter((order) => order.paymentStatus === "paid").length,
    pending: periodOrders.filter((order) => order.paymentStatus === "pending").length,
    notStarted: periodOrders.filter((order) => order.paymentStatus === "not_started").length,
  };
  const serviceBreakdown = state.services.map((service) => ({
    id: service.id,
    name: service.name,
    count: periodOrders.filter((order) => order.serviceId === service.id).length,
  })).filter((item) => item.count > 0);
  const maxServiceCount = Math.max(1, ...serviceBreakdown.map((item) => item.count));
  const periodLabel = period === "week" ? "من 13 إلى 20 ديسمبر 2026" : period === "december" ? "ديسمبر 2026" : "جميع الفترات المعروضة";
  return (
    <main className="owner-dashboard">
      <header className="owner-welcome-band"><div><span className="eyebrow">نظرة تنفيذية · بيانات العرض</span><h1>قرارات واضحة تبدأ من الحالة الفعلية</h1><p>متابعة الطلبات والتشغيل والالتزامات، مع إبقاء كل حالة منفصلة.</p></div><div className="owner-range-control"><label htmlFor="owner-period">حسب بداية فترة الخدمة</label><select id="owner-period" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="all">جميع الفترات</option><option value="december">ديسمبر 2026</option><option value="week">13–20 ديسمبر 2026</option></select></div></header>
      <div className="metric-grid owner-kpis"><MetricCard label="طلبات بانتظار المراجعة" value={submitted} note={periodLabel} icon="file" /><MetricCard label="تخصيصات جارية" value={active} note="حيازة فعلية مسجلة ضمن الفترة" icon="users" tone="sand" /><MetricCard label="ملفات القوى العاملة" value={state.workers.length} note="الجاهزية تُراجع لكل خدمة وفترة" icon="users" /><MetricCard label="عودات متأخرة" value={overdue} note="حالات حالية تحتاج متابعة" icon="warning" tone="dark" /></div>
      <div className="executive-insight-grid">
        <section className="panel-card executive-service-panel"><div className="panel-heading"><div><span className="eyebrow">توزيع الطلبات</span><h2>حسب الخدمة</h2><p>عدد السجلات في بيانات العرض، وليس إيرادًا أو طلبًا مؤكدًا.</p></div><Badge>{periodOrders.length} سجل</Badge></div>{serviceBreakdown.length ? <div className="executive-bars" role="img" aria-label={`توزيع ${periodOrders.length} سجلات طلب حسب الخدمة`}>{serviceBreakdown.map((service) => <div className="executive-bar-row" key={service.id}><span>{service.name}</span><div className="executive-bar-track"><i style={{ width: `${(service.count / maxServiceCount) * 100}%` }} /></div><strong>{service.count}</strong></div>)}</div> : <EmptyState title="لا توجد طلبات في هذه الفترة" description="اختاري فترة أخرى لعرض السجلات المتاحة." />}</section>
        <section className="panel-card executive-finance-panel"><div className="panel-heading"><div><span className="eyebrow">حالة مالية محدودة</span><h2>حالات الدفع المسجلة</h2></div><Icon name="wallet" /></div><div className="executive-finance-list"><div><span>تم التحصيل</span><strong>{paymentCounts.received}</strong></div><div><span>قيد المعالجة</span><strong>{paymentCounts.pending}</strong></div><div><span>لم يبدأ</span><strong>{paymentCounts.notStarted}</strong></div></div><Notice>هذه سجلات نموذجية محلية. لا توجد بوابة دفع أو تحصيل مالي متصل، ولا تشمل بيانات العرض سجل مصروفات.</Notice></section>
      </div>
      <div className="owner-dashboard-grid">
        <section className="panel-card owner-recent-panel"><div className="panel-heading"><div><span className="eyebrow">{periodLabel}</span><h2>الطلبات والالتزامات</h2></div><Link href="/demo/orders" className="text-link">سجل الطلبات <Icon name="arrow" size={15} /></Link></div>{recentOrders.length ? <div className="owner-recent-list">{recentOrders.map((order) => <Link href={"/demo/orders/" + order.id} className="owner-recent-row" key={order.id}><span className="order-id-mark"><Icon name="file" /></span><span><strong>{order.customerName}</strong><small>{order.id} · {serviceName(state, order.serviceId)}</small></span><Badge tone={orderRisk(order, state) ? "danger" : order.status === "active" ? "warning" : "neutral"}>{orderRisk(order, state) ? "مخاطرة تشغيلية" : requestText(order.status)}</Badge><Icon name="chevron" size={16} /></Link>)}</div> : <EmptyState title="لا توجد سجلات للفترة" description="غيّري الفترة لرؤية طلبات العرض." />}</section>
        <aside className="owner-action-panel"><span className="eyebrow">قرارات تحتاج متابعة</span><h2>التزامات لا تُغلق تلقائيًا</h2><div className="owner-action-counts"><Link href="/demo/returns"><span>{pendingReturns}</span><strong>طلبات عودة بانتظار تحقق الاستلام</strong><Icon name="arrow" size={15} /></Link><Link href="/demo/orders"><span>{reservationsAtRisk.length}</span><strong>حجوزات مستقبلية محفوظة مع إشارة مخاطرة</strong><Icon name="arrow" size={15} /></Link><Link href="/demo/schedule"><span>{overdue}</span><strong>حالات حيازة متأخرة</strong><Icon name="arrow" size={15} /></Link></div>{reservationsAtRisk.length ? <Notice tone="warning">يبقى الحجز المؤكد محفوظًا، ويتوقف التسليم المتعارض حتى إثبات العودة الفعلية ومراجعة الجاهزية.</Notice> : null}</aside>
      </div>
      <section className="owner-management-section"><div className="panel-heading"><div><span className="eyebrow">إدارة الشركة</span><h2>الوصول إلى المساحات</h2></div></div><div className="owner-shortcut-grid"><Link href="/demo/operations"><span className="owner-shortcut-icon"><Icon name="grid" /></span><strong>العمليات</strong><small>قائمة المهام اليومية</small><Icon name="arrow" /></Link><Link href="/demo/workforce"><span className="owner-shortcut-icon"><Icon name="users" /></span><strong>القوى العاملة</strong><small>المهارات والجاهزية</small><Icon name="arrow" /></Link><Link href="/demo/schedule"><span className="owner-shortcut-icon"><Icon name="calendar" /></span><strong>الجدولة</strong><small>الفترات والتعارضات</small><Icon name="arrow" /></Link><Link href="/demo/finance"><span className="owner-shortcut-icon"><Icon name="wallet" /></span><strong>المالية</strong><small>مراجعة السجلات</small><Icon name="arrow" /></Link><Link href="/demo/contracts"><span className="owner-shortcut-icon"><Icon name="file" /></span><strong>العقود</strong><small>المستندات والحالات</small><Icon name="arrow" /></Link><Link href="/demo/cms"><span className="owner-shortcut-icon"><Icon name="sparkle" /></span><strong>المحتوى والهوية</strong><small>إعدادات الموقع</small><Icon name="arrow" /></Link></div></section>
    </main>
  );
}
function StaffPage() {
  const permissionLabels = ["عرض السجلات", "تعديل الطلب", "اعتماد الإجراء", "مراجعة الدفع"];
  const [search, setSearch] = useState("");
  const [employees, setEmployees] = useState([
    { id: "staff-01", name: "نورة السالم", role: "مالكة الشركة", permissions: [true, true, true, true] },
    { id: "staff-02", name: "سارة العتيبي", role: "مشرفة عمليات", permissions: [true, true, true, false] },
    { id: "staff-03", name: "ريم الحربي", role: "منسقة", permissions: [true, true, false, false] },
    { id: "staff-04", name: "فهد القحطاني", role: "مالية", permissions: [true, false, false, true] },
  ]);
  const filteredEmployees = employees.filter((employee) => `${employee.name} ${employee.role}`.includes(search.trim()));
  const updatePermission = (employeeId: string, permissionIndex: number) => {
    setEmployees((current) => current.map((employee) => employee.id === employeeId
      ? { ...employee, permissions: employee.permissions.map((enabled, index) => index === permissionIndex ? !enabled : enabled) }
      : employee));
  };
  const updateRole = (employeeId: string, role: string) => {
    setEmployees((current) => current.map((employee) => employee.id === employeeId ? { ...employee, role } : employee));
  };
  return <>
    <PageIntro eyebrow="إدارة الفريق" title="الموظفون وصلاحيات العرض" description="عدّلي الأدوار ونطاق الوصول في معاينة محلية، ثم راجعي أثرها على كل موظف." side={<span className="badge badge-dark">{employees.length} سجلات عرض</span>} />
    <Notice>تغييرات هذه المصفوفة محفوظة مؤقتًا في الصفحة، ولا تنشئ حسابات أو تطبق صلاحيات حقيقية.</Notice>
    <div className="staff-toolbar"><label className="search-inline"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحثي باسم الموظف أو الدور" aria-label="البحث في الموظفين" /></label><span>{filteredEmployees.length} من {employees.length} موظفين</span></div>
    {filteredEmployees.length ? <section className="staff-directory-grid" aria-label="دليل الموظفين وصلاحياتهم">{filteredEmployees.map((employee) => <article className="staff-permission-card" key={employee.id}>
      <header className="staff-card-header"><span className="staff-initial">{employee.name.slice(0, 1)}</span><div><strong>{employee.name}</strong><small>معاينة محلية · {employee.id}</small></div><Badge tone="neutral">تمثيلي</Badge></header>
      <label className="field staff-role-field"><span>الدور المقترح</span><select value={employee.role} onChange={(event) => updateRole(employee.id, event.target.value)}><option>مالكة الشركة</option><option>مشرفة عمليات</option><option>منسقة</option><option>مالية</option></select></label>
      <fieldset className="permission-controls"><legend>نطاق الوصول المعروض</legend>{permissionLabels.map((label, index) => <label className="permission-control" key={label}><span>{label}</span><button type="button" role="switch" aria-checked={employee.permissions[index]} aria-label={`${employee.permissions[index] ? "تعطيل" : "تفعيل"} ${label} لدى ${employee.name}`} className={`permission-switch ${employee.permissions[index] ? "permission-switch-on" : ""}`} onClick={() => updatePermission(employee.id, index)}><span /></button></label>)}</fieldset>
    </article>)}</section> : <EmptyState title="لا يوجد موظفون مطابقون" description="جرّبي اسمًا أو دورًا آخر." action={<button type="button" className="button button-outline" onClick={() => setSearch("")}>مسح البحث</button>} />}
  </>;
}

function ImportPage({ onToast }: { onToast: (message: string) => void }) {
  const [showPreview, setShowPreview] = useState(false);
  return <><PageIntro eyebrow="استيراد الملفات" title="معاينة ربط الأعمدة" description="مراجعة بنية الأعمدة قبل اعتماد الاستيراد. رفع الملفات غير متاح في هذه الواجهة." /><Notice tone="warning">لا ترفع مستندات أو بيانات هوية حقيقية هنا.</Notice><section className="panel-card import-panel"><div className="import-drop"><div className="import-icon"><Icon name="file" size={26} /></div><h2>ملف العاملات.csv</h2><p>مثال للمعاينة — رفع الملفات غير متاح</p><span className="badge">4 صفوف · 6 أعمدة</span></div><div className="import-mapping"><div><span>عمود العينة</span><strong>worker_name</strong><Icon name="arrow" size={15} /><strong>اسم الملف</strong></div><div><span>عمود العينة</span><strong>nationality_label</strong><Icon name="arrow" size={15} /><strong>الجنسية</strong></div><div><span>عمود العينة</span><strong>service_skills</strong><Icon name="arrow" size={15} /><strong>المهارات</strong></div></div><button type="button" className="button button-primary" onClick={() => { setShowPreview(true); onToast("تم عرض نتيجة الفحص."); }}>معاينة التحقق</button>{showPreview ? <div className="import-results"><div className="result-good"><Icon name="check" /> صفان صالحان</div><div className="result-warning"><Icon name="warning" /> صف مكرر سيحتاج مراجعة</div><div className="result-warning"><Icon name="warning" /> صف ناقص الحقول</div><p>لن يتم حفظ أو تعديل أي سجل؛ خطوة الاستيراد غير متاحة.</p></div> : null}</section></>;
}

function AdminNotFound() {
  return <EmptyState title="مسار العرض غير موجود" description="لم تتم إضافة هذه الصفحة إلى النموذج الحالي." action={<Link href="/demo/operations" className="button button-primary">العودة للعمليات</Link>} />;
}

export function AdminRoute(props: AdminPageProps) {
  const { path } = props;
  if (path === "/demo" || path === "/demo/operations") return <OperationsHome state={props.state} />;
  if (path === "/demo/orders") return <OrdersPage state={props.state} />;
  if (path.startsWith("/demo/orders/")) return <StaffOrderDetail {...props} />;
  if (path === "/demo/workforce") return <WorkforcePage state={props.state} />;
  if (path === "/demo/schedule") return <SchedulePage state={props.state} />;
  if (path === "/demo/returns") return <ReturnsPage {...props} />;
  if (path === "/demo/contracts") return <ContractsPage state={props.state} />;
  if (path === "/demo/finance") return <FinancePage state={props.state} />;
  if (path === "/demo/support") return <SupportOpsPage state={props.state} onToast={props.onToast} onSendMessage={props.onSendMessage} />;
  if (path === "/demo/cms") return <CmsPage {...props} />;
  if (path === "/demo/owner") return <OwnerPage state={props.state} />;
  if (path === "/demo/staff") return <StaffPage />;
  if (path === "/demo/import") return <ImportPage onToast={props.onToast} />;
  return <AdminNotFound />;
}
