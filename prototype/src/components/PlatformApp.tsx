"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DashboardShell, DEFAULT_DASHBOARD_BRANDING, useDashboardBranding } from "@/components/DashboardShell";
import type { DashboardBranding } from "@/components/DashboardShell";
import { DASHBOARD_COLOR_LABELS } from "@/types/dashboard-branding";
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
  const has = (permission: string) => account.role === "owner" || accou