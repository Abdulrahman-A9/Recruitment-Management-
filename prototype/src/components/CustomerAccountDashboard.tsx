"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { PlatformApiError, platformApi } from "@/lib/platform-api";
import type { CustomerProfile, PlatformUser, RecruitmentRequest, RentalRequest } from "@/lib/platform-api";
import styles from "./CustomerAccountDashboard.module.css";

type Account = CustomerProfile | PlatformUser;
type RequestItem = { kind: "recruitment"; value: RecruitmentRequest } | { kind: "rental"; value: RentalRequest };
type RequestFilter = "all" | "open" | "closed";

function requestHref(item: RequestItem) {
  return `/account/requests/${item.kind}/${encodeURIComponent(item.value.id)}`;
}

function requestStatus(status: RequestItem["value"]["status"]) {
  return status === "submitted" ? "وصل للمراجعة" : status === "under_review" ? "قيد المراجعة" : "مغلق";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function customerProfile(account: Account): CustomerProfile {
  return "role" in account
    ? { id: account.id, email: account.email, full_name: account.fullName, phone: "", created_at: "", updated_at: "" }
    : account;
}

export function CustomerAccountDashboard({ account, onLogout }: { account: Account; onLogout: () => void }) {
  const [profile, setProfile] = useState(() => customerProfile(account));
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<RequestFilter>("all");
  const [search, setSearch] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(profile.full_name);
  const [editPhone, setEditPhone] = useState(profile.phone);
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    Promise.all([platformApi.customerProfile(), platformApi.recruitmentRequests(), platformApi.rentalRequests()])
      .then(([current, recruitment, rentals]) => {
        if (!active) return;
        setProfile(current);
        setEditName(current.full_name);
        setEditPhone(current.phone);
        setRequests([
          ...recruitment.map((value) => ({ kind: "recruitment" as const, value })),
          ...rentals.map((value) => ({ kind: "rental" as const, value })),
        ].sort((a, b) => Date.parse(b.value.created_at) - Date.parse(a.value.created_at)));
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof PlatformApiError && (reason.status === 401 || reason.status === 403)
          ? "انتهت الجلسة. سجلي الدخول مجددًا لعرض طلباتك."
          : reason instanceof Error ? reason.message : "تعذر تحميل الحساب والطلبات.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const current = dialog.current;
    if (!current) return;
    if (editOpen && !current.open) current.showModal();
    if (!editOpen && current.open) current.close();
  }, [editOpen]);

  const pendingCount = requests.filter((item) => item.value.status !== "closed").length;
  const recruitmentCount = requests.filter((item) => item.kind === "recruitment").length;
  const rentalCount = requests.filter((item) => item.kind === "rental").length;
  const latestPending = requests.find((item) => item.value.status !== "closed");
  const visibleRequests = useMemo(() => requests.filter((item) => {
    if (filter === "open" && item.value.status === "closed") return false;
    if (filter === "closed" && item.value.status !== "closed") return false;
    const searchable = [item.value.id, item.value.service_name, item.kind === "rental" ? item.value.requested_worker_name || "" : item.value.nationality_preference].join(" ").toLocaleLowerCase();
    return searchable.includes(search.trim().toLocaleLowerCase());
  }), [filter, requests, search]);

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await platformApi.updateCustomerProfile({ full_name: editName.trim(), phone: editPhone.trim() });
      setProfile(updated);
      setEditOpen(false);
      setNotice("حُفظت بيانات الحساب.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر حفظ بيانات الحساب.");
    } finally {
      setSaving(false);
    }
  };

  return <main className="page-container page-content customer-account-v2">
    <header className="customer-dashboard-hero">
      <div>
        <span className="eyebrow">مساحة العميل</span>
        <h1>أهلًا، {profile.full_name.split(" ")[0] || "بك"}</h1>
        <p>طلباتك وتحديثاتها المنشورة من الشركة في مكان واحد.</p>
        <div className="customer-dashboard-hero-note"><Icon name="shield" size={16}/><span>حالة الطلب منفصلة عن العقد والدفع والتسليم.</span></div>
      </div>
      <div className="button-row">
        <Link href="/services" className="button button-primary">اختيار خدمة <Icon name="arrow"/></Link>
        <button type="button" className="button button-outline" onClick={() => { setEditName(profile.full_name); setEditPhone(profile.phone); setEditOpen(true); }}>تعديل الحساب</button>
      </div>
    </header>

    <section className="customer-dashboard-stats" aria-label="ملخص الحساب">
      <article className="customer-dashboard-stat customer-stat-total"><span>كل الطلبات</span><strong>{requests.length.toLocaleString("ar-SA-u-nu-latn")}</strong><small>طلبات محفوظة في حسابك</small></article>
      <article className="customer-dashboard-stat"><span>قيد المتابعة</span><strong>{pendingCount.toLocaleString("ar-SA-u-nu-latn")}</strong><small>تنتظر المراجعة أو تحديث الشركة</small></article>
      <article className="customer-dashboard-stat"><span>طلبات الاستقدام</span><strong>{recruitmentCount.toLocaleString("ar-SA-u-nu-latn")}</strong><small>طلبات محفوظة للمراجعة</small></article>
      <article className="customer-dashboard-stat"><span>طلبات التأجير</span><strong>{rentalCount.toLocaleString("ar-SA-u-nu-latn")}</strong><small>بفتراتها وتفضيلاتها المسجلة</small></article>
    </section>

    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {notice ? <p className="admin-inline-success" role="status">{notice}</p> : null}

    <div className="customer-account-work-grid">
      <section id="requests" className="customer-history-section">
        <header className="customer-history-heading"><div><span className="eyebrow">سجل الخدمة</span><h2>طلباتك</h2><p>افتحي الطلب للاطلاع على تفاصيله وآخر تحديث منشور.</p></div><Link href="/workers" className="customer-help-link"><Icon name="users" size={18}/><span>استعراض العاملات</span><Icon name="arrow" size={14}/></Link></header>
        <div className="customer-order-toolbar">
          <div className="customer-order-filters" role="group" aria-label="تصفية الطلبات">
            {[{ id: "all" as const, label: "الكل", count: requests.length }, { id: "open" as const, label: "قيد المتابعة", count: pendingCount }, { id: "closed" as const, label: "مغلقة", count: requests.length - pendingCount }].map((item) => <button type="button" key={item.id} aria-pressed={filter === item.id} className={filter === item.id ? "customer-filter-active" : ""} onClick={() => setFilter(item.id)}>{item.label}<span>{item.count.toLocaleString("ar-SA-u-nu-latn")}</span></button>)}
          </div>
          <label className="customer-order-search"><Icon name="search" size={17}/><span className="sr-only">بحث في الطلبات</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="رقم الطلب أو الخدمة"/></label>
        </div>
        {loading ? <div className="live-home-loading" role="status">جارٍ تحميل طلباتك…</div> : visibleRequests.length ? <div className="customer-history-list">{visibleRequests.map((item) => {
          const rental = item.kind === "rental";
          const detail = rental ? `${formatDate(item.value.starts_at)} — ${formatDate(item.value.ends_at)}` : item.value.nationality_preference || "لم تحدد جنسية مفضلة";
          const latestUpdate = item.value.updates.at(-1);
          return <article className="customer-history-card" key={`${item.kind}-${item.value.id}`}>
            <div className="history-card-main"><span className={`history-status-mark ${item.value.status === "closed" ? "history-status-closed" : "history-status-upcoming"}`}><Icon name={rental ? "calendar" : "file"} size={19}/></span><div className="history-card-title"><div><span className="history-order-id">{item.value.id}</span><span className="eyebrow">{rental ? "تأجير" : "استقدام"}</span></div><h3>{item.value.service_name}</h3><p>{rental ? item.value.requested_worker_name ? `تفضيل الملف: ${item.value.requested_worker_name}` : "لم تحددي ملفًا مفضلًا" : `الجنسية المفضلة: ${detail}`}</p></div><Link href={requestHref(item)} className="history-open-link">فتح الطلب <Icon name="arrow" size={15}/></Link></div>
            <div className="history-card-details"><span><small>حالة الطلب</small><strong>{requestStatus(item.value.status)}</strong></span><span><small>{rental ? "الفترة المطلوبة" : "الجنسية المفضلة"}</small><strong>{detail}</strong></span><span><small>آخر تحديث من الشركة</small><strong>{latestUpdate?.message || "لا يوجد تحديث منشور بعد"}</strong></span><span><small>تاريخ الإرسال</small><strong>{formatDate(item.value.created_at)}</strong></span></div>
            {rental && item.value.payment_method_preference ? <p className="customer-journey-boundary">تفضيل السداد: {item.value.payment_method_preference === "cash_at_office" ? "نقدًا في المكتب" : "إلكتروني"}. هذا تفضيل محفوظ وليس إثبات دفع.</p> : null}
            <div className="history-card-footer"><span className="history-value"><small>الخطوة التالية</small><strong>{item.value.status === "closed" ? "انتهى سجل الطلب" : "انتظار مراجعة الشركة أو تحديثها"}</strong></span><div className="history-card-actions"><Link href={requestHref(item)} className="button button-outline">التفاصيل والمتابعة <Icon name="arrow" size={15}/></Link></div></div>
          </article>;
        })}</div> : <div className="customer-history-empty"><span><Icon name="file" size={22}/></span><strong>{search ? "لا توجد طلبات مطابقة" : "لا توجد طلبات في هذا القسم"}</strong><p>{search ? "غيّري كلمات البحث أو أعيدي ضبط المرشحات." : "ابدئي من الخدمات المنشورة لإرسال طلب للمراجعة."}</p>{!search && filter !== "closed" ? <Link href="/services" className="button button-primary">استعراض الخدمات <Icon name="arrow"/></Link> : null}</div>}
      </section>

      <aside className="customer-account-aside-v2">
        <section className={styles.identityCard} aria-label="الحساب الحالي">
          <span className={styles.avatar} aria-hidden="true">{profile.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("") || "ع"}</span>
          <div><span className="eyebrow">حساب العميل</span><strong>{profile.full_name}</strong><small>{profile.email}</small></div>
        </section>
        <nav className={styles.navigation} aria-label="تنقل حساب العميل">
          <span className={styles.navigationLabel}>مساحة العميل</span>
          <Link href="/account" aria-current="page" className={styles.navigationItem}><Icon name="grid" size={17}/><span>نظرة عامة</span></Link>
          <a href="#requests" className={styles.navigationItem}><Icon name="file" size={17}/><span>طلباتي</span><b>{requests.length.toLocaleString("ar-SA-u-nu-latn")}</b></a>
          <Link href="/workers" className={styles.navigationItem}><Icon name="users" size={17}/><span>العاملات</span></Link>
          <Link href="/services" className={styles.navigationItem}><Icon name="services" size={17}/><span>الخدمات</span></Link>
          <button type="button" className={styles.navigationItem} onClick={() => { setEditName(profile.full_name); setEditPhone(profile.phone); setEditOpen(true); }}><Icon name="user" size={17}/><span>بيانات الحساب</span></button>
        </nav>
        <section className="account-next-step-card"><div className="account-next-step-icon"><Icon name="calendar" size={21}/></div><span className="eyebrow">خطوتك التالية</span><h2>{latestPending ? "طلبك لدى الفريق" : "اختاري خدمة مناسبة"}</h2><p>{latestPending ? "راجعي حالة الطلب وآخر ما نشرته الشركة في سجل المتابعة." : "استعرضي الخدمات المنشورة ثم أرسلي طلبًا لمراجعته."}</p><Link href={latestPending ? requestHref(latestPending) : "/services"} className="button button-primary button-wide">{latestPending ? "متابعة آخر طلب" : "استعراض الخدمات"} <Icon name="arrow"/></Link></section>
        <section className="account-help-card"><div className="account-help-icon"><Icon name="user" size={19}/></div><div><span className="eyebrow">بيانات الحساب</span><h3>{profile.full_name}</h3><p>{profile.email}{profile.phone ? ` · ${profile.phone}` : ""}</p><button type="button" className="text-button" onClick={() => { setEditName(profile.full_name); setEditPhone(profile.phone); setEditOpen(true); }}>تعديل بياناتي</button></div></section>
        <section className="account-truth-card"><Icon name="shield" size={18}/><div><strong>حالات واضحة</strong><p>إرسال الطلب لا ينشئ عقدًا أو دفعة أو تخصيصًا مؤكدًا.</p></div></section>
        <button type="button" className={`${styles.navigationItem} ${styles.logout}`} onClick={onLogout}><Icon name="logout" size={16}/><span>تسجيل الخروج</span></button>
      </aside>
    </div>

    <dialog ref={dialog} className="dashboard-form-dialog" aria-labelledby="customer-profile-title" onCancel={(event) => { event.preventDefault(); setEditOpen(false); }} onClick={(event) => { if (event.target === dialog.current) setEditOpen(false); }}>
      <div className="dashboard-dialog-card"><header className="dashboard-dialog-header"><div><span className="eyebrow">حساب العميل</span><h2 id="customer-profile-title">تعديل البيانات</h2><p>تُحفظ بيانات التواصل في ملف حسابك.</p></div><button type="button" className="dashboard-dialog-close" aria-label="إغلاق" onClick={() => setEditOpen(false)}>×</button></header>
        <form className="platform-form admin-modal-form" onSubmit={(event) => void saveProfile(event)}><label className="field"><span>الاسم الكامل</span><input value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={150} required/></label><label className="field"><span>رقم الجوال</span><input type="tel" value={editPhone} onChange={(event) => setEditPhone(event.target.value)} maxLength={32} required/></label>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={saving}>{saving ? "جارٍ الحفظ…" : "حفظ البيانات"}</button><button type="button" className="button button-outline" disabled={saving} onClick={() => setEditOpen(false)}>إلغاء</button></div></form>
      </div>
    </dialog>
  </main>;
}
