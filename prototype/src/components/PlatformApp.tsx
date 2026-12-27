"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DashboardShell, DEFAULT_DASHBOARD_BRANDING, useDashboardBranding } from "@/components/DashboardShell";
import type { DashboardBranding } from "@/components/DashboardShell";
import {
  backendEnabled,
  PlatformApiError,
  platformApi,
} from "@/lib/platform-api";
import type {
  CustomerProfile,
  ManagedService,
  PermissionChoice,
  PlatformUser,
  PublicService,
  PublicWorker,
  RecruitmentRequest,
  RentalRequest,
  StaffAccount,
  StaffCustomer,
  WorkerManagementProfile,
} from "@/lib/platform-api";

type Account = CustomerProfile | PlatformUser;
type AnyRequest = RecruitmentRequest | RentalRequest;

function isStaff(account: Account): account is PlatformUser {
  return "role" in account && account.role !== "customer";
}

function statusLabel(status: string) {
  return status === "submitted" ? "وصل للمراجعة" : status === "under_review" ? "قيد المراجعة" : "مغلق";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function errorMessage(error: unknown) {
  if (error instanceof PlatformApiError) {
    if (error.status === 401 || error.status === 403) return "تحتاجين إلى تسجيل الدخول بحساب مخول لإكمال هذه الخطوة.";
    if (error.status === 409) return "تعارض الطلب مع حالة محفوظة. حدّثي البيانات قبل إعادة المحاولة.";
    return error.message;
  }
  return "تعذر الوصول إلى الخادم. تأكدي من تشغيل الواجهة وواجهة Python API.";
}

function Panel({ title, children, hidden = false }: { title: string; children: React.ReactNode; hidden?: boolean }) {
  return <section className="platform-panel" hidden={hidden}><h2>{title}</h2>{children}</section>;
}

function PageHeading({ title, text }: { title: string; text: string }) {
  return <header className="platform-heading"><span>منصة إدارة الاستقدام</span><h1>{title}</h1><p>{text}</p></header>;
}

function TopBar({ account, onLogout }: { account: Account | null; onLogout?: () => void }) {
  const staffAccount = account && isStaff(account) ? account : null;
  const workspace = staffAccount ? staffAccount.role === "owner" ? "/manager" : "/workspace" : "/account";
  return <header className="platform-topbar page-container"><Link className="platform-brand" href="/">AN <span>خدمات الاستقدام والتأجير</span></Link><nav aria-label="روابط الموقع"><Link href="/services">الخدمات</Link><Link href="/workers">العاملات</Link>{account ? <Link href={workspace}>{staffAccount ? staffAccount.role === "owner" ? "لوحة المدير" : "مساحة الموظفين" : "حسابي"}</Link> : <Link href="/login">تسجيل الدخول</Link>}</nav>{account && onLogout ? <button className="button button-outline button-compact" onClick={onLogout}>تسجيل الخروج</button> : null}</header>;
}

function Login({ onSignedIn }: { onSignedIn: (user: PlatformUser) => void }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <main className="page-container page-content platform-auth"><PageHeading title="تسجيل الدخول" text="استخدمي بريدك وكلمة المرور للدخول إلى حساب العميل أو مساحة الشركة."/><form className="login-card platform-auth-card" onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(""); try { const result = await platformApi.login({ email, password }); onSignedIn(result.user); router.push(result.user.role === "customer" ? "/account" : result.user.role === "owner" ? "/manager" : "/workspace"); } catch (reason) { setError(reasonMessage(reason)); } finally { setBusy(false); } }}><label className="field"><span>البريد الإلكتروني</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required/></label><label className="field"><span>كلمة المرور</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required/></label>{error ? <p className="form-error" role="alert">{error}</p> : null}<button className="button button-primary button-wide" disabled={busy}>{busy ? "جارٍ التحقق…" : "تسجيل الدخول"}</button><p className="platform-muted">استعادة كلمة المرور والبريد التحققي غير مفعّلين حتى اعتماد مزود الإرسال.</p><Link href="/register" className="text-link">إنشاء حساب عميل</Link></form></main>;
}

function reasonMessage(error: unknown) {
  if (error instanceof PlatformApiError && error.status === 400) return "تحققي من البريد وكلمة المرور ثم حاولي مجددًا.";
  return errorMessage(error);
}

function Register({ onRegistered }: { onRegistered: (profile: CustomerProfile) => void }) {
  const router = useRouter();
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return <main className="page-container page-content platform-auth"><PageHeading title="إنشاء حساب العميل" text="بيانات الحساب تحفظ في قاعدة البيانات وترتبط بطلباتك."/><form className="login-card platform-auth-card" onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(""); try { const profile = await platformApi.registerCustomer(form); onRegistered(profile); router.push("/account"); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } }}><label className="field"><span>الاسم الكامل</span><input autoComplete="name" maxLength={150} value={form.full_name} onChange={(event) => set("full_name", event.target.value)} required/></label><label className="field"><span>رقم الجوال</span><input type="tel" autoComplete="tel" maxLength={32} dir="ltr" value={form.phone} onChange={(event) => set("phone", event.target.value)} required/></label><label className="field"><span>البريد الإلكتروني</span><input type="email" autoComplete="email" maxLength={254} dir="ltr" value={form.email} onChange={(event) => set("email", event.target.value)} required/></label><label className="field"><span>كلمة المرور</span><input type="password" autoComplete="new-password" minLength={8} maxLength={128} value={form.password} onChange={(event) => set("password", event.target.value)} required/></label>{error ? <p className="form-error" role="alert">{error}</p> : null}<button className="button button-primary button-wide" disabled={busy}>{busy ? "جارٍ إنشاء الحساب…" : "إنشاء الحساب"}</button><p className="platform-muted">إنشاء الحساب لا يرسل إشعارًا إلكترونيًا حتى يعتمد مزود الإرسال.</p><Link href="/login" className="text-link">لديك حساب؟ سجلي الدخول</Link></form></main>;
}

