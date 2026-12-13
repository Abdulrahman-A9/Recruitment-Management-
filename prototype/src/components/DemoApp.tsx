"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AdminRoute } from "@/components/AdminPages";
import { PublicRoute } from "@/components/PublicPages";
import { createInitialState } from "@/fixtures/demo-data";
import {
  appendDemoMessage,
  checkWorkerEligibility,
  clearOperationalReadiness,
  confirmDemoReceipt,
  DEMO_STORAGE_KEY,
  readDemoState,
  rejectDemoReturn,
  requestReturnVerification,
  submitDemoRequest,
  updateOrderStatus,
} from "@/lib/demo-state";
import type { DemoRole, DemoState, Promotion, SiteSettings } from "@/types/demo";
import { Icon, Notice } from "@/components/ui";

const roleOptions: { value: DemoRole; label: string }[] = [
  { value: "visitor", label: "تصفح عام" },
  { value: "customer", label: "عميل تجريبي" },
  { value: "operations", label: "فريق العمليات" },
  { value: "owner", label: "المالك" },
];

const sideLinks = [
  { href: "/demo/operations", label: "نظرة عامة", icon: "grid" },
  { href: "/demo/orders", label: "الطلبات", icon: "file" },
  { href: "/demo/schedule", label: "الجدولة", icon: "calendar" },
  { href: "/demo/workforce", label: "القوى العاملة", icon: "users" },
  { href: "/demo/returns", label: "العودة والتحقق", icon: "shield" },
  { href: "/demo/contracts", label: "العقود التوضيحية", icon: "file" },
  { href: "/demo/finance", label: "المالية", icon: "wallet" },
  { href: "/demo/support", label: "الرسائل", icon: "message" },
  { href: "/demo/cms", label: "الموقع والترويج", icon: "sparkle" },
  { href: "/demo/staff", label: "الموظفون", icon: "users" },
];

