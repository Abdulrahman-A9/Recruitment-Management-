"use client";

import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { DashboardShell, DEFAULT_DASHBOARD_BRANDING, useDashboardBranding } from "@/components/DashboardShell";
import type { DashboardBranding } from "@/components/DashboardShell";
import { DASHBOARD_COLOR_LABELS, DEFAULT_WEBSITE_COLORS, WEBSITE_COLOR_LABELS } from "@/types/dashboard-branding";
import type { WebsiteColors } from "@/types/dashboard-branding";
import { Icon } from "@/components/ui";
import { CustomerAccountDashboard } from "@/components/CustomerAccountDashboard";
import { PublicWorkerCard } from "@/components/PublicWorkerCard";
import {
  backendEnabled,
  PlatformApiError,
  RENTAL_PERIOD_OPTIONS,
  platformApi,
} from "@/lib/platform-api";
import { isFutureInterval } from "@/lib/period-validation";
import { calculateDemoRentalQuote, formatDemoAmount } from "@/lib/rental-pricing";
import staffRequestStyles from "./StaffRequestCreate.module.css";
import type {
  CustomerProfile,
  MaintenanceMode,
  PublicMaintenanceStatus,
  ManagedService,
  OwnerDashboardSummary,
  AdvertisementInput,
  ManagedAdvertisement,
  PublicAdvertisement,
  PermissionChoice,
  StaffDashboardSummary,
  PlatformUser,
  PublicService,
  PublicWorker,
  RentalPeriodUnit,
  RecruitmentRequest,
  RentalRequest,
  StaffAccount,
  StaffPermissionAuditEvent,
  StaffCustomer,
  WebsiteBranding,
  OwnerBranding,
} from "@/lib/platform-api";

const CustomerAuthentication = dynamic(
  () => import("@/components/CustomerAuthentication").then((module) => module.CustomerAuthentication),
  { ssr: false, loading: () => <main className="dashboard-route-loading" role="status"><span className="loading-indicator"/>جارٍ تحميل نموذج الحساب…</main> },
);
const SystemManagementPage = dynamic(
  () => import("@/components/SystemManagementPage").then((module) => module.SystemManagementPage),
  { ssr: false, loading: () => <main className="dashboard-route-loading" role="status"><span className="loading-indicator"/>جارٍ تحميل إدارة الأنظمة…</main> },
);
const MaintenanceScreen = dynamic(
  () => import("@/components/MaintenanceScreen").then((module) => module.MaintenanceScreen),
  { ssr: false, loading: () => <main className="platform-maintenance-check" role="status"><span className="platform-maintenance-check-mark"><i/></span><h1>جارٍ التحقق من حالة المنصة</h1></main> },
);
const MaintenanceCheckScreen = dynamic(
  () => import("@/components/MaintenanceScreen").then((module) => module.MaintenanceCheckScreen),
  { ssr: false },
);
const CustomerWorkerSearchPage = dynamic(
  () => import("@/components/CustomerJourney").then((module) => module.CustomerWorkerSearchPage),
  { ssr: false, loading: () => <main className="page-container page-content" role="status">جارٍ تحميل قائمة العاملات…</main> },
);
const WorkerProfilePage = dynamic(
  () => import("@/components/PublicWorkerProfilePage").then((module) => module.PublicWorkerProfilePage),
  { ssr: false, loading: () => <main className="page-container page-content" role="status">جارٍ تحميل ملف العاملة…</main> },
);
const CustomerBookingJourney = dynamic(
  () => import("@/components/CustomerJourney").then((module) => module.CustomerBookingJourney),
  { ssr: false, loading: () => <main className="page-container page-content" role="status">جارٍ تحميل مسار الطلب…</main> },
);
const WorkerRentalBooking = dynamic(
  () => import("@/components/WorkerRentalBookingPage").then((module) => module.WorkerRentalBookingPage),
  { ssr: false, loading: () => <main className="page-container page-content" role="status">جارٍ تحميل خيارات طلب العاملة…</main> },
);
const WorkforceOperations = dynamic(
  () => import("@/components/WorkforceOperationsPage").then((module) => module.WorkforceOperationsPage),
  { ssr: false, loading: () => <main className="dashboard-route-loading" role="status"><span className="loading-indicator"/>جارٍ تحميل إدارة القوى العاملة…</main> },
);
const StaffSupportPage = dynamic(
  () => import("@/components/StaffSupportPage").then((module) => module.StaffSupportPage),
  { ssr: false, loading: () => <main className="dashboard-route-loading" role="status">جارٍ تحميل مساحة التذاكر…</main> },
);
const IntegrationManagementPage = dynamic(
  () => import("@/components/IntegrationManagementPage").then((module) => module.IntegrationManagementPage),
  { ssr: false, loading: () => <main className="dashboard-route-loading" role="status">جارٍ تحميل صفحة التكاملات…</main> },
);
const WebsiteInformationManagementPage = dynamic(
  () => import("@/components/WebsiteInformationPages").then((module) => module.WebsiteInformationManagementPage),
  { ssr: false, loading: () => <main className="dashboard-route-loading" role="status">جارٍ تحميل محتوى الموقع…</main> },
);
const PublicCompanyInformationPage = dynamic(
  () => import("@/components/WebsiteInformationPages").then((module) => module.PublicCompanyInformationPage),
  { ssr: false, loading: () => <main className="page-container page-content" role="status">جارٍ تحميل معلومات الشركة…</main> },
);

type Account = CustomerProfile | PlatformUser;
type AnyRequest = RecruitmentRequest | RentalRequest;

function isStaff(account: Account): account is PlatformUser {
  return "role" in account && account.role !== "customer";
}

function isValidMaintenanceStatus(value: PublicMaintenanceStatus) {
  return (value.mode === "off" || value.mode === "customers_only" || value.mode === "full")
    && Number.isSafeInteger(value.revision)
    && value.revision > 0
    && (value.expected_return_at === null || (typeof value.expected_return_at === "string" && Number.isFinite(Date.parse(value.expected_return_at))));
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
  const nav = [{ href: "/", label: "الرئيسية" }, { href: "/services", label: "الخدمات" }, { href: "/workers", label: "العاملات" }, { href: "/about", label: "عن الشركة" }, { href: "/contact", label: "تواصل معنا" }];
  return <header className="public-site-header"><div className="public-site-header-inner page-container">
    <Link className="public-brand" href="/" aria-label="العودة إلى الرئيسية"><span className="public-brand-mark">{branding.brand_mark}</span><span><strong>{branding.company_name}</strong><small>حلول الاستقدام والتأجير المنزلي</small></span></Link>
    <button className="public-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="public-primary-navigation" onClick={() => setMenuOpen((value) => !value)}><Icon name={menuOpen ? "close" : "menu"} size={20}/><span>{menuOpen ? "إغلاق" : "القائمة"}</span></button>
    <nav id="public-primary-navigation" className={`public-primary-navigation ${menuOpen ? "is-open" : ""}`} aria-label="القائمة الرئيسية">{nav.map((item) => <Link key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined} onClick={() => setMenuOpen(false)}>{item.label}</Link>)}</nav>
    <div className="public-header-actions">{account ? <Link className="public-account-link" href={workspace}>{staffAccount ? staffAccount.role === "owner" ? "لوحة المدير" : "بوابة الموظفين" : "حسابي"}<Icon name="arrow" size={15}/></Link> : <Link className="button button-primary public-login-button" href="/login"><Icon name="user" size={17}/>تسجيل الدخول</Link>}{account && onLogout ? <button className="public-logout-button" onClick={onLogout}>خروج</button> : null}</div>
  </div></header>;
}

