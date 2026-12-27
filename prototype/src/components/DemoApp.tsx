"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AdminRoute } from "@/components/AdminPages";
import { PublicRoute } from "@/components/PublicPages";
import { createInitialState } from "@/fixtures/demo-data";
import {
  addRecruitmentProgressUpdate,
  createDemoCustomerAccount,
  createDemoOrderForCustomer,
  createDemoPromotion,
  createDemoService,
  createDemoStaffMember,
  createDemoWorker,
  requestDemoCancellationFollowUp,
  requestDemoExtensionFollowUp,
  markDemoFollowUpUnderReview,
  deleteDemoContractDraft,
  deleteDemoCustomer,
  deleteDemoOrder,
  deleteDemoPromotion,
  deleteDemoService,
  deleteDemoWorker,
  clearOperationalReadiness,
  confirmDemoHandover,
  confirmDemoReceipt,
  DEMO_STORAGE_KEY,
  readDemoState,
  sendDemoSupportMessage,
  updateDemoSupportStatus,
  rejectDemoReturn,
  previewDemoPayment,
  planDemoAssignment,
  recordDemoContractDraft,
  requestReturnVerification,
  scheduleDemoDelivery,
  submitDemoRequest,
  updateOrderStatus,
  updateDemoCustomer,
  updateDemoDraftContractNote,
  updateDemoOrderRequest,
  updateDemoService,
  updateDemoStaffMember,
  updateDemoWorkerProfile,
  updateDemoPromotion,
} from "@/lib/demo-state";
import type { DemoMessageInput, DemoRole, DemoStaffPermission, DemoState, PaymentMethod, Promotion, SiteSettings } from "@/types/demo";
import { Icon } from "@/components/ui";
import { backendEnabled } from "@/lib/platform-api";
import { canAccessDemoRoute, demoLandingPath } from "@/lib/demo-access";
import { DEFAULT_DASHBOARD_COLORS } from "@/types/dashboard-branding";
import { PlatformApp } from "@/components/PlatformApp";

const roleOptions: { value: DemoRole; label: string }[] = [
  { value: "visitor", label: "الموقع" },
  { value: "customer", label: "حساب العميل" },
  { value: "customer_service", label: "خدمة العملاء" },
  { value: "operations", label: "فريق العمليات" },
  { value: "finance", label: "المالية" },
  { value: "administrator", label: "الإدارة" },
  { value: "manager", label: "مدير العمليات" },
  { value: "owner", label: "المالك" },
];

function formatDashboardClock(now: Date | null) {
  if (!now) return { date: "جارٍ تحميل التاريخ", time: "" };
  return {
    date: new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now),
    time: new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", hour: "2-digit", minute: "2-digit", hour12: true }).format(now),
  };
}

const sideLinks = [
  { href: "/demo/operations", label: "نظرة عامة", icon: "grid" },
  { href: "/demo/manager", label: "لوحة المدير", icon: "grid" },
  { href: "/demo/orders", label: "الطلبات", icon: "file" },
  { href: "/demo/recruitment", label: "متابعة الاستقدام", icon: "file" },
  { href: "/demo/schedule", label: "الجدولة", icon: "calendar" },
  { href: "/demo/workforce", label: "القوى العاملة", icon: "users" },
  { href: "/demo/returns", label: "العودة والتحقق", icon: "shield" },
  { href: "/demo/customers", label: "العملاء", icon: "users" },
  { href: "/demo/contracts", label: "العقود", icon: "file" },
  { href: "/demo/finance", label: "المالية", icon: "wallet" },
  { href: "/demo/support", label: "الرسائل", icon: "message" },
  { href: "/demo/cms", label: "الموقع والترويج", icon: "sparkle" },
  { href: "/demo/staff", label: "الموظفون", icon: "users" },
  { href: "/demo/owner", label: "الملخص التنفيذي", icon: "grid" },
  { href: "/demo/branding", label: "هوية لوحة التحكم", icon: "sparkle" },
];