export function DemoApp() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [state, setState] = useState<DemoState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState("");
  const [mobileNavState, setMobileNavState] = useState({ path: "/", open: false });
  const mobileNavOpen = mobileNavState.path === pathname && mobileNavState.open;
  const isAdmin = pathname === "/demo" || pathname.startsWith("/demo/");
  const roleName = useMemo(() => roleOptions.find((role) => role.value === state.role)?.label ?? "تصفح عام", [state.role]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setState(readDemoState());
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The demo still works in memory when browser storage is unavailable.
    }
  }, [state, hydrated]);

  const toggleMobileNav = () => setMobileNavState((current) => ({ path: pathname, open: !(current.path === pathname && current.open) }));

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 4200);
  };

  const setRole = (role: DemoRole) => {
    setState((current) => ({ ...current, role, signedIn: role !== "visitor" }));
  };

  const changeRoleFromHeader = (role: DemoRole) => {
    setRole(role);
    if (role === "operations") router.push("/demo/operations");
    else if (role === "owner") router.push("/demo/owner");
    else if (role === "customer") router.push("/account");
    else router.push("/");
  };

  const handleSubmitRequest = (input: { serviceId: string; workerId?: string; periodStart: string; periodEnd: string; note: string }) => {
    if (!state.signedIn) {
      router.push("/login");
      return null;
    }
    const worker = input.workerId ? state.workers.find((item) => item.id === input.workerId) : undefined;
    if (worker) {
      const eligibility = checkWorkerEligibility(worker, input.serviceId, input.periodStart, input.periodEnd);
      if (!eligibility.eligible) {
        showToast(eligibility.reason);
        return null;
      }
    }
    const nextNumber = 2600 + state.orders.filter((order) => order.id.startsWith("AN-DEMO-26")).length;
    const orderId = `AN-DEMO-${nextNumber}`;
    setState((current) => submitDemoRequest(current, input));
    showToast("حُفظ الطلب محليًا في العرض التجريبي؛ لم يُرسل إلى الشركة.");
    return orderId;
  };

  const requestReturn = (orderId: string) => {
    setState((current) => requestReturnVerification(current, orderId));
    showToast("سُجل طلب مراجعة العودة محليًا. لم تتغير الحيازة الفعلية.");
  };

  const updateSettings = (changes: Partial<SiteSettings>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...changes } }));
  };

  const toggleService = (serviceId: string, visible: boolean) => {
    setState((current) => ({ ...current, services: current.services.map((service) => service.id === serviceId ? { ...service, visible } : service) }));
  };

  const updatePromotion = (promotionId: string, changes: Partial<Promotion>) => {
    setState((current) => ({ ...current, promotions: current.promotions.map((promotion) => promotion.id === promotionId ? { ...promotion, ...changes } : promotion) }));
  };

  const reset = () => {
    setState(createInitialState());
    try {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // Reset still applies to the active in-memory demo if storage is unavailable.
    }
    showToast("أعيد العرض إلى بيانات البداية.");
    router.push("/");
  };

  return (
    <div className="app-root" style={{ "--brown-700": state.settings.primaryColor } as React.CSSProperties}>
      <div className="demo-ribbon"><div className="demo-ribbon-inner"><span className="demo-ribbon-mark"><Icon name="sparkle" size={14} /></span><span><strong>نسخة عرض تجريبية</strong><i />بيانات خيالية · لا حجوزات أو مدفوعات حقيقية</span><button type="button" className="reset-demo-button" onClick={reset}><Icon name="reset" size={14} /> إعادة ضبط العرض</button></div></div>
      <header className={`site-header ${isAdmin ? "site-header-admin" : ""}`}>
        <div className="site-header-inner page-container">
          <Link className="brand-lockup" href="/" aria-label="العودة للرئيسية"><span className="brand-mark">{state.settings.displayName || "AN"}</span><span className="brand-name">خدمات منزلية<span>تجربة رقمية توضيحية</span></span></Link>
          <nav className={`main-nav ${mobileNavOpen ? "main-nav-open" : ""}`} aria-label="التنقل الرئيسي"><Link className={pathname === "/" ? "nav-active" : ""} href="/">الرئيسية</Link><Link className={pathname === "/services" ? "nav-active" : ""} href="/services">خدماتنا</Link><Link className={pathname.startsWith("/workers") ? "nav-active" : ""} href="/workers">الملفات</Link><Link href="/#how-it-works">كيف نعمل</Link><Link href="/demo/operations" className="nav-operations"><Icon name="grid" size={15} /> مساحة الفريق</Link></nav>
          <div className="header-actions"><label className="role-switch"><span className="role-switch-icon"><Icon name="users" size={15} /></span><span className="sr-only">وضع العرض التجريبي</span><select value={state.role} onChange={(event) => changeRoleFromHeader(event.target.value as DemoRole)} aria-label="تبديل منظور العرض التجريبي">{roleOptions.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label><Link href={state.signedIn ? "/account" : "/login"} className="header-login">{state.signedIn ? "مساحة الحساب" : "الدخول التجريبي"}</Link><Link href="/book" className="button button-small button-primary">اطلب خدمة</Link></div>
          <button type="button" className="mobile-menu-button" aria-expanded={mobileNavOpen} aria-label={mobileNavOpen ? "إغلاق القائمة" : "فتح القائمة"} onClick={toggleMobileNav}><Icon name={mobileNavOpen ? "close" : "menu"} /></button>
        </div>
      </header>

      {isAdmin ? (
        <div className="admin-layout page-container">
          <aside className={`admin-sidebar ${mobileNavOpen ? "admin-sidebar-open" : ""}`} aria-label="التنقل في مساحة الفريق"><div className="sidebar-company"><span className="brand-mark">{state.settings.displayName || "AN"}</span><div><strong>لوحة AN</strong><small>وضع عرض توضيحي</small></div><button type="button" className="sidebar-menu-close" onClick={() => setMobileNavState({ path: pathname, open: false })} aria-label="إغلاق القائمة"><Icon name="close" /></button></div><div className="sidebar-label">العمليات</div><nav className="sidebar-links">{sideLinks.slice(0, 5).map((item) => <Link href={item.href} className={pathname === item.href || item.href === "/demo/orders" && pathname.startsWith("/demo/orders/") ? "sidebar-link sidebar-link-active" : "sidebar-link"} key={item.href}><Icon name={item.icon} size={17} /><span>{item.label}</span>{item.href === "/demo/returns" && state.returnTasks.some((task) => task.status === "pending") ? <small>{state.returnTasks.filter((task) => task.status === "pending").length}</small> : null}</Link>)}<span className="sidebar-label sidebar-label-spaced">الإدارة</span>{sideLinks.slice(5).map((item) => <Link href={item.href} className={pathname === item.href ? "sidebar-link sidebar-link-active" : "sidebar-link"} key={item.href}><Icon name={item.icon} size={17} /><span>{item.label}</span></Link>)}</nav><div className="sidebar-bottom"><div className="sidebar-avatar">{state.role === "owner" ? "م" : "ع"}</div><div><strong>{state.role === "owner" ? "مالك العرض" : "فريق العمليات"}</strong><small>{roleName} · حساب خيالي</small></div></div></aside>
          <main className="admin-main"><div className="admin-topline"><div className="admin-topline-left"><button type="button" className="admin-mobile-menu" onClick={toggleMobileNav} aria-label="فتح قائمة الفريق"><Icon name="menu" /></button><div><span className="admin-breadcrumb">AN <Icon name="chevron" size={12} /> العرض التجريبي</span><strong>{pathname === "/demo/owner" ? "ملخص المالك" : "العمليات والإدارة"}</strong></div></div><div className="admin-topline-actions"><span className="saved-indicator"><i /> محفوظ محليًا</span><Link href="/" className="view-site-link"><Icon name="home" size={15} /> معاينة الموقع</Link></div></div><div className="admin-page-content"><AdminRoute path={pathname} state={state} onUpdateOrderStatus={(orderId, status) => setState((current) => updateOrderStatus(current, orderId, status))} onConfirmReceipt={(taskId) => setState((current) => confirmDemoReceipt(current, taskId))} onRejectReturn={(taskId, reason) => setState((current) => rejectDemoReturn(current, taskId, reason))} onClearReadiness={(workerId) => setState((current) => clearOperationalReadiness(current, workerId))} onSettingsChange={updateSettings} onToggleService={toggleService} onUpdatePromotion={updatePromotion} onToast={showToast} onSendMessage={(message) => setState((current) => appendDemoMessage(current, message))} /></div></main>
        </div>
      ) : (
        <PublicRoute path={pathname} state={state} onRoleChange={setRole} onSubmitRequest={handleSubmitRequest} onRequestReturn={requestReturn} onSendMessage={(message) => setState((current) => appendDemoMessage(current, message))} onToast={showToast} />
      )}

      {!isAdmin ? <footer className="site-footer"><div className="page-container footer-main"><div className="footer-brand"><Link className="brand-lockup" href="/"><span className="brand-mark">{state.settings.displayName || "AN"}</span><span className="brand-name">خدمات منزلية<span>تجربة رقمية توضيحية</span></span></Link><p>{state.settings.footerCopy}</p></div><div className="footer-column"><strong>استكشف</strong><Link href="/services">الخدمات</Link><Link href="/workers">الملفات التوضيحية</Link><Link href="/book">طلب تجريبي</Link></div><div className="footer-column"><strong>مساحات العرض</strong><Link href="/account">حساب العميل</Link><Link href="/demo/operations">العمليات</Link><Link href="/demo/owner">المالك</Link></div><div className="footer-demo-note"><span className="footer-note-icon"><Icon name="shield" /></span><p>هذا النموذج تفاعلي محلي ببيانات مصطنعة. لا يعالج معلومات أو عمليات حقيقية.</p></div></div><div className="page-container footer-bottom"><span>© AN · هوية خيالية للعرض فقط</span><span>مصمم كتجربة أمامية — دون خلفية تشغيلية</span></div></footer> : <div className="admin-disclaimer page-container"><Notice>نسخة عرض محلية. لا توجد مصادقة أو قاعدة بيانات أو إجراءات تشغيل حقيقية.</Notice></div>}

      {toast ? <div className="toast-message" role="status"><span><Icon name="check" size={16} /></span>{toast}<button type="button" aria-label="إغلاق الرسالة" onClick={() => setToast("")}><Icon name="close" size={14} /></button></div> : null}
      <div className="demo-role-label" aria-live="polite">منظور العرض: {roleName}</div>
    </div>
  );
}