function PublicFooter({ branding }: { branding: WebsiteBranding }) {
  return <footer className="public-site-footer"><div className="public-site-footer-inner page-container"><section className="public-footer-about"><Link className="public-brand public-footer-brand" href="/"><span className="public-brand-mark">{branding.brand_mark}</span><span><strong>{branding.company_name}</strong><small>حلول الاستقدام والتأجير المنزلي</small></span></Link><p>ابدئي طلبك من اختيار الخدمة المناسبة، وراجعي تفاصيله من حسابك بعد إرساله.</p></section><nav aria-label="روابط الشركة"><h2>الشركة</h2><Link href="/about">عن الشركة</Link><Link href="/contact">تواصل معنا</Link><Link href="/faq">الأسئلة الشائعة</Link></nav><nav aria-label="روابط السياسات"><h2>السياسات</h2><Link href="/terms">الشروط والأحكام</Link><Link href="/privacy">الخصوصية</Link></nav><nav aria-label="روابط الخدمات والحساب"><h2>استكشاف وحساب</h2><Link href="/services">الخدمات المتاحة</Link><Link href="/workers">ملفات العاملات</Link><Link href="/login">تسجيل الدخول</Link><Link href="/account">متابعة الطلبات</Link></nav><div className="public-footer-bottom"><span>{branding.company_name}</span><span>منصة لإدارة خدمات الاستقدام والتأجير</span></div></div></footer>;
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

function WebsitePromotionCarousel({ advertisements }: { advertisements: PublicAdvertisement[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (advertisements.length < 2 || paused || reducedMotion) return;
    const timer = window.setInterval(() => setActiveIndex((index) => index >= advertisements.length - 1 ? 0 : index + 1), 7200);
    return () => window.clearInterval(timer);
  }, [advertisements.length, paused, reducedMotion]);

  if (!advertisements.length) return null;
  const currentIndex = Math.min(activeIndex, advertisements.length - 1);
  const advertisement = advertisements[currentIndex];
  const isInternal = advertisement.target_url.startsWith("/");
  return <section className="website-promotions page-container" aria-label="إعلانات الشركة">
    <div className={`website-promotion-card ${advertisement.image_url ? "has-image" : "is-text-only"}`}>
      {advertisement.image_url ? <Image className="website-promotion-image" src={advertisement.image_url} alt="" fill sizes="(max-width: 760px) 100vw, 1280px" unoptimized/> : <div className="website-promotion-text-art" aria-hidden="true"/>}
      {advertisement.content_type !== "image" ? <div className="website-promotion-copy"><span>من خدمات الشركة</span><h2>{advertisement.title}</h2>{advertisement.body ? <p>{advertisement.body}</p> : null}{advertisement.call_to_action_label && advertisement.target_url ? isInternal ? <Link href={advertisement.target_url} className="website-promotion-cta">{advertisement.call_to_action_label}<Icon name="arrow" size={15}/></Link> : <a href={advertisement.target_url} className="website-promotion-cta" target="_blank" rel="noreferrer">{advertisement.call_to_action_label}<Icon name="arrow" size={15}/></a> : null}</div> : null}
    </div>
    {advertisements.length > 1 ? <div className="website-promotion-controls"><div className="website-promotion-arrows"><button type="button" aria-label="الإعلان السابق" onClick={() => setActiveIndex((currentIndex - 1 + advertisements.length) % advertisements.length)}>‹</button><button type="button" aria-label="الإعلان التالي" onClick={() => setActiveIndex((currentIndex + 1) % advertisements.length)}>›</button><button type="button" className="website-promotion-pause" onClick={() => setPaused((value) => !value)}>{paused ? "استئناف التبديل" : "إيقاف التبديل"}</button></div><div className="website-promotion-dots" aria-label="اختيار الإعلان">{advertisements.map((item, index) => <button key={item.id} type="button" aria-label={`الإعلان ${index + 1}`} aria-current={index === currentIndex ? "true" : undefined} onClick={() => setActiveIndex(index)}/>)}</div><span className="website-promotion-count" aria-live="polite">{String(currentIndex + 1).padStart(2, "0")} / {String(advertisements.length).padStart(2, "0")}</span></div> : null}
  </section>;
}

function PublicHomePage() {
  const [services, setServices] = useState<PublicService[]>([]);
  const [advertisements, setAdvertisements] = useState<PublicAdvertisement[]>([]);
  const [workers, setWorkers] = useState<PublicWorker[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    platformApi.services().then((page) => { if (active) setServices(page.results); }).catch(() => undefined).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    platformApi.advertisements().then((items) => { if (active) setAdvertisements(items); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    platformApi.workerDirectory({ page_size: 3 }).then((page) => { if (active) setWorkers(page.results); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  const recruitment = services.filter((item) => item.kind === "recruitment").slice(0, 2);
  const rental = services.filter((item) => item.kind === "rental").slice(0, 2);
  return <main className="live-home-page">
    <section className="live-home-hero page-container"><div className="live-home-copy"><span className="eyebrow">خدمات منزلية واضحة ومتابعة من مكان واحد</span><h1>خدمة تناسب احتياجك،<br/>وخطوات تعرفينها.</h1><p>استعرضي خدمات الشركة، أرسلي طلبك، وتابعي تحديثاته من حسابك.</p><div className="live-home-actions"><Link href="/services" className="button button-primary">اكتشفي الخدمات <Icon name="arrow" size={16}/></Link><Link href="/workers" className="button button-outline">استعرضي ملفات العاملات</Link></div><div className="live-home-trust"><span><Icon name="check" size={15}/> الطلب يصل للشركة للمراجعة</span><span><Icon name="shield" size={15}/> لا يعد الطلب عقدًا أو دفعًا</span></div></div><div className="live-home-image"><Image src="/demo-assets/hero-interior.jpg" alt="منزل بإضاءة طبيعية وألوان هادئة" fill priority sizes="(max-width: 780px) 100vw, 52vw"/><span className="live-home-image-label">خدمات منزلية بخيارات واضحة</span></div></section>
    <WebsitePromotionCarousel advertisements={advertisements}/>
    <section className="live-home-paths page-container"><header className="live-section-heading"><div><span className="eyebrow">مسارات الخدمة</span><h2>ابدئي من احتياجك</h2><p>لكل خدمة خطواتها ومراجعتها الخاصة.</p></div><Link className="text-link" href="/services">عرض كل الخدمات <Icon name="arrow" size={15}/></Link></header><div className="live-path-grid"><Link className="live-path-card live-path-recruitment" href="/services?kind=recruitment"><span className="live-path-number">01</span><span className="live-path-icon"><Icon name="file" size={21}/></span><h3>الاستقدام</h3><p>أرسلي طلبك وحددي احتياجك، ثم تابعي تحديثات الشركة في حسابك.</p><span className="live-path-link">استعراض خدمات الاستقدام <Icon name="arrow" size={15}/></span></Link><Link className="live-path-card live-path-rental" href="/services?kind=rental"><span className="live-path-number">02</span><span className="live-path-icon"><Icon name="calendar" size={21}/></span><h3>التأجير</h3><p>اختاري خدمة التأجير والفترة المطلوبة لإرسال طلب للمراجعة.</p><span className="live-path-link">استعراض خدمات التأجير <Icon name="arrow" size={15}/></span></Link></div></section>
    <section className="live-home-services page-container"><header className="live-section-heading"><div><span className="eyebrow">كتالوج الشركة</span><h2>خدمات منشورة</h2><p>العناصر المعروضة تُقرأ من كتالوج الشركة.</p></div><Link className="button button-outline" href="/services">جميع الخدمات <Icon name="arrow" size={15}/></Link></header>{loading ? <div className="live-home-loading" role="status">جار تحميل الخدمات…</div> : services.length ? <div className="live-home-service-grid">{[...recruitment, ...rental].slice(0, 3).map((service) => <Link href={`/book?service=${encodeURIComponent(service.id)}`} className="live-home-service" key={service.id}><span className="live-home-service-type">{service.kind === "recruitment" ? "استقدام" : "تأجير"}</span><strong>{service.name}</strong><p>{service.summary || service.description || "تواصلي مع الشركة لمراجعة تفاصيل الخدمة."}</p><span>بدء الطلب <Icon name="arrow" size={14}/></span></Link>)}</div> : <div className="live-home-empty"><span><Icon name="services" size={21}/></span><div><strong>كتالوج الخدمات بانتظار إعداد الشركة</strong><p>تظهر الخدمات هنا بعد إضافتها واعتماد نشرها.</p></div><Link href="/services" className="text-link">الانتقال إلى الخدمات <Icon name="arrow" size={14}/></Link></div>}</section>
    <section className="live-home-workers page-container" aria-labelledby="home-workers-title">
      <header className="live-section-heading"><div><span className="eyebrow">ملفات العاملات</span><h2 id="home-workers-title">تعرّفي على العاملات</h2><p>استعراض الملفات المنشورة. لا يحدد هذا العرض التوفر أو الجاهزية لأي فترة.</p></div><Link className="button button-outline" href="/workers">كل العاملات <Icon name="arrow" size={15}/></Link></header>
      {workers.length ? <div className="customer-worker-grid">{workers.map((worker) => <PublicWorkerCard key={worker.id} worker={worker}/>)}</div> : <div className="live-home-empty"><span><Icon name="users" size={21}/></span><div><strong>تُعرض الملفات المنشورة هنا</strong><p>تصفحي جميع العاملات من صفحة الملفات.</p></div><Link href="/workers" className="text-link">ملفات العاملات <Icon name="arrow" size={14}/></Link></div>}
    </section>    <section className="live-home-steps"><div className="page-container"><header className="live-section-heading"><div><span className="eyebrow">طريقة الطلب</span><h2>ثلاث خطوات واضحة</h2></div></header><div className="live-step-grid"><article><span>01</span><h3>اختاري الخدمة</h3><p>راجعي الخدمات المنشورة وتفاصيل كل مسار.</p></article><article><span>02</span><h3>أرسلي طلبك</h3><p>أكملي المعلومات المطلوبة وأرسليها للشركة.</p></article><article><span>03</span><h3>تابعي التحديثات</h3><p>سجلي الدخول لمراجعة ما تضيفه الشركة إلى طلبك.</p></article></div></div></section>
  </main>;
}

function WorkersPage() {
  return <CustomerWorkerSearchPage/>;
}

function BookingPage({ account, accountLoaded }: { account: Account | null; accountLoaded: boolean }) {
  const searchParams = useSearchParams();
  const workerId = searchParams.get("worker") || "";
  return workerId ? <WorkerRentalBooking workerId={workerId} account={account} accountLoaded={accountLoaded}/> : <CustomerBookingJourney account={account} accountLoaded={accountLoaded}/>;
}

function CustomerAccount({ account, onLogout }: { account: CustomerProfile | PlatformUser; onLogout: () => void }) {
  return <CustomerAccountDashboard account={account} onLogout={onLogout}/>;
}

function CustomerRequestDetail({ kind, requestId }: { kind: "recruitment" | "rental"; requestId: string }) {
  const [item, setItem] = useState<AnyRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = kind === "recruitment" ? platformApi.recruitmentRequest(requestId) : platformApi.rentalRequest(requestId);
    load.then((result) => { if (active) { setItem(result); setError(""); } }).catch((reason) => { if (active) setError(reason instanceof PlatformApiError && reason.status === 404 ? "لم نعثر على هذا الطلب ضمن طلبات حسابك." : errorMessage(reason)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, requestId]);
  if (loading) return <main className="page-container page-content" role="status">جارٍ تحميل تفاصيل طلبك…</main>;
  if (error || !item) return <main className="page-container page-content"><PageHeading title="تعذر فتح الطلب" text={error || "الطلب غير متاح."}/><Link className="button button-primary" href="/account">العودة إلى حسابي</Link></main>;
  const rental = "starts_at" in item;
  return <main className="page-container page-content customer-request-detail-page"><Link className="text-link" href="/account"><Icon name="arrow" size={15}/> العودة إلى طلباتي</Link><PageHeading title={rental ? "متابعة طلب التأجير" : "متابعة طلب الاستقدام"} text="تعرض هذه الصفحة حالة الطلب والتحديثات التي نشرتها الشركة لهذا الحساب."/><section className="customer-request-detail-card"><header><div><span className="eyebrow">{rental ? "طلب تأجير" : "طلب استقدام"}</span><h2>{item.service_name}</h2><small>رقم الطلب <bdi>{item.id}</bdi></small></div><strong className={`customer-request-status is-${item.status}`}>{statusLabel(item.status)}</strong></header><dl className="customer-request-facts"><div><dt>تاريخ إرسال الطلب</dt><dd>{formatDate(item.created_at)}</dd></div>{rental ? <><div><dt>بداية الفترة المطلوبة</dt><dd>{formatDate(item.starts_at)}</dd></div><div><dt>نهاية الفترة المطلوبة</dt><dd>{formatDate(item.ends_at)}</dd></div><div><dt>العاملة المفضلة</dt><dd>{item.requested_worker_name || "لم يتم تحديد تفضيل"}</dd></div><div><dt>طريقة السداد المفضلة</dt><dd>{item.payment_method_preference === "cash_at_office" ? "نقدًا في مكتب الشركة" : item.payment_method_preference === "electronic" ? "الدفع الإلكتروني" : "لم يتم تحديدها"}</dd></div></> : <div><dt>الجنسية المفضلة</dt><dd>{item.nationality_preference || "لم يتم تحديد تفضيل"}</dd></div>}</dl>{rental ? <p className="customer-payment-note">طريقة السداد المسجلة تفضيل للطلب فقط؛ لا تعني تحصيل مبلغ أو تنفيذ عملية دفع.</p> : null}{item.customer_note ? <section className="customer-request-note"><h3>ملاحظتك عند الإرسال</h3><p>{item.customer_note}</p></section> : null}</section><section className="customer-request-timeline-card"><header><div><span className="eyebrow">التحديثات المنشورة</span><h2>سجل متابعة الطلب</h2></div><span>{item.updates.length.toLocaleString("ar-SA-u-nu-latn")} تحديث</span></header>{item.updates.length ? <ol className="customer-request-timeline">{item.updates.map((update) => <li key={update.id}><span className="customer-request-timeline-dot"/><div><header><strong>{update.status_after ? statusLabel(update.status_after) : "تحديث من الشركة"}</strong><time>{formatDate(update.created_at)}</time></header><p>{update.message}</p></div></li>)}</ol> : <div className="customer-request-no-updates"><span className="customer-request-timeline-dot"/><div><strong>{statusLabel(item.status)}</strong><p>تم استلام طلبك. ستظهر هنا أي تحديثات تنشرها الشركة لحسابك.</p></div></div>}</section><aside className="customer-request-boundary"><Icon name="info" size={18}/><p>إرسال الطلب وتحديث حالته لا يؤكدان عقدًا أو دفعًا أو تخصيص عاملة أو موعد تسليم. حالة التوفر والتخصيص الفعلي تُدار بإجراءات مستقلة.</p></aside><Link className="button button-primary" href="/services">استعراض الخدمات</Link></main>;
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
        <MetricCard icon="users" label="العملاء المسجلون" value={summary.customers.total} detail="حسابات محفوظة لدى الشركة" href="/manager/customers"/>
        <MetricCard icon="team" label="حسابات الموظفين النشطة" value={summary.staff.active} detail={`${summary.staff.inactive} حساب غير نشط`} href="/manager/team"/>
        <MetricCard icon="ads" label="إعلانات ظاهرة الآن" value={summary.advertisements.visible_now} detail={`${summary.advertisements.published} إعلان منشور من ${summary.advertisements.total}`} href="/manager/advertisements"/>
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
        <section className="owner-lower-grid"><article className="owner-analytics-card owner-activity-card"><header className="owner-section-heading"><div><span className="eyebrow">المتابعة اليومية</span><h2>آخر الطلبات</h2></div><Link href="/manager/recruitment" className="text-link">عرض الطلبات <Icon name="arrow" size={14}/></Link></header>{summary.recent_activity.length ? <div className="owner-activity-list">{summary.recent_activity.map((item) => <Link href={`${item.kind === "recruitment" ? "/manager/recruitment" : "/manager/rentals"}?request=${encodeURIComponent(item.id)}`} className="owner-activity-item" key={`${item.kind}-${item.id}`}><span className={`owner-activity-type is-${item.kind}`}>{item.kind === "recruitment" ? "استقدام" : "تأجير"}</span><span className="owner-activity-copy"><strong>{item.service_name}</strong><small>رقم الطلب {item.id.slice(0, 8).toUpperCase()} · {formatDate(item.created_at)}</small></span><span className={`owner-activity-status is-${item.status}`}>{statusLabel(item.status)}</span><Icon name="chevron" size={15}/></Link>)}</div> : <div className="owner-empty-activity"><span className="owner-empty-icon"><Icon name="file" size={21}/></span><strong>لا توجد طلبات مسجلة بعد</strong><p>ستظهر هنا أحدث الطلبات مع نوع الخدمة وحالتها ووقت استلامها.</p><Link className="button button-outline button-compact" href="/manager/recruitment">فتح سجل الاستقدام</Link></div>}</article>
        <article className="owner-analytics-card owner-shortcuts-card"><header className="owner-section-heading"><div><span className="eyebrow">مساحات الإدارة</span><h2>إدارة المنصة</h2></div></header><div className="owner-shortcut-list"><Link href="/manager/services"><span><Icon name="services"/></span><div><strong>كتالوج الخدمات</strong><small>{summary.catalog.total} خدمات محفوظة · {summary.catalog.published} منشورة</small></div><Icon name="chevron" size={15}/></Link><Link href="/manager/workforce"><span><Icon name="users"/></span><div><strong>ملفات العاملات</strong><small>{summary.workforce.total} ملف · {summary.workforce.published} منشور</small></div><Icon name="chevron" size={15}/></Link><Link href="/manager/team"><span><Icon name="team"/></span><div><strong>الفريق والصلاحيات</strong><small>{summary.staff.active} حساب موظف نشط</small></div><Icon name="chevron" size={15}/></Link><Link href="/manager/branding"><span><Icon name="sparkle"/></span><div><strong>هوية لوحة التحكم</strong><small>الاسم والألوان المشتركة</small></div><Icon name="chevron" size={15}/></Link></div><p className="owner-dashboard-footnote">تعكس هذه اللوحة الوحدات المتصلة حاليًا بقاعدة البيانات. لا تتضمن بيانات مالية أو عقودًا أو تسليمًا وإعادة فعلية.</p></article></section>
      <div className="owner-dashboard-refresh">آخر تحديث {formatDate(summary.as_of)} · توقيت {summary.timezone}</div>
    </> : null}
  </main>;
}

function StaffDashboard({ account, base, summary, loading, error, onRetry }: { account: PlatformUser; base: string; summary: StaffDashboardSummary | null; loading: boolean; error: string; onRetry: () => void }) {
  const metrics = summary?.metrics;
  const maxDaily = Math.max(1, ...(summary?.daily_requests.map((day) => day.total) ?? [0]));
  const cards: Array<{ key: string; label: string; value: number; detail: string; href?: string; icon: "file" | "services" | "users" | "calendar" | "ads" }> = [];
  if (metrics?.recruitment) cards.push({ key: "recruitment", label: "طلبات استقدام مفتوحة", value: metrics.recruitment.open, detail: `${metrics.recruitment.submitted} جديدة · ${metrics.recruitment.under_review} قيد المراجعة`, href: `${base}/recruitment`, icon: "file" });
  if (metrics?.rental) cards.push({ key: "rental", label: "طلبات تأجير مفتوحة", value: metrics.rental.open, detail: `${metrics.rental.submitted} جديدة · ${metrics.rental.under_review} قيد المراجعة`, href: `${base}/rentals`, icon: "calendar" });
  if (metrics?.catalog) cards.push({ key: "catalog", label: "الخدمات المنشورة", value: metrics.catalog.published, detail: `${metrics.catalog.draft} مسودة · ${metrics.catalog.total} إجمالًا`, href: `${base}/services`, icon: "services" });
  if (metrics?.workforce) cards.push({ key: "workforce", label: "ملفات العاملات المنشورة", value: metrics.workforce.published, detail: `${metrics.workforce.draft} مسودة · ${metrics.workforce.total} إجمالًا`, href: `${base}/workforce`, icon: "users" });
  if (metrics?.customers) cards.push({ key: "customers", label: "عملاء مسجلون", value: metrics.customers.total, detail: "حسابات عملاء محفوظة", href: `${base}/customers`, icon: "users" });
  if (metrics?.advertisements) cards.push({ key: "advertisements", label: "إعلانات ظاهرة الآن", value: metrics.advertisements.visible_now, detail: `${metrics.advertisements.published} منشور · ${metrics.advertisements.total} محفوظ`, href: `${base}/advertisements`, icon: "ads" });
  const quickLinks = [
    account.permissions.includes("recruitment.view_recruitmentrequest") ? { href: `${base}/recruitment`, title: "مراجعة طلبات الاستقدام", note: "عرض الطلبات وتسجيل تحديث للعميل", icon: "file" as const } : null,
    account.permissions.includes("rentals.view_rentalrequest") ? { href: `${base}/rentals`, title: "مراجعة طلبات التأجير", note: "متابعة نوع الخدمة والفترة المطلوبة", icon: "calendar" as const } : null,
    account.permissions.includes("catalog.view_serviceoffering") ? { href: `${base}/services`, title: "إدارة الخدمات", note: "مراجعة المنشور والمسودات", icon: "services" as const } : null,
    account.permissions.includes("workforce.view_workerprofile") ? { href: `${base}/workforce`, title: "إدارة ملفات العاملات", note: "تحديث الملف التعريفي والنشر", icon: "users" as const } : null,
    account.permissions.includes("cms.view_websiteadvertisement") ? { href: `${base}/advertisements`, title: "إعلانات الموقع", note: "إدارة المحتوى بحسب صلاحيتك", icon: "ads" as const } : null,
  ].filter((item): item is { href: string; title: string; note: string; icon: "file" | "calendar" | "services" | "users" | "ads" } => Boolean(item));
  return <main className="page-container page-content owner-dashboard-page staff-dashboard-page">
    <header className="owner-dashboard-heading"><div><span className="eyebrow">مساحة الموظف · الوصول الممنوح</span><h1>مرحبًا، {account.fullName}</h1><p>مؤشرات حية من الأقسام المسموح لك بها، وإجراءات مباشرة لمتابعة العمل اليومي.</p></div><div className="staff-dashboard-access"><span>{quickLinks.length} مساحات متاحة</span><small>لا تشمل صلاحيات المالك</small></div></header>
    {error ? <div className="owner-dashboard-error" role="alert"><Icon name="warning"/><div><strong>تعذر تحميل مؤشرات العمل</strong><p>{error}</p></div><button className="button button-outline button-compact" type="button" onClick={onRetry}>إعادة المحاولة</button></div> : null}
    {loading && !summary ? <div className="owner-dashboard-loading" role="status"><span className="loading-indicator"/>جار تحميل مؤشرات الأقسام المخولة…</div> : null}
    {summary ? <>
      {cards.length ? <section className="owner-metric-grid staff-metric-grid" aria-label="مؤشرات العمل">{cards.map((card) => { const content = <><span className="owner-metric-icon"><Icon name={card.icon}/></span><span className="owner-metric-label">{card.label}</span><strong>{card.value.toLocaleString("ar-SA-u-nu-latn")}</strong><small>{card.detail}</small>{card.href ? <span className="owner-metric-link">فتح القسم <Icon name="arrow" size={13}/></span> : null}</>; return card.href ? <Link className="owner-metric-card" href={card.href} key={card.key}>{content}</Link> : <article className="owner-metric-card" key={card.key}>{content}</article>; })}</section> : <section className="owner-analytics-card staff-no-permissions"><span className="owner-empty-icon"><Icon name="users" size={21}/></span><strong>لا توجد صلاحيات تشغيلية ممنوحة</strong><p>تواصل مع مدير الشركة لتحديد الأقسام التي تحتاج إليها.</p></section>}
      {summary.daily_requests.some((day) => day.total > 0) || metrics?.recruitment || metrics?.rental ? <section className="owner-dashboard-grid staff-dashboard-grid"><article className="owner-analytics-card owner-volume-card"><header className="owner-section-heading"><div><span className="eyebrow">آخر سبعة أيام</span><h2>حركة الطلبات المسموح بها</h2></div><span className="owner-data-source"><i/> من سجلات الطلبات</span></header><div className="owner-chart-legend">{metrics?.recruitment ? <span><i className="is-recruitment"/>استقدام</span> : null}{metrics?.rental ? <span><i className="is-rental"/>تأجير</span> : null}</div><div className="owner-volume-chart" role="img" aria-label="عدد الطلبات اليومية في آخر سبعة أيام">{summary.daily_requests.map((day) => { const totalHeight = day.total ? Math.max(8, (day.total / maxDaily) * 100) : 3; const recruitmentHeight = day.recruitment === null ? 0 : day.total ? (day.recruitment / day.total) * totalHeight : 0; const rentalHeight = day.rental === null ? 0 : Math.max(0, totalHeight - recruitmentHeight); const date = new Date(`${day.date}T12:00:00+03:00`); const dayLabel = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", weekday: "short" }).format(date); return <div className="owner-volume-day" key={day.date} title={`${day.date}: ${day.total} طلب`}><div className="owner-volume-bar"><i className="is-recruitment" style={{ height: `${recruitmentHeight}%` }}/><i className="is-rental" style={{ height: `${rentalHeight}%` }}/></div><strong>{day.total}</strong><span>{dayLabel}</span></div>; })}</div><p className="owner-chart-caption">تُعرض فقط طلبات الأقسام التي تملك صلاحية الاطلاع عليها.</p></article><article className="owner-analytics-card owner-shortcuts-card"><header className="owner-section-heading"><div><span className="eyebrow">إجراءات سريعة</span><h2>مساحات العمل</h2></div></header>{quickLinks.length ? <div className="owner-shortcut-list">{quickLinks.map((item) => <Link href={item.href} key={item.href}><span><Icon name={item.icon}/></span><div><strong>{item.title}</strong><small>{item.note}</small></div><Icon name="chevron" size={15}/></Link>)}</div> : <p className="platform-muted">لا توجد إجراءات متاحة لهذا الحساب.</p>}<p className="owner-dashboard-footnote">إرسال الطلب لا يعني موافقة أو عقدًا أو دفعًا أو تخصيصًا. تقارير المال والتسليم والعودة الفعلية غير مفعّلة.</p></article></section> : null}
      <section className="owner-analytics-card owner-activity-card staff-activity-card"><header className="owner-section-heading"><div><span className="eyebrow">المتابعة اليومية</span><h2>أحدث الطلبات</h2></div></header>{summary.recent_activity.length ? <div className="owner-activity-list">{summary.recent_activity.map((item) => <Link href={`${item.kind === "recruitment" ? `${base}/recruitment` : `${base}/rentals`}?request=${encodeURIComponent(item.id)}`} className="owner-activity-item" key={`${item.kind}-${item.id}`}><span className={`owner-activity-type is-${item.kind}`}>{item.kind === "recruitment" ? "استقدام" : "تأجير"}</span><span className="owner-activity-copy"><strong>{item.service_name}</strong><small>رقم الطلب {item.id.slice(0, 8).toUpperCase()} · {formatDate(item.created_at)}</small></span><span className={`owner-activity-status is-${item.status}`}>{statusLabel(item.status)}</span><Icon name="chevron" size={15}/></Link>)}</div> : <div className="owner-empty-activity"><span className="owner-empty-icon"><Icon name="file" size={21}/></span><strong>لا توجد طلبات حديثة</strong><p>ستظهر طلبات الأقسام المسموح بها هنا بعد تسجيلها.</p></div>}</section>
      <div className="owner-dashboard-refresh">آخر تحديث {formatDate(summary.as_of)} · توقيت {summary.timezone}</div>
    </> : null}
  </main>;
}

function WorkspaceHome({ account, base }: { account: PlatformUser; base: string }) {
  const [ownerSummary, setOwnerSummary] = useState<OwnerDashboardSummary | null>(null);
  const [staffSummary, setStaffSummary] = useState<StaffDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadSummary = async () => {
    setLoading(true); setError("");
    try {
      if (account.role === "owner") setOwnerSummary(await platformApi.ownerDashboard());
      else setStaffSummary(await platformApi.staffDashboard());
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    let active = true;
    const load = account.role === "owner" ? platformApi.ownerDashboard() : platformApi.staffDashboard();
    load.then((value) => { if (!active) return; if (account.role === "owner") setOwnerSummary(value as OwnerDashboardSummary); else setStaffSummary(value as StaffDashboardSummary); }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account.id, account.role]);
  if (account.role === "owner") return <OwnerDashboard account={account} summary={ownerSummary} loading={loading} error={error} onRetry={() => void loadSummary()}/>;
  return <StaffDashboard account={account} base={base} summary={staffSummary} loading={loading} error={error} onRetry={() => void loadSummary()}/>;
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
  return <WorkforceOperations account={account}/>;
}

function CustomerManagementPage({ account, base }: { account: PlatformUser; base: string }) {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [customers, setCustomers] = useState<StaffCustomer[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const canViewRecruitment = account.role === "owner" || account.permissions.includes("recruitment.view_recruitmentrequest");
  const canAddRecruitment = account.role === "owner" || account.permissions.includes("recruitment.add_recruitmentrequest");
  const canViewRentals = account.role === "owner" || account.permissions.includes("rentals.view_rentalrequest");
  const canAddRentals = account.role === "owner" || account.permissions.includes("rentals.add_rentalrequest");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      platformApi.staffCustomers(query, page)
        .then((result) => {
          if (!active) return;
          setCustomers(result.results);
          setTotal(result.count);
          setHasNext(Boolean(result.next));
          setHasPrevious(Boolean(result.previous));
          setError("");
        })
        .catch((reason) => {
          if (!active) return;
          setCustomers([]);
          setTotal(0);
          setHasNext(false);
          setHasPrevious(false);
          setError(errorMessage(reason));
        })
        .finally(() => { if (active) setLoading(false); });
    }, query.trim() ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [attempt, page, query]);

  const requestHref = (kind: "recruitment" | "rentals", customerId: number, canView: boolean, canAdd: boolean) => {
    if (!canView) return null;
    const section = kind === "recruitment" ? "recruitment" : "rentals";
    const create = canAdd ? "&create=1" : "";
    return `${base}/${section}?customer=${customerId}${create}`;
  };

  return <main className="page-container page-content admin-resource-page customer-directory-page">
    <header className="admin-resource-heading"><PageHeading title="سجل العملاء" text="سجل الحسابات المسجلة ووسائل التواصل التي يحق لحسابك الاطلاع عليها. لا يعرض هذا السجل بيانات مالية أو عمليات غير متاحة."/></header>
    <section className="admin-resource-metrics customer-directory-metrics" aria-label="ملخص سجل العملاء">
      <article><span>نتائج مطابقة</span><strong>{total.toLocaleString("ar-SA-u-nu-latn")}</strong><small>حسب البحث الحالي</small></article>
      <article><span>سجلات في الصفحة</span><strong>{customers.length.toLocaleString("ar-SA-u-nu-latn")}</strong><small>من أصل 24 سجلًا كحد أقصى</small></article>
      <article><span>الصفحة الحالية</span><strong>{page.toLocaleString("ar-SA-u-nu-latn")}</strong><small>تنقل ضمن النتائج</small></article>
    </section>
    <section className="admin-resource-surface customer-directory-surface">
      <header className="admin-resource-toolbar"><div><h2>العملاء المسجلون</h2><p>{loading ? "جارٍ تحديث النتائج…" : `يعرض ${customers.length.toLocaleString("ar-SA-u-nu-latn")} من ${total.toLocaleString("ar-SA-u-nu-latn")} نتيجة`}</p></div>
        <label className="admin-resource-search"><Icon name="search"/><input value={query} onChange={(event) => { setLoading(true); setQuery(event.target.value); setPage(1); }} placeholder="الاسم أو البريد أو الجوال أو #رقم العميل" aria-label="البحث في سجل العملاء"/></label>
      </header>
      {error ? <div className="customer-directory-error" role="alert"><span>{error}</span><button className="button button-outline button-compact" type="button" onClick={() => { setLoading(true); setAttempt((current) => current + 1); }}>إعادة المحاولة</button></div> : null}
      {loading ? <div className="admin-resource-empty" role="status"><span className="loading-indicator"/>جارٍ تحميل سجل العملاء…</div> : customers.length ? <div className="customer-directory-list">{customers.map((customer) => {
        const recruitmentHref = requestHref("recruitment", customer.id, canViewRecruitment, canAddRecruitment);
        const rentalHref = requestHref("rentals", customer.id, canViewRentals, canAddRentals);
        const initials = customer.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("");
        return <article className="customer-directory-row" key={customer.id}>
          <span className="customer-directory-avatar" aria-hidden="true">{initials || "؟"}</span>
          <div className="customer-directory-identity"><div><h3>{customer.full_name}</h3><span>رقم العميل <bdi>#{customer.id}</bdi></span></div><dl><div><dt>البريد الإلكتروني</dt><dd dir="ltr">{customer.email || "غير مسجل"}</dd></div><div><dt>رقم الجوال</dt><dd dir="ltr">{customer.phone || "غير مسجل"}</dd></div></dl></div>
          {(recruitmentHref || rentalHref) ? <nav className="customer-directory-actions" aria-label={`إجراءات العميل ${customer.full_name}`}>
            {recruitmentHref ? <Link className="button button-outline button-compact" href={recruitmentHref}>{canAddRecruitment ? "طلب استقدام" : "طلبات الاستقدام"}</Link> : null}
            {rentalHref ? <Link className="button button-outline button-compact" href={rentalHref}>{canAddRentals ? "طلب تأجير" : "طلبات التأجير"}</Link> : null}
          </nav> : <span className="customer-directory-readonly">عرض الحساب حسب الصلاحية</span>}
        </article>;
      })}</div> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="users" size={24}/></span><h3>{query ? "لا توجد نتائج مطابقة" : "لا توجد حسابات عملاء"}</h3><p>{query ? "راجعي الاسم أو البريد أو الجوال، واستخدمي # قبل رقم العميل للبحث الدقيق." : "ستظهر هنا الحسابات التي أنشأها العملاء عبر الموقع."}</p></div>}
      <nav className="admin-request-pagination" aria-label="صفحات سجل العملاء"><span>صفحة {page.toLocaleString("ar-SA-u-nu-latn")}</span><div><button type="button" className="button button-outline button-compact" disabled={!hasPrevious || loading} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }}>السابق</button><button type="button" className="button button-outline button-compact" disabled={!hasNext || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }}>التالي</button></div></nav>
    </section>
    <p className="platform-muted">إنشاء طلب من هذا السجل يفتح مسار الطلب الحالي للعميل المختار. الطلب لا ينشئ عقدًا أو إثبات دفع أو تخصيص عاملة.</p>
  </main>;
}

function StaffRequests({ kind, account }: { kind: "recruitment" | "rentals"; account: PlatformUser }) {
  const base = account.role === "owner" ? "/manager" : "/workspace";
  const searchParams = useSearchParams();
  const addAllowed = account.role === "owner" || account.permissions.includes(`${kind}.add_${kind === "rentals" ? "rentalrequest" : "recruitmentrequest"}`);
  const requestedId = searchParams.get("request");
  const customerRef = searchParams.get("customer");
  const validCustomerRef = customerRef && /^\d+$/.test(customerRef) ? customerRef : "";
  const [items, setItems] = useState<AnyRequest[]>([]);
  const [services, setServices] = useState<PublicService[]>([]);
  const [customers, setCustomers] = useState<StaffCustomer[]>([]);
  const [customerSearch, setCustomerSearch] = useState(validCustomerRef ? `#${validCustomerRef}` : "");
  const [customerId, setCustomerId] = useState(validCustomerRef);
  const [serviceId, setServiceId] = useState("");
  const [periodUnit, setPeriodUnit] = useState<RentalPeriodUnit | "">("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [availableWorkers, setAvailableWorkers] = useState<PublicWorker[]>([]);
  const [availabilityLoaded, setAvailabilityLoaded] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [requestedWorkerId, setRequestedWorkerId] = useState("");
  const [paymentPreference, setPaymentPreference] = useState<RentalRequest["payment_method_preference"]>("");
  const [nationality, setNationality] = useState("");
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState("");
  const [createOpen, setCreateOpen] = useState(() => Boolean(validCustomerRef && searchParams.get("create") === "1" && addAllowed));
  const [updateOpen, setUpdateOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(() => requestedId || validCustomerRef);
  const [filter, setFilter] = useState<"all" | "submitted" | "under_review" | "closed">("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [status, setStatus] = useState<"submitted" | "under_review" | "closed">("under_review");
  const [updateMessage, setUpdateMessage] = useState("");
  const [visible, setVisible] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const initialRequestId = useRef<string | null>(requestedId);
  const createRequestKey = useRef<string | null>(null);
  const availabilityRequestKey = useRef("");
  const changeAllowed = account.role === "owner" || account.permissions.includes(`${kind}.change_${kind === "rentals" ? "rentalrequest" : "recruitmentrequest"}`);
  const canViewCustomers = account.role === "owner" || account.permissions.includes("customers.view_customerprofile");
  const serviceKind = kind === "recruitment" ? "recruitment" : "rental";
  const selectedItem = items.find((item) => item.id === selected) ?? null;
  const refresh = async (requestedPage = page, statusFilter = filter, searchTerm = query) => {
    const params = { page: requestedPage, status: statusFilter === "all" ? undefined : statusFilter, q: searchTerm };
    const result = kind === "recruitment" ? await platformApi.staffRecruitmentRequests(params) : await platformApi.staffRentalRequests(params);
    setItems(result.results);
    setTotal(result.count);
    setHasNext(Boolean(result.next));
    setHasPrevious(Boolean(result.previous));
    setSelected((current) => result.results.some((item) => item.id === current) ? current : "");
  };
  useEffect(() => {
    let active = true;
    platformApi.services().then((servicePage) => { if (active) setServices(servicePage.results.filter((item) => item.kind === serviceKind)); }).catch((reason) => { if (active) setError(errorMessage(reason)); });
    return () => { active = false; };
  }, [serviceKind]);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const params = { page, status: filter === "all" ? undefined : filter, q: query };
      const request = kind === "recruitment" ? platformApi.staffRecruitmentRequests(params) : platformApi.staffRentalRequests(params);
      request.then((result) => {
        if (!active) return;
        setError("");
        setItems(result.results);
        setTotal(result.count);
        setHasNext(Boolean(result.next));
        setHasPrevious(Boolean(result.previous));
        const deepLinkedRequest = initialRequestId.current
          ? result.results.find((item) => item.id === initialRequestId.current)
          : undefined;
        if (deepLinkedRequest) {
          setSelected(deepLinkedRequest.id);
          setStatus(deepLinkedRequest.status);
          initialRequestId.current = null;
        } else {
          setSelected((current) => result.results.some((item) => item.id === current) ? current : "");
        }
      }).catch((reason) => { if (active) { setItems([]); setTotal(0); setHasNext(false); setHasPrevious(false); setSelected(""); setError(errorMessage(reason)); } }).finally(() => { if (active) setLoading(false); });
    }, query.trim() ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [filter, kind, page, query]);
  useEffect(() => {
    if (!createOpen || !addAllowed) return;
    let active = true;
    const timer = window.setTimeout(() => {
      platformApi.staffCustomers(customerSearch).then((page) => { if (active) setCustomers(page.results); }).catch((reason) => { if (active) setError(errorMessage(reason)); });
    }, customerSearch ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [addAllowed, createOpen, customerSearch]);
  const resetWorkerSearch = useCallback(() => { availabilityRequestKey.current = ""; setAvailabilityLoading(false); setAvailableWorkers([]); setAvailabilityLoaded(false); setRequestedWorkerId(""); }, []);
  const openCreate = () => { setError(""); setMessage(""); setCustomerId(""); setCustomerSearch(""); setServiceId(""); setPeriodUnit(""); setNote(""); setNationality(""); setStartsAt(""); setEndsAt(""); setPaymentPreference(""); resetWorkerSearch(); createRequestKey.current = null; setCreateOpen(true); };
  const closeCreate = (clearCustomer = false) => {
    setCreateOpen(false);
    resetWorkerSearch();
    const url = new URL(window.location.href);
    url.searchParams.delete("create");
    if (clearCustomer) url.searchParams.delete("customer");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };
  const findMatchingWorkers = useCallback(async () => {
    setError("");
    if (!serviceId || !periodUnit || !isFutureInterval(startsAt, endsAt)) {
      setError("اختاري خدمة ومدة وبداية مستقبلية ونهاية بعدها أولًا.");
      return;
    }
    const requestKey = JSON.stringify([serviceId, periodUnit, startsAt, endsAt]);
    availabilityRequestKey.current = requestKey;
    setAvailabilityLoading(true);
    setAvailabilityLoaded(false);
    setAvailableWorkers([]);
    setRequestedWorkerId("");
    try {
      const result = await platformApi.workers({
        service_id: serviceId,
        period_unit: periodUnit,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        page_size: 48,
      });
      if (availabilityRequestKey.current === requestKey) {
        setAvailableWorkers(result.results);
        setAvailabilityLoaded(true);
      }
    } catch (reason) {
      if (availabilityRequestKey.current === requestKey) setError(errorMessage(reason));
    } finally {
      if (availabilityRequestKey.current === requestKey) setAvailabilityLoading(false);
    }
  }, [serviceId, periodUnit, startsAt, endsAt]);
  useEffect(() => {
    if (!createOpen || !addAllowed || kind !== "rentals") return;
    if (!serviceId || !periodUnit || !isFutureInterval(startsAt, endsAt)) {
      availabilityRequestKey.current = "";
      return;
    }
    const requestKey = JSON.stringify([serviceId, periodUnit, startsAt, endsAt]);
    availabilityRequestKey.current = requestKey;
    const timer = window.setTimeout(() => { void findMatchingWorkers(); }, 300);
    return () => {
      window.clearTimeout(timer);
      if (availabilityRequestKey.current === requestKey) {
        availabilityRequestKey.current = "";
      }
    };
  }, [addAllowed, createOpen, endsAt, findMatchingWorkers, kind, periodUnit, serviceId, startsAt]);
  const create = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      let created: AnyRequest;
      if (kind === "recruitment") {
        created = await platformApi.createStaffRecruitmentRequest(Number(customerId), { service_id: serviceId, nationality_preference: nationality, customer_note: note });
      } else {
        if (!customerId || !serviceId || !periodUnit || !requestedWorkerId || !availabilityLoaded || !isFutureInterval(startsAt, endsAt)) {
          throw new Error("اختاري عميلًا وخدمة وعاملة من نتائج الفترة المحددة، ثم تحققي من التواريخ.");
        }
        if (!availableWorkers.some((worker) => worker.id === requestedWorkerId)) {
          throw new Error("أعيدي البحث عن العاملات لهذه الفترة قبل إنشاء الطلب.");
        }
        await platformApi.workerProfile(requestedWorkerId, {
          service_id: serviceId,
          period_unit: periodUnit,
          starts_at: new Date(startsAt).toISOString(),
          ends_at: new Date(endsAt).toISOString(),
        });
        created = await platformApi.createStaffRentalRequest(Number(customerId), {
          service_id: serviceId,
          requested_worker_id: requestedWorkerId,
          requested_period_unit: periodUnit,
          starts_at: new Date(startsAt).toISOString(),
          ends_at: new Date(endsAt).toISOString(),
          customer_note: note,
          payment_method_preference: paymentPreference,
        }, createRequestKey.current ||= crypto.randomUUID());
      }
      closeCreate(true); setSelected(created.id); setFilter("all"); setQuery(""); setPage(1); await refresh(1, "all", ""); setMessage("تم إنشاء طلب العميل للمراجعة، مع حفظ تفضيل العاملة والفترة. لا يمثل حجزًا مؤكدًا أو عقدًا أو دفعًا.");
    } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
  };
  const update = async (event: React.FormEvent) => { event.preventDefault(); if (!selected) return; setBusy(true); setError(""); setMessage(""); try { if (kind === "recruitment") await platformApi.updateRecruitmentRequest(selected, { status_after: status, message: updateMessage, customer_visible: visible }); else await platformApi.updateRentalRequest(selected, { status_after: status, message: updateMessage, customer_visible: visible }); setUpdateMessage(""); setUpdateOpen(false); await refresh(); setMessage("تم تسجيل تحديث الطلب."); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); } };
  const filtered = items;
  const counts = { submitted: items.filter((item) => item.status === "submitted").length, under_review: items.filter((item) => item.status === "under_review").length, closed: items.filter((item) => item.status === "closed").length };
  return <main className="page-container page-content admin-resource-page"><header className="admin-resource-heading"><PageHeading title={kind === "recruitment" ? "متابعة طلبات الاستقدام" : "متابعة طلبات التأجير"} text="قراءة حالة الطلب وتسجيل التحديثات التي تظهر للعميل. الإجراء لا ينشئ عقدًا أو إثبات دفع أو تخصيصًا."/>{addAllowed ? <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus"/>إضافة طلب لعميل</button> : null}</header>
    <section className="admin-resource-metrics" aria-label="ملخص الطلبات"><article><span>نتائج مطابقة</span><strong>{total.toLocaleString("ar-SA-u-nu-latn")}</strong><small>حسب البحث والحالة المحددة</small></article><article><span>وصلت للمراجعة في الصفحة</span><strong>{counts.submitted.toLocaleString("ar-SA-u-nu-latn")}</strong><small>من السجلات المعروضة</small></article><article><span>قيد المراجعة في الصفحة</span><strong>{counts.under_review.toLocaleString("ar-SA-u-nu-latn")}</strong><small>من السجلات المعروضة</small></article><article><span>مغلقة في الصفحة</span><strong>{counts.closed.toLocaleString("ar-SA-u-nu-latn")}</strong><small>من السجلات المعروضة</small></article></section>
    {error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="admin-inline-success" role="status">{message}</p> : null}
    <section className="admin-request-layout"><div className="admin-resource-surface"><header className="admin-resource-toolbar"><div><h2>سجل الطلبات</h2><p>{filtered.length ? `${((page - 1) * 24 + 1).toLocaleString("ar-SA-u-nu-latn")}–${((page - 1) * 24 + filtered.length).toLocaleString("ar-SA-u-nu-latn")} من ${total.toLocaleString("ar-SA-u-nu-latn")}` : `0 من ${total.toLocaleString("ar-SA-u-nu-latn")}`} طلب</p></div><div className="admin-resource-controls"><label className="admin-resource-search"><Icon name="search"/><input value={query} onChange={(event) => { setLoading(true); setQuery(event.target.value); setPage(1); }} placeholder="رقم الطلب أو الخدمة أو رقم العميل" aria-label="البحث في جميع الطلبات"/></label><select aria-label="تصفية حالة الطلب" value={filter} onChange={(event) => { setLoading(true); setFilter(event.target.value as typeof filter); setPage(1); }}><option value="all">كل الحالات</option><option value="submitted">وصلت للمراجعة</option><option value="under_review">قيد المراجعة</option><option value="closed">مغلقة</option></select></div></header>
      {loading ? <div className="admin-resource-empty" role="status">جارٍ تحميل سجل الطلبات…</div> : filtered.length ? <div className="admin-request-list">{filtered.map((item) => <button className={`admin-request-row ${selected === item.id ? "is-selected" : ""}`} key={item.id} type="button" onClick={() => { setSelected(item.id); setStatus(item.status); }}><span className={`admin-request-kind is-${kind}`}><Icon name={kind === "recruitment" ? "file" : "calendar"}/></span><span className="admin-request-copy"><strong>{item.service_name}</strong><small>طلب #{item.id.slice(0, 8).toUpperCase()} · العميل #{item.customer_id ?? "—"}</small></span><span className={`admin-state-pill is-${item.status}`}>{statusLabel(item.status)}</span><time>{formatDate(item.created_at)}</time></button>)}</div> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="file" size={24}/></span><h3>{total ? "لا توجد نتائج مطابقة" : "لا توجد طلبات في هذا القسم"}</h3><p>{total ? "عدّلي البحث أو حالة العرض." : "ستظهر الطلبات هنا بعد إرسالها أو إضافتها لعميل مسجل."}</p></div>}
      <nav className="admin-request-pagination" aria-label="صفحات الطلبات"><span>صفحة {page.toLocaleString("ar-SA-u-nu-latn")}</span><div><button type="button" className="button button-outline button-compact" disabled={!hasPrevious || loading} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }}>السابق</button><button type="button" className="button button-outline button-compact" disabled={!hasNext || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }}>التالي</button></div></nav></div>
      <aside className="admin-request-detail">{selectedItem ? <><header><div><span className="eyebrow">تفاصيل الطلب</span><h2>{selectedItem.service_name}</h2><small>#{selectedItem.id}</small></div><span className={`admin-state-pill is-${selectedItem.status}`}>{statusLabel(selectedItem.status)}</span></header><div className="admin-request-facts"><div><span>العميل</span><strong>#{selectedItem.customer_id ?? "—"}</strong>{canViewCustomers && selectedItem.customer_id ? <Link className="admin-request-customer-link" href={`${base}/customers?q=%23${selectedItem.customer_id}`}>فتح ملف العميل</Link> : null}</div><div><span>تاريخ الإنشاء</span><strong>{formatDate(selectedItem.created_at)}</strong></div>{"starts_at" in selectedItem ? <><div><span>بداية الفترة المطلوبة</span><strong>{formatDate(selectedItem.starts_at)}</strong></div><div><span>نهاية الفترة المطلوبة</span><strong>{formatDate(selectedItem.ends_at)}</strong></div><div><span>العاملة المطلوبة</span><strong>{selectedItem.requested_worker_name || "لم يحدد العميل تفضيلًا"}</strong></div><div><span>طريقة السداد المفضلة</span><strong>{selectedItem.payment_method_preference === "cash_at_office" ? "نقدًا في المكتب" : selectedItem.payment_method_preference === "electronic" ? "إلكترونيًا" : "لم يحددها العميل"}</strong></div></> : selectedItem.nationality_preference ? <div><span>الجنسية المفضلة</span><strong>{selectedItem.nationality_preference}</strong></div> : null}</div>{selectedItem.customer_note ? <div className="admin-request-note"><span>ملاحظة العميل</span><p>{selectedItem.customer_note}</p></div> : null}<div className="admin-request-update-preview"><h3>تحديثات محفوظة</h3>{selectedItem.updates.length ? <ol className="platform-updates">{selectedItem.updates.map((item) => <li key={item.id}><strong>{item.status_after ? statusLabel(item.status_after) : "تحديث"}</strong><span>{item.message}</span><time>{formatDate(item.created_at)}</time></li>)}</ol> : <p className="platform-muted">لا توجد تحديثات بعد.</p>}</div>{changeAllowed ? <button className="button button-primary button-wide" type="button" onClick={() => { setStatus(selectedItem.status); setUpdateOpen(true); }}>إضافة تحديث للطلب</button> : <p className="platform-muted">صلاحيتك تتيح الاطلاع فقط.</p>}<p className="admin-request-boundary">حالة الطلب منفصلة عن العقد والدفع والتسليم والتخصيص. تفضيل العاملة وطريقة السداد لا يثبتان تخصيصًا أو تحصيلًا.</p></> : <div className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="file" size={24}/></span><h3>اختاري طلبًا لعرض تفاصيله</h3><p>ستظهر هنا بيانات الخدمة والفترة والتحديثات المحفوظة.</p></div>}</aside></section>
    <FormModal open={createOpen} title={kind === "rentals" ? "طلب تأجير لعميل مسجل" : "طلب استقدام لعميل مسجل"} description={kind === "rentals" ? "اختاري الخدمة والفترة أولًا، ثم استعرضي ملفات العاملات المطابقة مبدئيًا قبل تسجيل الطلب للعميل." : "أنشئي طلبًا للمراجعة باستخدام حساب العميل المسجل."} onClose={() => closeCreate()}>
      <form className="platform-form admin-modal-form" onSubmit={create}>
        <label className="field"><span>ابحثي عن العميل</span><input value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} placeholder="الاسم أو البريد أو الجوال أو #رقم العميل" aria-label="البحث عن عميل مسجل"/></label>
        <label className="field"><span>العميل</span><select value={customerId} onChange={(event) => { setCustomerId(event.target.value); createRequestKey.current = null; }} required><option value="">اختاري عميلًا مسجلًا</option>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.full_name} · {customer.email}</option>)}</select></label>
        <label className="field"><span>الخدمة المنشورة</span><select value={serviceId} onChange={(event) => { setServiceId(event.target.value); resetWorkerSearch(); createRequestKey.current = null; }} required><option value="">اختاري خدمة</option>{services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>
        {kind === "recruitment" ? <label className="field"><span>الجنسية المفضلة، اختياري</span><input maxLength={80} value={nationality} onChange={(event) => setNationality(event.target.value)}/></label> : <>
          <fieldset className={staffRequestStyles.periodFieldset}><legend>نوع المدة</legend><div className={staffRequestStyles.periodChoices}>{RENTAL_PERIOD_OPTIONS.map((option) => <label key={option.value} className={periodUnit === option.value ? staffRequestStyles.selected : ""}><input type="radio" name="staff-rental-period" checked={periodUnit === option.value} onChange={() => { setPeriodUnit(option.value); resetWorkerSearch(); createRequestKey.current = null; }}/><span>{option.label}</span></label>)}</div></fieldset>
          <div className="platform-form-grid"><label className="field"><span>تاريخ ووقت البداية</span><input type="datetime-local" value={startsAt} onChange={(event) => { setStartsAt(event.target.value); resetWorkerSearch(); createRequestKey.current = null; }} required/></label><label className="field"><span>تاريخ ووقت النهاية</span><input type="datetime-local" value={endsAt} onChange={(event) => { setEndsAt(event.target.value); resetWorkerSearch(); createRequestKey.current = null; }} required/></label></div>
          <div className={staffRequestStyles.availabilityPanel}>
            <div className={staffRequestStyles.availabilityHeading}><div><strong>العاملات المطابقات للخدمة والفترة</strong><p>تتحدث النتائج تلقائيًا بعد تحديد البيانات، ويمكن تحديثها يدويًا. النتائج أولية ولا تثبت التوفر التشغيلي أو الجاهزية.</p></div><button type="button" className="button button-outline button-compact" disabled={availabilityLoading} onClick={() => void findMatchingWorkers()}>{availabilityLoading ? "جارٍ البحث…" : availabilityLoaded ? "تحديث النتائج" : "بحث عن العاملات"}</button></div>
            {availabilityLoaded ? availableWorkers.length ? <div className={staffRequestStyles.workerOptions}>{availableWorkers.map((worker) => {
              const workerService = worker.rental_services.find((item) => item.id === serviceId);
              const quote = periodUnit ? calculateDemoRentalQuote(startsAt, endsAt, periodUnit, workerService?.rates?.[periodUnit]) : null;
              return <button type="button" key={worker.id} className={`${staffRequestStyles.workerOption} ${requestedWorkerId === worker.id ? staffRequestStyles.workerSelected : ""}`} aria-pressed={requestedWorkerId === worker.id} onClick={() => { setRequestedWorkerId(worker.id); createRequestKey.current = null; }}>
                {worker.portrait_url ? <Image className={staffRequestStyles.workerPortrait} src={worker.portrait_url} alt="" width={58} height={58} unoptimized/> : <span className={staffRequestStyles.workerInitial}>{worker.public_name.slice(0, 1)}</span>}
                <span className={staffRequestStyles.workerIdentity}><strong>{worker.public_name}</strong><small>{worker.nationality} · {worker.experience_years.toLocaleString("ar-SA-u-nu-latn")} سنوات خبرة</small><em>تحتاج مراجعة التوفر والجاهزية</em></span>
                <span className={staffRequestStyles.workerRate}><small>سعر اختبار</small><strong>{quote ? `${formatDemoAmount(quote.total)} ر.س` : "غير محدد"}</strong></span>
              </button>;
            })}</div> : <p className={staffRequestStyles.availabilityEmpty}>لا توجد ملفات منشورة مطابقة لهذه الخدمة والمدة. جرّبي فترة أو خدمة أخرى.</p> : availabilityLoading ? <p className={staffRequestStyles.availabilityEmpty} role="status">جارٍ البحث عن العاملات المطابقات للخدمة والفترة…</p> : <p className={staffRequestStyles.availabilityEmpty}>اختاري الخدمة والمدة والتواريخ، وستظهر العاملات المطابقات تلقائيًا.</p>}
            <small className={staffRequestStyles.demoPriceNotice}>أي سعر ظاهر تجريبي وغير معتمد، ولا يدخل في الطلب كدفعة أو عقد.</small>
          </div>
          <label className="field"><span>تفضيل السداد الذي أكده العميل</span><select value={paymentPreference} onChange={(event) => { setPaymentPreference(event.target.value as RentalRequest["payment_method_preference"]); createRequestKey.current = null; }}><option value="">لم يحدده بعد</option><option value="cash_at_office">نقدًا في مكتب الشركة</option><option value="electronic">الدفع الإلكتروني (تفضيل فقط)</option></select></label>
        </>}
        <label className="field"><span>ملاحظة الطلب</span><textarea maxLength={1200} value={note} onChange={(event) => { setNote(event.target.value); createRequestKey.current = null; }}/></label>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <p className={staffRequestStyles.requestBoundary}>سيُحفظ طلب العميل للمتابعة فقط. لا ينشئ هذا الإجراء حجزًا مؤكدًا أو عقدًا أو دفعة، ونتيجة البحث لا تعني توفر العاملة فعليًا.</p>
        <div className="button-row"><button className="button button-primary" disabled={busy || !services.length || (kind === "rentals" && (!availabilityLoaded || !requestedWorkerId || !periodUnit))}>{busy ? "جارٍ إنشاء الطلب…" : kind === "rentals" ? "إنشاء طلب التأجير للعميل" : "إنشاء طلب الاستقدام"}</button><button type="button" className="button button-outline" disabled={busy} onClick={() => closeCreate()}>إلغاء</button></div>
      </form>
    </FormModal>
    <FormModal open={updateOpen} title="تسجيل تحديث للطلب" description="التحديث يحفظ حالة الطلب والرسالة، ولا يمثل تحققًا من أي مرحلة أخرى." onClose={() => setUpdateOpen(false)}><form className="platform-form admin-modal-form" onSubmit={update}><label className="field"><span>الحالة</span><select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="submitted">وصل للمراجعة</option><option value="under_review">قيد المراجعة</option><option value="closed">مغلق</option></select></label><label className="field"><span>رسالة التحديث</span><textarea maxLength={1500} value={updateMessage} onChange={(event) => setUpdateMessage(event.target.value)} required/></label><label className="platform-check"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)}/> إظهار الرسالة للعميل</label>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ التحديث"}</button><button type="button" className="button button-outline" disabled={busy} onClick={() => setUpdateOpen(false)}>إلغاء</button></div></form></FormModal>
  </main>;
}

function dateTimeInputValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const part = (number: number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}T${part(date.getHours())}:${part(date.getMinutes())}`;
}

function dateTimeInputIso(value: string) {
  return value ? new Date(value).toISOString() : null;
}

type AdvertisementFormState = Omit<AdvertisementInput, "starts_at" | "ends_at"> & { starts_at: string; ends_at: string };

function AdvertisementManagementPage({ account }: { account: PlatformUser }) {
  const canAdd = account.role === "owner" || account.permissions.includes("cms.add_websiteadvertisement");
  const canChange = account.role === "owner" || account.permissions.includes("cms.change_websiteadvertisement");
  const [advertisements, setAdvertisements] = useState<ManagedAdvertisement[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const emptyForm = (): AdvertisementFormState => ({ title: "", body: "", content_type: "mixed", image_url: "", channel: "web", call_to_action_label: "", target_url: "", is_published: false, is_enabled: true, display_order: 0, starts_at: "", ends_at: "" });
  const [form, setForm] = useState<AdvertisementFormState>(emptyForm);
  const refresh = async () => setAdvertisements(await platformApi.managedAdvertisements());

  useEffect(() => {
    let active = true;
    platformApi.managedAdvertisements().then((items) => { if (active) setAdvertisements(items); }).catch((reason) => { if (active) setError(errorMessage(reason)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const initial = window.setTimeout(() => setCurrentTime(Date.now()), 0);
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, []);
  const openCreate = () => { setEditing(""); setForm(emptyForm()); setError(""); setFormOpen(true); };
  const edit = (item: ManagedAdvertisement) => {
    setEditing(item.id);
    setForm({ title: item.title, body: item.body, content_type: item.content_type, image_url: item.image_url, channel: item.channel, call_to_action_label: item.call_to_action_label, target_url: item.target_url, is_published: item.is_published, is_enabled: item.is_enabled, display_order: item.display_order, starts_at: dateTimeInputValue(item.starts_at), ends_at: dateTimeInputValue(item.ends_at) });
    setError("");
    setFormOpen(true);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (editing ? !canChange : !canAdd) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const payload: AdvertisementInput = { ...form, starts_at: dateTimeInputIso(form.starts_at), ends_at: dateTimeInputIso(form.ends_at) };
      if (editing) await platformApi.updateAdvertisement(editing, payload); else await platformApi.createAdvertisement(payload);
      setFormOpen(false); setEditing(""); await refresh(); setMessage(editing ? "تم حفظ تعديل الإعلان." : "تمت إضافة الإعلان إلى محتوى الشركة.");
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  };
  const toggleEnabled = async (item: ManagedAdvertisement) => {
    if (!canChange) return;
    setError(""); setMessage("");
    try { await platformApi.updateAdvertisement(item.id, { is_enabled: !item.is_enabled }); await refresh(); setMessage(item.is_enabled ? "تم إيقاف الإعلان." : "تم تفعيل الإعلان."); }
    catch (reason) { setError(errorMessage(reason)); }
  };
  const published = advertisements.filter((item) => item.is_published).length;
  const visibleNow = currentTime === null ? 0 : advertisements.filter((item) => item.is_published && item.is_enabled && item.channel === "web" && (!item.starts_at || new Date(item.starts_at).getTime() <= currentTime) && (!item.ends_at || new Date(item.ends_at).getTime() > currentTime)).length;

  return <main className="page-container page-content admin-resource-page advertisement-management-page">
    <header className="admin-resource-heading"><PageHeading title="إعلانات الموقع" text="إعلانات الموقع العام تُدار هنا وتظهر في مساحة منفصلة عن الواجهة الرئيسية. النشر حسب القناة والجدول الزمني."/>{canAdd ? <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus"/>إضافة إعلان</button> : null}</header>
    <section className="admin-resource-metrics" aria-label="ملخص الإعلانات"><article><span>إجمالي الإعلانات</span><strong>{advertisements.length}</strong><small>محتوى محفوظ</small></article><article><span>منشور</span><strong>{published}</strong><small>بحالة نشر</small></article><article><span>ظاهر الآن</span><strong>{visibleNow}</strong><small>موقع ومجدول حاليًا</small></article><article><span>مسودة</span><strong>{advertisements.length - published}</strong><small>غير منشور</small></article></section>
    {error ? <p className="form-error" role="alert">{error}</p> : null}{message ? <p className="admin-inline-success" role="status">{message}</p> : null}
    {loading ? <div className="admin-resource-empty" role="status">جارٍ تحميل الإعلانات…</div> : advertisements.length ? <section className="advertisement-management-grid" aria-label="قائمة الإعلانات">{advertisements.map((item) => <article className="advertisement-management-card" key={item.id}><div className="advertisement-management-art">{item.image_url ? <Image src={item.image_url} alt="" fill sizes="(max-width: 760px) 100vw, 420px" unoptimized/> : <span>إعلان نصي</span>}</div><div className="advertisement-management-body"><div className="advertisement-management-badges"><span className={item.is_published ? "is-published" : ""}>{item.is_published ? "منشور" : "مسودة"}</span><span>{item.is_enabled ? "مفعّل" : "متوقف"}</span><span>{item.channel === "mobile" ? "تطبيق مستقبلًا" : item.channel === "both" ? "الموقع والتطبيق مستقبلًا" : "الموقع"}</span></div><h2>{item.title || "إعلان بصورة"}</h2>{item.body ? <p>{item.body}</p> : null}<dl><div><dt>ترتيب العرض</dt><dd>{item.display_order}</dd></div><div><dt>يبدأ</dt><dd>{item.starts_at ? formatDate(item.starts_at) : "دائمًا"}</dd></div><div><dt>ينتهي</dt><dd>{item.ends_at ? formatDate(item.ends_at) : "من دون موعد محدد"}</dd></div></dl><div className="advertisement-management-actions">{canChange ? <><button className="button button-outline" type="button" onClick={() => edit(item)}>تعديل</button><button className="button button-outline" type="button" onClick={() => void toggleEnabled(item)}>{item.is_enabled ? "إيقاف العرض" : "تفعيل العرض"}</button></> : <span className="platform-muted">صلاحية عرض فقط</span>}</div></div></article>)}</section> : <section className="admin-resource-empty"><span className="admin-empty-mark"><Icon name="ads" size={24}/></span><h3>لم تضف الشركة إعلانات بعد</h3><p>أضيفي إعلانًا بصورة أو نص، ثم اختاري موعد عرضه ونشره.</p>{canAdd ? <button className="button button-primary" type="button" onClick={openCreate}>إنشاء أول إعلان</button> : null}</section>}
    <FormModal open={formOpen} title={editing ? "تعديل إعلان" : "إضافة إعلان"} description="المحتوى نص عادي. لا يضيف الإعلان حجزًا أو التزامًا تجاريًا، ولا يغير الخدمات أو الأسعار." onClose={() => setFormOpen(false)}><form className="platform-form admin-modal-form advertisement-form" onSubmit={save}><div className="platform-form-grid"><label className="field"><span>نوع الإعلان</span><select value={form.content_type} onChange={(event) => setForm({ ...form, content_type: event.target.value as AdvertisementInput["content_type"], title: event.target.value === "image" ? "" : form.title, body: event.target.value === "image" ? "" : form.body })}><option value="mixed">صورة ونص</option><option value="image">صورة فقط</option><option value="text">نص فقط</option></select></label><label className="field"><span>مكان الظهور</span><input value="الموقع الإلكتروني" readOnly/><small>القنوات الأخرى مؤجلة إلى اعتماد تطبيق مستقل.</small></label></div>{form.content_type !== "image" ? <><label className="field"><span>عنوان الإعلان</span><input maxLength={100} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required/></label><label className="field"><span>النص الظاهر</span><textarea maxLength={260} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })}/></label></> : null}{form.content_type !== "text" ? <label className="field"><span>مسار الصورة أو رابط HTTPS</span><input type="text" maxLength={600} dir="ltr" value={form.image_url} onChange={(event) => setForm({ ...form, image_url: event.target.value })} placeholder="/demo-assets/services-hero.jpg" required/></label> : null}<div className="platform-form-grid"><label className="field"><span>نص الزر، اختياري</span><input maxLength={48} value={form.call_to_action_label} onChange={(event) => setForm({ ...form, call_to_action_label: event.target.value })}/></label><label className="field"><span>وجهة الزر</span><input type="text" maxLength={500} dir="ltr" value={form.target_url} onChange={(event) => setForm({ ...form, target_url: event.target.value })} placeholder="/services"/></label></div><div className="platform-form-grid"><label className="field"><span>ترتيب الإعلان</span><input type="number" min="0" max="32767" value={form.display_order} onChange={(event) => setForm({ ...form, display_order: Number(event.target.value) })}/></label><label className="field"><span>بداية العرض</span><input type="datetime-local" value={form.starts_at} onChange={(event) => setForm({ ...form, starts_at: event.target.value })}/></label><label className="field"><span>نهاية العرض</span><input type="datetime-local" value={form.ends_at} onChange={(event) => setForm({ ...form, ends_at: event.target.value })}/></label></div><div className="advertisement-form-switches"><label className="platform-check"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm({ ...form, is_published: event.target.checked })}/> منشور للعرض</label><label className="platform-check"><input type="checkbox" checked={form.is_enabled} onChange={(event) => setForm({ ...form, is_enabled: event.target.checked })}/> مفعّل</label></div><p className="platform-muted">الإعلانات المخصصة للتطبيق لا تظهر على الموقع في الإصدار الحالي. تستخدم روابط HTTPS أو مسارات داخل الموقع فقط.</p>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={busy || (editing ? !canChange : !canAdd)}>{busy ? "جارٍ الحفظ…" : editing ? "حفظ التعديل" : "إضافة الإعلان"}</button><button type="button" className="button button-outline" disabled={busy} onClick={() => setFormOpen(false)}>إلغاء</button></div></form></FormModal>
  </main>;
}

type StaffPresetKey = "full" | "general" | "customer_service" | "operations" | "content" | "finance" | "custom";

const STAFF_PRESETS: Array<{ key: Exclude<StaffPresetKey, "custom">; title: string; description: string }> = [
  { key: "full", title: "موظف شامل", description: "كل صلاحيات وحدات الموظفين المتاحة، دون أدوات المالك." },
  { key: "general", title: "موظف عام", description: "عرض وإضافة وتعديل بيانات التشغيل دون حذف." },
  { key: "customer_service", title: "خدمة العملاء", description: "العمل على بيانات العملاء وطلبات الاستقدام والتأجير." },
  { key: "operations", title: "التشغيل والملفات", description: "الخدمات والعاملات والطلبات التشغيلية ذات الصلة." },
  { key: "content", title: "محرر المحتوى", description: "إدارة إعلانات الموقع من دون التحكم بحسابات الموظفين أو هوية الشركة." },
  { key: "finance", title: "المحاسبة والمالية", description: "غير متاح: لا توجد صلاحيات مالية قابلة للإسناد حاليًا." },
];

function presetPermissions(key: Exclude<StaffPresetKey, "custom">, choices: PermissionChoice[]) {
  if (key === "finance") return [];
  return choices.filter((item) => {
    const [app, codename = ""] = item.code.split(".");
    const action = codename.split("_")[0];
    if (key === "full") return app !== "systems";
    if (key === "general") return app !== "cms" && app !== "systems" && action !== "delete";
    if (action === "delete") return false;
    if (key === "content") return app === "cms";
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

function Workspace({ path, onLogout, account, accountLoaded, maintenanceMode, onMaintenanceChanged }: { path: string; onLogout: () => void; account: Account | null; accountLoaded: boolean; maintenanceMode: MaintenanceMode; onMaintenanceChanged: (state: import("@/lib/platform-api").SystemMaintenanceState) => void }) {
  const router = useRouter();
  const staffAccount = account && isStaff(account) ? account : null;
  const owner = staffAccount?.role === "owner";
  const base = owner ? "/manager" : "/workspace";
  const correctBase = Boolean(staffAccount && (owner ? path.startsWith("/manager") : path.startsWith("/workspace")));
  const section = staffAccount ? path.slice(base.length) || "/" : "/";
  const ownerOnlySection = Boolean(staffAccount && !owner && (section === "/team" || section === "/branding" || section === "/content"));
  const sectionPermissions: Record<string, string> = {
    "/recruitment": "recruitment.view_recruitmentrequest",
    "/rentals": "rentals.view_rentalrequest",
    "/services": "catalog.view_serviceoffering",
    "/workforce": "workforce.view_workerprofile",
    "/customers": "customers.view_customerprofile",
    "/advertisements": "cms.view_websiteadvertisement",
    "/integrations": "integrations.view_integrationactivity",
    "/systems": "systems.view_maintenancecontrol",
  };
  const requiredPermission = sectionPermissions[section];
  const forbiddenSection = Boolean(staffAccount && !owner && requiredPermission && !staffAccount.permissions.includes(requiredPermission));
  useEffect(() => { if (accountLoaded && !staffAccount) router.replace("/login"); }, [accountLoaded, router, staffAccount]);
  useEffect(() => { if (staffAccount && !correctBase) router.replace(owner ? "/manager" : "/workspace"); }, [staffAccount, correctBase, owner, router]);
  useEffect(() => { if (ownerOnlySection) router.replace("/workspace"); }, [ownerOnlySection, router]);
  useEffect(() => { if (forbiddenSection) router.replace("/workspace"); }, [forbiddenSection, router]);
  if (!accountLoaded || !staffAccount) return <main className="dashboard-route-loading" role="status"><span className="loading-indicator"/>جار التحقق من صلاحية الدخول…</main>;
  if (!correctBase) return <main className="dashboard-route-loading" role="status"><span className="loading-indicator"/>جار فتح مساحة حسابك…</main>;
  if (ownerOnlySection) return <main className="page-container page-content"><PageHeading title="مساحة المدير فقط" text="هذه الإعدادات لا تظهر لحسابات الموظفين."/><Link className="button button-primary" href="/workspace">العودة إلى مساحة العمل</Link></main>;
  if (forbiddenSection) return <main className="page-container page-content"><PageHeading title="لا تملك صلاحية هذا القسم" text="تمت إعادة توجيهك إلى الصفحة الرئيسية لمساحة العمل."/><Link className="button button-primary" href="/workspace">العودة إلى مساحة العمل</Link></main>;
  let content: React.ReactNode;
  if (section === "/team" && owner) content = <TeamPage/>;
  else if (section === "/branding" && owner) content = <BrandingPage/>;
  else if (section === "/content" && owner) content = <WebsiteInformationManagementPage/>;
  else if (section === "/systems" && (owner || staffAccount.permissions.includes("systems.view_maintenancecontrol"))) content = <SystemManagementPage canManage={owner || staffAccount.permissions.includes("systems.change_maintenancecontrol")} onMaintenanceChanged={onMaintenanceChanged}/>;
  else if (section === "/services") content = <ServiceManagementPage account={staffAccount}/>;
  else if (section === "/workforce") content = <WorkforceManagementPage account={staffAccount}/>;
  else if (section === "/customers") content = <CustomerManagementPage account={staffAccount} base={base}/>;
  else if (section === "/advertisements") content = <AdvertisementManagementPage account={staffAccount}/>;
  else if (section === "/support") content = <StaffSupportPage account={staffAccount}/>;
  else if (section === "/integrations") content = <IntegrationManagementPage account={staffAccount}/>;
  else if (section === "/recruitment") content = <StaffRequests key={section} kind="recruitment" account={staffAccount}/>;
  else if (section === "/rentals") content = <StaffRequests key={section} kind="rentals" account={staffAccount}/>;
  else if (section === "/") content = <WorkspaceHome account={staffAccount} base={base}/>;
  else content = <main className="page-container page-content"><PageHeading title="الصفحة غير متاحة" text="هذه الصفحة غير موجودة ضمن مساحة حسابك."/><Link className="button button-primary" href={base}>العودة إلى اللوحة</Link></main>;
  return <DashboardShell account={staffAccount} path={path} onLogout={onLogout} maintenanceMode={maintenanceMode}>{content}</DashboardShell>;
}

export function PlatformApp() {
  const pathname = usePathname();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const accountGeneration = useRef(0);
  const [maintenanceStatus, setMaintenanceStatus] = useState<PublicMaintenanceStatus | null>(null);
  const [maintenanceFailed, setMaintenanceFailed] = useState(false);
  const maintenanceRefreshPending = useRef(false);
  const maintenanceGeneration = useRef(0);
  const [websiteBranding, setWebsiteBranding] = useState<WebsiteBranding>({ company_name: DEFAULT_DASHBOARD_BRANDING.company_name, brand_mark: DEFAULT_DASHBOARD_BRANDING.brand_mark, website_colors: { ...DEFAULT_WEBSITE_COLORS } });
  const path = pathname || "/";
  const refreshMaintenance = useCallback(async () => {
    if (maintenanceRefreshPending.current) return;
    maintenanceRefreshPending.current = true;
    const generation = maintenanceGeneration.current;
    try {
      const state = await platformApi.maintenanceStatus();
      if (!isValidMaintenanceStatus(state)) throw new Error("The maintenance status response was invalid.");
      if (generation === maintenanceGeneration.current) {
        setMaintenanceStatus((current) => current && current.revision > state.revision ? current : state);
        setMaintenanceFailed(false);
      }
    } catch {
      if (generation === maintenanceGeneration.current) {
        setMaintenanceStatus(null);
        setMaintenanceFailed(true);
      }
    } finally {
      maintenanceRefreshPending.current = false;
    }
  }, []);
  const acceptAccount = useCallback((value: Account | null) => {
    accountGeneration.current += 1;
    setAccount(value);
    setAccountLoaded(true);
  }, []);
  useEffect(() => {
    let active = true;
    const generation = accountGeneration.current;
    platformApi.currentAccount().then((value) => {
      if (active && generation === accountGeneration.current) setAccount(value);
    }).catch(() => {
      if (active && generation === accountGeneration.current) setAccount(null);
    }).finally(() => {
      if (active && generation === accountGeneration.current) setAccountLoaded(true);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const firstCheck = window.setTimeout(() => { void refreshMaintenance(); }, 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refreshMaintenance(); }, 15000);
    const onFocus = () => { if (document.visibilityState === "visible") void refreshMaintenance(); };
    window.addEventListener("focus", onFocus);
    return () => { window.clearTimeout(firstCheck); window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [refreshMaintenance]);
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
  const logout = async () => { accountGeneration.current += 1; setAccount(null); setAccountLoaded(true); try { await platformApi.logout(); } finally { router.push("/"); } };
  if (maintenanceFailed) return <MaintenanceCheckScreen failed onRetry={() => void refreshMaintenance()}/>;
  if (!maintenanceStatus) return <MaintenanceCheckScreen onRetry={() => void refreshMaintenance()}/>;
  const signedInStaff = accountLoaded && account && isStaff(account) ? account : null;
  const authRoute = path === "/login";
  if (maintenanceStatus.mode === "full" && !authRoute) {
    const ownerRecoveryRoute = path === "/manager/systems" && signedInStaff?.role === "owner";
    if (path === "/manager/systems" && accountLoaded && signedInStaff?.role !== "owner") router.replace(`/login?next=${encodeURIComponent("/manager/systems")}`);
    if (!ownerRecoveryRoute) return <MaintenanceScreen mode="full" expectedReturnAt={maintenanceStatus.expected_return_at}/>;
  }
  if (maintenanceStatus.mode === "customers_only" && !authRoute && !(signedInStaff && signedInStaff.role !== "customer")) {
    return <MaintenanceScreen mode="customers_only" expectedReturnAt={maintenanceStatus.expected_return_at}/>;
  }
  if (!backendEnabled) return <main className="page-container page-content"><p>وضع API معطل لهذه البيئة.</p></main>;
  if (path.startsWith("/demo")) { router.replace(account && isStaff(account) && account.role === "owner" ? "/manager" : "/workspace"); return null; }
  let content: React.ReactNode;
  if (path === "/login") content = <CustomerAuthentication mode="login" maintenanceMode={maintenanceStatus.mode} branding={websiteBranding} onSignedIn={acceptAccount} onRegistered={acceptAccount}/>;
  else if (path === "/register") content = <CustomerAuthentication mode="register" maintenanceMode={maintenanceStatus.mode} branding={websiteBranding} onSignedIn={acceptAccount} onRegistered={acceptAccount}/>;
  else if (path === "/") content = <PublicHomePage/>;
  else if (path.startsWith("/services/")) content = <ServiceDetailPage slug={safeDecodePathSegment(path.slice("/services/".length))}/>;
  else if (path === "/services") content = <ServicesPage account={account}/>;
  else if (["/about", "/contact", "/faq", "/terms", "/privacy"].includes(path)) content = <PublicCompanyInformationPage path={path}/>;
  else if (path.startsWith("/workers/")) content = <WorkerProfilePage workerId={safeDecodePathSegment(path.slice("/workers/".length))}/>;
  else if (path === "/workers") content = <WorkersPage/>;
  else if (path === "/book") content = <BookingPage account={account} accountLoaded={accountLoaded}/>;
  else if (/^\/account\/requests\/(recruitment|rental)\/[^/]+$/.test(path)) {
    const parts = path.split("/");
    const requestKind = parts[3] as "recruitment" | "rental";
    const requestId = safeDecodePathSegment(parts[4] || "");
    content = !accountLoaded
      ? <main className="page-container page-content" role="status">جارٍ التحقق من حسابك…</main>
      : account && !isStaff(account)
      ? <CustomerRequestDetail key={`${requestKind}-${requestId}`} kind={requestKind} requestId={requestId}/>
        : <main className="page-container page-content"><PageHeading title="تسجيل الدخول مطلوب" text="سجلي الدخول بحساب العميل لعرض تفاصيل الطلب."/><Link className="button button-primary" href={`/login?next=${encodeURIComponent(path)}`}>تسجيل الدخول</Link></main>;
  }
  else if (path === "/account") content = !accountLoaded ? <main className="page-container page-content" role="status">جارٍ تحميل الحساب…</main> : account && !isStaff(account) ? <CustomerAccount account={account} onLogout={logout}/> : <main className="page-container page-content"><PageHeading title="حساب العميل" text="تسجيل الدخول مطلوب."/><Link className="button button-primary" href="/login">تسجيل الدخول</Link></main>;
  else if (path.startsWith("/workspace") || path.startsWith("/manager")) content = <Workspace path={path} onLogout={logout} account={account} accountLoaded={accountLoaded} maintenanceMode={maintenanceStatus.mode} onMaintenanceChanged={(state) => { maintenanceGeneration.current += 1; setMaintenanceStatus((current) => current && current.revision > state.revision ? current : { mode: state.mode, expected_return_at: state.expected_return_at, revision: state.revision }); }}/>;
  else content = <main className="page-container page-content"><PageHeading title="الصفحة غير متاحة" text="لم يتم توصيل هذه الوحدة بالخادم بعد."/><Link className="button button-primary" href="/">الرئيسية</Link></main>;
  const isDashboard = path.startsWith("/workspace") || path.startsWith("/manager");
  return <div className={`app-root ${isDashboard ? "app-root-dashboard" : "app-root-public"}`} style={!isDashboard ? websiteThemeStyle(websiteBranding.website_colors) : undefined}>{!isDashboard ? <><TopBar account={account} onLogout={account ? logout : undefined} branding={websiteBranding} path={path}/>{content}<PublicFooter branding={websiteBranding}/></> : content}</div>;
}