export function DemoApp() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [state, setState] = useState<DemoState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState("");
  const [dashboardQuery, setDashboardQuery] = useState("");
  const [dashboardNow, setDashboardNow] = useState<Date | null>(null);
  const [mobileNavState, setMobileNavState] = useState({ path: "/", open: false });
  const mobileNavOpen = mobileNavState.path === pathname && mobileNavState.open;
  const isAdmin = pathname === "/demo" || pathname.startsWith("/demo/");
  const isCustomerWorkspace = pathname === "/account" || pathname.startsWith("/account/");
  const roleName = useMemo(() => roleOptions.find((role) => role.value === state.role)?.label ?? "تصفح عام", [state.role]);
  const visibleSideLinks = useMemo(() => state.role === "owner"
    ? sideLinks
    : sideLinks.filter((item) => !["/demo/owner", "/demo/staff", "/demo/branding"].includes(item.href)), [state.role]);
  const searchResults = useMemo(() => {
    const query = dashboardQuery.trim().toLocaleLowerCase("ar");
    return query ? visibleSideLinks.filter((item) => item.label.toLocaleLowerCase("ar").includes(query)).slice(0, 6) : [];
  }, [dashboardQuery, visibleSideLinks]);
  const dashboardClock = useMemo(() => formatDashboardClock(dashboardNow), [dashboardNow]);
  const dashboardColors = { ...DEFAULT_DASHBOARD_COLORS, ...state.settings.dashboardColors };
  const dashboardStyle = {
    "--brown-700": dashboardColors.primary,
    "--brown-800": dashboardColors.primary,
    "--brown-900": dashboardColors.text,
    "--brown-500": dashboardColors.accent,
    "--line": dashboardColors.border,
    "--muted": dashboardColors.muted,
    "--surface": dashboardColors.surface_background,
    "--canvas": dashboardColors.page_background,
    "--dash-primary": dashboardColors.primary,
    "--dash-primary-hover": dashboardColors.primary_hover,
    "--dash-sidebar": dashboardColors.sidebar_background,
    "--dash-sidebar-text": dashboardColors.sidebar_text,
    "--dash-header": dashboardColors.header_background,
    "--dash-page": dashboardColors.page_background,
    "--dash-surface": dashboardColors.surface_background,
    "--dash-section": dashboardColors.section_background,
    "--dash-text": dashboardColors.text,
    "--dash-muted": dashboardColors.muted,
    "--dash-border": dashboardColors.border,
    "--dash-accent": dashboardColors.accent,
  } as React.CSSProperties;
  const adminPageTitle = pathname === "/demo" || pathname === "/demo/operations"
    ? "مركز العمليات"
    : pathname.startsWith("/demo/orders/")
      ? "تفاصيل الطلب"
      : pathname === "/demo/import"
        ? "معاينة الاستيراد"
        : sideLinks.find((item) => item.href === pathname)?.label ?? "مساحة العمل";

  useEffect(() => {
    if (!mobileNavOpen) return;
    const navigation = document.getElementById("admin-navigation");
    const getFocusable = () => [...(navigation?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), select:not([disabled])') ?? [])];
    getFocusable()[0]?.focus();
    const handleNavigationKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileNavState({ path: pathname, open: false });
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (!focusable.length) return;
      if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable[focusable.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        event.preventDefault();
        focusable[0].focus();
      }
    };
    window.addEventListener("keydown", handleNavigationKey);
    return () => {
      window.removeEventListener("keydown", handleNavigationKey);
      document.querySelector<HTMLElement>(".admin-mobile-menu")?.focus();
    };
  }, [mobileNavOpen, pathname]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setState(backendEnabled ? createInitialState() : readDemoState());
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!hydrated || backendEnabled) return;
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The demo still works in memory when browser storage is unavailable.
    }
  }, [state, hydrated]);

  useEffect(() => {
    const updateClock = () => setDashboardNow(new Date());
    updateClock();
    const timer = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const toggleMobileNav = () => setMobileNavState((current) => ({ path: pathname, open: !(current.path === pathname && current.open) }));

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 4200);
  };

  const setRole = (role: DemoRole) => {
    setState((current) => ({ ...current, role, signedIn: role !== "visitor" }));
  };

  useEffect(() => {
    if (!hydrated || backendEnabled || !isAdmin || canAccessDemoRoute(state.role, pathname)) return;
    router.replace(state.role === "customer" ? "/account" : state.role === "visitor" ? "/login" : demoLandingPath(state.role));
  }, [hydrated, isAdmin, pathname, router, state.role]);

  const handleSubmitRequest = (input: { serviceId: string; workerId?: string; countryPreference?: string; periodStart: string; periodEnd: string; note: string; customerName: string; customerContact: string; paymentMethod?: PaymentMethod; durationAmount?: number; serviceStartTime?: string; serviceAddress?: string; handoverDate?: string; handoverTime?: string; returnAppointmentDate?: string; returnAppointmentTime?: string }) => {
    const requestState = { ...state, role: "customer" as const, signedIn: true };
    const nextState = submitDemoRequest(requestState, input);
    const createdOrder = nextState.orders[0];
    if (nextState === requestState || nextState.orders.length !== requestState.orders.length + 1 || !createdOrder || !createdOrder.createdByCurrentCustomer) {
      showToast("تعذر حفظ الطلب. راجعي بيانات المدة والأهلية والمواعيد.");
      return null;
    }
    setState(nextState);
    showToast("حُفظ الطلب محليًا ببيانات المراجعة نفسها؛ لم ينشأ حجز أو دفع مؤكد.");
    return createdOrder.id;
  };

  const requestCancellation = (orderId: string) => setState((current) => requestDemoCancellationFollowUp(current, orderId));
  const requestExtension = (orderId: string, endDate: string) => setState((current) => requestDemoExtensionFollowUp(current, orderId, endDate));
  const markFollowUpUnderReview = (orderId: string, kind: "cancellation" | "extension") => setState((current) => markDemoFollowUpUnderReview(current, orderId, kind));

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

  const updatePromotion = (promotionId: string, changes: Partial<Promotion>) => setState((current) => updateDemoPromotion(current, promotionId, changes));

  const createCustomer = (input: { name: string; contact: string; email?: string }) => {
    if (state.customers.some((customer) => !customer.archived && customer.contact === input.contact.trim())) {
      showToast("يوجد سجل عميلة بهذا الرقم بالفعل.");
      return false;
    }
    setState((current) => createDemoCustomerAccount(current, input, false));
    return true;
  };

  const createStaff = (input: { name: string; department: string; role: string; scope?: string; permissions: DemoStaffPermission[] }) => setState((current) => createDemoStaffMember(current, input));
  const createWorker = (input: Parameters<typeof createDemoWorker>[1]) => setState((current) => createDemoWorker(current, input));

  const createAccount = (input: { name: string; contact: string; email?: string }) => {
    const duplicate = state.customers.find((customer) => !customer.archived && customer.contact === input.contact.trim());
    if (duplicate) {
      setState((current) => ({ ...current, currentCustomerId: duplicate.id, role: "customer", signedIn: true }));
      showToast("عُثر على سجل محلي بهذا الرقم وتم فتحه.");
      return;
    }
    setState((current) => createDemoCustomerAccount(current, input));
    showToast("أُنشئ حساب المعاينة المحلي.");
  };

  const reset = () => {
    setState(createInitialState());
    try {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // Reset still applies to the active in-memory demo if storage is unavailable.
    }
      showToast("أُعيدت البيانات إلى حالتها الأولى.");
    router.push("/");
  };

  const publicContent = <PublicRoute path={pathname} state={state} onRoleChange={setRole} onCreateAccount={createAccount} onUpdateCustomer={(customerId, changes) => setState((current) => updateDemoCustomer(current, customerId, changes))} onSubmitRequest={handleSubmitRequest} onRequestReturn={requestReturn} onRequestCancellation={requestCancellation} onRequestExtension={requestExtension} onPreviewPayment={(orderId) => { setState((current) => previewDemoPayment(current, orderId)); showToast("تم استعراض خيارات الدفع محليًا؛ لم تتم أي معالجة أو عملية خصم."); }} onSendMessage={(input) => setState((current) => sendDemoSupportMessage(current, input))} onToast={showToast} />;

  if (!hydrated) {
    return <main className="demo-hydration" aria-live="polite"><span className="brand-mark">AN</span><p>جارٍ تحميل بيانات المعاينة المحلية…</p></main>;
  }

  if (backendEnabled) return <PlatformApp />;

  if (isAdmin && !canAccessDemoRoute(state.role, pathname)) {
    return <main className="demo-access-blocked"><div><span className="demo-access-mark"><Icon name="shield" /></span><h1>هذه مساحة عمل محمية في المعاينة</h1><p>اختر مساحة الموظف أو المالك من صفحة المعاينة. إعدادات المالك لا تظهر ضمن مساحة الموظف.</p><Link href={state.role === "customer" ? "/account" : "/login"} className="button button-primary">العودة إلى مساحتي</Link></div></main>;
  }

  return (
    <div className={`app-root ${isAdmin ? "app-root-admin" : "app-root-public"}`} style={{ ...dashboardStyle, "--brown-700": state.settings.primaryColor } as React.CSSProperties}>
      {!isAdmin && !isCustomerWorkspace ? <header className="site-header">
        <div className="site-header-inner page-container">
          <Link className="brand-lockup" href="/" aria-label="العودة للرئيسية"><span className="brand-mark">{state.settings.displayName || "AN"}</span><span className="brand-name">خدمات منزلية<span>استقدام وتأجير</span></span></Link>
          <nav id="public-navigation" className={`main-nav ${mobileNavOpen ? "main-nav-open" : ""}`} aria-label="التنقل الرئيسي"><Link className={pathname === "/" ? "nav-active" : ""} href="/">الرئيسية</Link><Link className={pathname === "/services" ? "nav-active" : ""} href="/services">الخدمات</Link><Link className={pathname.startsWith("/workers") ? "nav-active" : ""} href="/workers">العاملات</Link><Link href="/#how-it-works">عن المنصة</Link><Link href="/demo/operations" className="nav-operations"><Icon name="grid" size={15} /> إدارة الشركة</Link><Link href={state.signedIn ? "/account" : "/login"} className="nav-mobile-account">{state.signedIn ? "حسابي" : "تسجيل الدخول"}</Link></nav>
          <div className="header-actions"><Link href={state.signedIn ? "/account" : "/login"} className="header-login">{state.signedIn ? "حسابي" : "تسجيل الدخول"}</Link><Link href="/book" className="button button-small button-primary">اطلبي خدمة</Link></div>
          <button type="button" className="mobile-menu-button" aria-expanded={mobileNavOpen} aria-controls="public-navigation" aria-label={mobileNavOpen ? "إغلاق القائمة" : "فتح القائمة"} onClick={toggleMobileNav}><Icon name={mobileNavOpen ? "close" : "menu"} /></button>
        </div>
      </header> : null}

      {isAdmin ? (
        <div className="admin-layout page-container">
          {mobileNavOpen ? <button type="button" className="admin-sidebar-backdrop" aria-label="إغلاق قائمة التنقل" onClick={() => setMobileNavState({ path: pathname, open: false })} /> : null}
          <header className="admin-topline">
            <div className="admin-topline-left">
              <button type="button" className="admin-mobile-menu" aria-expanded={mobileNavOpen} aria-controls="admin-navigation" onClick={toggleMobileNav} aria-label={mobileNavOpen ? "إغلاق قائمة الشركة" : "فتح قائمة الشركة"}><Icon name="menu" /></button>
              <span className="admin-brand-mark">{state.settings.brandMark || state.settings.displayName || "AN"}</span>
              <div><span className="admin-breadcrumb">{state.settings.displayName || "AN"} · {state.role === "owner" ? "بوابة المالك" : "مساحة الموظف"}</span><strong>{adminPageTitle}</strong></div>
            </div>
            <div className="admin-dashboard-search-wrap">
              <label className="admin-dashboard-search"><Icon name="search" size={17} /><input aria-label="البحث في صفحات مساحة العمل" placeholder="ابحث عن صفحة متاحة لك" value={dashboardQuery} onChange={(event) => setDashboardQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && searchResults[0]) { router.push(searchResults[0].href); setDashboardQuery(""); } if (event.key === "Escape") setDashboardQuery(""); }} /></label>
              {searchResults.length ? <div className="admin-dashboard-search-results" role="listbox">{searchResults.map((item) => <button type="button" role="option" aria-selected={false} key={item.href} onClick={() => { router.push(item.href); setDashboardQuery(""); }}><Icon name={item.icon} size={16} /><span>{item.label}</span></button>)}</div> : dashboardQuery.trim() ? <div className="admin-dashboard-search-empty">لا توجد صفحة بهذا الاسم ضمن مساحة عملك.</div> : null}
            </div>
            <div className="admin-dashboard-date" aria-label="التاريخ والوقت في الرياض"><strong>{dashboardClock.date}</strong><span>{dashboardClock.time} · توقيت الرياض</span></div>
            <div className="admin-topline-actions"><div className="admin-user-summary"><span className="admin-user-avatar">{state.role === "owner" ? "م" : "و"}</span><span><strong>{state.role === "owner" ? "مالك المعاينة" : "حساب الموظف"}</strong><small>{roleName}</small></span></div><span className="saved-indicator"><i /> معاينة محلية</span><button type="button" className="reset-demo-button" onClick={reset} aria-label="إعادة بيانات المعاينة"><Icon name="reset" size={14} /> إعادة البيانات</button><Link href="/" className="view-site-link"><Icon name="home" size={15} /> الموقع</Link></div>
          </header>
          <aside id="admin-navigation" className={`admin-sidebar ${mobileNavOpen ? "admin-sidebar-open" : ""}`} role={mobileNavOpen ? "dialog" : undefined} aria-modal={mobileNavOpen || undefined} aria-label={state.role === "owner" ? "قائمة المالك" : "قائمة الموظف"}><div className="sidebar-company"><span className="brand-mark">{state.settings.brandMark || state.settings.displayName || "AN"}</span><div><strong>{state.settings.displayName || "الشركة"}</strong><small>{state.role === "owner" ? "بوابة المالك" : "مساحة الموظف"}</small></div><button type="button" className="sidebar-menu-close" onClick={() => setMobileNavState({ path: pathname, open: false })} aria-label="إغلاق القائمة"><Icon name="close" /></button></div><div className="sidebar-label">العمليات</div><nav className="sidebar-links">{visibleSideLinks.slice(0, 7).map((item) => { const active = pathname === item.href || item.href === "/demo/orders" && pathname.startsWith("/demo/orders/"); const pendingRecruitment = state.orders.filter((order) => order.status === "submitted" && state.services.some((service) => service.id === order.serviceId && service.category === "recruitment")).length; return <Link href={item.href} aria-current={active ? "page" : undefined} className={active ? "sidebar-link sidebar-link-active" : "sidebar-link"} key={item.href}><Icon name={item.icon} size={17} /><span>{item.label}</span>{item.href === "/demo/returns" && state.returnTasks.some((task) => task.status === "pending") ? <small>{state.returnTasks.filter((task) => task.status === "pending").length}</small> : item.href === "/demo/recruitment" && pendingRecruitment ? <small>{pendingRecruitment}</small> : null}</Link>; })}<span className="sidebar-label sidebar-label-spaced">الإدارة</span>{visibleSideLinks.slice(7).map((item) => <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined} className={pathname === item.href ? "sidebar-link sidebar-link-active" : "sidebar-link"} key={item.href}><Icon name={item.icon} size={17} /><span>{item.label}</span></Link>)}</nav><div className="sidebar-bottom"><div className="sidebar-avatar">{state.role === "owner" ? "م" : roleName.slice(0, 1)}</div><div><strong>{roleName}</strong><small>صلاحيات المعاينة المحلية</small></div></div></aside>
          <main className="admin-main"><div className="admin-page-content"><AdminRoute
            path={pathname}
            state={state}
            onUpdateOrderStatus={(orderId, status) => setState((current) => updateOrderStatus(current, orderId, status))}
            onAddRecruitmentProgressUpdate={(orderId, input) => setState((current) => addRecruitmentProgressUpdate(current, orderId, input))}
            onAssignWorker={(orderId, workerId) => setState((current) => planDemoAssignment(current, orderId, workerId))}
            onCreateOrderForCustomer={(input) => setState((current) => createDemoOrderForCustomer(current, input))}
            onUpdateOrderRequest={(orderId, changes) => setState((current) => updateDemoOrderRequest(current, orderId, changes))}
            onDeleteOrder={(orderId) => setState((current) => deleteDemoOrder(current, orderId))}
            onRecordContractDraft={(orderId) => setState((current) => recordDemoContractDraft(current, orderId))}
            onUpdateContractNote={(orderId, note) => setState((current) => updateDemoDraftContractNote(current, orderId, note))}
            onDeleteContractDraft={(orderId) => setState((current) => deleteDemoContractDraft(current, orderId))}
            onScheduleDelivery={(orderId) => setState((current) => scheduleDemoDelivery(current, orderId))}
            onConfirmHandover={(orderId) => setState((current) => confirmDemoHandover(current, orderId))}
            onMarkFollowUpUnderReview={markFollowUpUnderReview}
            onConfirmReceipt={(taskId) => setState((current) => confirmDemoReceipt(current, taskId))}
            onRejectReturn={(taskId, reason) => setState((current) => rejectDemoReturn(current, taskId, reason))}
            onClearReadiness={(workerId) => setState((current) => clearOperationalReadiness(current, workerId))}
            onSettingsChange={updateSettings}
            onToggleService={toggleService}
            onCreateService={(input) => setState((current) => createDemoService(current, input))}
            onUpdateService={(serviceId, changes) => setState((current) => updateDemoService(current, serviceId, changes))}
            onDeleteService={(serviceId) => setState((current) => deleteDemoService(current, serviceId))}
            onUpdatePromotion={updatePromotion}
            onCreatePromotion={(input) => setState((current) => createDemoPromotion(current, input))}
            onDeletePromotion={(promotionId) => setState((current) => deleteDemoPromotion(current, promotionId))}
            onCreateCustomer={createCustomer}
            onUpdateCustomer={(customerId, changes) => setState((current) => updateDemoCustomer(current, customerId, changes))}
            onDeleteCustomer={(customerId) => setState((current) => deleteDemoCustomer(current, customerId))}
            onCreateWorker={createWorker}
            onUpdateWorker={(workerId, changes) => setState((current) => updateDemoWorkerProfile(current, workerId, changes))}
            onDeleteWorker={(workerId) => setState((current) => deleteDemoWorker(current, workerId))}
            onCreateStaff={createStaff}
            onUpdateStaff={(staffId, changes) => setState((current) => updateDemoStaffMember(current, staffId, changes))}
            onToast={showToast}
            onSendMessage={(input: DemoMessageInput) => setState((current) => sendDemoSupportMessage(current, input))}
            onUpdateSupportStatus={(conversationId, status) => setState((current) => updateDemoSupportStatus(current, conversationId, status))}
          /></div></main>
        </div>
      ) : isCustomerWorkspace ? (
        <div className="customer-workspace">
          <aside className="customer-workspace-sidebar" aria-label="مساحة العميل">
            <Link href="/account" className="customer-workspace-brand"><span className="brand-mark">{state.settings.displayName || "AN"}</span><span><strong>مساحة العميل</strong><small>طلباتك ومتابعتك</small></span></Link>
            <nav className="customer-workspace-nav" aria-label="تنقل حساب العميل">
              <Link href="/account" aria-current={pathname === "/account" ? "page" : undefined} className={pathname === "/account" ? "customer-nav-active" : ""}><Icon name="grid" size={18} /><span>نظرة عامة</span></Link>
              <Link href="/account#requests"><Icon name="file" size={18} /><span>طلباتي</span></Link>
              <Link href="/account/contracts" aria-current={pathname.startsWith("/account/contracts") ? "page" : undefined} className={pathname.startsWith("/account/contracts") ? "customer-nav-active" : ""}><Icon name="file" size={18} /><span>العقود</span></Link>
              <Link href="/account/profile" aria-current={pathname === "/account/profile" ? "page" : undefined} className={pathname === "/account/profile" ? "customer-nav-active" : ""}><Icon name="users" size={18} /><span>بيانات الحساب</span></Link>
              <Link href="/account/support" aria-current={pathname === "/account/support" ? "page" : undefined} className={pathname === "/account/support" ? "customer-nav-active" : ""}><Icon name="message" size={18} /><span>الدعم</span></Link>
            </nav>
            <div className="customer-sidebar-bottom"><span className="customer-sidebar-avatar">ع</span><span><strong>حساب العميل</strong><small>محفوظ على هذا الجهاز</small></span></div>
          </aside>
          <div className="customer-workspace-main">
            <header className="customer-workspace-topbar"><div><span className="customer-topbar-kicker">{state.settings.displayName || "AN"} <Icon name="chevron" size={13} /> مساحة العميل</span><strong>{pathname === "/account" ? "نظرة عامة" : pathname === "/account/profile" ? "بيانات الحساب" : pathname.startsWith("/account/orders/") ? "تفاصيل الطلب" : pathname.startsWith("/account/contracts/") ? "المستندات" : "مركز المساعدة"}</strong></div><div className="customer-topbar-actions"><Link href="/services" className="customer-topbar-link">استكشاف الخدمات <Icon name="arrow" size={15} /></Link><Link href="/" className="customer-topbar-site">العودة للموقع</Link></div></header>
            <div id="customer-main" className="customer-workspace-content">{publicContent}</div>
            <footer className="customer-workspace-footer"><span>تُحفظ تغييرات العرض في هذا المتصفح فقط.</span><div><Link href="/demo/operations">معاينة مساحة الفريق <Icon name="grid" size={14} /></Link><Link href="/account/support">مركز المساعدة <Icon name="arrow" size={14} /></Link></div></footer>
          </div>
        </div>
      ) : publicContent}

      {!isAdmin && !isCustomerWorkspace ? <footer className="site-footer"><div className="page-container footer-main"><div className="footer-brand"><Link className="brand-lockup" href="/"><span className="brand-mark">{state.settings.brandMark || state.settings.displayName || "AN"}</span><span className="brand-name">خدمات منزلية<span>استقدام وتأجير</span></span></Link><p>{state.settings.footerCopy}</p></div><div className="footer-column"><strong>استكشفي</strong><Link href="/services">الخدمات</Link><Link href="/workers">العاملات</Link><Link href="/book">ابدئي طلبًا</Link></div><div className="footer-column"><strong>مساحة الشركة</strong><Link href="/account">حسابي</Link><Link href="/demo/operations">العمليات</Link><Link href="/login">مساحة المعاينة</Link></div><div className="footer-demo-note"><span className="footer-note-icon"><Icon name="shield" /></span><p>تُحفظ اختياراتك في هذا المتصفح فقط.</p></div></div><div className="page-container footer-bottom"><span>© {state.settings.displayName || "AN"}</span><span>خدمات منزلية بتفاصيل أوضح</span></div></footer> : null}

      {toast ? <div className="toast-message" role="status"><span><Icon name="check" size={16} /></span>{toast}<button type="button" aria-label="إغلاق الرسالة" onClick={() => setToast("")}><Icon name="close" size={14} /></button></div> : null}
    </div>
  );
}