function ServicesPage() {
  const [services, setServices] = useState<PublicService[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { platformApi.services().then((page) => setServices(page.results)).catch((reason) => setError(errorMessage(reason))); }, []);
  return <main className="page-container page-content"><PageHeading title="الخدمات المنشورة" text="الخدمات والأسعار والمدد تظهر فقط بعد اعتمادها من الشركة."/>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="platform-card-grid">{services.map((service) => <article className="platform-service-card" key={service.id}>{service.image_url ? <img src={service.image_url} alt=""/> : <div className="platform-service-placeholder">{service.kind === "recruitment" ? "استقدام" : "تأجير"}</div>}<span>{service.kind === "recruitment" ? "استقدام" : "تأجير"}</span><h2>{service.name}</h2><p>{service.summary || service.description}</p><Link className="button button-primary" href={`/book?service=${encodeURIComponent(service.id)}`}>بدء الطلب</Link></article>)}</div>{!services.length && !error ? <p className="platform-muted">لا توجد خدمات منشورة حاليًا.</p> : null}</main>;
}

function WorkersPage() {
  const [services, setServices] = useState<PublicService[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [workers, setWorkers] = useState<PublicWorker[]>([]);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  useEffect(() => { platformApi.services().then((page) => setServices(page.results)).catch((reason) => setError(errorMessage(reason))); }, []);
  const search = async (event: React.FormEvent) => { event.preventDefault(); setError(""); setSearched(true); try { const page = await platformApi.workers({ service_id: serviceId, starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString() }); setWorkers(page.results); } catch (reason) { setError(errorMessage(reason)); setWorkers([]); } };
  return <main className="page-container page-content"><PageHeading title="ملفات العاملات" text="اختاري خدمة وفترة لعرض الملفات المرتبطة بها؛ نتيجة التوفر استشارية وتتطلب مراجعة تشغيلية."/><form className="platform-filter" onSubmit={search}><label className="field"><span>الخدمة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)} required><option value="">اختاري خدمة تأجير</option>{services.filter((item) => item.kind === "rental").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field"><span>من</span><input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required/></label><label className="field"><span>إلى</span><input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required/></label><button className="button button-primary">عرض النتائج</button></form>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="platform-card-grid">{workers.map((worker) => <article className="platform-worker-card" key={worker.id}>{worker.portrait_url ? <img src={worker.portrait_url} alt=""/> : null}<h2>{worker.public_name}</h2><p>{worker.nationality} · خبرة {worker.experience_years} سنوات</p><p>{worker.skills.join(" · ")}</p><span className="platform-review-badge">تحتاج مراجعة تشغيلية</span><small>اختيار الملف تفضيل مبدئي ولا يؤكد التوفر أو الحجز.</small></article>)}</div>{searched && !workers.length && !error ? <p className="platform-muted">لا توجد ملفات منشورة مرتبطة بهذه الخدمة والفترة.</p> : null}</main>;
}

function BookingPage() {
  const [services, setServices] = useState<PublicService[]>([]);
  const [workers, setWorkers] = useState<PublicWorker[]>([]);
  const [workerId, setWorkerId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [nationality, setNationality] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    platformApi.services().then((page) => {
      setServices(page.results);
      const requested = new URLSearchParams(window.location.search).get("service");
      if (requested && page.results.some((item) => item.id === requested)) setServiceId(requested);
    }).catch((reason) => setError(errorMessage(reason)));
  }, []);
  const service = services.find((item) => item.id === serviceId);
  const rentalInterval = useMemo(() => startsAt && endsAt ? { starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString() } : null, [startsAt, endsAt]);
  const loadWorkers = async () => {
    if (!serviceId || !rentalInterval) return;
    setError("");
    try { setWorkers((await platformApi.workers({ service_id: serviceId, ...rentalInterval })).results); }
    catch (reason) { setError(errorMessage(reason)); setWorkers([]); }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(""); setMessage(""); setBusy(true);
    try {
      if (!service) throw new Error("اختاري خدمة منشورة.");
      const account = await platformApi.currentAccount();
      if (isStaff(account) || !account) throw new PlatformApiError(403, null, "سجلي الدخول بحساب عميل أولًا.");
      if (service.kind === "recruitment") {
        const result = await platformApi.createRecruitmentRequest({ service_id: service.id, nationality_preference: nationality, customer_note: note });
        setMessage(`وصل طلب الاستقدام ${result.id} إلى الشركة للمراجعة. لم ينشأ عقد أو دفع أو موعد مؤكد.`);
      } else {
        if (!rentalInterval) throw new Error("حددي بداية الفترة ونهايتها.");
        const result = await platformApi.createRentalRequest({ service_id: service.id, ...rentalInterval, requested_worker_id: workerId || undefined, customer_note: note });
        setMessage(`وصل طلب التأجير ${result.id} إلى الشركة للمراجعة. اختيار العاملة تفضيل فقط، وليس تخصيصًا أو تأكيدًا للتوفر.`);
      }
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  };
  return <main className="page-container page-content"><PageHeading title="إرسال طلب خدمة" text="يرسل هذا النموذج طلبًا للمراجعة. لا يؤكد حجزًا أو عقدًا أو دفعًا."/><form className="platform-form" onSubmit={submit}><label className="field"><span>الخدمة</span><select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setWorkerId(""); setWorkers([]); }} required><option value="">اختاري خدمة</option>{services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{service?.kind === "recruitment" ? <><label className="field"><span>الجنسية المفضلة، اختياري</span><input maxLength={80} value={nationality} onChange={(event) => setNationality(event.target.value)}/></label><label className="field"><span>تفاصيل الاحتياج</span><textarea maxLength={1200} value={note} onChange={(event) => setNote(event.target.value)}/></label></> : service?.kind === "rental" ? <><div className="platform-form-grid"><label className="field"><span>بداية الفترة المطلوبة</span><input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required/></label><label className="field"><span>نهاية الفترة المطلوبة</span><input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required/></label></div><button type="button" className="button button-outline" onClick={loadWorkers} disabled={!rentalInterval}>عرض ملفات مرشحة للفترة</button>{workers.length ? <label className="field"><span>ملف مفضل، اختياري</span><select value={workerId} onChange={(event) => setWorkerId(event.target.value)}><option value="">لا يوجد تفضيل</option>{workers.map((worker) => <option value={worker.id} key={worker.id}>{worker.public_name} · {worker.nationality} · مراجعة مطلوبة</option>)}</select><small>القائمة لا تعني توفرًا مؤكدًا. التحقق التشغيلي والتعارضات لم تُربط بعد.</small></label> : null}<label className="field"><span>ملاحظات الطلب</span><textarea maxLength={1200} value={note} onChange={(event) => setNote(event.target.value)}/></label></> : null}{error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <div className="platform-success" role="status"><p>{message}</p><Link className="button button-primary" href="/account">متابعة طلباتي</Link></div> : <><button className="button button-primary" disabled={busy || !service}>{busy ? "جارٍ الإرسال…" : "إرسال للمراجعة"}</button><p className="platform-muted">يلزم تسجيل الدخول بحساب عميل. لا توجد معالجة دفع في هذه المرحلة.</p></>}</form></main>;
}

