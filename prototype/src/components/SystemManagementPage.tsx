"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PlatformApiError, platformApi } from "@/lib/platform-api";
import type { MaintenanceMode, SystemMaintenanceState, SystemOverview } from "@/lib/platform-api";

const MODE_OPTIONS: Array<{ value: MaintenanceMode; label: string; detail: string }> = [
  { value: "off", label: "المنصة تعمل", detail: "الموقع العام ولوحات الشركة متاحة." },
  { value: "customers_only", label: "صيانة خدمات العملاء", detail: "تتوقف صفحات العملاء وواجهات طلباتهم، وتبقى لوحات الشركة متاحة." },
  { value: "full", label: "صيانة شاملة", detail: "تتوقف صفحات العملاء والموظفين. تبقى صفحة المالك لإدارة الأنظمة واستعادة المنصة." },
];

function riyadhDate(value: string | null) {
  if (!value) return "لم يحدد";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "لم يحدد";
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh", dateStyle: "medium", timeStyle: "short",
  }).format(date);
}

function riyadhInput(value: string | null) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function riyadhIso(value: string) {
  if (!value) return null;
  const parsed = new Date(`${value}:00+03:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function modeLabel(mode: MaintenanceMode) {
  return MODE_OPTIONS.find((item) => item.value === mode)?.label ?? "حالة غير معروفة";
}

function maintenanceError(error: unknown) {
  if (error instanceof PlatformApiError && error.status === 409) return "تم تحديث إعدادات الصيانة من جلسة أخرى. جرى تحميل الحالة الحالية؛ راجعها ثم احفظ مجددًا.";
  if (error instanceof PlatformApiError && (error.status === 401 || error.status === 403)) return "انتهت صلاحية جلسة المالك أو لا تملك هذه العملية.";
  if (error instanceof PlatformApiError && error.status === 400) return "تحقق من وضع الصيانة وموعد العودة ثم أعد المحاولة.";
  return "تعذر تأكيد نتيجة الحفظ. حدّث الحالة قبل إعادة المحاولة للتأكد من الوضع الحالي.";
}

function HealthCard({ label, status, detail }: { label: string; status: string; detail: string }) {
  const healthy = status === "operational" || status === "ready";
  return <article className={`systems-health-card${healthy ? " is-ready" : " is-degraded"}`}>
    <span className="systems-health-icon" aria-hidden="true"><i /></span>
    <div><span>{label}</span><strong>{healthy ? "يعمل" : "بحاجة إلى فحص"}</strong><small>{detail}</small></div>
  </article>;
}

export function SystemManagementPage({ canManage, onMaintenanceChanged }: { canManage: boolean; onMaintenanceChanged: (state: SystemMaintenanceState) => void }) {
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [mode, setMode] = useState<MaintenanceMode>("off");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmFull, setConfirmFull] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const result = await platformApi.systemOverview();
      setOverview(result);
      setMode(result.maintenance.mode);
      setExpectedReturn(riyadhInput(result.maintenance.expected_return_at));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const current = overview?.maintenance;
  const changed = Boolean(current && (mode !== current.mode || riyadhIso(expectedReturn) !== current.expected_return_at));
  const healthLabel = useMemo(() => overview?.database_status === "ready" && overview.api_status === "operational" ? "الخدمات الأساسية تعمل" : "يوجد فحص يحتاج إلى متابعة", [overview]);

  const save = async () => {
    if (!current) return;
    const expectedAt = mode === "off" ? null : riyadhIso(expectedReturn);
    if (mode !== "off" && expectedReturn && !expectedAt) {
      setError("أدخل موعدًا صحيحًا بتوقيت الرياض.");
      return;
    }
    if (expectedAt && new Date(expectedAt).getTime() <= Date.now()) {
      setError("يجب أن يكون الموعد المتوقع في المستقبل. انتهاء الموعد لا ينهي الصيانة تلقائيًا.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const updated = await platformApi.updateMaintenance({ mode, expected_return_at: expectedAt, revision: current.revision });
      onMaintenanceChanged(updated);
      setOverview((value) => value ? { ...value, maintenance: updated } : value);
      setMessage(mode === "off" ? "أعيد فتح المنصة. تم تسجيل الإجراء." : "تم حفظ وضع الصيانة وتطبيقه على طلبات الخادم.");
      setConfirmFull(false);
      await load();
    } catch (reason) {
      setError(maintenanceError(reason));
      if (reason instanceof PlatformApiError && reason.status === 409) await load();
    } finally {
      setSaving(false);
    }
  };

  return <main className="page-container page-content systems-page">
    <header className="systems-page-heading">
      <div><span className="eyebrow">إدارة المالك</span><h1>أنظمة المنصة</h1><p>حالة الخدمات الأساسية والتحكم في إتاحة المنصة أثناء أعمال الصيانة.</p></div>
      <div className={`systems-overall-state${overview?.database_status === "ready" && overview.api_status === "operational" ? " is-ready" : " is-degraded"}`}><i aria-hidden="true"/><span>{healthLabel}</span></div>
    </header>

    {loadError ? <section className="systems-load-error" role="alert"><div><strong>تعذر تحميل حالة الأنظمة</strong><p>لم يتم إجراء أي تغيير. أعد المحاولة عند عودة الاتصال بالخادم.</p></div><button className="button button-outline" type="button" onClick={() => void load()}>إعادة المحاولة</button></section> : null}

    {loading && !overview ? <div className="systems-loading" role="status"><i />جارٍ تحميل حالة الأنظمة…</div> : null}

    {overview ? <>
      <section className="systems-health-section" aria-labelledby="systems-health-title">
        <div className="systems-section-heading"><div><span className="eyebrow">فحوص مباشرة</span><h2 id="systems-health-title">سلامة الخدمات</h2></div><span className="systems-checked-at">آخر فحص: {riyadhDate(overview.checked_at)} بتوقيت الرياض</span></div>
        <div className="systems-health-grid">
          <HealthCard label="واجهة API" status={overview.api_status} detail="استجابة خدمة المنصة الحالية" />
          <HealthCard label="قاعدة البيانات" status={overview.database_status} detail="اتصال قاعدة البيانات الأساسية" />
        </div>
        <p className="systems-health-note">تعرض هذه الصفحة نتائج فحص الاتصال الحالي فقط؛ لا تعرض نسبة uptime أو قياسات أداء تاريخية.</p>
      </section>

      <section className="systems-maintenance-panel" aria-labelledby="systems-maintenance-title">
        <div className="systems-maintenance-intro">
        {!canManage ? <p className="systems-readonly-note">صلاحيتك تسمح بعرض حالة الأنظمة وسجلها. إدارة الصيانة متاحة للمالك أو للموظف الممنوح صلاحية الإدارة.</p> : null}
          <div><span className="eyebrow">تحكم وصول المنصة</span><h2 id="systems-maintenance-title">وضع الصيانة</h2><p>يُطبق الخادم هذا الإعداد على الواجهات وطلبات API. موعد العودة تقديري ولا يعيد فتح المنصة تلقائيًا.</p></div>
          <span className={`systems-mode-badge mode-${current?.mode ?? "off"}`}><i aria-hidden="true" />{modeLabel(current?.mode ?? "off")}</span>
        </div>
        <div className="systems-mode-options" role="radiogroup" aria-label="نطاق الصيانة">
          {MODE_OPTIONS.map((option) => <label className={`systems-mode-option${mode === option.value ? " is-selected" : ""}`} key={option.value}>
            <input type="radio" name="maintenance-mode" value={option.value} checked={mode === option.value} disabled={!canManage || saving} onChange={() => { setMode(option.value); setConfirmFull(false); setError(""); setMessage(""); }} />
            <span className="systems-mode-radio" aria-hidden="true" />
            <span className="systems-mode-copy"><strong>{option.label}</strong><small>{option.detail}</small></span>
          </label>)}
        </div>
        <div className="systems-maintenance-controls">
          <label className="systems-eta-field"><span>الوقت المتوقع للعودة <small>(اختياري)</small></span><input type="datetime-local" step="60" value={expectedReturn} disabled={!canManage || mode === "off" || saving} onChange={(event) => { setExpectedReturn(event.target.value); setConfirmFull(false); setError(""); }} /><small>يُفسر الموعد بتوقيت الرياض، ويبقى تقديريًا حتى يوقف المالك الصيانة.</small></label>
          <div className="systems-save-area">
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            {message ? <p className="systems-save-message" role="status">{message}</p> : null}
            {canManage ? (mode === "full" && current?.mode !== "full" && !confirmFull ? <button className="button button-primary" type="button" disabled={!changed || saving} onClick={() => setConfirmFull(true)}>مراجعة الصيانة الشاملة</button>
              : <button className={`button ${mode === "off" ? "button-outline" : "button-primary"}`} type="button" disabled={!changed || saving} onClick={() => void save()}>{saving ? "جارٍ حفظ الإعداد…" : mode === "off" ? "إعادة فتح المنصة" : "حفظ وضع الصيانة"}</button>) : null}
          </div>
        </div>
        {confirmFull && canManage ? <div className="systems-confirm-panel" role="group" aria-labelledby="systems-confirm-title" aria-describedby="systems-confirm-copy">
          <span className="systems-confirm-mark" aria-hidden="true">!</span><div><strong id="systems-confirm-title">تأكيد الصيانة الشاملة</strong><p id="systems-confirm-copy">سيُمنع العملاء والموظفون من استخدام المنصة. ستبقى هذه الصفحة متاحة للمالك لإعادة فتحها.</p></div>
          <div><button className="button button-primary" type="button" disabled={saving || mode !== "full" || !changed} onClick={() => void save()}>تأكيد وحفظ الصيانة</button><button className="button button-outline" type="button" disabled={saving} onClick={() => setConfirmFull(false)}>رجوع</button></div>
        </div> : null}
        <div className="systems-maintenance-current"><span>الموعد الحالي</span><strong>{current?.expected_return_at ? riyadhDate(current.expected_return_at) : "غير محدد"}</strong><small>{current?.updated_at ? `آخر تغيير بواسطة ${current.updated_by || "المالك"} · ${riyadhDate(current.updated_at)}` : "لم يسبق تغيير وضع الصيانة."}</small></div>
      </section>

      <section className="systems-history-section" aria-labelledby="systems-history-title">
        <div className="systems-section-heading"><div><span className="eyebrow">سجل المالك</span><h2 id="systems-history-title">آخر تغييرات النظام</h2></div><button className="systems-refresh-button" type="button" onClick={() => void load()} disabled={loading} aria-label="تحديث حالة الأنظمة">تحديث الحالة</button></div>
        {overview.recent_changes.length ? <ol className="systems-history-list">{overview.recent_changes.map((change) => <li key={change.revision}><span className={`systems-history-dot mode-${change.mode}`} aria-hidden="true"/><div><strong>{modeLabel(change.mode)}</strong><small>{change.actor_name || "حساب مالك غير متاح"}</small></div><time dateTime={change.created_at}>{riyadhDate(change.created_at)}</time></li>)}</ol> : <p className="systems-history-empty">لا توجد تغييرات مسجلة على وضع الصيانة.</p>}
      </section>
    </> : null}
  </main>;
}
