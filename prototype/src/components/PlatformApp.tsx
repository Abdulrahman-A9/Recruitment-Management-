"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { DashboardShell, DEFAULT_DASHBOARD_BRANDING, useDashboardBranding } from "@/components/DashboardShell";
import type { DashboardBranding } from "@/components/DashboardShell";
import { DASHBOARD_COLOR_LABELS, DEFAULT_WEBSITE_COLORS, WEBSITE_COLOR_LABELS } from "@/types/dashboard-branding";
import type { WebsiteColors } from "@/types/dashboard-branding";
import { Icon } from "@/components/ui";
import {
  backendEnabled,
  PlatformApiError,
  platformApi,
} from "@/lib/platform-api";
import type {
  CustomerProfile,
  ManagedService,
  OwnerDashboardSummary,
  PermissionChoice,
  PlatformUser,
  PublicService,
  PublicWorker,
  RecruitmentRequest,
  RentalRequest,
  StaffAccount,
  StaffPermissionAuditEvent,
  StaffCustomer,
  WebsiteBranding,
  OwnerBranding,
  WorkerManagementProfile,
} from "@/lib/platform-api";

type Account = CustomerProfile | PlatformUser;
type AnyRequest = RecruitmentRequest | RentalRequest;

function isStaff(account: Account): account is PlatformUser {
  return "role" in account && account.role !== "customer";
}

function safeDecodePathSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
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

function FormModal({ open, title, description, onClose, children }: {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const current = dialog.current;
    if (!current) return;
    if (open && !current.open) current.showModal();
    if (!open && current.open) current.close();
  }, [open]);
  return <dialog ref={dialog} className="dashboard-form-dialog" aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
    <div className="dashboard-dialog-card">
      <header className="dashboard-dialog-header"><div><span className="eyebrow">إدارة الشركة</span><h2 id={titleId}>{title}</h2><p>{description}</p></div><button type="button" className="dashboard-dialog-close" aria-label="إغلاق النافذة" onClick={onClose}>×</button></header>
      {children}
    </div>
  </dialog>;
}

function PageHeading({ title, text }: { title: string; text: string }) {
  return <header className="platform-heading"><span>منصة إدارة الاستقدام</span><h1>{title}</h1><p>{text}</p></header>;
}

function TopBar({ account, onLogout, branding, path }: { account: Account | null; onLogout?: () => void; branding: WebsiteBranding; path: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const staffAccount = account && isStaff(account) ? account : null;
  const workspace = staffAccount ? staffAccount.role === "owner" ? "/manager" : "/workspace" : "/account";
  const nav = [{ href: "/", label: "الرئيسية" }, { href: "/services", label: "الخدمات" }, { href: "/workers", label: "العاملات" }];
  return <header className="public-site-header"><div className="public-site-header-inner page-container">
    <Link className="public-brand" href="/" aria-label="العودة إلى الرئيسية"><span className="public-brand-mark">{branding.brand_mark}</span><span><strong>{branding.company_name}</strong><small>حلول الاستقدام والتأجير المنزلي</small></span></Link>
    <button className="public-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="public-primary-navigation" onClick={() => setMenuOpen((value) => !value)}><Icon name={menuOpen ? "close" : "menu"} size={20}/><span>{menuOpen ? "إغلاق" : "القائمة"}</span></button>
    <nav id="public-primary-navigation" className={`public-primary-navigation ${menuOpen ? "is-open" : ""}`} aria-label="القائمة الرئيسية">{nav.map((item) => <Link key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined} onClick={() => setMenuOpen(false)}>{item.label}</Link>)}</nav>
    <div className="public-header-actions">{account ? <Link className="public-account-link" href={workspace}>{staffAccount ? staffAccount.role === "owner" ? "لوحة المدير" : "بوابة الموظفين" : "حسابي"}<Icon name="arrow" size={15}/></Link> : <Link className="button button-primary public-login-button" href="/login"><Icon name="user" size={17}/>تسجيل الدخول</Link>}{account && onLogout ? <button className="public-logout-button" onClick={onLogout}>خروج</button> : null}</div>
  </div></header>;
}

function PublicFooter({ branding }: { branding: WebsiteBranding }) {
  return <footer className="public-site-footer"><div className="public-site-footer-inner page-container"><section className="public-footer-about"><Link className="public-brand public-footer-brand" href="/"><span className="public-brand-mark">{branding.brand_mark}</span><span><strong>{branding.company_name}</strong><small>حلول الاستقدام والتأجير المنزلي</small></span></Link><p>ابدئي طلبك من اختيار الخدمة المناسبة، وراجعي تفاصيله من حسابك بعد إرساله.</p></section><nav aria-label="روابط الخدمات"><h2>استكشاف</h2><Link href="/services">الخدمات المتاحة</Link><Link href="/workers">ملفات العاملات</Link><Link href="/book">بدء طلب خدمة</Link></nav><nav aria-label="روابط الحساب"><h2>الحساب</h2><Link href="/login">تسجيل الدخول</Link><Link href="/register">إنشاء حساب عميل</Link><Link href="/account">متابعة الطلبات</Link></nav><div className="public-footer-bottom"><span>{branding.company_name}</span><span>منصة لإدارة خدمات الاستقدام والتأجير</span></div></div></footer>;
}