function RequestCard({ item, kind }: { item: AnyRequest; kind: "استقدام" | "تأجير" }) {
  const rental = "starts_at" in item;
  return <article className="platform-request-card"><div className="platform-request-header"><div><span>{kind}</span><h3>{item.service_name}</h3></div><strong>{statusLabel(item.status)}</strong></div><small>{formatDate(item.created_at)} · رقم الطلب {item.id}</small>{rental ? <p>الفترة المطلوبة: {formatDate(item.starts_at)} — {formatDate(item.ends_at)}</p> : item.nationality_preference ? <p>الجنسية المفضلة: {item.nationality_preference}</p> : null}{rental && item.requested_worker_name ? <p>تفضيل الملف: {item.requested_worker_name}</p> : null}{item.customer_note ? <p>{item.customer_note}</p> : null}<ol className="platform-updates">{item.updates.map((update) => <li key={update.id}><strong>{update.status_after ? statusLabel(update.status_after) : "تحديث"}</strong><span>{update.message}</span><time>{formatDate(update.created_at)}</time></li>)}</ol>{!item.updates.length ? <p className="platform-muted">لا توجد تحديثات منشورة من الشركة حتى الآن.</p> : null}</article>;
}

function CustomerAccount({ onLogout }: { onLogout: () => void }) {
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [recruitment, setRecruitment] = useState<RecruitmentRequest[]>([]);
  const [rentals, setRentals] = useState<RentalRequest[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  useEffect(() => { Promise.all([platformApi.currentAccount(), platformApi.recruitmentRequests(), platformApi.rentalRequests()]).then(([account, recruitmentItems, rentalItems]) => { if (isStaff(account)) throw new Error("هذه مساحة العميل فقط."); setProfile(account); setRecruitment(recruitmentItems); setRentals(rentalItems); }).catch((reason) => setError(errorMessage(reason))); }, []);
  if (error) return <main className="page-container page-content"><PageHeading title="حساب العميل" text="تسجيل الدخول مطلوب لعرض طلباتك."/><p className="form-error">{error}</p><Link className="button button-primary" href="/login">تسجيل الدخول</Link></main>;
  if (!profile) return <main className="page-container page-content">جارٍ تحميل الحساب…</main>;
  return <main className="page-container page-content"><PageHeading title={`مرحبًا ${profile.full_name}`} text="طلباتك وتحديثاتها المحفوظة لدى الشركة."/><div className="platform-account-grid"><Panel title="بيانات الحساب"><p>{profile.email}</p><form className="platform-profile-form" onSubmit={async (event) => { event.preventDefault(); try { const updated = await platformApi.updateCustomerProfile({ full_name: profile.full_name, phone: profile.phone }); setProfile(updated); setSaved("حُفظت بيانات الحساب."); } catch (reason) { setError(errorMessage(reason)); } }}><label className="field"><span>الاسم</span><input value={profile.full_name} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })}/></label><label className="field"><span>الجوال</span><input value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })}/></label><button className="button button-outline">حفظ البيانات</button>{saved ? <small>{saved}</small> : null}</form><button className="button button-outline" onClick={onLogout}>تسجيل الخروج</button></Panel><Panel title="طلبات الاستقدام">{recruitment.length ? recruitment.map((item) => <RequestCard item={item} kind="استقدام" key={item.id}/>) : <p className="platform-muted">لا توجد طلبات استقدام.</p>}</Panel><Panel title="طلبات التأجير">{rentals.length ? rentals.map((item) => <RequestCard item={item} kind="تأجير" key={item.id}/>) : <p className="platform-muted">لا توجد طلبات تأجير.</p>}</Panel></div></main>;
}

function useWorkspaceAccount() {
  const [account, setAccount] = useState<PlatformUser | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { platformApi.currentAccount().then((value) => { if (!isStaff(value)) throw new Error("حساب موظف أو مالك مطلوب."); setAccount(value); }).catch((reason) => setError(errorMessage(reason))); }, []);
  return { account, error };
}

