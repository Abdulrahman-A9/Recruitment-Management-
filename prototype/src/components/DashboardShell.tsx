"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { platformApi } from "@/lib/platform-api";
import { DEFAULT_DASHBOARD_COLORS } from "@/types/dashboard-branding";
import type { DashboardBranding, PlatformUser } from "@/lib/platform-api";

export type { DashboardBranding } from "@/lib/platform-api";

export const DEFAULT_DASHBOARD_BRANDING: DashboardBranding = {
  company_name: "شركة الاستقدام",
  brand_mark: "AN",
  colors: { ...DEFAULT_DASHBOARD_COLORS },
};

const BrandingContext = createContext<{
  branding: DashboardBranding;
  setBranding: (value: DashboardBranding) => void;
}>({ branding: DEFAULT_DASHBOARD_BRANDING, setBranding: () => undefined });

export function useDashboardBranding() {
  return useContext(BrandingContext);
}

type NavItem = { href: string; title: string; icon: "home" | "recruitment" | "rentals" | "services" | "workers" | "team" | "branding" | "ads" | "support" | "integrations" | "systems"; permission?: string };

function Icon({ name }: { name: NavItem["icon"] | "menu" | "search" | "user" | "close" }) {
  const paths: Record<typeof name, ReactNode> = {
    home: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    recruitment: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/></>,
    rentals: <><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4m8-4v4M3 9h18m-13 5h3m-3 3h6"/></>,
    services: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    workers: <><path d="M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20"/><circle cx="10" cy="7" r="4"/><path d="M20 20v-1.5a4 4 0 0 0-3-3.87M16 3.3a4 4 0 0 1 0 7.4"/></>,
    team: <><circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.7"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0m.5-5a5 5 0 0 1 6 5"/></>,
    branding: <><path d="M12 3a9 9 0 1 0 0 18h1.2a2.2 2.2 0 0 0 1.6-3.7 1.1 1.1 0 0 1 .8-1.9H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3Z"/><circle cx="7.5" cy="10" r=".9"/><circle cx="11" cy="7.5" r=".9"/><circle cx="15.5" cy="8.5" r=".9"/></>,
    ads: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h5m-5-4h10m-10-3h7"/><path d="m17 14 2 2"/></>,
    support: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H17a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6l-5.5 3v-3.2A2.5 2.5 0 0 1 4 15.5Z"/><path d="M8 8h8M8 12h6"/></>,
    integrations: <><path d="M9 7.5 7 5.5 4.5 8 7 10.5l2-2"/><path d="m15 16.5 2 2 2.5-2.5-2.5-2.5-2 2"/><path d="m8.5 15.5 7-7M10 16.5l4.5-9"/><circle cx="7" cy="8" r="1"/><circle cx="17" cy="16" r="1"/></>,
    systems: <><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42m0-12.72-1.42 1.42m-9.88 9.88-1.42 1.42"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function navigationFor(account: PlatformUser, base: string, maintenanceMode: "off" | "customers_only" | "full"): NavItem[] {
  if (account.role === "owner" && maintenanceMode === "full") {
    return [{ href: `${base}/systems`, title: "أنظمة المنصة", icon: "systems" }];
  }
  const all: NavItem[] = [
    { href: base, title: account.role === "owner" ? "نظرة المدير" : "الرئيسية", icon: "home" },
    { href: `${base}/recruitment`, title: "طلبات الاستقدام", icon: "recruitment", permission: "recruitment.view_recruitmentrequest" },
    { href: `${base}/rentals`, title: "طلبات التأجير", icon: "rentals", permission: "rentals.view_rentalrequest" },
    { href: `${base}/services`, title: "الخدمات", icon: "services", permission: "catalog.view_serviceoffering" },
    { href: `${base}/workforce`, title: "ملفات العاملات", icon: "workers", permission: "workforce.view_workerprofile" },
    { href: `${base}/customers`, title: "العملاء", icon: "workers", permission: "customers.view_customerprofile" },
    { href: `${base}/advertisements`, title: "إعلانات الموقع", icon: "ads", permission: "cms.view_websiteadvertisement" },
    { href: `${base}/support`, title: "تذاكر الموظفين", icon: "support" },
    { href: `${base}/integrations`, title: "متابعة التكاملات", icon: "integrations", permission: "integrations.view_integrationactivity" },
    { href: `${base}/systems`, title: "أنظمة المنصة", icon: "systems", permission: "systems.view_maintenancecontrol" },
  ];
  if (account.role === "owner") {
    all.push({ href: `${base}/team`, title: "حسابات الموظفين", icon: "team" });
    all.push({ href: `${base}/branding`, title: "هوية لوحة التحكم", icon: "branding" });
    all.push({ href: `${base}/content`, title: "معلومات الموقع والسياسات", icon: "branding" });
    return all;
  }
  return all.filter((item) => !item.permission || account.permissions.includes(item.permission));
}

function riyadhClock(now: Date) {
  return {
    date: new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
      timeZone: "Asia/Riyadh", weekday: "long", day: "numeric", month: "long", year: "numeric",
    }).format(now),
    time: new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
      timeZone: "Asia/Riyadh", hour: "2-digit", minute: "2-digit", hour12: true,
    }).format(now),
  };
}

