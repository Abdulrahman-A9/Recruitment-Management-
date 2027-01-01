"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui";
import { PlatformApiError, RENTAL_PERIOD_OPTIONS, platformApi } from "@/lib/platform-api";
import type { ManagedService, PlatformUser, RentalPeriodUnit, RentalRequest, WorkerManagementProfile } from "@/lib/platform-api";
import rateStyles from "./WorkforceRates.module.css";

type WorkerForm = {
  public_reference: string;
  public_name: string;
  nationality: string;
  occupation: string;
  languages: string;
  experience_years: number;
  biography: string;
  portrait_url: string;
  services: string[];
  rental_period_units: RentalPeriodUnit[];
  rental_rates: Record<string, Partial<Record<RentalPeriodUnit, string>>>;
  skill_names: string;
  is_published: boolean;
};

type Tab = "workers" | "schedule";

const EMPTY_FORM: WorkerForm = {
  public_reference: "", public_name: "", nationality: "", occupation: "", languages: "", experience_years: 0,
  biography: "", portrait_url: "", services: [], rental_period_units: [], rental_rates: {}, skill_names: "", is_published: false,
};

function periodLabel(value: RentalPeriodUnit | "") {
  return RENTAL_PERIOD_OPTIONS.find((option) => option.value === value)?.shortLabel ?? "غير محددة";
}

function requestStatus(value: RentalRequest["status"]) {
  return value === "submitted" ? "وصل للمراجعة" : value === "under_review" ? "قيد المراجعة" : "مغلق";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function shortDate(date: Date) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { day: "numeric", month: "short" }).format(date);
}

function weekday(date: Date) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { weekday: "long" }).format(date);
}