function WorkspaceHome({ account, base }: { account: PlatformUser; base: string }) {
  const has = (permission: string) => account.role === "owner" || account.permissions.includes(permission);
  const links = [
    has("recruitment.view_recruitmentrequest") ? [`${base}/recruitment`, "طلبات الاستقدام"] : null,
    has("rentals.view_rentalrequest") ? [`${base}/rentals`, "طلبات التأجير"] : null,
    has("catalog.view_serviceoffering") ? [`${base}/services`, "الخدمات"] : null,
    has("workforce.view_workerprofile") ? [`${base}/workforce`, "ملفات العاملات"] : null,
    account.role === "owner" ? [`${base}/team`, "حسابات الموظفين والصلاحيات"] : null,
    account.role === "owner" ? [`${base}/branding`, "هوية لوحة التحكم"] : null,
  ].filter((item): item is [string, string] => Boolean(item));
  return <main className="page-container page-content dashboard-home"><PageHeading title={account.role === "owner" ? `مرحبًا ${account.fullName}` : `مساحة العمل · ${account.fullName}`} text={account.role === "owner" ? "إدارة الشركة وحسابات الموظفين وإعدادات الهوية من مساحة المالك فقط." : "الوحدات أدناه متاحة وفق الصلاحيات التي منحها مدير الشركة."}/><div className="dashboard-home-summary"><strong>{links.length}</strong><span>أقسام متاحة لحسابك</span><span className="dashboard-home-role">{account.role === "owner" ? "صلاحية مدير الشركة" : "حساب موظف"}</span></div><div className="platform-card-grid">{links.map(([href, title]) => <Link className="platform-workspace-card" href={href} key={href}><h2>{title}</h2><span>فتح مساحة العمل ←</span></Link>)}</div>{!links.length ? <p className="platform-muted">لا توجد صلاحيات تشغيلية ممنوحة لهذا الحساب. تواصل مع مدير الشركة.</p> : null}<p className="platform-muted">العقود والدفع والتسليم والعودة الفعلية لم تُفعّل بعد في الـAPI الحالي.</p></main>;
}

function ServiceManagementPage({ account }: { account: PlatformUser }) {
  const [services, setServices] = useState<ManagedService[]>([]);
  const [editing, setEditing] = useState("");
  const [form, setForm] = useState({ slug: "", name: "", summary: "", description: "", kind: "rental" as "rental" | "recruitment", image_url: "", display_order: 0, is_published: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canAdd = account.role === "owner" || account.permissions.includes("catalog.add_serviceoffering");
  const canChange = account.role === "owner" || account.permissions.includes("catalog.change_serviceoffering");
  const refresh = async () => setServices(await platformApi.staffServices());
  useEffect(() => { let active = true; platformApi.staffServices().then((items) => { if (active) setServices(items); }).catch((reason) => { if (active) setError(errorMessage(reason)); }); return () => { active = false; }; }, []);
  const edit = (item: ManagedService) => { setEditing(item.id); setForm({ slug: item.slug, name: item.name, summary: item.summary, description: item.description, kind: item.kind, image_url: item.image_url, display_order: item.display_order, is_published: item.is_published }); };
  return <main className="page-container page-content"><PageHeading title="إدارة الخدمات" text="أضيفي الخدمات وعدلي وصفها وانشريها. لا تُخزن الأسعار أو مدد ملزمة قبل اعتمادها."/><div className="platform-workspace-columns">{canAdd || canChange ? <Panel title={editing ? "تعديل خدمة" : canAdd ? "إضافة خدمة" : "تعديل خدمة"}><form className="platform-form" onSubmit={async (event) => { event.preventDefault(); if (editing ? !canChange : !canAdd) return; setBusy(true); setError(""); try { if (editing) await platformApi.updateStaffService(editing, form); else await platformApi.createStaffService(form); setEditing(""); setForm({ slug: "", name: "", summary: "", description: "", kind: "rental", image_url: "", display_order: 0, is_published: false }); await refresh(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } }}><label className="field"><span>معرّف الخدمة</span><input pattern="[a-z0-9-]+" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} required/></label><label className="field"><span>الاسم</span><input value={form.name} maxLength={160} onChange={(event) => setForm({ ...form, name: event.target.value })} required/></label><label className="field"><span>المسار</span><select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as typeof form.kind })}><option value="recruitment">استقدام</option><option value="rental">تأجير</option></select></label><label className="field"><span>وصف مختصر</span><input value={form.summary} maxLength={400} onChange={(event) => setForm({ ...form, summary: event.target.value })}/></label><label className="field"><span>التفاصيل</span><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></label><label className="field"><span>رابط الصورة، اختياري</span><input type="url" value={form.image_url} onChange={(event) => setForm({ ...form, image_url: event.target.value })}/></label><label className="platform-check"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm({ ...form, is_published: event.target.checked })}/> نشر الخدمة</label><div className="button-row"><button className="button button-primary" disabled={busy || (editing ? !canChange : !canAdd)}>{editing ? "حفظ التعديلات" : "إضافة الخدمة"}</button>{editing ? <button type="button" className="button button-outline" onClick={() => setEditing("")}>إلغاء</button> : null}</div></form></Panel> : null}<Panel title="الخدمات الحالية">{services.map((item) => <article className="platform-staff-card" key={item.id}><div><h3>{item.name}</h3><p>{item.slug} · {item.kind === "rental" ? "تأجير" : "استقدام"} · {item.is_published ? "منشورة" : "مسودة"}</p></div>{canChange ? <div className="button-row"><button className="button button-outline button-compact" onClick={() => edit(item)}>تعديل</button><button className="button button-outline button-compact" onClick={async () => { try { await platformApi.updateStaffService(item.id, { is_published: !item.is_published }); await refresh(); } catch (reason) { setError(errorMessage(reason)); } }}>{item.is_published ? "إلغاء النشر" : "نشر"}</button></div> : null}</article>)}{!canAdd && !canChange ? <p className="platform-muted">صلاحيتك تسمح بعرض الخدمات فقط.</p> : null}</Panel></div>{error ? <p className="form-error" role="alert">{error}</p> : null}<p className="platform-muted">إلغاء النشر لا يحذف الطلبات التاريخية المرتبطة بالخدمة.</p></main>;
}