export function DashboardShell({ account, path, onLogout, maintenanceMode, children }: {
  account: PlatformUser;
  path: string;
  onLogout: () => void;
  maintenanceMode: "off" | "customers_only" | "full";
  children: ReactNode;
}) {
  const router = useRouter();
  const [branding, setBranding] = useState(DEFAULT_DASHBOARD_BRANDING);
  const [clock, setClock] = useState<Date | null>(null);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const base = account.role === "owner" ? "/manager" : "/workspace";
  const navigation = useMemo(() => navigationFor(account, base, maintenanceMode), [account, base, maintenanceMode]);
  const results = query.trim()
    ? navigation.filter((item) => item.title.includes(query.trim()))
    : [];
  const time = clock ? riyadhClock(clock) : null;
  const style = {
    "--dash-primary": branding.colors.primary,
    "--dash-primary-hover": branding.colors.primary_hover,
    "--dash-sidebar": branding.colors.sidebar_background,
    "--dash-sidebar-text": branding.colors.sidebar_text,
    "--dash-header": branding.colors.header_background,
    "--dash-page": branding.colors.page_background,
    "--dash-surface": branding.colors.surface_background,
    "--dash-section": branding.colors.section_background,
    "--dash-text": branding.colors.text,
    "--dash-muted": branding.colors.muted,
    "--dash-border": branding.colors.border,
    "--dash-accent": branding.colors.accent,
    "--brown-900": branding.colors.text,
    "--brown-800": branding.colors.primary,
    "--brown-700": branding.colors.primary,
    "--ink": branding.colors.text,
    "--muted": branding.colors.muted,
    "--line": branding.colors.border,
    "--surface": branding.colors.surface_background,
  } as CSSProperties;

  useEffect(() => {
    let active = true;
    platformApi.dashboardBranding().then((value) => { if (active) setBranding(value); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const firstTick = window.setTimeout(() => setClock(new Date()), 0);
    const timer = window.setInterval(() => setClock(new Date()), 30_000);
    return () => { window.clearTimeout(firstTick); window.clearInterval(timer); };
  }, []);

  const navigate = (href: string) => {
    setQuery("");
    setMenuOpen(false);
    setAccountOpen(false);
    router.push(href);
  };

  return <BrandingContext.Provider value={{ branding, setBranding }}>
    <div className="dashboard-shell" style={style} dir="rtl">
      <header className="dashboard-header">
        <button className="dashboard-menu-button" type="button" aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><Icon name={menuOpen ? "close" : "menu"}/></button>
        <Link className="dashboard-header-brand" href={maintenanceMode === "full" && account.role === "owner" ? "/manager/systems" : base} aria-label={branding.company_name}>
          <span className="dashboard-brand-mark">{branding.brand_mark}</span>
          <span className="dashboard-brand-copy"><strong>{branding.company_name}</strong><small>{account.role === "owner" ? "بوابة الإدارة" : "مساحة الموظفين"}</small></span>
        </Link>
        <div className="dashboard-header-search">
          <Icon name="search"/>
          <input aria-label="البحث في صفحات لوحة التحكم" placeholder="ابحث عن صفحة في اللوحة" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && results[0]) navigate(results[0].href); if (event.key === "Escape") setQuery(""); }}/>
          {results.length > 0 ? <div className="dashboard-search-results" role="listbox">{results.map((item) => <button type="button" role="option" aria-selected={false} key={item.href} onClick={() => navigate(item.href)}><Icon name={item.icon}/><span>{item.title}</span></button>)}</div> : null}
          {query.trim() && !results.length ? <div className="dashboard-search-empty">لا توجد صفحة بهذا الاسم ضمن صلاحيات حسابك.</div> : null}
        </div>
        <div className="dashboard-header-date" aria-label="التاريخ والوقت في الرياض">
          <strong>{time?.date ?? "التاريخ المحلي"}</strong>
          <span>{time?.time ?? "—"} · توقيت الرياض</span>
        </div>
        <details className="dashboard-account" open={accountOpen} onToggle={(event) => setAccountOpen(event.currentTarget.open)}>
          <summary aria-label="قائمة الحساب"><span className="dashboard-account-avatar"><Icon name="user"/></span><span className="dashboard-account-copy"><strong>{account.fullName}</strong><small>{account.role === "owner" ? "مدير الشركة" : "موظف"}</small></span><span className="dashboard-account-chevron">⌄</span></summary>
          <div className="dashboard-account-menu"><strong>{account.fullName}</strong><span dir="ltr">{account.email}</span><small>{account.role === "owner" ? "صلاحيات مالك الشركة" : "صلاحيات الموظف الممنوحة"}</small><button type="button" onClick={onLogout}>تسجيل الخروج</button></div>
        </details>
      </header>

      <button className={`dashboard-backdrop ${menuOpen ? "is-open" : ""}`} aria-label="إغلاق قائمة التنقل" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)}/>
      <aside className={`dashboard-sidebar ${menuOpen ? "is-open" : ""}`} aria-label={account.role === "owner" ? "قائمة المدير" : "قائمة الموظف"}>
        <div className="dashboard-sidebar-label">{account.role === "owner" ? "إدارة الشركة" : "مساحة العمل"}</div>
        <nav>{navigation.map((item) => <Link className={path === item.href ? "is-active" : ""} href={item.href} key={item.href} aria-current={path === item.href ? "page" : undefined} onClick={() => setMenuOpen(false)}><Icon name={item.icon}/><span>{item.title}</span>{path === item.href ? <i/> : null}</Link>)}</nav>
        <div className="dashboard-sidebar-foot"><span className={`dashboard-online-indicator${maintenanceMode !== "off" ? " is-maintenance" : ""}`}/>{maintenanceMode === "full" ? "صيانة شاملة · مسار استرداد المالك" : maintenanceMode === "customers_only" ? "صيانة خدمات العملاء" : "اتصال المنصة جاهز"}</div>
      </aside>
      <main className="dashboard-content">{children}</main>
    </div>
  </BrandingContext.Provider>;
}