function websiteThemeStyle(colors: WebsiteColors): React.CSSProperties {
  return {
    "--canvas": colors.page_background,
    "--surface": colors.surface_background,
    "--brown-900": colors.text,
    "--brown-800": colors.text,
    "--brown-700": colors.primary,
    "--brown-600": colors.accent,
    "--brown-500": colors.muted,
    "--line": colors.border,
    "--muted": colors.muted,
    "--ink": colors.text,
    "--sand-100": colors.surface_alt,
    "--sand-200": colors.surface_alt,
    "--public-primary-hover": colors.primary_hover,
    "--public-footer-background": colors.footer_background,
    "--public-accent": colors.accent,
  } as React.CSSProperties;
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

function ServicesPage({ account }: { account: Account | null }) {
  const [services, setServices] = useState<PublicService[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<"all" | "recruitment" | "rental">("all");
  const [search, setSearch] = useState("");
  useEffect(() => {
    let active = true;
    platformApi.services().then((page) => { if (active) { setServices(page.results); const requested = new URLSearchParams(window.location.search).get("kind"); if (requested === "recruitment" || requested === "rental") setCategory(requested); } }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const visibleServices = services.filter((service) => (category === "all" || service.kind === category) && `${service.name} ${service.summary} ${service.description}`.toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar")));
  const isOwner = account && isStaff(account) && account.role === "owner";
  return <main className="page-container page-content live-services-page">
    <section className="live-catalog-hero"><div className="live-catalog-hero-image"><Image src="/demo-assets/services-hero.jpg" alt="مساحة منزلية هادئة" fill priority sizes="(max-width: 800px) 100vw, 46vw"/></div><div className="live-catalog-hero-copy"><span className="eyebrow">خدمات منزلية بخيارات واضحة</span><h1>اختاري الخدمة<br/>التي تناسب احتياجك</h1><p>استعرضي الخدمات المنشورة من الشركة، ثم ابدئي طلبًا لمراجعته معها.</p><Link className="button button-primary" href="#available-services">استعراض الخدمات <Icon name="arrow" size={16}/></Link></div></section>
    <section id="available-services" className="live-services-catalog"><div className="live-catalog-heading"><div><span className="eyebrow">كتالوج الشركة</span><h2>الخدمات المتاحة</h2><p>تظهر هنا الخدمات التي اعتمدتها الشركة للنشر.</p></div><div className="live-catalog-count"><strong>{services.length.toLocaleString("en-US")}</strong><span>خدمة منشورة</span></div></div>
      <div className="live-catalog-toolbar"><div className="live-service-tabs" role="group" aria-label="تصفية نوع الخدمة">{([{ id: "all", label: "جميع الخدمات" }, { id: "recruitment", label: "الاستقدام" }, { id: "rental", label: "التأجير" }] as const).map((item) => <button type="button" key={item.id} className={category === item.id ? "is-active" : ""} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.label}</button>)}</div><label className="live-catalog-search"><Icon name="search" size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحثي عن خدمة" aria-label="ابحثي عن خدمة"/></label></div>
      {error ? <div className="live-empty-state live-empty-error" role="alert"><Icon name="warning" size={22}/><div><strong>تعذر تحميل الخدمات</strong><p>{error}</p></div></div> : loading ? <div className="live-service-skeleton" role="status" aria-label="جار تحميل الخدمات"><i/><i/><i/></div> : visibleServices.length ? <div className="live-service-card-grid">{visibleServices.map((service, index) => <article className="live-service-card" key={service.id}><div className={`live-service-art live-service-art-${index % 3}`}>{service.image_url ? <Image src={service.image_url} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" unoptimized/> : <Image src={service.kind === "recruitment" ? "/demo-assets/hero-interior.jpg" : "/demo-assets/service-scenes.jpg"} alt="" fill sizes="(max-width: 700px) 100vw, 33vw"/>}<span className="live-service-kind">{service.kind === "recruitment" ? "استقدام" : "تأجير"}</span></div><div className="live-service-card-body"><span className="eyebrow">خدمة من الشركة</span><h3>{service.name}</h3><p>{service.summary || service.description || "تواصلي مع الشركة لمراجعة تفاصيل هذه الخدمة."}</p><small className="live-service-price-note">التكلفة والمدة تحددان مع الشركة</small><div className="live-service-card-footer"><Link href={`/services/${encodeURIComponent(service.slug)}`}>عرض التفاصيل <Icon name="chevron" size={14}/></Link><Link href={`/book?service=${encodeURIComponent(service.id)}`} aria-label={`بدء طلب ${service.name}`}>بدء الطلب <Icon name="arrow" size={15}/></Link></div></div></article>)}</div> : <div className="live-empty-state"><span className="live-empty-illustration"><Icon name="services" size={29}/></span><div><span className="eyebrow">كتالوج الشركة</span><h3>{search || category !== "all" ? "لا توجد نتائج مطابقة" : "لا توجد خدمات منشورة بعد"}</h3><p>{search || category !== "all" ? "غيّري البحث أو نوع الخدمة لعرض نتائج أخرى." : "ستظهر الخدمات هنا بعد أن يضيفها مدير الشركة ويعتمد نشرها. يمكنك تصفح الموقع أو العودة لاحقًا."}</p>{isOwner ? <Link className="button button-primary" href="/manager/services">إضافة خدمة للشركة <Icon name="plus" size={16}/></Link> : <Link className="button button-outline" href="/">العودة إلى الرئيسية</Link>}</div></div>}
    </section>
  </main>;
}

function ServiceDetailPage({ slug }: { slug: string }) {
  const [service, setService] = useState<PublicService | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    platformApi.service(slug).then((value) => { if (active) setService(value); }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);
  if (loading) return <main className="page-container page-content live-service-detail-loading" role="status">جارٍ تحميل تفاصيل الخدمة…</main>;
  if (error || !service) return <main className="page-container page-content"><div className="live-empty-state live-empty-error" role="alert"><Icon name="warning"/><div><h1>تعذر عرض الخدمة</h1><p>{error || "قد تكون الخدمة غير منشورة أو لم تعد متاحة."}</p><Link className="button button-outline" href="/services">العودة إلى الخدمات</Link></div></div></main>;
  return <main className="page-container page-content live-service-detail-page"><nav className="live-service-breadcrumb" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><Icon name="chevron" size={13}/><Link href="/services">الخدمات</Link><Icon name="chevron" size={13}/><span>{service.name}</span></nav><section className="live-service-detail"><div className="live-service-detail-art">{service.image_url ? <Image src={service.image_url} alt="" fill priority sizes="(max-width: 760px) 100vw, 58vw" unoptimized/> : <Image src={service.kind === "recruitment" ? "/demo-assets/hero-interior.jpg" : "/demo-assets/service-scenes.jpg"} alt="" fill priority sizes="(max-width: 760px) 100vw, 58vw"/>}<span>{service.kind === "recruitment" ? "خدمات الاستقدام" : "خدمات التأجير"}</span></div><div className="live-service-detail-content"><span className="eyebrow">خدمة منشورة من الشركة</span><h1>{service.name}</h1>{service.summary ? <p className="live-service-detail-summary">{service.summary}</p> : null}<div className="live-service-detail-description"><h2>تفاصيل الخدمة</h2><p>{service.description || service.summary || "تواصلي مع الشركة لمراجعة تفاصيل الخدمة قبل إرسال الطلب."}</p></div><div className="live-service-detail-boundary"><Icon name="shield" size={18}/><p>إرسال الطلب يرسله للشركة للمراجعة. لا ينشئ وحده عقدًا أو دفعة أو تخصيصًا مؤكدًا.</p></div><Link className="button button-primary" href={`/book?service=${encodeURIComponent(service.id)}`}>بدء طلب هذه الخدمة <Icon name="arrow" size={16}/></Link><Link className="text-link" href="/services">استعراض خدمات أخرى <Icon name="arrow" size={14}/></Link></div></section></main>;
}

function PublicHomePage() {
  const [services, setServices] = useState<PublicService[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    platformApi.services().then((page) => { if (active) setServices(page.results); }).catch(() => undefined).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const recruitment = services.filter((item) => item.kind === "recruitment").slice(0, 2);
  const rental = services.filter((item) => item.kind === "rental").slice(0, 2);
  return <main className="live-home-page">
    <section className="live-home-hero page-container"><div className="live-home-copy"><span className="eyebrow">خدمات منزلية واضحة ومتابعة من مكان واحد</span><h1>خدمة تناسب احتياجك،<br/>وخطوات تعرفينها.</h1><p>استعرضي خدمات الشركة، أرسلي طلبك، وتابعي تحديثاته من حسابك.</p><div className="live-home-actions"><Link href="/services" className="button button-primary">اكتشفي الخدمات <Icon name="arrow" size={16}/></Link><Link href="/workers" className="button button-outline">استعرضي ملفات العاملات</Link></div><div className="live-home-trust"><span><Icon name="check" size={15}/> الطلب يصل للشركة للمراجعة</span><span><Icon name="shield" size={15}/> لا يعد الطلب عقدًا أو دفعًا</span></div></div><div className="live-home-image"><Image src="/demo-assets/hero-interior.jpg" alt="منزل بإضاءة طبيعية وألوان هادئة" fill priority sizes="(max-width: 780px) 100vw, 52vw"/><span className="live-home-image-label">خدمات منزلية بخيارات واضحة</span></div></section>
    <section className="live-home-paths page-container"><header className="live-section-heading"><div><span className="eyebrow">مسارات الخدمة</span><h2>ابدئي من احتياجك</h2><p>لكل خدمة خطواتها ومراجعتها الخاصة.</p></div><Link className="text-link" href="/services">عرض كل الخدمات <Icon name="arrow" size={15}/></Link></header><div className="live-path-grid"><Link className="live-path-card live-path-recruitment" href="/services?kind=recruitment"><span className="live-path-number">01</span><span className="live-path-icon"><Icon name="file" size={21}/></span><h3>الاستقدام</h3><p>أرسلي طلبك وحددي احتياجك، ثم تابعي تحديثات الشركة في حسابك.</p><span className="live-path-link">استعراض خدمات الاستقدام <Icon name="arrow" size={15}/></span></Link><Link className="live-path-card live-path-rental" href="/services?kind=rental"><span className="live-path-number">02</span><span className="live-path-icon"><Icon name="calendar" size={21}/></span><h3>التأجير</h3><p>اختاري خدمة التأجير والفترة المطلوبة لإرسال طلب للمراجعة.</p><span className="live-path-link">استعراض خدمات التأجير <Icon name="arrow" size={15}/></span></Link></div></section>
    <section className="live-home-services page-container"><header className="live-section-heading"><div><span className="eyebrow">كتالوج الشركة</span><h2>خدمات منشورة</h2><p>العناصر المعروضة تُقرأ من كتالوج الشركة.</p></div><Link className="button button-outline" href="/services">جميع الخدمات <Icon name="arrow" size={15}/></Link></header>{loading ? <div className="live-home-loading" role="status">جار تحميل الخدمات…</div> : services.length ? <div className="live-home-service-grid">{[...recruitment, ...rental].slice(0, 3).map((service) => <Link href={`/book?service=${encodeURIComponent(service.id)}`} className="live-home-service" key={service.id}><span className="live-home-service-type">{service.kind === "recruitment" ? "استقدام" : "تأجير"}</span><strong>{service.name}</strong><p>{service.summary || service.description || "تواصلي مع الشركة لمراجعة تفاصيل الخدمة."}</p><span>بدء الطلب <Icon name="arrow" size={14}/></span></Link>)}</div> : <div className="live-home-empty"><span><Icon name="services" size={21}/></span><div><strong>كتالوج الخدمات بانتظار إعداد الشركة</strong><p>تظهر الخدمات هنا بعد إضافتها واعتماد نشرها.</p></div><Link href="/services" className="text-link">الانتقال إلى الخدمات <Icon name="arrow" size={14}/></Link></div>}</section>
    <section className="live-home-steps"><div className="page-container"><header className="live-section-heading"><div><span className="eyebrow">طريقة الطلب</span><h2>ثلاث خطوات واضحة</h2></div></header><div className="live-step-grid"><article><span>01</span><h3>اختاري الخدمة</h3><p>راجعي الخدمات المنشورة وتفاصيل كل مسار.</p></article><article><span>02</span><h3>أرسلي طلبك</h3><p>أكملي المعلومات المطلوبة وأرسليها للشركة.</p></article><article><span>03</span><h3>تابعي التحديثات</h3><p>سجلي الدخول لمراجعة ما تضيفه الشركة إلى طلبك.</p></article></div></div></section>
  </main>;
}

function WorkersPage() {
  const [services, setServices] = useState<PublicService[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [workers, setWorkers] = useState<PublicWorker[]>([]);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [loadingServices, setLoadingServices] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    platformApi.services().then((page) => {
      if (!active) return;
      const rentalServices = page.results.filter((item) => item.kind === "rental");
      setServices(rentalServices);
      const requested = new URLSearchParams(window.location.search).get("service");
      if (requested && rentalServices.some((item) => item.id === requested)) setServiceId(requested);
    }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoadingServices(false); });
    return () => { active = false; };
  }, []);
  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSearched(true);
    setBusy(true);
    try {
      const page = await platformApi.workers({ service_id: serviceId, starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString() });
      setWorkers(page.results);
    } catch (reason) { setError(errorMessage(reason)); setWorkers([]); }
    finally { setBusy(false); }
  };
  const visibleWorkers = workers.filter((worker) => `${worker.public_name} ${worker.nationality} ${worker.skills.join(" ")}`.toLocaleLowerCase("ar").includes(searchText.trim().toLocaleLowerCase("ar")));
  return <main className="page-container page-content live-workers-page">
    <section className="live-workers-hero"><div><span className="eyebrow">ملفات مهنية منشورة</span><h1>اكتشفي الملف<br/>المناسب لاحتياجك</h1><p>اختاري الخدمة والفترة لعرض ملفات منشورة مرتبطة بها. نتيجة التوفر أولية وتحتاج مراجعة الشركة.</p><a className="button button-primary" href="#worker-search">ابدئي البحث <Icon name="arrow" size={16}/></a></div><div className="live-workers-hero-image"><Image src="/demo-assets/service-scenes.jpg" alt="مساحة منزلية مضاءة" fill priority sizes="(max-width: 760px) 100vw, 45vw"/></div></section>
    <section id="worker-search" className="live-worker-search-section"><div className="live-catalog-heading"><div><span className="eyebrow">البحث في الملفات</span><h2>حددي الخدمة والفترة</h2><p>يجب إرسال نوع الخدمة والفترة قبل عرض أي نتيجة للتوفر.</p></div><span className="live-search-note"><Icon name="shield" size={17}/> التوفر النهائي يحتاج مراجعة تشغيلية</span></div><form className="live-worker-filter-form" onSubmit={search}><label className="field"><span>خدمة التأجير</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)} required><option value="">{loadingServices ? "جار تحميل الخدمات…" : "اختاري خدمة"}</option>{services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field"><span>بداية الفترة</span><input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required/></label><label className="field"><span>نهاية الفترة</span><input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required/></label><button className="button button-primary" disabled={busy || loadingServices || !services.length}>{busy ? "جار البحث…" : "عرض الملفات"} <Icon name="search" size={16}/></button></form>
      {error ? <div className="live-empty-state live-empty-error" role="alert"><Icon name="warning" size={22}/><div><strong>تعذر إكمال البحث</strong><p>{error}</p></div></div> : null}
      {searched && !error ? <div className="live-worker-results"><header className="live-worker-results-heading"><div><span className="eyebrow">نتائج البحث</span><h2>{visibleWorkers.length.toLocaleString("en-US")} ملف</h2></div>{workers.length ? <label className="live-catalog-search"><Icon name="search" size={17}/><input type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="ابحثي بالاسم أو المهارة" aria-label="ابحثي بالاسم أو المهارة"/></label> : null}</header>{visibleWorkers.length ? <div className="live-worker-card-grid">{visibleWorkers.map((worker) => <article className="live-worker-card" key={worker.id}><div className="live-worker-photo">{worker.portrait_url ? <Image src={worker.portrait_url} alt={`ملف ${worker.public_name}`} fill sizes="(max-width: 680px) 50vw, 22vw" unoptimized/> : <span>{worker.public_name.slice(0, 1)}</span>}<span className="live-review-badge">تحتاج مراجعة</span></div><div className="live-worker-card-body"><span className="eyebrow">{worker.nationality}</span><h3>{worker.public_name}</h3><p>{worker.experience_years} سنوات خبرة</p>{worker.skills.length ? <div className="live-worker-tags">{worker.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}</div> : null}<div className="live-worker-card-note">النتيجة استشارية؛ لا تؤكد الجاهزية أو التخصيص.</div></div></article>)}</div> : <div className="live-empty-state"><span className="live-empty-illustration"><Icon name="users" size={29}/></span><div><span className="eyebrow">نتائج الفترة المحددة</span><h3>لا توجد ملفات منشورة مطابقة</h3><p>لم تظهر ملفات مرتبطة بهذه الخدمة والفترة. غيّري الفترة أو استفسري من الشركة.</p><Link className="button button-outline" href="/services">عرض الخدمات</Link></div></div>}</div> : null}
    </section>
  </main>;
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
      if (!account || isStaff(account)) throw new PlatformApiError(403, null, "سجلي الدخول بحساب عميل أولًا.");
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

function CustomerAccount({ account, onLogout }: { account: CustomerProfile; onLogout: () => void }) {
  const [profile, setProfile] = useState<CustomerProfile | null>(account);
  const [recruitment, setRecruitment] = useState<RecruitmentRequest[]>([]);
  const [rentals, setRentals] = useState<RentalRequest[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  useEffect(() => { let active = true; Promise.all([platformApi.recruitmentRequests(), platformApi.rentalRequests()]).then(([recruitmentItems, rentalItems]) => { if (active) { setRecruitment(recruitmentItems); setRentals(rentalItems); } }).catch((reason) => { if (active) setError(errorMessage(reason)); }); return () => { active = false; }; }, []);
  if (error) return <main className="page-container page-content"><PageHeading title="حساب العميل" text="تسجيل الدخول مطلوب لعرض طلباتك."/><p className="form-error">{error}</p><Link className="button button-primary" href="/login">تسجيل الدخول</Link></main>;
  if (!profile) return <main className="page-container page-content">جارٍ تحميل الحساب…</main>;
  return <main className="page-container page-content"><PageHeading title={`مرحبًا ${profile.full_name}`} text="طلباتك وتحديثاتها المحفوظة لدى الشركة."/><div className="platform-account-grid"><Panel title="بيانات الحساب"><p>{profile.email}</p><form className="platform-profile-form" onSubmit={async (event) => { event.preventDefault(); try { const updated = await platformApi.updateCustomerProfile({ full_name: profile.full_name, phone: profile.phone }); setProfile(updated); setSaved("حُفظت بيانات الحساب."); } catch (reason) { setError(errorMessage(reason)); } }}><label className="field"><span>الاسم</span><input value={profile.full_name} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })}/></label><label className="field"><span>الجوال</span><input value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })}/></label><button className="button button-outline">حفظ البيانات</button>{saved ? <small>{saved}</small> : null}</form><button className="button button-outline" onClick={onLogout}>تسجيل الخروج</button></Panel><Panel title="طلبات الاستقدام">{recruitment.length ? recruitment.map((item) => <RequestCard item={item} kind="استقدام" key={item.id}/>) : <p className="platform-muted">لا توجد طلبات استقدام.</p>}</Panel><Panel title="طلبات التأجير">{rentals.length ? rentals.map((item) => <RequestCard item={item} kind="تأجير" key={item.id}/>) : <p className="platform-muted">لا توجد طلبات تأجير.</p>}</Panel></div></main>;
}

function MetricCard({ icon, label, value, detail, href }: { icon: string; label: string; value: number; detail: string; href: string }) {
  return <Link href={href} className="owner-metric-card"><span className="owner-metric-icon"><Icon name={icon} size={20}/></span><span className="owner-metric-label">{label}</span><strong>{value.toLocaleString("en-US")}</strong><small>{detail}</small><span className="owner-metric-link">التفاصيل <Icon name="arrow" size={14}/></span></Link>;
}

function RequestStatusBreakdown({ label, counts, href }: {
  label: string;
  counts: OwnerDashboardSummary["requests"]["recruitment"];
  href: string;
}) {
  const denominator = counts.total || 1;
  const rows = [
    { label: "وصل للمراجعة", value: counts.submitted, color: "submitted" },
    { label: "قيد المراجعة", value: counts.under_review, color: "review" },
    { label: "مغلق", value: counts.closed, color: "closed" },
  ];
  return <article className="owner-status-card"><header><div><span className="eyebrow">{label}</span><h3>{counts.total.toLocaleString("en-US")} طلب</h3></div><Link href={href} aria-label={`فتح ${label}`}><Icon name="arrow" size={17}/></Link></header>{rows.map((row) => <div className="owner-status-row" key={row.color}><div><span>{row.label}</span><strong>{row.value.toLocaleString("en-US")}</strong></div><div className="owner-status-track"><i className={`owner-status-fill is-${row.color}`} style={{ width: `${counts.total ? Math.max(row.value > 0 ? 4 : 0, (row.value / denominator) * 100) : 0}%` }}/></div></div>)}</article>;
}

function OwnerDashboard({ account, summary, loading, error, onRetry }: {
  account: PlatformUser;
  summary: OwnerDashboardSummary | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  const maxDaily = Math.max(1, ...(summary?.daily_requests.map((item) => item.total) ?? [0]));
  return <main className="page-container page-content owner-dashboard-page">
    <header className="owner-dashboard-heading"><div><span className="eyebrow">الإدارة التنفيذية</span><h1>صباح الخير، {account.fullName}</h1><p>نظرة موحدة على الطلبات والخدمات والملفات والفريق، محسوبة من السجلات المحفوظة.</p></div><div className="owner-dashboard-actions"><Link className="button button-outline" href="/manager/recruitment">طلبات الاستقدام</Link><Link className="button button-primary" href="/manager/rentals">طلبات التأجير</Link></div></header>
    {error ? <div className="owner-dashboard-error" role="alert"><Icon name="warning"/><div><strong>تعذر تحميل المؤشرات</strong><p>{error}</p></div><button className="button button-outline button-compact" type="button" onClick={onRetry}>إعادة المحاولة</button></div> : null}
    {loading && !summary ? <div className="owner-dashboard-loading" role="status"><span className="loading-indicator"/>جار تحميل بيانات لوحة المدير…</div> : null}
    {summary ? <>
      <section className="owner-metric-grid" aria-label="مؤشرات الشركة">
        <MetricCard icon="file" label="طلبات مفتوحة" value={summary.requests.open} detail="تنتظر المراجعة أو تحديث الشركة" href="/manager/recruitment"/>
        <MetricCard icon="grid" label="إجمالي الطلبات" value={summary.requests.total} detail={`${summary.requests.recruitment.total} استقدام · ${summary.requests.rental.total} تأجير`} href="/manager/recruitment"/>
        <MetricCard icon="services" label="خدمات منشورة" value={summary.catalog.published} detail={`${summary.catalog.draft} مسودة تحتاج اعتمادًا`} href="/manager/services"/>
        <MetricCard icon="users" label="ملفات عاملة منشورة" value={summary.workforce.published} detail={`${summary.workforce.total} ملف محفوظ`} href="/manager/workforce"/>
        <MetricCard icon="users" label="العملاء المسجلون" value={summary.customers.total} detail="حسابات محفوظة لدى الشركة" href="/manager/recruitment"/>
        <MetricCard icon="team" label="حسابات الموظفين النشطة" value={summary.staff.active} detail={`${summary.staff.inactive} حساب غير نشط`} href="/manager/team"/>
      </section>
      <section className="owner-dashboard-grid">
        <article className="owner-analytics-card owner-volume-card"><header className="owner-section-heading"><div><span className="eyebrow">آخر سبعة أيام</span><h2>حركة الطلبات</h2></div><span className="owner-data-source"><i/> من السجلات المحفوظة</span></header><div className="owner-chart-legend"><span><i className="is-recruitment"/>استقدام</span><span><i className="is-rental"/>تأجير</span></div><div className="owner-volume-chart" role="img" aria-label="عدد الطلبات اليومية في آخر سبعة أيام">{summary.daily_requests.map((day) => {
          const totalHeight = day.total ? Math.max(8, (day.total / maxDaily) * 100) : 3;
          const recruitmentHeight = day.total ? (day.recruitment / day.total) * totalHeight : 0;
          const rentalHeight = Math.max(0, totalHeight - recruitmentHeight);
          const date = new Date(`${day.date}T12:00:00+03:00`);
          const dayLabel = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", weekday: "short" }).format(date);
          return <div className="owner-volume-day" key={day.date} title={`${day.date}: ${day.total} طلب`}><div className="owner-volume-bar"><i className="is-recruitment" style={{ height: `${recruitmentHeight}%` }}/><i className="is-rental" style={{ height: `${rentalHeight}%` }}/></div><strong>{day.total}</strong><span>{dayLabel}</span></div>;
        })}</div><p className="owner-chart-caption">الإجمالي اليوم: {summary.daily_requests.at(-1)?.total ?? 0} طلب · لا تُعرض إيرادات أو مؤشرات مالية لعدم وجود بيانات مالية معتمدة.</p></article>
        <div className="owner-request-breakdowns"><RequestStatusBreakdown label="طلبات الاستقدام" counts={summary.requests.recruitment} href="/manager/recruitment"/><RequestStatusBreakdown label="طلبات التأجير" counts={summary.requests.rental} href="/manager/rentals"/></div>
      </section>
      <section className="owner-lower-grid"><article className="owner-analytics-card owner-activity-card"><header className="owner-section-heading"><div><span className="eyebrow">المتابعة اليومية</span><h2>آخر الطلبات</h2></div><Link href="/manager/recruitment" className="text-link">عرض الطلبات <Icon name="arrow" size={14}/></Link></header>{summary.recent_activity.length ? <div className="owner-activity-list">{summary.recent_activity.map((item) => <Link href={item.kind === "recruitment" ? "/manager/recruitment" : "/manager/rentals"} className="owner-activity-item" key={`${item.kind}-${item.id}`}><span className={`owner-activity-type is-${item.kind}`}>{item.kind === "recruitment" ? "استقدام" : "تأجير"}</span><span className="owner-activity-copy"><strong>{item.service_name}</strong><small>رقم الطلب {item.id.slice(0, 8).toUpperCase()} · {formatDate(item.created_at)}</small></span><span className={`owner-activity-status is-${item.status}`}>{statusLabel(item.status)}</span><Icon name="chevron" size={15}/></Link>)}</div> : <div className="owner-empty-activity"><span className="owner-empty-icon"><Icon name="file" size={21}/></span><strong>لا توجد طلبات مسجلة بعد</strong><p>ستظهر هنا أحدث الطلبات مع نوع الخدمة وحالتها ووقت استلامها.</p><Link className="button button-outline button-compact" href="/manager/recruitment">فتح سجل الاستقدام</Link></div>}</article>
        <article className="owner-analytics-card owner-shortcuts-card"><header className="owner-section-heading"><div><span className="eyebrow">مساحات الإدارة</span><h2>إدارة المنصة</h2></div></header><div className="owner-shortcut-list"><Link href="/manager/services"><span><Icon name="services"/></span><div><strong>كتالوج الخدمات</strong><small>{summary.catalog.total} خدمات محفوظة · {summary.catalog.published} منشورة</small></div><Icon name="chevron" size={15}/></Link><Link href="/manager/workforce"><span><Icon name="users"/></span><div><strong>ملفات العاملات</strong><small>{summary.workforce.total} ملف · {summary.workforce.published} منشور</small></div><Icon name="chevron" size={15}/></Link><Link href="/manager/team"><span><Icon name="team"/></span><div><strong>الفريق والصلاحيات</strong><small>{summary.staff.active} حساب موظف نشط</small></div><Icon name="chevron" size={15}/></Link><Link href="/manager/branding"><span><Icon name="sparkle"/></span><div><strong>هوية لوحة التحكم</strong><small>الاسم والألوان المشتركة</small></div><Icon name="chevron" size={15}/></Link></div><p className="owner-dashboard-footnote">تعكس هذه اللوحة الوحدات المتصلة حاليًا بقاعدة البيانات. لا تتضمن بيانات مالية أو عقودًا أو تسليمًا وإعادة فعلية.</p></article></section>
      <div className="owner-dashboard-refresh">آخر تحديث {formatDate(summary.as_of)} · توقيت {summary.timezone}</div>
    </> : null}
  </main>;
}

function WorkspaceHome({ account, base }: { account: PlatformUser; base: string }) {
  const has = (permission: string) => account.role === "owner" || account.permissions.includes(permission);
  const [summary, setSummary] = useState<OwnerDashboardSummary | null>(null);
  const [loading, setLoading] = useState(account.role === "owner");
  const [error, setError] = useState("");
  const loadSummary = async () => {
    setLoading(true);
    setError("");
    try { setSummary(await platformApi.ownerDashboard()); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    if (account.role !== "owner") return;
    let active = true;
    platformApi.ownerDashboard().then((value) => { if (active) setSummary(value); }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account.id, account.role]);
  if (account.role === "owner") return <OwnerDashboard account={account} summary={summary} loading={loading} error={error} onRetry={loadSummary}/>;
  const links = [
    has("recruitment.view_recruitmentrequest") ? [`${base}/recruitment`, "طلبات الاستقدام"] : null,
    has("rentals.view_rentalrequest") ? [`${base}/rentals`, "طلبات التأجير"] : null,
    has("catalog.view_serviceoffering") ? [`${base}/services`, "الخدمات"] : null,
    has("workforce.view_workerprofile") ? [`${base}/workforce`, "ملفات العاملات"] : null,
  ].filter((item): item is [string, string] => Boolean(item));
  return <main className="page-container page-content dashboard-home"><PageHeading title={`مساحة العمل · ${account.fullName}`} text="الوحدات أدناه متاحة وفق الصلاحيات التي منحها مدير الشركة."/><div className="dashboard-home-summary"><strong>{links.length}</strong><span>أقسام متاحة لحسابك</span><span className="dashboard-home-role">حساب موظف</span></div><div className="platform-card-grid">{links.map(([href, title]) => <Link className="platform-workspace-card" href={href} key={href}><h2>{title}</h2><span>فتح مساحة العمل ←</span></Link>)}</div>{!links.length ? <p className="platform-muted">لا توجد صلاحيات تشغيلية ممنوحة لهذا الحساب. تواصل مع مدير الشركة.</p> : null}<p className="platform-muted">العقود والدفع والتسليم والعودة الفعلية لم تُفعّل بعد في الـAPI الحالي.</p></main>;
}

function ServiceManagementPage({ account }: { account: PlatformUser }) {
  const [services, setServices] = useState<ManagedService[]>([]);
  const [editing, setEditing] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [form, setForm] = useState({ slug: "", name: "", summary: "", description: "", kind: "rental" as "rental" | "recruitment", image_url: "", display_order: 0, is_published: false });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const canAdd = account.role === "owner" || account.permissions.includes("catalog.add_serviceoffering");
  const canChange = account.role === "owner" || account.permissions.includes("catalog.change_serviceoffering");
  const refresh = async () => setServices(await platformApi.staffServices());
  useEffect(() => { let active = true; platformApi.staffServices().then((items) => { if (active) setServices(items); }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const openCreate = () => { setEditing(""); setForm({ slug: "", name: "", summary: "", description: "", kind: "rental", image_url: "", display_order: 0, is_published: false }); setFormOpen(true); };
  const edit = (item: ManagedService) => { setEditing(item.id); setForm({ slug: item.slug, name: item.name, summary: item.summary, description: item.description, kind: item.kind, image_url: item.image_url, display_order: item.display_order, is_published: item.is_published }); setFormOpen(true); };
  const save = async (event: React.FormEvent) => { event.preventDefault(); if (editing ? !canChange : !canAdd) return; setBusy(true); setError(""); setMessage(""); try { if (editing) await platformApi.updateStaffService(editing, form); else await platformApi.createStaffService(form); setFormOpen(false); setEditing(""); await refresh(); setMessage(editing ? "تم حفظ تعديلات الخدمة." : "تمت إضافة الخدمة."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const visible = services.filter((item) => (filter === "all" || (filter === "published") === item.is_published) && `${item.name} ${item.slug} ${item.summary}`.toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar")));
  const published = services.filter((item) => item.is_published).length;
  return <main className="page-container page-content admin-resource-page"><header className="admin-resource-heading"><PageHeading title="كتالوج الخدمات" text="إدارة الخدمات التي تظهر للعملاء. الأسعار والمدد لا تُعرض قبل اعتمادها رسميًا."/>{canAdd ? <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus"/>إضافة خدمة</button> : null}</header>
    <section className="admin-resource-metrics" aria-label="ملخص الخدمات"><article><span>إجمالي الخدمات</span><strong>{services.length}</strong><small>سجلات الكتالوج</small></article><article><span>منشورة</span><strong>{published}</strong><small>مرئية للعملاء</small></article><article><span>مسودات</span><strong>{services.length - published}</strong><small>غير منشورة</small></article><article><span>استقدام · تأجير</span><strong>{services.filter((item) => item.kind === "recruitment").length} · {services.filter((item) => item.kind === "rental").length}</strong><small>حسب نوع الخدمة</small></article></section>
    <section className="admin-resource-surface"><header className="admin-resource-toolbar"><div><h2>الخدمات المحفوظة</h2><p>تظهر تفاصيل الأسعار والمدد للعملاء بعد اعتمادها من الشركة.</p></div><div className="admin-resource-controls"><label className="admin-resource-search"><Icon name="search"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحثي عن خدمة" aria-label="ابحثي عن خدمة"/></label><select aria-label="تصفية الخدمات" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">كل الحالات</option><option value="published">منشورة</option><option value="draft">مسودة</option></select></div></header>
      {error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="admin-inline-success" role="status">{message}</p> : null}
      {loading ? <div className="admin-resource-empty" role="status">جارٍ تحميل الخدمات…</div> : visible.length ? <div className="admin-resource-card-grid">{visible.map((item) => <article className="admin-resource-card" key={item.id}><div className={`admin-resource-card-art is-${item.kind}`}><Icon name="services" size={25}/><span className={`admin-state-pill ${item.is_published ? "is-active" : "is-draft"}`}>{item.is_published ? "منشورة" : "مسودة"}</span></div><div className="admin-resource-card-content"><div className="admin-card-overline"><span>{item.kind === "recruitment" ? "استقدام" : "تأجير"}</span><span>ترتيب العرض {item.display_order}</span></div><h3>{item.name}</h3><p>{item.summary || item.description || "لم تتم إضافة وصف للخدمة بعد."}</p><div className="admin-resource-card-actions">{canChange ? <><button className="button button-outline button-compact" type="button" onClick={() => edit(item)}>تعديل</button><button className="button button-outline button-compact" type="button" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await platformApi.updateStaffService(item.id, { is_published: !item.is_published }); await refresh(); setMessage(item.is_published ? "تم إلغاء نشر الخدمة." : "تم نشر الخدمة."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } }}>{item.is_published ? "إلغاء النشر" : "نشر الخدمة"}</button></> : <span className="platform-muted">عرض فقط</span>}</div></div></article>)}</div> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="services" size={24}/></span><h3>{services.length ? "لا توجد نتائج مطابقة" : "ابدئي بإنشاء أول خدمة"}</h3><p>{services.length ? "عدّلي البحث أو اختاري حالة أخرى." : "أضيفي خدمة الاستقدام أو التأجير ثم انشريها بعد مراجعة بياناتها."}</p>{!services.length && canAdd ? <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus"/>إضافة خدمة</button> : null}</div>}
    </section>
    <p className="platform-muted">إلغاء النشر لا يحذف الطلبات التاريخية المرتبطة بالخدمة.</p>
    <FormModal open={formOpen} title={editing ? "تعديل الخدمة" : "إضافة خدمة"} description="أكملي بيانات الخدمة ثم اختاري إن كانت معتمدة للنشر." onClose={() => setFormOpen(false)}><form className="platform-form admin-modal-form" onSubmit={save}><label className="field"><span>معرّف الخدمة</span><input pattern="[a-z0-9-]+" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} required/></label><label className="field"><span>اسم الخدمة</span><input value={form.name} maxLength={160} onChange={(event) => setForm({ ...form, name: event.target.value })} required/></label><label className="field"><span>نوع الخدمة</span><select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as typeof form.kind })}><option value="recruitment">استقدام</option><option value="rental">تأجير</option></select></label><label className="field"><span>وصف مختصر</span><input value={form.summary} maxLength={400} onChange={(event) => setForm({ ...form, summary: event.target.value })}/></label><label className="field"><span>التفاصيل</span><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></label><label className="field"><span>رابط صورة عامة، اختياري</span><input type="url" value={form.image_url} onChange={(event) => setForm({ ...form, image_url: event.target.value })}/></label><label className="field"><span>ترتيب العرض</span><input type="number" min="0" value={form.display_order} onChange={(event) => setForm({ ...form, display_order: Number(event.target.value) })}/></label><label className="platform-check"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm({ ...form, is_published: event.target.checked })}/> نشر الخدمة</label>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={busy || (editing ? !canChange : !canAdd)}>{busy ? "جارٍ الحفظ…" : editing ? "حفظ التعديلات" : "إضافة الخدمة"}</button><button type="button" className="button button-outline" disabled={busy} onClick={() => setFormOpen(false)}>إلغاء</button></div></form></FormModal>
  </main>;
}

function WorkforceManagementPage({ account }: { account: PlatformUser }) {
  const [workers, setWorkers] = useState<WorkerManagementProfile[]>([]);
  const [services, setServices] = useState<ManagedService[]>([]);
  const [editing, setEditing] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [form, setForm] = useState({ public_reference: "", public_name: "", nationality: "", languages: "", experience_years: 0, biography: "", portrait_url: "", services: [] as string[], skill_names: "", is_published: false });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const canAdd = account.role === "owner" || account.permissions.includes("workforce.add_workerprofile");
  const canChange = account.role === "owner" || account.permissions.includes("workforce.change_workerprofile");
  const refresh = async () => { const [workerItems, serviceItems] = await Promise.all([platformApi.staffWorkers(), platformApi.staffServices()]); setWorkers(workerItems); setServices(serviceItems); };
  useEffect(() => { let active = true; Promise.all([platformApi.staffWorkers(), platformApi.staffServices()]).then(([workerItems, serviceItems]) => { if (active) { setWorkers(workerItems); setServices(serviceItems); } }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const openCreate = () => { setEditing(""); setForm({ public_reference: "", public_name: "", nationality: "", languages: "", experience_years: 0, biography: "", portrait_url: "", services: [], skill_names: "", is_published: false }); setFormOpen(true); };
  const edit = (worker: WorkerManagementProfile) => { setEditing(worker.id); setForm({ public_reference: worker.public_reference, public_name: worker.public_name, nationality: worker.nationality, languages: worker.languages.join(", "), experience_years: worker.experience_years, biography: worker.biography, portrait_url: worker.portrait_url, services: worker.services, skill_names: worker.skill_names.join(", "), is_published: worker.is_published }); setFormOpen(true); };
  const payload = () => ({ ...form, languages: form.languages.split(",").map((value) => value.trim()).filter(Boolean), skill_names: form.skill_names.split(",").map((value) => value.trim()).filter(Boolean) });
  const save = async (event: React.FormEvent) => { event.preventDefault(); if (editing ? !canChange : !canAdd) return; setBusy(true); setError(""); setMessage(""); try { if (editing) await platformApi.updateStaffWorker(editing, payload()); else await platformApi.createStaffWorker(payload()); setFormOpen(false); setEditing(""); await refresh(); setMessage(editing ? "تم حفظ تعديلات الملف." : "تمت إضافة الملف."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const visible = workers.filter((worker) => (filter === "all" || (filter === "published") === worker.is_published) && `${worker.public_name} ${worker.public_reference} ${worker.nationality} ${worker.skill_names.join(" ")}`.toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar")));
  const published = workers.filter((worker) => worker.is_published).length;
  return <main className="page-container page-content admin-resource-page"><header className="admin-resource-heading"><PageHeading title="ملفات العاملات" text="إدارة الملف التعريفي العام. بيانات الملف لا تثبت التوفر أو الجاهزية التشغيلية أو تخصيص العاملة."/>{canAdd ? <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus"/>إضافة ملف</button> : null}</header>
    <section className="admin-resource-metrics" aria-label="ملخص ملفات العاملات"><article><span>إجمالي الملفات</span><strong>{workers.length}</strong><small>ملفات محفوظة</small></article><article><span>منشور</span><strong>{published}</strong><small>مرئي في الكتالوج</small></article><article><span>مسودة</span><strong>{workers.length - published}</strong><small>غير منشور</small></article><article><span>خبرة مسجلة</span><strong>{workers.length ? (workers.reduce((total, item) => total + item.experience_years, 0) / workers.length).toFixed(1) : "0"}</strong><small>متوسط السنوات في الملفات</small></article></section>
    <section className="admin-resource-surface"><header className="admin-resource-toolbar"><div><h2>سجل الملفات</h2><p>استخدمي البحث والحالة للعثور على الملف المطلوب.</p></div><div className="admin-resource-controls"><label className="admin-resource-search"><Icon name="search"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="الاسم أو الجنسية أو المهارة" aria-label="البحث في ملفات العاملات"/></label><select aria-label="تصفية الملفات" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">كل الحالات</option><option value="published">منشور</option><option value="draft">مسودة</option></select></div></header>
      {error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="admin-inline-success" role="status">{message}</p> : null}
      {loading ? <div className="admin-resource-empty" role="status">جارٍ تحميل الملفات…</div> : visible.length ? <div className="admin-resource-card-grid">{visible.map((worker) => <article className="admin-resource-card admin-worker-card" key={worker.id}><div className="admin-worker-avatar" aria-hidden="true">{worker.public_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</div><div className="admin-resource-card-content"><div className="admin-card-overline"><span>{worker.public_reference}</span><span className={`admin-state-pill ${worker.is_published ? "is-active" : "is-draft"}`}>{worker.is_published ? "منشور" : "مسودة"}</span></div><h3>{worker.public_name}</h3><p>{worker.nationality} · {worker.experience_years} سنوات خبرة</p><div className="admin-worker-skills">{worker.skill_names.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}{!worker.skill_names.length ? <span>لم تُسجل مهارات</span> : null}</div><div className="admin-resource-card-actions">{canChange ? <><button className="button button-outline button-compact" type="button" onClick={() => edit(worker)}>تعديل الملف</button><button className="button button-outline button-compact" type="button" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await platformApi.updateStaffWorker(worker.id, { is_published: !worker.is_published }); await refresh(); setMessage(worker.is_published ? "تم إلغاء نشر الملف." : "تم نشر الملف."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } }}>{worker.is_published ? "إلغاء النشر" : "نشر الملف"}</button></> : <span className="platform-muted">عرض فقط</span>}</div></div></article>)}</div> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="users" size={24}/></span><h3>{workers.length ? "لا توجد نتائج مطابقة" : "لا توجد ملفات محفوظة"}</h3><p>{workers.length ? "عدّلي البحث أو اختاري حالة أخرى." : "أضيفي ملفًا بعد اعتماد بياناته العامة."}</p>{!workers.length && canAdd ? <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus"/>إضافة ملف</button> : null}</div>}
    </section>
    <p className="platform-muted">لا تعرض هذه الصفحة قرارات التوظيف أو الجاهزية أو التوفر التشغيلي؛ تلك facts تحتاج وحدات تشغيلية معتمدة.</p>
    <FormModal open={formOpen} title={editing ? "تعديل ملف العاملة" : "إضافة ملف عاملة"} description="أدخلي البيانات العامة المعتمدة فقط. لا تضيفي بيانات هوية أو مستندات حساسة هنا." onClose={() => setFormOpen(false)}><form className="platform-form admin-modal-form" onSubmit={save}><div className="platform-form-grid"><label className="field"><span>مرجع عام</span><input value={form.public_reference} maxLength={80} onChange={(event) => setForm({ ...form, public_reference: event.target.value })} required/></label><label className="field"><span>الاسم المعروض</span><input value={form.public_name} maxLength={120} onChange={(event) => setForm({ ...form, public_name: event.target.value })} required/></label><label className="field"><span>الجنسية</span><input value={form.nationality} maxLength={80} onChange={(event) => setForm({ ...form, nationality: event.target.value })} required/></label><label className="field"><span>سنوات الخبرة</span><input type="number" min="0" max="60" value={form.experience_years} onChange={(event) => setForm({ ...form, experience_years: Number(event.target.value) })}/></label></div><label className="field"><span>اللغات، افصلي بينها بفاصلة</span><input value={form.languages} onChange={(event) => setForm({ ...form, languages: event.target.value })}/></label><label className="field"><span>المهارات، افصلي بينها بفاصلة</span><input value={form.skill_names} onChange={(event) => setForm({ ...form, skill_names: event.target.value })}/></label><label className="field"><span>نبذة عامة</span><textarea maxLength={800} value={form.biography} onChange={(event) => setForm({ ...form, biography: event.target.value })}/></label><label className="field"><span>رابط صورة عامة، اختياري</span><input type="url" value={form.portrait_url} onChange={(event) => setForm({ ...form, portrait_url: event.target.value })}/></label><fieldset className="platform-permission-list"><legend>الخدمات المرتبطة بالملف</legend>{services.length ? services.map((service) => <label key={service.id}><input type="checkbox" checked={form.services.includes(service.id)} onChange={(event) => setForm({ ...form, services: event.target.checked ? [...form.services, service.id] : form.services.filter((id) => id !== service.id) })}/>{service.name}</label>) : <p className="platform-muted">أضيفي خدمة قبل ربط الملف بها.</p>}</fieldset><label className="platform-check"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm({ ...form, is_published: event.target.checked })}/> نشر الملف العام</label>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={busy || (editing ? !canChange : !canAdd)}>{busy ? "جارٍ الحفظ…" : editing ? "حفظ التعديلات" : "إضافة الملف"}</button><button type="button" className="button button-outline" disabled={busy} onClick={() => setFormOpen(false)}>إلغاء</button></div></form></FormModal>
  </main>;
}

function StaffRequests({ kind, account }: { kind: "recruitment" | "rentals"; account: PlatformUser }) {
  const [items, setItems] = useState<AnyRequest[]>([]);
  const [services, setServices] = useState<PublicService[]>([]);
  const [customers, setCustomers] = useState<StaffCustomer[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [nationality, setNationality] = useState("");
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "submitted" | "under_review" | "closed">("all");
  const [status, setStatus] = useState<"submitted" | "under_review" | "closed">("under_review");
  const [updateMessage, setUpdateMessage] = useState("");
  const [visible, setVisible] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const addAllowed = account.role === "owner" || account.permissions.includes(`${kind}.add_${kind === "rentals" ? "rentalrequest" : "recruitmentrequest"}`);
  const changeAllowed = account.role === "owner" || account.permissions.includes(`${kind}.change_${kind === "rentals" ? "rentalrequest" : "recruitmentrequest"}`);
  const serviceKind = kind === "recruitment" ? "recruitment" : "rental";
  const selectedItem = items.find((item) => item.id === selected) ?? null;
  const refresh = async () => {
    const result = kind === "recruitment" ? await platformApi.staffRecruitmentRequests() : await platformApi.staffRentalRequests();
    setItems(result.results);
  };
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [result, servicePage] = await Promise.all([
          kind === "recruitment" ? platformApi.staffRecruitmentRequests() : platformApi.staffRentalRequests(),
          platformApi.services(),
        ]);
        if (active) { setItems(result.results); setServices(servicePage.results.filter((item) => item.kind === serviceKind)); }
      } catch (reason) {
        if (active) setError(errorMessage(reason));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [kind, serviceKind]);
  useEffect(() => {
    if (!createOpen || !addAllowed) return;
    let active = true;
    const timer = window.setTimeout(() => {
      platformApi.staffCustomers(customerSearch).then((page) => { if (active) setCustomers(page.results); }).catch((reason) => { if (active) setError(errorMessage(reason)); });
    }, customerSearch ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [addAllowed, createOpen, customerSearch]);
  const openCreate = () => { setError(""); setMessage(""); setCustomerId(""); setCustomerSearch(""); setServiceId(""); setNote(""); setNationality(""); setStartsAt(""); setEndsAt(""); setCreateOpen(true); };
  const create = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setError(""); setMessage(""); try { const created = kind === "recruitment" ? await platformApi.createStaffRecruitmentRequest(Number(customerId), { service_id: serviceId, nationality_preference: nationality, customer_note: note }) : await platformApi.createStaffRentalRequest(Number(customerId), { service_id: serviceId, starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString(), customer_note: note }); setCreateOpen(false); setSelected(created.id); await refresh(); setMessage("تم إنشاء الطلب في حالة المراجعة الأولية. لا يعني ذلك عقدًا أو دفعًا أو تخصيصًا."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const update = async (event: React.FormEvent) => { event.preventDefault(); if (!selected) return; setBusy(true); setError(""); setMessage(""); try { if (kind === "recruitment") await platformApi.updateRecruitmentRequest(selected, { status_after: status, message: updateMessage, customer_visible: visible }); else await platformApi.updateRentalRequest(selected, { status_after: status, message: updateMessage, customer_visible: visible }); setUpdateMessage(""); setUpdateOpen(false); await refresh(); setMessage("تم تسجيل تحديث الطلب."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const filtered = items.filter((item) => (filter === "all" || item.status === filter) && `${item.id} ${item.service_name} ${item.customer_id ?? ""}`.toLocaleLowerCase("ar").includes(query.trim().toLocaleLowerCase("ar")));
  const counts = { submitted: items.filter((item) => item.status === "submitted").length, under_review: items.filter((item) => item.status === "under_review").length, closed: items.filter((item) => item.status === "closed").length };
  return <main className="page-container page-content admin-resource-page"><header className="admin-resource-heading"><PageHeading title={kind === "recruitment" ? "متابعة طلبات الاستقدام" : "متابعة طلبات التأجير"} text="قراءة حالة الطلب وتسجيل التحديثات التي تظهر للعميل. الإجراء لا ينشئ عقدًا أو إثبات دفع أو تخصيصًا."/>{addAllowed ? <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus"/>إضافة طلب لعميل</button> : null}</header>
    <section className="admin-resource-metrics" aria-label="ملخص الطلبات"><article><span>إجمالي الطلبات</span><strong>{items.length}</strong><small>السجل المحمل من النظام</small></article><article><span>وصلت للمراجعة</span><strong>{counts.submitted}</strong><small>بانتظار الاستلام</small></article><article><span>قيد المراجعة</span><strong>{counts.under_review}</strong><small>تحتاج متابعة</small></article><article><span>مغلقة</span><strong>{counts.closed}</strong><small>بحالة مغلقة</small></article></section>
    {error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="admin-inline-success" role="status">{message}</p> : null}
    <section className="admin-request-layout"><div className="admin-resource-surface"><header className="admin-resource-toolbar"><div><h2>سجل الطلبات</h2><p>{filtered.length} من {items.length} طلب</p></div><div className="admin-resource-controls"><label className="admin-resource-search"><Icon name="search"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="رقم الطلب أو الخدمة" aria-label="البحث في الطلبات"/></label><select aria-label="تصفية حالة الطلب" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">كل الحالات</option><option value="submitted">وصلت للمراجعة</option><option value="under_review">قيد المراجعة</option><option value="closed">مغلقة</option></select></div></header>
      {loading ? <div className="admin-resource-empty" role="status">جارٍ تحميل سجل الطلبات…</div> : filtered.length ? <div className="admin-request-list">{filtered.map((item) => <button className={`admin-request-row ${selected === item.id ? "is-selected" : ""}`} key={item.id} type="button" onClick={() => { setSelected(item.id); setStatus(item.status); }}><span className={`admin-request-kind is-${kind}`}><Icon name={kind === "recruitment" ? "file" : "calendar"}/></span><span className="admin-request-copy"><strong>{item.service_name}</strong><small>طلب #{item.id.slice(0, 8).toUpperCase()} · العميل #{item.customer_id ?? "—"}</small></span><span className={`admin-state-pill is-${item.status}`}>{statusLabel(item.status)}</span><time>{formatDate(item.created_at)}</time></button>)}</div> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="file" size={24}/></span><h3>{items.length ? "لا توجد نتائج مطابقة" : "لا توجد طلبات في هذا القسم"}</h3><p>{items.length ? "عدّلي البحث أو حالة العرض." : "ستظهر الطلبات هنا بعد إرسالها أو إضافتها لعميل مسجل."}</p></div>}</div>
      <aside className="admin-request-detail">{selectedItem ? <><header><div><span className="eyebrow">تفاصيل الطلب</span><h2>{selectedItem.service_name}</h2><small>#{selectedItem.id}</small></div><span className={`admin-state-pill is-${selectedItem.status}`}>{statusLabel(selectedItem.status)}</span></header><div className="admin-request-facts"><div><span>العميل</span><strong>#{selectedItem.customer_id ?? "—"}</strong></div><div><span>تاريخ الإنشاء</span><strong>{formatDate(selectedItem.created_at)}</strong></div>{"starts_at" in selectedItem ? <><div><span>بداية الفترة المطلوبة</span><strong>{formatDate(selectedItem.starts_at)}</strong></div><div><span>نهاية الفترة المطلوبة</span><strong>{formatDate(selectedItem.ends_at)}</strong></div></> : selectedItem.nationality_preference ? <div><span>الجنسية المفضلة</span><strong>{selectedItem.nationality_preference}</strong></div> : null}</div>{selectedItem.customer_note ? <div className="admin-request-note"><span>ملاحظة العميل</span><p>{selectedItem.customer_note}</p></div> : null}<div className="admin-request-update-preview"><h3>تحديثات محفوظة</h3>{selectedItem.updates.length ? <ol className="platform-updates">{selectedItem.updates.map((item) => <li key={item.id}><strong>{item.status_after ? statusLabel(item.status_after) : "تحديث"}</strong><span>{item.message}</span><time>{formatDate(item.created_at)}</time></li>)}</ol> : <p className="platform-muted">لا توجد تحديثات بعد.</p>}</div>{changeAllowed ? <button className="button button-primary button-wide" type="button" onClick={() => { setStatus(selectedItem.status); setUpdateOpen(true); }}>إضافة تحديث للطلب</button> : <p className="platform-muted">صلاحيتك تتيح الاطلاع فقط.</p>}<p className="admin-request-boundary">حالة الطلب منفصلة عن العقد والدفع والتسليم وتخصيص العاملة.</p></> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="file" size={24}/></span><h3>اختاري طلبًا لعرض تفاصيله</h3><p>ستظهر هنا بيانات الخدمة والفترة والتحديثات المحفوظة.</p></div>}</aside></section>
    <FormModal open={createOpen} title="إضافة طلب لعميل مسجل" description="هذا ينشئ طلبًا للمراجعة فقط؛ لا يسجل عقدًا أو دفعًا أو حجزًا مؤكدًا." onClose={() => setCreateOpen(false)}><form className="platform-form admin-modal-form" onSubmit={create}><label className="field"><span>ابحثي عن العميل</span><input value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} placeholder="الاسم أو البريد أو الجوال" aria-label="البحث عن عميل مسجل"/></label><label className="field"><span>العميل</span><select value={customerId} onChange={(event) => setCustomerId(event.target.value)} required><option value="">اختاري عميلًا مسجلًا</option>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.full_name} · {customer.email}</option>)}</select></label><label className="field"><span>الخدمة المنشورة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)} required><option value="">اختاري خدمة</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>{kind === "recruitment" ? <label className="field"><span>الجنسية المفضلة، اختياري</span><input maxLength={80} value={nationality} onChange={(event) => setNationality(event.target.value)}/></label> : <div className="platform-form-grid"><label className="field"><span>بداية الفترة المطلوبة</span><input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required/></label><label className="field"><span>نهاية الفترة المطلوبة</span><input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required/></label></div>}<label className="field"><span>ملاحظة الطلب</span><textarea maxLength={1200} value={note} onChange={(event) => setNote(event.target.value)}/></label>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={busy || !services.length}>{busy ? "جارٍ إنشاء الطلب…" : "إنشاء للمراجعة"}</button><button type="button" className="button button-outline" disabled={busy} onClick={() => setCreateOpen(false)}>إلغاء</button></div></form></FormModal>
    <FormModal open={updateOpen} title="تسجيل تحديث للطلب" description="التحديث يحفظ حالة الطلب والرسالة، ولا يمثل تحققًا من أي مرحلة أخرى." onClose={() => setUpdateOpen(false)}><form className="platform-form admin-modal-form" onSubmit={update}><label className="field"><span>الحالة</span><select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="submitted">وصل للمراجعة</option><option value="under_review">قيد المراجعة</option><option value="closed">مغلق</option></select></label><label className="field"><span>رسالة التحديث</span><textarea maxLength={1500} value={updateMessage} onChange={(event) => setUpdateMessage(event.target.value)} required/></label><label className="platform-check"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)}/> إظهار الرسالة للعميل</label>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ التحديث"}</button><button type="button" className="button button-outline" disabled={busy} onClick={() => setUpdateOpen(false)}>إلغاء</button></div></form></FormModal>
  </main>;
}

type StaffPresetKey = "full" | "general" | "customer_service" | "operations" | "finance" | "custom";

const STAFF_PRESETS: Array<{ key: Exclude<StaffPresetKey, "custom">; title: string; description: string }> = [
  { key: "full", title: "موظف شامل", description: "كل صلاحيات وحدات الموظفين المتاحة، دون أدوات المالك." },
  { key: "general", title: "موظف عام", description: "عرض وإضافة وتعديل بيانات التشغيل دون حذف." },
  { key: "customer_service", title: "خدمة العملاء", description: "العمل على بيانات العملاء وطلبات الاستقدام والتأجير." },
  { key: "operations", title: "التشغيل والملفات", description: "الخدمات والعاملات والطلبات التشغيلية ذات الصلة." },
  { key: "finance", title: "المحاسبة والمالية", description: "غير متاح: لا توجد صلاحيات مالية قابلة للإسناد حاليًا." },
];

function presetPermissions(key: Exclude<StaffPresetKey, "custom">, choices: PermissionChoice[]) {
  if (key === "finance") return [];
  return choices.filter((item) => {
    const [app, codename = ""] = item.code.split(".");
    const action = codename.split("_")[0];
    if (key === "full") return true;
    if (key === "general") return action !== "delete";
    if (action === "delete") return false;
    if (key === "customer_service") return ["customers", "recruitment", "rentals"].includes(app);
    return ["catalog", "workforce", "recruitment", "rentals"].includes(app);
  }).map((item) => item.code);
}

function inferStaffPreset(permissions: string[], choices: PermissionChoice[]): StaffPresetKey {
  const normalized = [...new Set(permissions)].sort();
  const match = STAFF_PRESETS.filter((preset) => preset.key !== "finance").find((preset) => {
    const expected = [...new Set(presetPermissions(preset.key, choices))].sort();
    return normalized.length === expected.length && normalized.every((code, index) => code === expected[index]);
  });
  return match?.key ?? "custom";
}

function permissionGroups(choices: PermissionChoice[]) {
  return choices.reduce<Record<string, PermissionChoice[]>>((groups, choice) => {
    (groups[choice.group] ??= []).push(choice);
    return groups;
  }, {});
}

function PermissionSelection({ choices, selected, onToggle }: { choices: PermissionChoice[]; selected: string[]; onToggle: (code: string, checked: boolean) => void }) {
  const groups = permissionGroups(choices);
  return <div className="team-permission-groups">{Object.entries(groups).map(([group, items]) => <fieldset className="team-permission-group" key={group}><legend>{group}<span>{items.filter((item) => selected.includes(item.code)).length} محددة</span></legend>{items.map((item) => <label className="team-permission-option" key={item.code}><input type="checkbox" checked={selected.includes(item.code)} onChange={(event) => onToggle(item.code, event.target.checked)}/><span><strong>{item.label}</strong></span></label>)}</fieldset>)}</div>;
}

function PresetPicker({ choices, onChoose, current }: { choices: PermissionChoice[]; onChoose: (key: StaffPresetKey, codes: string[]) => void; current: StaffPresetKey }) {
  return <section className="staff-role-presets" aria-label="اختيار مجموعة صلاحيات جاهزة"><div className="staff-role-presets-heading"><div><h3>اختيار سريع للدور</h3><p>تُطبق الحزمة على صلاحيات الوحدات الحالية فقط. صلاحيات المالك غير قابلة للإسناد.</p></div><span>{current === "custom" ? "تخصيص يدوي" : STAFF_PRESETS.find((preset) => preset.key === current)?.title}</span></div><div className="staff-role-preset-grid">{STAFF_PRESETS.map((preset) => { const unavailable = preset.key === "finance"; const codes = presetPermissions(preset.key, choices); return <button key={preset.key} className={`staff-role-preset ${current === preset.key ? "is-selected" : ""} ${unavailable ? "is-unavailable" : ""}`} type="button" disabled={unavailable || !choices.length} aria-pressed={current === preset.key} onClick={() => onChoose(preset.key, codes)}><strong>{preset.title}</strong><span>{preset.description}</span>{unavailable ? <small>يتطلب إضافة وحدة وصلاحيات مالية معتمدة</small> : <small>{codes.length} صلاحية من النظام</small>}</button>; })}</div></section>;
}

function PermissionEditor({ staff, choices, onSave, onStatus }: { staff: StaffAccount; choices: PermissionChoice[]; onSave: (permissions: string[]) => Promise<void>; onStatus: () => Promise<void> }) {
  const [permissions, setPermissions] = useState(staff.permissions);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inferred = inferStaffPreset(staff.permissions, choices);
  const save = async () => { setBusy(true); setError(""); try { await onSave(permissions); setOpen(false); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const changeStatus = async () => { setBusy(true); setError(""); try { await onStatus(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  return <article className="admin-team-card"><span className={`admin-team-avatar ${staff.is_active ? "" : "is-inactive"}`} aria-hidden="true">{staff.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span><div className="admin-team-copy"><div className="staff-card-title"><h3>{staff.full_name}</h3><span className={`admin-state-pill ${staff.is_active ? "is-active" : "is-draft"}`}>{staff.is_active ? "حساب نشط" : "حساب موقوف"}</span></div><p>{staff.email}</p><div className="staff-card-meta"><span>{staff.permissions.length} صلاحية</span><span>{inferred === "custom" ? "صلاحيات مخصصة" : STAFF_PRESETS.find((preset) => preset.key === inferred)?.title}</span><span>{Object.keys(permissionGroups(choices.filter((item) => staff.permissions.includes(item.code)))).length} أقسام تشغيلية</span></div>{error ? <span className="form-error" role="alert">{error}</span> : null}</div><div className="admin-team-actions"><button className="button button-outline button-compact" type="button" onClick={() => { setPermissions(staff.permissions); setOpen(true); }}>مراجعة الصلاحيات</button><button className={`button button-compact ${staff.is_active ? "button-outline" : "button-primary"}`} type="button" disabled={busy} onClick={changeStatus}>{staff.is_active ? "إيقاف الحساب" : "إعادة التفعيل"}</button></div><FormModal open={open} title={`صلاحيات ${staff.full_name}`} description="اختاري مجموعة جاهزة أو خصصي الصلاحيات قسمًا قسمًا. كل تغيير يسجل باسم المالك وتاريخه." onClose={() => setOpen(false)}><div className="admin-modal-form staff-permission-modal"><PresetPicker choices={choices} current={inferStaffPreset(permissions, choices)} onChoose={(_, codes) => setPermissions(codes)}/><PermissionSelection choices={choices} selected={permissions} onToggle={(code, checked) => setPermissions((current) => checked ? [...new Set([...current, code])] : current.filter((value) => value !== code))}/>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" type="button" disabled={busy} onClick={save}>{busy ? "جارٍ حفظ الصلاحيات…" : "حفظ الصلاحيات"}</button><button className="button button-outline" type="button" disabled={busy} onClick={() => setOpen(false)}>إلغاء</button></div></div></FormModal></article>;
}

function TeamPage() {
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [choices, setChoices] = useState<PermissionChoice[]>([]);
  const [audit, setAudit] = useState<StaffPermissionAuditEvent[]>([]);
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [selectedPreset, setSelectedPreset] = useState<StaffPresetKey>("general");
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [presetFilter, setPresetFilter] = useState<"all" | StaffPresetKey>("all");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const refresh = async () => { const [accounts, permissionList, events] = await Promise.all([platformApi.staffAccounts(), platformApi.permissionChoices(), platformApi.staffAccountAudit()]); setStaff(accounts); setChoices(permissionList); setAudit(events); };
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [accounts, permissionList, events] = await Promise.all([platformApi.staffAccounts(), platformApi.permissionChoices(), platformApi.staffAccountAudit()]);
        if (active) { setStaff(accounts); setChoices(permissionList); setAudit(events); }
      } catch (reason) {
        if (active) setError(errorMessage(reason));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);
  const active = staff.filter((item) => item.is_active).length;
  const noAccess = staff.filter((item) => item.permissions.length === 0).length;
  const filtered = staff.filter((item) => {
    const matchesQuery = `${item.full_name} ${item.email}`.toLocaleLowerCase("ar").includes(query.trim().toLocaleLowerCase("ar"));
    const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? item.is_active : !item.is_active);
    const matchesPreset = presetFilter === "all" || inferStaffPreset(item.permissions, choices) === presetFilter;
    return matchesQuery && matchesStatus && matchesPreset;
  });
  const groupCoverage = Object.entries(permissionGroups(choices)).map(([group, list]) => ({ group, count: staff.filter((item) => item.permissions.some((code) => list.some((choice) => choice.code === code))).length }));
  const create = async (event: React.FormEvent) => { event.preventDefault(); setBusy(true); setError(""); setMessage(""); try { await platformApi.createStaffAccount({ ...form, permissions: selectedPermissions }); setForm({ full_name: "", email: "", password: "" }); setSelectedPermissions(presetPermissions("general", choices)); setSelectedPreset("general"); setFormOpen(false); await refresh(); setMessage("تم إنشاء حساب الموظف وتسجيل العملية في سجل الوصول."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const openCreate = () => { setError(""); setMessage(""); setForm({ full_name: "", email: "", password: "" }); setSelectedPreset("general"); setSelectedPermissions(presetPermissions("general", choices)); setFormOpen(true); };
  const choosePreset = (key: StaffPresetKey, codes: string[]) => { setSelectedPreset(key); setSelectedPermissions(codes); };
  const togglePermission = (code: string, checked: boolean) => { setSelectedPreset("custom"); setSelectedPermissions((current) => checked ? [...new Set([...current, code])] : current.filter((value) => value !== code)); };
  return <main className="page-container page-content admin-resource-page staff-management-page"><header className="admin-resource-heading"><PageHeading title="الفريق والصلاحيات" text="إدارة حسابات الموظفين وحالة الدخول ونطاق العمل. صلاحيات المالك مستقلة ولا تظهر ضمن أدوار الموظفين."/><button className="button button-primary staff-add-button" type="button" onClick={openCreate}><Icon name="plus"/>إضافة موظف</button></header>
    {error ? <p className="form-error staff-page-error" role="alert">{error}</p> : null}{message ? <p className="admin-inline-success" role="status">{message}</p> : null}
    <section className="staff-summary-grid" aria-label="مؤشرات حسابات الموظفين"><article><span className="staff-summary-icon"><Icon name="team"/></span><div><small>حسابات الموظفين</small><strong>{staff.length}</strong><p>إجمالي الحسابات المسجلة</p></div></article><article><span className="staff-summary-icon is-green"><Icon name="check"/></span><div><small>قادرة على تسجيل الدخول</small><strong>{active}</strong><p>حسابات نشطة حاليًا</p></div></article><article><span className="staff-summary-icon is-amber"><Icon name="warning"/></span><div><small>حسابات موقوفة</small><strong>{staff.length - active}</strong><p>لا يمكنها بدء جلسة</p></div></article><article><span className="staff-summary-icon is-muted"><Icon name="shield"/></span><div><small>دون صلاحيات تشغيل</small><strong>{noAccess}</strong><p>تحتاج مراجعة نطاق الوصول</p></div></article></section>
    <section className="staff-insight-grid"><article className="staff-insight-card"><header><div><span className="eyebrow">توزيع الوصول</span><h2>تغطية الأقسام</h2></div><span>{staff.length} موظف</span></header>{loading ? <p className="platform-muted">جارٍ تحميل البيانات…</p> : groupCoverage.length ? <div className="staff-coverage-list">{groupCoverage.map(({ group, count }) => <div className="staff-coverage-row" key={group}><span>{group}</span><div><i style={{ width: `${staff.length ? Math.max(count ? 6 : 0, count / staff.length * 100) : 0}%` }}/></div><strong>{count}</strong></div>)}</div> : <p className="platform-muted">لا توجد صلاحيات تشغيل قابلة للإسناد في النظام.</p>}<p className="staff-insight-note">يمثل الرقم موظفين لديهم صلاحية واحدة على الأقل في القسم؛ لا يقيس الأداء أو حجم العمل.</p></article><article className="staff-insight-card staff-audit-card"><header><div><span className="eyebrow">سجل موثق</span><h2>آخر تغييرات الحسابات</h2></div><span>{audit.length} عملية</span></header>{loading ? <p className="platform-muted">جارٍ تحميل السجل…</p> : audit.length ? <ol className="staff-audit-list">{audit.slice(0, 7).map((event) => <li key={event.id}><span className="staff-audit-marker"><Icon name={event.action === "created" ? "plus" : event.action === "deactivated" ? "warning" : "shield"} size={15}/></span><div><strong>{event.action_label}{event.permission_label ? ` · ${event.permission_label}` : ""}</strong><p>{event.staff_name} · نفذها {event.actor_name}</p><time>{formatDate(event.created_at)}</time></div></li>)}</ol> : <div className="staff-audit-empty"><Icon name="file" size={18}/><p>لا توجد تغييرات مسجلة بعد.</p></div>}</article></section>
    <section className="admin-resource-surface staff-roster-surface"><header className="admin-resource-toolbar staff-roster-toolbar"><div><span className="eyebrow">الوصول اليومي</span><h2>قائمة الموظفين</h2><p>تغييرات الصلاحيات والحالة تحفظ في سجل تدقيق الحسابات.</p></div><div className="staff-roster-filters"><label className="admin-resource-search"><Icon name="search"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث بالاسم أو البريد" aria-label="البحث عن موظف"/></label><label><span className="sr-only">تصفية حالة الحساب</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option value="all">كل الحالات</option><option value="active">نشط</option><option value="inactive">موقوف</option></select></label><label><span className="sr-only">تصفية مجموعة الصلاحيات</span><select value={presetFilter} onChange={(event) => setPresetFilter(event.target.value as typeof presetFilter)}><option value="all">كل مجموعات الوصول</option><option value="full">موظف شامل</option><option value="general">موظف عام</option><option value="customer_service">خدمة العملاء</option><option value="operations">التشغيل والملفات</option><option value="custom">صلاحيات مخصصة</option></select></label></div></header>
      {!loading ? <p className="staff-result-count">عرض {filtered.length} من {staff.length} حساب</p> : null}
      {loading ? <div className="admin-resource-empty" role="status">جارٍ تحميل حسابات الفريق…</div> : filtered.length ? <div className="admin-team-list">{filtered.map((item) => <PermissionEditor key={item.id} staff={item} choices={choices} onSave={async (permissions) => { await platformApi.updateStaffPermissions(item.id, permissions); await refresh(); }} onStatus={async () => { await platformApi.updateStaffStatus(item.id, !item.is_active); await refresh(); }}/>)}</div> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="team" size={24}/></span><h3>{staff.length ? "لا توجد نتائج مطابقة" : "لم تتم إضافة موظفين"}</h3><p>{staff.length ? "عدّل البحث أو المرشحات." : "أنشئ أول حساب موظف وحدد له مجموعة وصول واضحة."}</p></div>}
    </section><p className="platform-muted staff-credential-note">كلمة المرور الأولية لا تظهر بعد الإنشاء. سلّمها للموظف عبر قناة آمنة؛ لا ترسلها في سجل التدقيق أو الملاحظات.</p>
    <FormModal open={formOpen} title="إضافة موظف إلى الشركة" description="بيانات الحساب ونطاق الوصول. لا يكتسب الموظف صلاحيات المالك." onClose={() => setFormOpen(false)}><form className="platform-form admin-modal-form staff-create-form" onSubmit={create}><section className="staff-form-section"><div className="staff-form-section-heading"><span>01</span><div><h3>بيانات الحساب</h3><p>تستخدم لتسجيل الدخول والتعرّف على الموظف.</p></div></div><div className="staff-identity-fields"><label className="field"><span>الاسم الكامل</span><input maxLength={150} autoComplete="name" value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} placeholder="مثال: سارة أحمد" required/></label><label className="field"><span>البريد الإلكتروني</span><input type="email" autoComplete="off" dir="ltr" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" required/></label><label className="field staff-password-field"><span>كلمة المرور الأولية</span><span className="staff-password-control"><input type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={128} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="12 حرفًا على الأقل" required/><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}>{showPassword ? "إخفاء" : "إظهار"}</button></span><small>كلمة المرور لا تُعرض للمالك مجددًا بعد إنشاء الحساب.</small></label></div></section><section className="staff-form-section"><div className="staff-form-section-heading"><span>02</span><div><h3>مجموعة الوصول</h3><p>اختيار جاهز ثم تعديل التفاصيل عند الحاجة.</p></div></div><PresetPicker choices={choices} current={selectedPreset} onChoose={choosePreset}/></section><section className="staff-form-section"><div className="staff-form-section-heading"><span>03</span><div><h3>مراجعة الصلاحيات</h3><p>المعاني بالعربية ومقسمة حسب جزء العمل. اختيار «حذف» يحتاج عناية خاصة.</p></div></div><PermissionSelection choices={choices} selected={selectedPermissions} onToggle={togglePermission}/></section>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="staff-form-assurance"><Icon name="shield" size={18}/><p>الأدوار الجاهزة اختصارات للاختيار فقط. يظل الخادم صاحب قرار السماح، وإعدادات المالك لا تُعرض للموظفين.</p></div><div className="button-row staff-form-actions"><button className="button button-primary" disabled={busy || !form.full_name.trim() || !form.email.trim() || form.password.length < 12 || !choices.length}>{busy ? "جارٍ إنشاء الحساب…" : "إنشاء حساب الموظف"}</button><button className="button button-outline" type="button" disabled={busy} onClick={() => setFormOpen(false)}>إلغاء</button></div></form></FormModal>
  </main>;
}

function BrandingPage() {
  const { branding, setBranding } = useDashboardBranding();
  const [form, setForm] = useState<OwnerBranding>({ ...branding, website_colors: { ...DEFAULT_WEBSITE_COLORS } });
  const [activePalette, setActivePalette] = useState<"website" | "dashboard">("website");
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
  const changeWebsiteColor = (key: keyof WebsiteColors, value: string) => setForm((current) => ({ ...current, website_colors: { ...current.website_colors, [key]: value.toUpperCase() } }));
  const save = async (scope: "identity" | "website" | "dashboard") => {
    setBusy(true); setError(""); setMessage("");
    try {
      const input = scope === "identity" ? { company_name: form.company_name, brand_mark: form.brand_mark } : scope === "website" ? { website_colors: form.website_colors } : { colors: form.colors };
      const updated = await platformApi.updateOwnerBranding(input);
      setBranding(updated); setForm(updated);
      window.dispatchEvent(new CustomEvent("platform:branding-updated", { detail: updated }));
      setMessage(scope === "website" ? "حُفظت ألوان الموقع العام وتُطبق على صفحاته." : scope === "dashboard" ? "حُفظت ألوان لوحة المدير والموظفين فقط." : "حُفظ اسم الشركة وعلامتها في الموقع واللوحات.");
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  };
  const dashboardPreviewStyle = { "--dash-primary": form.colors.primary, "--dash-primary-hover": form.colors.primary_hover, "--dash-sidebar": form.colors.sidebar_background, "--dash-sidebar-text": form.colors.sidebar_text, "--dash-header": form.colors.header_background, "--dash-page": form.colors.page_background, "--dash-surface": form.colors.surface_background, "--dash-text": form.colors.text, "--dash-muted": form.colors.muted, "--dash-border": form.colors.border } as React.CSSProperties;
  const websitePreviewStyle = websiteThemeStyle(form.website_colors);
  return <main className="page-container page-content dashboard-branding-page"><PageHeading title="هوية الشركة" text="تحكم بلون الموقع العام ولوحات الشركة كلٌّ على حدة. التعديلات محفوظة في حساب الشركة وتظهر للمستخدمين بعد التحديث."/>
    <section className="dashboard-branding-identity-panel"><header><div><span className="eyebrow">هوية مشتركة</span><h2>اسم الشركة وعلامتها</h2><p>تظهر في الهيدر العام وهيدر لوحة الشركة.</p></div><Icon name="sparkle" size={22}/></header><div className="dashboard-branding-identity"><label className="field"><span>اسم الشركة</span><input maxLength={100} minLength={2} value={form.company_name} onChange={(event) => setForm({ ...form, company_name: event.target.value })} required/></label><label className="field"><span>علامة نصية قصيرة</span><input dir="auto" maxLength={6} minLength={2} value={form.brand_mark} onChange={(event) => setForm({ ...form, brand_mark: event.target.value })} required/><small>حرفان إلى ستة أحرف.</small></label><button className="button button-primary" type="button" disabled={busy || form.company_name.trim().length < 2 || form.brand_mark.trim().length < 2} onClick={() => void save("identity")}>{busy ? "جارٍ الحفظ…" : "حفظ الاسم والعلامة"}</button></div></section>
    <div className="branding-scope-tabs" role="tablist" aria-label="نطاق تخصيص الألوان"><button type="button" role="tab" aria-selected={activePalette === "website"} className={activePalette === "website" ? "is-active" : ""} onClick={() => { setActivePalette("website"); setError(""); setMessage(""); }}><span>01</span><strong>الموقع العام</strong><small>الهيدر، الصفحات، البطاقات والتذييل</small></button><button type="button" role="tab" aria-selected={activePalette === "dashboard"} className={activePalette === "dashboard" ? "is-active" : ""} onClick={() => { setActivePalette("dashboard"); setError(""); setMessage(""); }}><span>02</span><strong>بوابة الشركة</strong><small>لوحة المدير والموظفين فقط</small></button></div>
    {activePalette === "website" ? <section className="dashboard-branding-layout branding-scope-panel" role="tabpanel"><div className="dashboard-branding-editor"><Panel title="ألوان الموقع العام"><p className="platform-muted">تتحكم هذه المجموعة بمظهر صفحات العميل العامة، بما فيها الأزرار والعناوين والبطاقات وتذييل الموقع. لا تغيّر ألوان لوحة التحكم.</p><div className="dashboard-color-grid">{(Object.keys(WEBSITE_COLOR_LABELS) as Array<keyof WebsiteColors>).map((key) => <label className="dashboard-color-field" key={key}><span>{WEBSITE_COLOR_LABELS[key]}</span><span className="dashboard-color-control"><input type="color" value={form.website_colors[key]} onChange={(event) => changeWebsiteColor(key, event.target.value)} aria-label={WEBSITE_COLOR_LABELS[key]}/><input className="dashboard-color-hex" value={form.website_colors[key]} maxLength={7} pattern="#[0-9A-Fa-f]{6}" onChange={(event) => changeWebsiteColor(key, event.target.value)} aria-label={`رمز لون ${WEBSITE_COLOR_LABELS[key]}`}/></span></label>)}</div><div className="dashboard-branding-actions"><button className="button button-primary" type="button" disabled={busy} onClick={() => void save("website")}>{busy ? "جارٍ الحفظ…" : "حفظ ألوان الموقع"}</button><button className="button button-outline" type="button" disabled={busy} onClick={() => setForm((current) => ({ ...current, website_colors: { ...DEFAULT_WEBSITE_COLORS } }))}>استعادة ألوان الموقع</button></div></Panel></div><aside className="dashboard-branding-preview"><span className="dashboard-branding-preview-label">معاينة الموقع العام</span><div className="public-brand-preview" style={websitePreviewStyle}><header><span>{form.brand_mark}</span><strong>{form.company_name}</strong><nav><i/><i/><i/></nav></header><section><small>واجهة العميل</small><h3>الخدمات والعاملات</h3><p>معاينة للخلفية والبطاقات والأزرار في الموقع.</p><button type="button">ابدأ طلبك</button></section><footer>تذييل الموقع العام</footer></div><p className="platform-muted">تُطبق الألوان على نطاق الموقع العام فقط.</p></aside></section> : <section className="dashboard-branding-layout branding-scope-panel" role="tabpanel"><div className="dashboard-branding-editor"><Panel title="ألوان لوحة الشركة"><p className="platform-muted">تتحكم هذه المجموعة بهيدر لوحة التحكم وقائمتها الجانبية ومساحاتها وأزرارها. لا تغيّر ألوان الموقع العام.</p><div className="dashboard-color-grid">{(Object.keys(DASHBOARD_COLOR_LABELS) as Array<keyof DashboardBranding["colors"]>).map((key) => <label className="dashboard-color-field" key={key}><span>{DASHBOARD_COLOR_LABELS[key]}</span><span className="dashboard-color-control"><input type="color" value={form.colors[key]} onChange={(event) => changeColor(key, event.target.value)} aria-label={DASHBOARD_COLOR_LABELS[key]}/><input className="dashboard-color-hex" value={form.colors[key]} maxLength={7} pattern="#[0-9A-Fa-f]{6}" onChange={(event) => changeColor(key, event.target.value)} aria-label={`رمز لون ${DASHBOARD_COLOR_LABELS[key]}`}/></span></label>)}</div><div className="dashboard-branding-actions"><button className="button button-primary" type="button" disabled={busy} onClick={() => void save("dashboard")}>{busy ? "جارٍ الحفظ…" : "حفظ ألوان اللوحة"}</button><button className="button button-outline" type="button" disabled={busy} onClick={() => setForm((current) => ({ ...current, colors: { ...DEFAULT_DASHBOARD_BRANDING.colors } }))}>استعادة ألوان اللوحة</button></div></Panel></div><aside className="dashboard-branding-preview"><span className="dashboard-branding-preview-label">معاينة لوحة الشركة</span><div className="dashboard-brand-preview" style={dashboardPreviewStyle}><header><span>{form.brand_mark}</span><strong>{form.company_name}</strong></header><div className="dashboard-brand-preview-layout"><nav><i/><i/><i/></nav><section><span>مرحبًا بك</span><strong>مساحة إدارة الشركة</strong><p>ألوان لوحة المالك والموظفين.</p><button type="button">زر رئيسي</button><div><i/><i/><i/></div></section></div></div><p className="platform-muted">تُطبق الألوان على لوحات الشركة فقط.</p></aside></section>}
    {error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="dashboard-branding-success" role="status">{message}</p> : null}
  </main>;
}

function Workspace({ path, onLogout, account, accountLoaded }: { path: string; onLogout: () => void; account: Account | null; accountLoaded: boolean }) {
  const router = useRouter();
  const staffAccount = account && isStaff(account) ? account : null;
  const owner = staffAccount?.role === "owner";
  const base = owner ? "/manager" : "/workspace";
  const correctBase = Boolean(staffAccount && (owner ? path.startsWith("/manager") : path.startsWith("/workspace")));
  const section = staffAccount ? path.slice(base.length) || "/" : "/";
  const ownerOnlySection = Boolean(staffAccount && !owner && (section === "/team" || section === "/branding"));
  useEffect(() => { if (accountLoaded && !staffAccount) router.replace("/login"); }, [accountLoaded, router, staffAccount]);
  useEffect(() => { if (staffAccount && !correctBase) router.replace(owner ? "/manager" : "/workspace"); }, [staffAccount, correctBase, owner, router]);
  useEffect(() => { if (ownerOnlySection) router.replace("/workspace"); }, [ownerOnlySection, router]);
  if (!accountLoaded || !staffAccount) return <main className="dashboard-route-loading" role="status"><span className="loading-indicator"/>جار التحقق من صلاحية الدخول…</main>;
  if (!correctBase) return <main className="dashboard-route-loading" role="status"><span className="loading-indicator"/>جار فتح مساحة حسابك…</main>;
  if (ownerOnlySection) return <main className="page-container page-content"><PageHeading title="مساحة المدير فقط" text="هذه الإعدادات لا تظهر لحسابات الموظفين."/><Link className="button button-primary" href="/workspace">العودة إلى مساحة العمل</Link></main>;
  let content: React.ReactNode;
  if (section === "/team" && owner) content = <TeamPage/>;
  else if (section === "/branding" && owner) content = <BrandingPage/>;
  else if (section === "/services") content = <ServiceManagementPage account={staffAccount}/>;
  else if (section === "/workforce") content = <WorkforceManagementPage account={staffAccount}/>;
  else if (section === "/recruitment") content = <StaffRequests kind="recruitment" account={staffAccount}/>;
  else if (section === "/rentals") content = <StaffRequests kind="rentals" account={staffAccount}/>;
  else if (section === "/") content = <WorkspaceHome account={staffAccount} base={base}/>;
  else content = <main className="page-container page-content"><PageHeading title="الصفحة غير متاحة" text="هذه الصفحة غير موجودة ضمن مساحة حسابك."/><Link className="button button-primary" href={base}>العودة إلى اللوحة</Link></main>;
  return <DashboardShell account={staffAccount} path={path} onLogout={onLogout}>{content}</DashboardShell>;
}

export function PlatformApp() {
  const pathname = usePathname();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [websiteBranding, setWebsiteBranding] = useState<WebsiteBranding>({ company_name: DEFAULT_DASHBOARD_BRANDING.company_name, brand_mark: DEFAULT_DASHBOARD_BRANDING.brand_mark, website_colors: { ...DEFAULT_WEBSITE_COLORS } });
  const path = pathname || "/";
  useEffect(() => {
    let active = true;
    platformApi.currentAccount().then((value) => { if (active) setAccount(value); }).catch(() => { if (active) setAccount(null); }).finally(() => { if (active) setAccountLoaded(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    platformApi.branding().then((value) => { if (active) setWebsiteBranding(value); }).catch(() => undefined);
    const onBrandingUpdate = (event: Event) => {
      const value = (event as CustomEvent<OwnerBranding>).detail;
      if (value?.company_name && value.brand_mark && value.website_colors) setWebsiteBranding({ company_name: value.company_name, brand_mark: value.brand_mark, website_colors: value.website_colors });
    };
    window.addEventListener("platform:branding-updated", onBrandingUpdate);
    return () => { active = false; window.removeEventListener("platform:branding-updated", onBrandingUpdate); };
  }, []);
  const logout = async () => { try { await platformApi.logout(); } finally { setAccount(null); router.push("/"); } };
  if (!backendEnabled) return <main className="page-container page-content"><p>وضع API معطل لهذه البيئة.</p></main>;
  if (path.startsWith("/demo")) { router.replace(account && isStaff(account) && account.role === "owner" ? "/manager" : "/workspace"); return null; }
  let content: React.ReactNode;
  if (path === "/login") content = <Login onSignedIn={setAccount}/>;
  else if (path === "/register") content = <Register onRegistered={setAccount}/>;
  else if (path === "/") content = <PublicHomePage/>;
  else if (path.startsWith("/services/")) content = <ServiceDetailPage slug={safeDecodePathSegment(path.slice("/services/".length))}/>;
  else if (path === "/services") content = <ServicesPage account={account}/>;
  else if (path === "/workers") content = <WorkersPage/>;
  else if (path === "/book") content = <BookingPage/>;
  else if (path === "/account") content = !accountLoaded ? <main className="page-container page-content" role="status">جارٍ تحميل الحساب…</main> : account && !isStaff(account) ? <CustomerAccount account={account} onLogout={logout}/> : <main className="page-container page-content"><PageHeading title="حساب العميل" text="تسجيل الدخول مطلوب."/><Link className="button button-primary" href="/login">تسجيل الدخول</Link></main>;
  else if (path.startsWith("/workspace") || path.startsWith("/manager")) content = <Workspace path={path} onLogout={logout} account={account} accountLoaded={accountLoaded}/>;
  else content = <main className="page-container page-content"><PageHeading title="الصفحة غير متاحة" text="لم يتم توصيل هذه الوحدة بالخادم بعد."/><Link className="button button-primary" href="/">الرئيسية</Link></main>;
  const isDashboard = path.startsWith("/workspace") || path.startsWith("/manager");
  return <div className={`app-root ${isDashboard ? "app-root-dashboard" : "app-root-public"}`} style={!isDashboard ? websiteThemeStyle(websiteBranding.website_colors) : undefined}>{!isDashboard ? <><TopBar account={account} onLogout={account ? logout : undefined} branding={websiteBranding} path={path}/>{content}<PublicFooter branding={websiteBranding}/></> : content}</div>;
}