function WorkforceManagementPage({ account }: { account: PlatformUser }) {
  const [workers, setWorkers] = useState<WorkerManagementProfile[]>([]);
  const [services, setServices] = useState<ManagedService[]>([]);
  const [editing, setEditing] = useState("");
  const [form, setForm] = useState({ public_reference: "", public_name: "", nationality: "", languages: "", experience_years: 0, biography: "", portrait_url: "", services: [] as string[], skill_names: "", is_published: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canAdd = account.role === "owner" || account.permissions.includes("workforce.add_workerprofile");
  const canChange = account.role === "owner" || account.permissions.includes("workforce.change_workerprofile");
  const refresh = async () => { const [workerItems, serviceItems] = await Promise.all([platformApi.staffWorkers(), platformApi.staffServices()]); setWorkers(workerItems); setServices(serviceItems); };
  useEffect(() => { let active = true; Promise.all([platformApi.staffWorkers(), platformApi.staffServices()]).then(([workerItems, serviceItems]) => { if (active) { setWorkers(workerItems); setServices(serviceItems); } }).catch((reason) => { if (active) setError(errorMessage(reason)); }); return () => { active = false; }; }, []);
  const edit = (worker: WorkerManagementProfile) => { setEditing(worker.id); setForm({ public_reference: worker.public_reference, public_name: worker.public_name, nationality: worker.nationality, languages: worker.languages.join(", "), experience_years: worker.experience_years, biography: worker.biography, portrait_url: worker.portrait_url, services: worker.services, skill_names: worker.skill_names.join(", "), is_published: worker.is_published }); };
  const payload = () => ({ ...form, languages: form.languages.split(",").map((value) => value.trim()).filter(Boolean), skill_names: form.skill_names.split(",").map((value) => value.trim()).filter(Boolean) });
  return <main className="page-container page-content"><PageHeading title="إدارة ملفات العاملات" text="عدلي الملفات العامة والخدمات والمهارات. هذه البيانات لا تثبت الجاهزية أو التخصيص أو التوفر التشغيلي."/><div className="platform-workspace-columns"><Panel hidden={!canAdd && !canChange} title={editing ? "تعديل ملف" : canAdd ? "إضافة ملف" : "اختاري ملفًا للتعديل"}><form className="platform-form" onSubmit={async (event) => { event.preventDefault(); if (editing ? !canChange : !canAdd) return; setBusy(true); setError(""); try { if (editing) await platformApi.updateStaffWorker(editing, payload()); else await platformApi.createStaffWorker(payload()); setEditing(""); setForm({ public_reference: "", public_name: "", nationality: "", languages: "", experience_years: 0, biography: "", portrait_url: "", services: [], skill_names: "", is_published: false }); await refresh(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } }}><label className="field"><span>مرجع داخلي عام</span><input value={form.public_reference} onChange={(event) => setForm({ ...form, public_reference: event.target.value })} required/></label><label className="field"><span>الاسم المعروض</span><input value={form.public_name} onChange={(event) => setForm({ ...form, public_name: event.target.value })} required/></label><label className="field"><span>الجنسية</span><input value={form.nationality} onChange={(event) => setForm({ ...form, nationality: event.target.value })} required/></label><label className="field"><span>اللغات، افصلي بينها بفاصلة</span><input value={form.languages} onChange={(event) => setForm({ ...form, languages: event.target.value })}/></label><label className="field"><span>سنوات الخبرة</span><input type="number" min="0" max="60" value={form.experience_years} onChange={(event) => setForm({ ...form, experience_years: Number(event.target.value) })}/></label><label className="field"><span>المهارات، افصلي بينها بفاصلة</span><input value={form.skill_names} onChange={(event) => setForm({ ...form, skill_names: event.target.value })}/></label><label className="field"><span>نبذة</span><textarea maxLength={800} value={form.biography} onChange={(event) => setForm({ ...form, biography: event.target.value })}/></label><label className="field"><span>رابط صورة عامة، اختياري</span><input type="url" value={form.portrait_url} onChange={(event) => setForm({ ...form, portrait_url: event.target.value })}/></label><fieldset className="platform-permission-list"><legend>الخدمات</legend>{services.map((service) => <label key={service.id}><input type="checkbox" checked={form.services.includes(service.id)} onChange={(event) => setForm({ ...form, services: event.target.checked ? [...form.services, service.id] : form.services.filter((id) => id !== service.id) })}/>{service.name}</label>)}</fieldset><label className="platform-check"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm({ ...form, is_published: event.target.checked })}/> نشر الملف العام</label><div className="button-row"><button className="button button-primary" disabled={busy || (editing ? !canChange : !canAdd)}>{editing ? "حفظ التعديلات" : "إضافة الملف"}</button>{editing ? <button type="button" className="button button-outline" onClick={() => setEditing("")}>إلغاء</button> : null}</div></form></Panel><Panel title="الملفات الحالية">{workers.map((worker) => <article className="platform-staff-card" key={worker.id}><div><h3>{worker.public_name}</h3><p>{worker.nationality} · {worker.is_published ? "منشور" : "غير منشور"}</p></div>{canChange ? <div className="button-row"><button className="button button-outline button-compact" onClick={() => edit(worker)}>تعديل</button><button className="button button-outline button-compact" onClick={async () => { try { await platformApi.updateStaffWorker(worker.id, { is_published: !worker.is_published }); await refresh(); } catch (reason) { setError(errorMessage(reason)); } }}>{worker.is_published ? "إلغاء النشر" : "نشر"}</button></div> : null}</article>)}</Panel></div>{error ? <p className="form-error" role="alert">{error}</p> : null}<p className="platform-muted">إلغاء النشر لا يحذف الملف التاريخي. الجاهزية الفعلية والتخصيص وإعادة العاملة غير موجودة في هذا الإصدار من API.</p></main>;
}

function StaffRequests({ kind, account }: { kind: "recruitment" | "rentals"; account: PlatformUser }) {
  const [items, setItems] = useState<AnyRequest[]>([]);
  const [services, setServices] = useState<PublicService[]>([]);
  const [customers, setCustomers] = useState<StaffCustomer[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [nationality, setNationality] = useState("");
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState<"submitted" | "under_review" | "closed">("under_review");
  const [updateMessage, setUpdateMessage] = useState("");
  const [visible, setVisible] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const addAllowed = account.role === "owner" || account.permissions.includes(`${kind}.add_${kind === "rentals" ? "rentalrequest" : "recruitmentrequest"}`);
  const changeAllowed = account.role === "owner" || account.permissions.includes(`${kind}.change_${kind === "rentals" ? "rentalrequest" : "recruitmentrequest"}`);
  const serviceKind = kind === "recruitment" ? "recruitment" : "rental";
  const refresh = async () => {
    const result = kind === "recruitment" ? await platformApi.staffRecruitmentRequests() : await platformApi.staffRentalRequests();
    setItems(result.results);
  };
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = kind === "recruitment" ? await platformApi.staffRecruitmentRequests() : await platformApi.staffRentalRequests();
        if (active) setItems(result.results);
      } catch (reason) {
        if (active) setError(errorMessage(reason));
      }
    })();
    platformApi.services().then((page) => { if (active) setServices(page.results.filter((item) => item.kind === serviceKind)); }).catch(() => undefined);
    if (addAllowed) platformApi.staffCustomers().then((result) => { if (active) setCustomers(result.results); }).catch(() => undefined);
    return () => { active = false; };
  }, [addAllowed, kind, serviceKind]);
  const create = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setError(""); try { if (kind === "recruitment") await platformApi.createStaffRecruitmentRequest(Number(customerId), { service_id: serviceId, nationality_preference: nationality, customer_note: note }); else await platformApi.createStaffRentalRequest(Number(customerId), { service_id: serviceId, starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString(), customer_note: note }); setNote(""); await refresh(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const update = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setError(""); try { if (kind === "recruitment") await platformApi.updateRecruitmentRequest(selected, { status_after: status, message: updateMessage, customer_visible: visible }); else await platformApi.updateRentalRequest(selected, { status_after: status, message: updateMessage, customer_visible: visible }); setUpdateMessage(""); await refresh(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  return <main className="page-container page-content"><PageHeading title={kind === "recruitment" ? "طلبات الاستقدام" : "طلبات التأجير"} text="تحديثات موثقة بتوقيت الخادم؛ لا يساوي إرسال الطلب عقدًا أو دفعًا أو تخصيصًا."/>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="platform-workspace-columns"><section className="platform-panel"><h2>سجل الطلبات</h2>{items.map((item) => <button className={`platform-request-select ${selected === item.id ? "active" : ""}`} key={item.id} onClick={() => { setSelected(item.id); setStatus(item.status); }}><strong>{item.service_name}</strong><span>{statusLabel(item.status)}</span><small>العميل {item.customer_id ?? "—"} · {formatDate(item.created_at)}</small></button>)}{!items.length ? <p className="platform-muted">لا توجد طلبات حاليًا.</p> : null}{selected && changeAllowed ? <form className="platform-form platform-update-form" onSubmit={update}><h3>إضافة تحديث</h3><label className="field"><span>الحالة</span><select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="submitted">وصل للمراجعة</option><option value="under_review">قيد المراجعة</option><option value="closed">مغلق</option></select></label><label className="field"><span>رسالة التحديث</span><textarea maxLength={1500} value={updateMessage} onChange={(event) => setUpdateMessage(event.target.value)} required/></label><label className="platform-check"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)}/> يراها العميل في حسابه</label><button className="button button-primary" disabled={busy}>حفظ التحديث</button></form> : null}</section>{addAllowed ? <section className="platform-panel"><h2>إنشاء طلب لعميل مسجل</h2><form className="platform-form" onSubmit={create}><label className="field"><span>العميل</span><select value={customerId} onChange={(event) => setCustomerId(event.target.value)} required><option value="">اختاري عميلًا</option>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.full_name} · {customer.email}</option>)}</select></label><label className="field"><span>الخدمة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)} required><option value="">اختاري خدمة</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>{kind === "recruitment" ? <label className="field"><span>الجنسية المفضلة، اختياري</span><input maxLength={80} value={nationality} onChange={(event) => setNationality(event.target.value)}/></label> : <div className="platform-form-grid"><label className="field"><span>من</span><input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required/></label><label className="field"><span>إلى</span><input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required/></label></div>}<label className="field"><span>ملاحظة</span><textarea maxLength={1200} value={note} onChange={(event) => setNote(event.target.value)}/></label><button className="button button-primary" disabled={busy}>إنشاء طلب للمراجعة</button></form></section> : null}</div></main>;
}