function dayStart(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function startOfWeek(date: Date, offset: number) {
  const value = dayStart(date);
  value.setDate(value.getDate() - value.getDay() + offset * 7);
  return value;
}

function createLocalDate(year: number, month: number, day: number) {
  return new Date(year, month, day, 0, 0, 0, 0);
}

function errorMessage(error: unknown) {
  if (error instanceof PlatformApiError) {
    if (error.status === 401 || error.status === 403) return "لا تسمح صلاحيتك بقراءة هذا القسم.";
    return error.message || "تعذر تحميل بيانات إدارة العاملات.";
  }
  return error instanceof Error ? error.message : "تعذر تحميل بيانات إدارة العاملات.";
}

function WorkerAvatar({ worker, size = "normal" }: { worker: Pick<WorkerManagementProfile, "public_name" | "portrait_url">; size?: "normal" | "large" }) {
  return <span className={`workforce-ops-avatar ${size === "large" ? "is-large" : ""}`} aria-hidden="true">{worker.portrait_url ? <Image src={worker.portrait_url} alt="" fill sizes={size === "large" ? "72px" : "48px"} unoptimized/> : worker.public_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span>;
}

function WorkerEditor({
  open, editing, form, services, busy, error, canChange, canManageServices, onClose, onChange, onSave,
}: {
  open: boolean; editing: boolean; form: WorkerForm; services: ManagedService[]; busy: boolean; error: string; canChange: boolean; canManageServices: boolean;
  onClose: () => void; onChange: (value: WorkerForm) => void; onSave: (event: React.FormEvent) => void;
}) {
  if (!open) return null;
  const toggleService = (id: string, checked: boolean) => {
    const nextServices = checked ? [...new Set([...form.services, id])] : form.services.filter((value) => value !== id);
    const nextRates = { ...form.rental_rates };
    if (!checked) delete nextRates[id];
    onChange({ ...form, services: nextServices, rental_rates: nextRates });
  };
  const toggleUnit = (unit: RentalPeriodUnit, checked: boolean) => {
    const nextRates = Object.fromEntries(Object.entries(form.rental_rates).map(([serviceId, rates]) => {
      const copied = { ...rates };
      if (!checked) delete copied[unit];
      return [serviceId, copied];
    }).filter(([, rates]) => Object.keys(rates).length)) as WorkerForm["rental_rates"];
    onChange({ ...form, rental_period_units: checked ? [...new Set([...form.rental_period_units, unit])] : form.rental_period_units.filter((value) => value !== unit), rental_rates: nextRates });
  };
  const setRate = (serviceId: string, unit: RentalPeriodUnit, value: string) => {
    const nextRates = { ...form.rental_rates };
    const serviceRates = { ...nextRates[serviceId] };
    if (value.trim()) serviceRates[unit] = value;
    else delete serviceRates[unit];
    if (Object.keys(serviceRates).length) nextRates[serviceId] = serviceRates;
    else delete nextRates[serviceId];
    onChange({ ...form, rental_rates: nextRates });
  };
  return <div className="workforce-ops-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="workforce-ops-modal" role="dialog" aria-modal="true" aria-labelledby="workforce-editor-title">
      <header><div><span className="eyebrow">بيانات الملف المنشورة</span><h2 id="workforce-editor-title">{editing ? "تعديل ملف العاملة" : "إضافة ملف عاملة"}</h2><p>حددي الخدمات ومدد التأجير وأسعار الاختبار التي تظهر للعميل.</p></div><button type="button" className="workforce-ops-close" aria-label="إغلاق" disabled={busy} onClick={onClose}><Icon name="close" size={19}/></button></header>
      <form className="workforce-ops-form" onSubmit={onSave}>
        <div className="workforce-ops-form-grid"><label className="field"><span>مرجع عام</span><input value={form.public_reference} maxLength={40} onChange={(event) => onChange({ ...form, public_reference: event.target.value })} required/></label><label className="field"><span>الاسم المعروض</span><input value={form.public_name} maxLength={120} onChange={(event) => onChange({ ...form, public_name: event.target.value })} required/></label><label className="field"><span>الجنسية</span><input value={form.nationality} maxLength={80} onChange={(event) => onChange({ ...form, nationality: event.target.value })} required/></label><label className="field"><span>المهنة العامة</span><input value={form.occupation} maxLength={80} onChange={(event) => onChange({ ...form, occupation: event.target.value })}/></label><label className="field"><span>سنوات الخبرة</span><input type="number" min="0" max="60" value={form.experience_years} onChange={(event) => onChange({ ...form, experience_years: Number(event.target.value) })}/></label></div>
        <label className="field"><span>اللغات، افصلي بينها بفاصلة</span><input value={form.languages} onChange={(event) => onChange({ ...form, languages: event.target.value })}/></label>
        <label className="field"><span>المهارات، افصلي بينها بفاصلة</span><input value={form.skill_names} onChange={(event) => onChange({ ...form, skill_names: event.target.value })}/></label>
        <label className="field"><span>نبذة مهنية عامة</span><textarea maxLength={800} value={form.biography} onChange={(event) => onChange({ ...form, biography: event.target.value })}/></label>
        <label className="field"><span>رابط صورة عامة، اختياري</span><input type="url" value={form.portrait_url} onChange={(event) => onChange({ ...form, portrait_url: event.target.value })}/></label>
        <fieldset className="workforce-ops-choice-group" disabled={!canManageServices}><legend>الخدمات المرتبطة بهذا الملف</legend><p>{canManageServices ? "تظهر العاملة للعميل ضمن الخدمات المنشورة التي تختارينها هنا." : "إدارة ربط الخدمات تحتاج صلاحية كتالوج الخدمات. الروابط الحالية ستبقى كما هي عند حفظ الملف."}</p>{services.length ? <div className="workforce-ops-choice-grid">{services.map((service) => <label key={service.id} className={form.services.includes(service.id) ? "is-selected" : ""}><input type="checkbox" checked={form.services.includes(service.id)} onChange={(event) => toggleService(service.id, event.target.checked)}/><span><strong>{service.name}</strong><small>{service.kind === "rental" ? "تأجير" : "استقدام"} · {service.is_published ? "منشورة" : "مسودة"}</small></span></label>)}</div> : <p className="platform-muted">{canManageServices ? "لا توجد خدمات مضافة. أضيفي الخدمة أولًا ثم اربطيها بالملف." : "يمكنك إدارة بيانات الملف ومدده؛ روابط الخدمات محفوظة دون تغيير."}</p>}</fieldset>
        <fieldset className="workforce-ops-choice-group"><legend>مدد التأجير المسموحة</legend><p>يظهر للعميل فقط ما تحددينه هنا؛ لن يظهر خيار غير محدد.</p><div className="workforce-ops-unit-grid">{RENTAL_PERIOD_OPTIONS.map((unit) => <label key={unit.value} className={form.rental_period_units.includes(unit.value) ? "is-selected" : ""}><input type="checkbox" checked={form.rental_period_units.includes(unit.value)} onChange={(event) => toggleUnit(unit.value, event.target.checked)}/><span>{unit.label}</span></label>)}</div></fieldset>
        <fieldset className="workforce-ops-choice-group"><legend>أسعار اختبار للعميلة</legend><p>الأسعار قابلة للتعديل، وتظهر في الموقع على أنها تجريبية وغير معتمدة. لا تنشئ دفعًا أو عقدًا.</p>{services.filter((service) => service.kind === "rental" && form.services.includes(service.id)).length && form.rental_period_units.length ? <div className={rateStyles.rateServiceList}>{services.filter((service) => service.kind === "rental" && form.services.includes(service.id)).map((service) => <section key={service.id}><h3>{service.name}</h3><div className={rateStyles.rateGrid}>{form.rental_period_units.map((unit) => <label className="field" key={unit}><span>{periodLabel(unit)} · ريال</span><input type="number" min="0.01" max="999999.99" step="0.01" value={form.rental_rates[service.id]?.[unit] ?? ""} onChange={(event) => setRate(service.id, unit, event.target.value)} placeholder="لم يحدد"/></label>)}</div></section>)}</div> : <p className="platform-muted">اربطي خدمة تأجير واحدة على الأقل واختاري مدة لعرض حقول السعر التجريبي.</p>}</fieldset>
        <label className="workforce-ops-publish"><input type="checkbox" checked={form.is_published} onChange={(event) => onChange({ ...form, is_published: event.target.checked })}/><span><strong>نشر الملف للعامة</strong><small>لا يعني النشر أن العاملة متاحة أو جاهزة لفترة معينة.</small></span></label>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <footer><button className="button button-primary" disabled={busy || !canChange}>{busy ? "جارٍ الحفظ…" : editing ? "حفظ التعديلات" : "إضافة الملف"}</button><button type="button" className="button button-outline" disabled={busy} onClick={onClose}>إلغاء</button></footer>
      </form>
    </section>
  </div>;
}

export function WorkforceOperationsPage({ account }: { account: PlatformUser }) {
  const base = account.role === "owner" ? "/manager" : "/workspace";
  const canAdd = account.role === "owner" || account.permissions.includes("workforce.add_workerprofile");
  const canChange = account.role === "owner" || account.permissions.includes("workforce.change_workerprofile");
  const canManageServices = account.role === "owner" || account.permissions.includes("catalog.view_serviceoffering");
  const canViewRentals = account.role === "owner" || account.permissions.includes("rentals.view_rentalrequest");
  const [workers, setWorkers] = useState<WorkerManagementProfile[]>([]);
  const [services, setServices] = useState<ManagedService[]>([]);
  const [requests, setRequests] = useState<RentalRequest[]>([]);
  const [requestTotal, setRequestTotal] = useState(0);
  const [requestCounts, setRequestCounts] = useState({ submitted: 0, under_review: 0, closed: 0 });
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState<Tab>("workers");
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [search, setSearch] = useState("");
  const [requestWorkerFilter, setRequestWorkerFilter] = useState("all");
  const [weekOffset, setWeekOffset] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState<WorkerForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = async () => {
    const [workerItems, serviceItems, requestPages] = await Promise.all([
      platformApi.staffWorkers(),
      canManageServices ? platformApi.staffServices() : Promise.resolve([]),
      canViewRentals ? Promise.all([
        platformApi.staffRentalRequests({ page: 1 }),
        platformApi.staffRentalRequests({ page: 1, status: "submitted" }),
        platformApi.staffRentalRequests({ page: 1, status: "under_review" }),
        platformApi.staffRentalRequests({ page: 1, status: "closed" }),
      ]) : Promise.resolve(null),
    ]);
    setWorkers(workerItems);
    setServices(serviceItems);
    if (requestPages) {
      const [all, submitted, review, closed] = requestPages;
      setRequests(all.results);
      setRequestTotal(all.count);
      setRequestCounts({ submitted: submitted.count, under_review: review.count, closed: closed.count });
    }
    setSelectedId((current) => current && workerItems.some((item) => item.id === current) ? current : workerItems[0]?.id || "");
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [workerItems, serviceItems, requestPages] = await Promise.all([
          platformApi.staffWorkers(),
          canManageServices ? platformApi.staffServices() : Promise.resolve([]),
          canViewRentals ? Promise.all([
            platformApi.staffRentalRequests({ page: 1 }),
            platformApi.staffRentalRequests({ page: 1, status: "submitted" }),
            platformApi.staffRentalRequests({ page: 1, status: "under_review" }),
            platformApi.staffRentalRequests({ page: 1, status: "closed" }),
          ]) : Promise.resolve(null),
        ]);
        if (!active) return;
        setWorkers(workerItems);
        setServices(serviceItems);
        setSelectedId(workerItems[0]?.id || "");
        if (requestPages) {
          const [all, submitted, review, closed] = requestPages;
          setRequests(all.results);
          setRequestTotal(all.count);
          setRequestCounts({ submitted: submitted.count, under_review: review.count, closed: closed.count });
        }
      } catch (reason) {
        if (active) setError(errorMessage(reason));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [canManageServices, canViewRentals]);

  const visibleWorkers = useMemo(() => workers.filter((worker) => {
    const statusMatches = filter === "all" || worker.is_published === (filter === "published");
    const term = search.trim().toLocaleLowerCase("ar");
    const textMatches = !term || `${worker.public_name} ${worker.public_reference} ${worker.nationality} ${worker.occupation} ${worker.skill_names.join(" ")}`.toLocaleLowerCase("ar").includes(term);
    return statusMatches && textMatches;
  }), [workers, filter, search]);
  const selected = workers.find((worker) => worker.id === selectedId) ?? null;
  const selectedRequests = requests.filter((request) => request.requested_worker_id === selectedId);
  const activeRequests = requests.filter((request) => request.status !== "closed");
  const requestRows = requestWorkerFilter === "all" ? activeRequests : activeRequests.filter((request) => request.requested_worker_id === requestWorkerFilter);
  const configuredModes = workers.filter((worker) => worker.rental_period_units.length > 0).length;
  const publishedCount = workers.filter((worker) => worker.is_published).length;
  const weekStart = startOfWeek(new Date(), weekOffset);
  const weekDays = Array.from({ length: 7 }, (_, index) => { const day = new Date(weekStart); day.setDate(day.getDate() + index); return day; });
  const weekEnd = createLocalDate(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7);

  const openCreate = () => { setEditingId(""); setForm({ ...EMPTY_FORM }); setError(""); setMessage(""); setEditorOpen(true); };
  const edit = (worker: WorkerManagementProfile) => {
    setEditingId(worker.id);
    setForm({ public_reference: worker.public_reference, public_name: worker.public_name, nationality: worker.nationality, occupation: worker.occupation, languages: worker.languages.join(", "), experience_years: worker.experience_years, biography: worker.biography, portrait_url: worker.portrait_url, services: worker.services, rental_period_units: worker.rental_period_units, rental_rates: worker.rental_rates || {}, skill_names: worker.skill_names.join(", "), is_published: worker.is_published });
    setError(""); setMessage(""); setEditorOpen(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (editingId ? !canChange : !canAdd) return;
    setBusy(true); setError(""); setMessage("");
    const payload = { ...form, ...(canManageServices ? {} : { services: undefined }), languages: form.languages.split(",").map((value) => value.trim()).filter(Boolean), skill_names: form.skill_names.split(",").map((value) => value.trim()).filter(Boolean) };
    try {
      if (editingId) await platformApi.updateStaffWorker(editingId, payload);
      else await platformApi.createStaffWorker(payload);
      const wasEditing = Boolean(editingId);
      setEditorOpen(false); setEditingId("");
      await refresh();
      setMessage(wasEditing ? "تم حفظ الملف والخدمات والمدد المسموحة." : "تمت إضافة الملف وربط خيارات خدمته.");
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  };

  const togglePublication = async (worker: WorkerManagementProfile) => {
    if (!canChange) return;
    setBusy(true); setError(""); setMessage("");
    try { await platformApi.updateStaffWorker(worker.id, { is_published: !worker.is_published }); await refresh(); setMessage(worker.is_published ? "تم إلغاء نشر الملف مع الاحتفاظ بسجله." : "تم نشر الملف العام."); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  };

  return <main className="workforce-ops-page">
    <header className="workforce-ops-heading"><div><div className="workforce-ops-breadcrumb"><Link href={base}>لوحة التحكم</Link><Icon name="chevron" size={13}/><span>إدارة القوى العاملة</span></div><span className="eyebrow">ملفات العاملات وطلبات الفترات</span><h1>إدارة القوى العاملة والجدولة</h1><p>إدارة ملفات العاملات وخيارات الخدمة، ومراجعة الفترات التي طلبها العملاء.</p></div>{canAdd ? <button type="button" className="button button-primary" onClick={openCreate}><Icon name="plus" size={17}/>إضافة عاملة</button> : null}</header>

    <section className="workforce-ops-metrics" aria-label="مؤشرات القوى العاملة"><article><span className="workforce-metric-icon"><Icon name="users" size={19}/></span><div><small>إجمالي الملفات</small><strong>{loading ? "—" : workers.length.toLocaleString("ar-SA-u-nu-latn")}</strong><span>ملفات محفوظة</span></div></article><article><span className="workforce-metric-icon is-green"><Icon name="check" size={19}/></span><div><small>ملفات منشورة</small><strong>{loading ? "—" : publishedCount.toLocaleString("ar-SA-u-nu-latn")}</strong><span>مرئية في الموقع</span></div></article><article><span className="workforce-metric-icon is-blue"><Icon name="calendar" size={19}/></span><div><small>مدد مضبوطة</small><strong>{loading ? "—" : configuredModes.toLocaleString("ar-SA-u-nu-latn")}</strong><span>ملفًا لديه مدد خدمة محددة</span></div></article><article><span className="workforce-metric-icon is-amber"><Icon name="file" size={19}/></span><div><small>طلبات فترات غير مغلقة</small><strong>{canViewRentals ? (requestCounts.submitted + requestCounts.under_review).toLocaleString("ar-SA-u-nu-latn") : "—"}</strong><span>{canViewRentals ? `من ${requestTotal.toLocaleString("ar-SA-u-nu-latn")} طلب` : "بحاجة إلى صلاحية الطلبات"}</span></div></article></section>

    {error ? <p className="form-error workforce-ops-page-error" role="alert">{error}</p> : null}{message ? <p className="admin-inline-success workforce-ops-page-message" role="status">{message}</p> : null}
    <nav className="workforce-ops-tabs" aria-label="أقسام إدارة القوى العاملة"><button type="button" className={tab === "workers" ? "is-active" : ""} aria-current={tab === "workers" ? "page" : undefined} onClick={() => setTab("workers")}><Icon name="users" size={18}/>قائمة العاملات</button><button type="button" className={tab === "schedule" ? "is-active" : ""} aria-current={tab === "schedule" ? "page" : undefined} onClick={() => setTab("schedule")}><Icon name="calendar" size={18}/>طلبات الفترات والجدولة<span>{canViewRentals ? (requestCounts.submitted + requestCounts.under_review).toLocaleString("ar-SA-u-nu-latn") : ""}</span></button></nav>

    {tab === "workers" ? <div className="workforce-ops-main-grid"><section className="workforce-ops-list-card"><header className="workforce-ops-list-heading"><div><span className="eyebrow">سجل الملفات</span><h2>العاملات المسجلات</h2><p>{visibleWorkers.length.toLocaleString("ar-SA-u-nu-latn")} ملف ظاهر من {workers.length.toLocaleString("ar-SA-u-nu-latn")}</p></div><div className="workforce-ops-filters"><label><Icon name="search" size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحثي بالاسم أو الجنسية" aria-label="البحث في ملفات العاملات"/></label><select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} aria-label="تصفية حالة الملف"><option value="all">كل الحالات</option><option value="published">منشورة</option><option value="draft">مسودة</option></select></div></header>
      <div className="workforce-ops-table-wrap"><table className="workforce-ops-table"><thead><tr><th>العاملة</th><th>الخدمات والمدد</th><th>الخبرة</th><th>حالة الملف</th><th>الإجراءات</th></tr></thead><tbody>{loading ? <tr><td colSpan={5}><div className="workforce-ops-empty" role="status">جارٍ تحميل سجل العاملات…</div></td></tr> : visibleWorkers.map((worker) => <tr key={worker.id} className={selectedId === worker.id ? "is-selected" : ""} onClick={() => setSelectedId(worker.id)}><td><div className="workforce-ops-worker-cell"><WorkerAvatar worker={worker}/><span><strong>{worker.public_name}</strong><small>{worker.public_reference} · {worker.nationality}</small></span></div></td><td><div className="workforce-ops-row-tags">{worker.services.slice(0, 2).map((id) => <span key={id}>{services.find((service) => service.id === id)?.name || "خدمة"}</span>)}{worker.rental_period_units.slice(0, 3).map((unit) => <span className="is-period" key={unit}>{periodLabel(unit)}</span>)}{!worker.services.length && !worker.rental_period_units.length ? <small>لم تُربط بخدمة أو مدة</small> : null}</div></td><td>{worker.experience_years.toLocaleString("ar-SA-u-nu-latn")} سنوات</td><td><span className={`workforce-ops-state ${worker.is_published ? "is-published" : "is-draft"}`}><i/>{worker.is_published ? "منشور" : "مسودة"}</span></td><td><div className="workforce-ops-row-actions" onClick={(event) => event.stopPropagation()}>{canChange ? <><button type="button" onClick={() => edit(worker)}>تعديل</button><button type="button" disabled={busy} onClick={() => void togglePublication(worker)}>{worker.is_published ? "إيقاف النشر" : "نشر"}</button></> : <span>عرض فقط</span>}</div></td></tr>)}{!loading && !visibleWorkers.length ? <tr><td colSpan={5}><div className="workforce-ops-empty"><Icon name="users" size={25}/><h3>{workers.length ? "لا توجد نتائج مطابقة" : "لا توجد ملفات عاملة"}</h3><p>{workers.length ? "عدلي البحث أو مرشح الحالة." : "أضيفي ملفًا عامًا بعد مراجعة البيانات."}</p>{!workers.length && canAdd ? <button type="button" className="button button-primary" onClick={openCreate}>إضافة أول ملف</button> : null}</div></td></tr> : null}</tbody></table></div>
      <footer className="workforce-ops-table-footer"><span>الملف العام منفصل عن الجاهزية والتخصيص الفعلي.</span><Link href={`${base}/rentals`}>فتح طلبات التأجير <Icon name="arrow" size={14}/></Link></footer>
      </section>

      <aside className="workforce-ops-detail-card">{selected ? <><header className="workforce-ops-detail-head"><div><span className="eyebrow">تفاصيل الملف</span><button type="button" className="workforce-detail-more" onClick={() => edit(selected)} disabled={!canChange} aria-label="تعديل ملف العاملة"><Icon name="more" size={19}/></button></div><div className="workforce-ops-detail-identity"><WorkerAvatar worker={selected} size="large"/><div><h2>{selected.public_name}</h2><p>{selected.nationality}{selected.occupation ? ` · ${selected.occupation}` : ""}</p><span className={`workforce-ops-state ${selected.is_published ? "is-published" : "is-draft"}`}><i/>{selected.is_published ? "ملف منشور" : "ملف غير منشور"}</span></div></div></header><section><h3>الخدمات المرتبطة</h3><div className="workforce-ops-detail-tags">{selected.services.length ? selected.services.map((id) => <span key={id}>{services.find((service) => service.id === id)?.name || "خدمة"}</span>) : <small>لا توجد خدمة مرتبطة</small>}</div></section><section><h3>مدد التأجير المسموحة</h3><div className="workforce-ops-detail-tags">{selected.rental_period_units.length ? selected.rental_period_units.map((unit) => <span className="is-period" key={unit}>{periodLabel(unit)}</span>) : <small>لم تحدد مدد الخدمة بعد</small>}</div></section><section><h3>أسعار الاختبار · غير معتمدة</h3>{Object.keys(selected.rental_rates || {}).length ? <div className="workforce-ops-detail-tags">{Object.entries(selected.rental_rates).flatMap(([serviceId, rates]) => Object.entries(rates).map(([unit, amount]) => <span key={`${serviceId}-${unit}`}>{services.find((service) => service.id === serviceId)?.name || "خدمة"} · {periodLabel(unit as RentalPeriodUnit)} · {amount} ر.س</span>))}</div> : <small>لا توجد أسعار اختبار مضبوطة.</small>}</section><section><h3>الخبرة والمهارات</h3><p>{selected.experience_years.toLocaleString("ar-SA-u-nu-latn")} سنوات خبرة</p><div className="workforce-ops-detail-tags">{selected.skill_names.length ? selected.skill_names.map((skill) => <span key={skill}>{skill}</span>) : <small>لا توجد مهارات منشورة</small>}</div></section><section><h3>طلبات مرتبطة بالملف</h3>{canViewRentals ? selectedRequests.length ? <div className="workforce-ops-mini-requests">{selectedRequests.slice(0, 4).map((request) => <Link href={`${base}/rentals?request=${encodeURIComponent(request.id)}`} key={request.id}><span className={`workforce-ops-state is-${request.status}`}><i/>{requestStatus(request.status)}</span><strong>{formatDate(request.starts_at)} – {formatDate(request.ends_at)}</strong><small>{request.service_name} · تفضيل عميل، غير مؤكد</small></Link>)}</div> : <p className="workforce-ops-detail-muted">لا توجد طلبات مسجلة بهذا الملف ضمن أحدث 24 طلبًا.</p> : <p className="workforce-ops-detail-muted">تحتاج مراجعة الطلبات إلى صلاحية متابعة طلبات التأجير.</p>}</section>{canChange ? <button className="button button-primary button-wide" type="button" onClick={() => edit(selected)}>تعديل الخدمات والأسعار</button> : null}<p className="workforce-ops-detail-boundary"><Icon name="info" size={15}/> السعر للاختبار فقط؛ التوفر والجاهزية والتخصيص حقائق مستقلة.</p></> : <div className="workforce-ops-empty"><Icon name="users" size={25}/><h3>اختاري ملفًا</h3><p>تظهر تفاصيل الخدمة والمدد المرتبطة بالملف.</p></div>}</aside>
      </div> : null}

    {tab === "schedule" ? <section className="workforce-ops-schedule-section"><header className="workforce-schedule-heading"><div><span className="eyebrow">تخطيط الطلبات</span><h2>الفترات التي طلبها العملاء</h2><p>هذه طلبات قيد المراجعة فقط؛ لا تمثل حجوزات مؤكدة أو إشغالًا فعليًا للعاملة.</p></div><div className="workforce-schedule-controls"><select value={requestWorkerFilter} onChange={(event) => setRequestWorkerFilter(event.target.value)} aria-label="تصفية طلبات العاملة"><option value="all">جميع العاملات</option>{workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.public_name}</option>)}</select><div><button type="button" aria-label="الأسبوع السابق" onClick={() => setWeekOffset((value) => value - 1)}>‹</button><strong>{shortDate(weekStart)} – {shortDate(weekEnd)}</strong><button type="button" aria-label="الأسبوع التالي" onClick={() => setWeekOffset((value) => value + 1)}>›</button></div></div></header>
      {!canViewRentals ? <div className="workforce-ops-permission-note"><Icon name="shield" size={20}/><div><strong>الجدولة لا تظهر مع صلاحية ملفات العاملات وحدها</strong><p>اطلبي من مالك الشركة منحك صلاحية عرض طلبات التأجير للوصول إلى فترات العملاء.</p></div></div> : <><div className="workforce-schedule-legend"><span><i className="is-submitted"/>وصل للمراجعة</span><span><i className="is-review"/>قيد المراجعة</span><span><Icon name="info" size={14}/>تفضيل فترة، لا يثبت التخصيص أو التوفر</span></div><div className="workforce-week-grid">{weekDays.map((day) => {
        const nextDay = new Date(day); nextDay.setDate(nextDay.getDate() + 1);
        const items = requestRows.filter((request) => { const start = new Date(request.starts_at); const end = new Date(request.ends_at); return start < nextDay && end > day; });
        return <section className="workforce-week-day" key={day.toISOString()}><header><strong>{weekday(day)}</strong><span>{shortDate(day)}</span><b>{items.length.toLocaleString("ar-SA-u-nu-latn")}</b></header>{items.length ? items.slice(0, 5).map((request) => <Link className={`workforce-request-block is-${request.status}`} key={request.id} href={`${base}/rentals?request=${encodeURIComponent(request.id)}`}><strong>{request.requested_worker_name || "دون تفضيل عاملة"}</strong><span>{request.service_name}</span><small>{formatDate(request.starts_at)} – {formatDate(request.ends_at)}</small><i>{requestStatus(request.status)} · غير مؤكد</i></Link>) : <div className="workforce-week-empty">لا توجد فترات مسجلة</div>}</section>;
      })}</div><div className="workforce-schedule-list-head"><div><h3>أحدث الطلبات المرتبطة بالعاملات</h3><p>{requestRows.length.toLocaleString("ar-SA-u-ca-gregory-nu-latn")} نتيجة من أحدث 24 طلبًا</p></div><Link className="button button-outline button-compact" href={`${base}/rentals`}>فتح سجل الطلبات بالكامل <Icon name="arrow" size={14}/></Link></div><div className="workforce-request-list">{loading ? <p role="status">جارٍ تحميل الطلبات…</p> : requestRows.length ? requestRows.slice(0, 12).map((request) => <Link key={request.id} href={`${base}/rentals?request=${encodeURIComponent(request.id)}`}><span className={`workforce-request-list-mark is-${request.status}`}><Icon name="calendar" size={17}/></span><span><strong>{request.service_name} · {request.requested_worker_name || "دون تفضيل عاملة"}</strong><small>{formatDate(request.starts_at)} – {formatDate(request.ends_at)}</small></span><span className={`workforce-ops-state is-${request.status}`}><i/>{requestStatus(request.status)}</span><small>طلب غير مؤكد</small></Link>) : <div className="workforce-ops-empty"><Icon name="calendar" size={24}/><h3>لا توجد فترات طلب مسجلة</h3><p>تظهر هنا الفترات المرسلة من العملاء للمراجعة.</p></div>}</div></>}
    </section> : null}

    <WorkerEditor open={editorOpen} editing={Boolean(editingId)} form={form} services={services} busy={busy} error={error} canChange={editingId ? canChange : canAdd} canManageServices={canManageServices} onClose={() => { if (!busy) setEditorOpen(false); }} onChange={setForm} onSave={save}/>
  </main>;
}