function PermissionEditor({ staff, choices, onSave, onStatus }: { staff: StaffAccount; choices: PermissionChoice[]; onSave: (permissions: string[]) => Promise<void>; onStatus: () => Promise<void> }) {
  const [permissions, setPermissions] = useState(staff.permissions);
  const [busy, setBusy] = useState(false);
  return <article className="platform-staff-card"><div><h3>{staff.full_name}</h3><p>{staff.email} · {staff.is_active ? "نشط" : "موقوف"}</p></div><details><summary>تعديل الصلاحيات</summary><div className="platform-permission-list">{choices.map((item) => <label key={item.code}><input type="checkbox" checked={permissions.includes(item.code)} onChange={(event) => setPermissions((current) => event.target.checked ? [...current, item.code] : current.filter((value) => value !== item.code))}/>{item.name} <small>{item.code}</small></label>)}</div><button className="button button-primary button-compact" disabled={busy} onClick={async () => { setBusy(true); try { await onSave(permissions); } finally { setBusy(false); } }}>حفظ الصلاحيات</button></details><button className="button button-outline button-compact" disabled={busy} onClick={async () => { setBusy(true); try { await onStatus(); } finally { setBusy(false); } }}>{staff.is_active ? "إيقاف الحساب" : "إعادة التفعيل"}</button></article>;
}

function TeamPage() {
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [choices, setChoices] = useState<PermissionChoice[]>([]);
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = async () => { const [accounts, permissionList] = await Promise.all([platformApi.staffAccounts(), platformApi.permissionChoices()]); setStaff(accounts); setChoices(permissionList); };
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [accounts, permissionList] = await Promise.all([platformApi.staffAccounts(), platformApi.permissionChoices()]);
        if (active) { setStaff(accounts); setChoices(permissionList); }
      } catch (reason) {
        if (active) setError(errorMessage(reason));
      }
    })();
    return () => { active = false; };
  }, []);
  return <main className="page-container page-content"><PageHeading title="إدارة حسابات الموظفين" text="المالك ينشئ الحساب ويمنح صلاحيات محددة من الخادم."/><div className="platform-workspace-columns"><Panel title="إضافة موظف"><form className="platform-form" onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(""); try { await platformApi.createStaffAccount({ ...form, permissions: selectedPermissions }); setForm({ full_name: "", email: "", password: "" }); setSelectedPermissions([]); await refresh(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } }}><label className="field"><span>الاسم</span><input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} required/></label><label className="field"><span>البريد</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required/></label><label className="field"><span>كلمة مرور أولية</span><input type="password" minLength={12} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required/></label><fieldset className="platform-permission-list"><legend>الصلاحيات</legend>{choices.map((item) => <label key={item.code}><input type="checkbox" checked={selectedPermissions.includes(item.code)} onChange={(event) => setSelectedPermissions((current) => event.target.checked ? [...current, item.code] : current.filter((value) => value !== item.code))}/>{item.name} <small>{item.code}</small></label>)}</fieldset><button className="button button-primary" disabled={busy}>إنشاء الحساب</button></form></Panel><Panel title="الحسابات الحالية">{staff.map((item) => <PermissionEditor key={item.id} staff={item} choices={choices} onSave={async (permissions) => { await platformApi.updateStaffPermissions(item.id, permissions); await refresh(); }} onStatus={async () => { await platformApi.updateStaffStatus(item.id, !item.is_active); await refresh(); }}/>)}</Panel></div>{error ? <p className="form-error" role="alert">{error}</p> : null}<p className="platform-muted">كلمة المرور الأولية لا تُرسل آليًا؛ يحتاج المالك إلى تسليمها للموظف بقناة آمنة. MFA واستعادة كلمة المرور ما زالا غير معتمدين.</p></main>;
}

const brandColorLabels: Record<keyof DashboardBranding["colors"], string> = {
  primary: "اللون الرئيسي والأزرار",
  primary_hover: "حالة مرور المؤشر",
  sidebar_background: "خلفية القائمة الجانبية",
  sidebar_text: "نص القائمة الجانبية",
  header_background: "خلفية الهيدر",
  page_background: "خلفية الصفحة",
  surface_background: "خلفية البطاقات",
  section_background: "خلفية الأقسام الثانوية",
  text: "النص الرئيسي",
  muted: "النص الثانوي",
  border: "الحدود والفواصل",
  accent: "لون التمييز",
};

function BrandingPage() {
  const { branding, setBranding } = useDashboardBranding();
  const [form, setForm] = useState(branding);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    platformApi.ownerBranding().then((value) => {
      if (active) { setForm(value); setBranding(value); }
    }).catch((reason) => { if (active) setError(errorMessage(reason)); });
    return () => { active = false; };
  }, [setBranding]);
  const changeColor = (key: keyof DashboardBranding["colors"], value: string) => setForm((current) => ({ ...current, colors: { ...current.colors, [key]: value.toUpperCase() } }));
  return <main className="page-container page-content dashboard-branding-page"><PageHeading title="هوية لوحة التحكم" text="تعديل هوية الشركة وألوان لوحة المدير والموظفين. التغييرات تحفظ مركزيًا وتظهر لجميع حسابات الشركة."/><form className="dashboard-branding-layout" onSubmit={async (event) => { event.preventDefault(); setBusy(true); setError(""); setMessage(""); try { const updated = await platformApi.updateOwnerBranding(form); setBranding(updated); setForm(updated); setMessage("تم حفظ الهوية وتطبيقها على لوحات التحكم."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } }}>
    <section className="dashboard-branding-editor"><Panel title="اسم الشركة والعلامة"><div className="dashboard-branding-identity"><label className="field"><span>اسم الشركة</span><input maxLength={100} minLength={2} value={form.company_name} onChange={(event) => setForm({ ...form, company_name: event.target.value })} required/></label><label className="field"><span>علامة نصية قصيرة</span><input dir="auto" maxLength={6} minLength={2} value={form.brand_mark} onChange={(event) => setForm({ ...form, brand_mark: event.target.value })} required/><small>حرفان إلى ستة أحرف؛ تظهر في رأس اللوحة.</small></label></div></Panel><Panel title="لوحة الألوان"><p className="platform-muted">اختر لونًا من المنتقي أو أدخل رمز HEX سداسيًا مثل #704A32. القيم الآمنة فقط مقبولة.</p><div className="dashboard-color-grid">{(Object.keys(brandColorLabels) as Array<keyof DashboardBranding["colors"]>).map((key) => <label className="dashboard-color-field" key={key}><span>{brandColorLabels[key]}</span><span className="dashboard-color-control"><input type="color" value={form.colors[key]} onChange={(event) => changeColor(key, event.target.value)} aria-label={brandColorLabels[key]}/><input className="dashboard-color-hex" value={form.colors[key]} maxLength={7} pattern="#[0-9A-Fa-f]{6}" onChange={(event) => changeColor(key, event.target.value)} aria-label={`رمز لون ${brandColorLabels[key]}`}/></span></label>)}</div><div className="dashboard-branding-actions"><button className="button button-primary" disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ وتطبيق الهوية"}</button><button className="button button-outline" type="button" disabled={busy} onClick={() => setForm(DEFAULT_DASHBOARD_BRANDING)}>استعادة الألوان الافتراضية</button></div>{error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="dashboard-branding-success" role="status">{message}</p> : null}</Panel></section>
    <aside className="dashboard-branding-preview"><span className="dashboard-branding-preview-label">معاينة مباشرة</span><div className="dashboard-brand-preview" style={{ "--dash-primary": form.colors.primary, "--dash-primary-hover": form.colors.primary_hover, "--dash-sidebar": form.colors.sidebar_background, "--dash-sidebar-text": form.colors.sidebar_text, "--dash-header": form.colors.header_background, "--dash-page": form.colors.page_background, "--dash-surface": form.colors.surface_background, "--dash-text": form.colors.text, "--dash-muted": form.colors.muted, "--dash-border": form.colors.border } as React.CSSProperties}><header><span>{form.brand_mark}</span><strong>{form.company_name}</strong></header><div className="dashboard-brand-preview-layout"><nav><i/><i/><i/></nav><section><span>مرحبًا بك</span><strong>مساحة إدارة الشركة</strong><p>تظهر الألوان الجديدة في لوحة المالك والموظفين.</p><button type="button">زر رئيسي</button><div><i/><i/><i/></div></section></div></div><p className="platform-muted">التخصيص الحالي يشمل الهيدر والقائمة الجانبية والصفحات والبطاقات والأزرار في لوحات التحكم.</p></aside>
  </form></main>;
}

function Workspace({ path, onLogout }: { path: string; onLogout: () => void }) {
  const { account, error } = useWorkspaceAccount();
  const router = useRouter();
  const owner = account?.role === "owner";
  const base = owner ? "/manager" : "/workspace";
  const correctBase = account ? (owner ? path.startsWith("/manager") : path.startsWith("/workspace")) : false;
  const section = account ? path.slice(base.length) || "/" : "/";
  const ownerOnlySection = Boolean(account && !owner && (section === "/team" || section === "/branding"));
  useEffect(() => { if (error) router.replace("/login"); }, [error, router]);
  useEffect(() => { if (account && !correctBase) router.replace(owner ? "/manager" : "/workspace"); }, [account, correctBase, owner, router]);
  useEffect(() => { if (ownerOnlySection) router.replace("/workspace"); }, [ownerOnlySection, router]);
  if (!account) return <main className="page-container page-content">جارٍ التحقق من الجلسة…</main>;
  if (!correctBase) return <main className="page-container page-content">جارٍ تحويلك إلى مساحة حسابك…</main>;
  if (ownerOnlySection) return <main className="page-container page-content">هذه الصفحة متاحة لمدير الشركة فقط.</main>;
  let content: React.ReactNode;
  if (section === "/team" && owner) content = <TeamPage/>;
  else if (section === "/branding" && owner) content = <BrandingPage/>;
  else if (section === "/services") content = <ServiceManagementPage account={account}/>;
  else if (section === "/workforce") content = <WorkforceManagementPage account={account}/>;
  else if (section === "/recruitment") content = <StaffRequests kind="recruitment" account={account}/>;
  else if (section === "/rentals") content = <StaffRequests kind="rentals" account={account}/>;
  else if (section === "/") content = <WorkspaceHome account={account} base={base}/>;
  else content = <main className="page-container page-content"><PageHeading title="الصفحة غير متاحة" text="هذه الصفحة غير موجودة ضمن مساحة حسابك."/><Link className="button button-primary" href={base}>العودة إلى اللوحة</Link></main>;
  return <DashboardShell account={account} path={path} onLogout={onLogout}>{content}</DashboardShell>;
}

export function PlatformApp() {
  const pathname = usePathname();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const path = pathname || "/";
  useEffect(() => { platformApi.currentAccount().then(setAccount).catch(() => setAccount(null)).finally(() => setAccountLoaded(true)); }, [path]);
  const logout = async () => { try { await platformApi.logout(); } finally { setAccount(null); router.push("/"); } };
  if (!backendEnabled) return <main className="page-container page-content"><p>وضع API معطل لهذه البيئة.</p></main>;
  if (path.startsWith("/demo")) { router.replace(account && isStaff(account) && account.role === "owner" ? "/manager" : "/workspace"); return null; }
  let content: React.ReactNode;
  if (path === "/login") content = <Login onSignedIn={setAccount}/>;
  else if (path === "/register") content = <Register onRegistered={setAccount}/>;
  else if (path === "/services" || path === "/") content = <ServicesPage/>;
  else if (path === "/workers") content = <WorkersPage/>;
  else if (path === "/book") content = <BookingPage/>;
  else if (path === "/account") content = accountLoaded && account && !isStaff(account) ? <CustomerAccount onLogout={logout}/> : <main className="page-container page-content"><PageHeading title="حساب العميل" text="تسجيل الدخول مطلوب."/><Link className="button button-primary" href="/login">تسجيل الدخول</Link></main>;
  else if (path.startsWith("/workspace") || path.startsWith("/manager")) content = <Workspace path={path} onLogout={logout}/>;
  else content = <main className="page-container page-content"><PageHeading title="الصفحة غير متاحة" text="لم يتم توصيل هذه الوحدة بالخادم بعد."/><Link className="button button-primary" href="/">الرئيسية</Link></main>;
  const isDashboard = path.startsWith("/workspace") || path.startsWith("/manager");
  return <div className={`app-root ${isDashboard ? "app-root-dashboard" : "app-root-public"}`}>{!isDashboard ? <TopBar account={account} onLogout={account ? logout : undefined}/> : null}{content}</div>;
}
