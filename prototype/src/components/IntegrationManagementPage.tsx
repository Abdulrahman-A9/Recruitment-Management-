"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PlatformApiError, platformApi } from "@/lib/platform-api";
import type {
  IntegrationActivityAction,
  IntegrationManagementSummary,
  IntegrationProviderKey,
  PlatformUser,
} from "@/lib/platform-api";

const ACTION_OPTIONS: Array<{ value: IntegrationActivityAction; label: string }> = [
  { value: "manual_follow_up", label: "متابعة داخلية" },
  { value: "access_request_submitted", label: "طلب توثيق أو صلاحية رسمية" },
  { value: "documentation_received", label: "استلام توثيق للمراجعة" },
  { value: "security_review_completed", label: "إكمال مراجعة أمنية داخلية" },
  { value: "blocked_pending_authorization", label: "متوقف بانتظار اعتماد أو توثيق" },
  { value: "manual_only_confirmed", label: "تأكيد استمرار الإجراء اليدوي" },
];

const PROVIDER_SHORT: Record<IntegrationProviderKey, string> = {
  musaned: "م",
  qiwa: "ق",
  mudad: "د",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function requestError(error: unknown) {
  if (error instanceof PlatformApiError) {
    if (error.status === 401 || error.status === 403) return "لا تملك صلاحية الوصول أو التسجيل في هذه الصفحة.";
    if (error.status === 409) return "اختلفت بيانات إعادة المحاولة. راجع الاختيار ثم أعد التسجيل.";
    if (error.status === 429) return "وصلت الصفحة إلى حد التسجيل المؤقت. أعد المحاولة لاحقًا.";
    return error.message;
  }
  return "تعذر الوصول إلى خدمة المتابعة. أعد المحاولة بعد التحقق من الاتصال.";
}

export function IntegrationManagementPage({ account }: { account: PlatformUser }) {
  const [data, setData] = useState<IntegrationManagementSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [provider, setProvider] = useState<IntegrationProviderKey>("musaned");
  const [action, setAction] = useState<IntegrationActivityAction>("manual_follow_up");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canRecord = account.role === "owner" || account.permissions.includes("integrations.add_integrationactivity");

  const refresh = useCallback(async () => {
    try {
      const summary = await platformApi.integrationManagement();
      setData(summary);
      setLoadError("");
    } catch (error) {
      setLoadError(requestError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    platformApi.integrationManagement().then((summary) => {
      if (active) { setData(summary); setLoadError(""); }
    }).catch((error) => {
      if (active) setLoadError(requestError(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (dialogOpen && !dialog.open) dialog.showModal();
    if (!dialogOpen && dialog.open) dialog.close();
  }, [dialogOpen]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const key = idempotencyKey || crypto.randomUUID();
    setIdempotencyKey(key);
    setSaving(true);
    setFormError("");
    setSuccessMessage("");
    try {
      await platformApi.recordIntegrationActivity({ provider, action }, key);
      setIdempotencyKey("");
      setDialogOpen(false);
      setSuccessMessage("سُجلت المتابعة الداخلية. لم يُرسل أي طلب إلى جهة خارجية.");
      await refresh();
    } catch (error) {
      setFormError(requestError(error));
    } finally {
      setSaving(false);
    }
  };

  const changeProvider = (value: IntegrationProviderKey) => { setProvider(value); setIdempotencyKey(""); };
  const changeAction = (value: IntegrationActivityAction) => { setAction(value); setIdempotencyKey(""); };

  return <main className="page-container page-content admin-resource-page integration-management-page">
    <header className="platform-heading integration-page-heading">
      <div>
        <span className="eyebrow">إدارة الوصول الرسمي</span>
        <h1>التكاملات والمتابعة</h1>
        <p>لوحة داخلية لتنسيق الاستعداد ومتابعة مساند وقوى ومدد ضمن الحدود المعتمدة.</p>
      </div>
      <span className="integration-mode-pill"><i aria-hidden="true"/> وضع يدوي</span>
    </header>

    <section className="integration-boundary-notice" role="note">
      <span className="integration-notice-mark" aria-hidden="true">!</span>
      <div><strong>لا يوجد اتصال تقني موثق بهذه الجهات</strong><p>تسجيل النشاط يوثق متابعة داخلية فقط. لا يرسل معاملات رسمية، ولا ينشئ عقدًا أو دفعة، ولا يثبت موافقة أو حالة لدى الجهة.</p></div>
    </section>

    {successMessage ? <p className="integration-success" role="status">{successMessage}</p> : null}

    <section className="integration-summary-grid" aria-label="ملخص التكاملات">
      <article className="integration-summary-card"><span>أنظمة ضمن المتابعة</span><strong>{data?.providers.length ?? 3}</strong><small>مساند، قوى، مدد</small></article>
      <article className="integration-summary-card"><span>اتصالات آلية موثقة</span><strong>0</strong><small>تظل صفرًا حتى اعتماد مسار رسمي</small></article>
      <article className="integration-summary-card"><span>سجلات متابعة داخلية</span><strong>{loading ? "—" : data?.total_activities ?? 0}</strong><small>لا تتضمن أرقام معاملات أو بيانات عملاء</small></article>
    </section>

    {loadError ? <section className="integration-load-error" role="alert"><p>{loadError}</p><button type="button" className="button button-outline" onClick={() => void refresh()}>إعادة المحاولة</button></section> : null}
    {loading && !data ? <div className="integration-loading" role="status">جارٍ تحميل سجل المتابعة…</div> : null}

    {data ? <>
      <section className="integration-provider-grid" aria-label="الأنظمة الرسمية">
        {data.providers.map((item) => <article className={`integration-provider-card integration-provider-${item.key}`} key={item.key}>
          <header className="integration-provider-header">
            <span className="integration-provider-mark" aria-hidden="true">{PROVIDER_SHORT[item.key]}</span>
            <div><span className="integration-provider-category">{item.category}</span><h2>{item.name}</h2></div>
            <span className="integration-provider-state"><i aria-hidden="true"/> غير متصل آليًا</span>
          </header>
          <p className="integration-provider-description">{item.description}</p>
          <p className="integration-provider-boundary">{item.boundary}</p>
          <footer className="integration-provider-footer"><span>متابعة داخلية مسجلة</span><strong>{item.activity_count}</strong></footer>
        </article>)}
      </section>

      <section className="integration-activity-section">
        <header className="integration-activity-heading"><div><span className="eyebrow">سجل غير قابل للتعديل من الواجهة</span><h2>آخر المتابعات</h2><p>يعرض من سجّل نوع المتابعة ووقتها فقط.</p></div>{canRecord ? <button type="button" className="button button-primary" onClick={() => { setFormError(""); setDialogOpen(true); }}>تسجيل متابعة</button> : null}</header>
        {data.total_activities === 0 ? <div className="integration-empty-state"><span aria-hidden="true">＋</span><strong>لا توجد متابعات مسجلة بعد</strong><p>{canRecord ? "سجّل أول متابعة داخلية بعد إجراء التواصل أو المراجعة." : "يمكن للمالك أو الموظف المفوض تسجيل متابعة داخلية."}</p></div> : <div className="integration-activity-groups">
          {data.providers.map((item) => <article className="integration-activity-card" key={item.key}>
            <header><div><span className="integration-provider-mini-mark" aria-hidden="true">{PROVIDER_SHORT[item.key]}</span><h3>{item.name}</h3></div><span>{item.activities.length} من {item.activity_count} سجلًا حديثًا</span></header>
            {item.activities.length ? <ol>{item.activities.map((entry) => <li key={entry.id}><span className="integration-activity-dot" aria-hidden="true"/><div><strong>{entry.action_label}</strong><small>{entry.actor_name}</small></div><time dateTime={entry.created_at}>{formatDate(entry.created_at)}</time></li>)}</ol> : <p className="integration-no-activity">لا توجد متابعة لهذا النظام.</p>}
          </article>)}
        </div>}
      </section>
    </> : null}

    <aside className="integration-scope-note"><strong>حدود الاستخدام</strong><p>مساند لمسار العمالة المنزلية، وقوى لعقود موظفي المنشأة وخدماتها، ومدد لأجور موظفي المنشأة وحماية الأجور. لا تمثل هذه اللوحة بوابة دفع أو بديلًا عن أي منصة رسمية.</p></aside>

    <dialog ref={dialogRef} className="integration-activity-dialog" aria-labelledby="integration-dialog-title" onCancel={(event) => { event.preventDefault(); setDialogOpen(false); }} onClick={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
      <header><div><span className="eyebrow">سجل داخلي</span><h2 id="integration-dialog-title">تسجيل متابعة</h2></div><button type="button" className="integration-dialog-close" aria-label="إغلاق" onClick={() => setDialogOpen(false)}>×</button></header>
      <p>اختر الجهة ونوع النشاط. لا تضف بيانات عميل أو عاملة أو عقد أو رقم معاملة في هذه الصفحة.</p>
      <form onSubmit={submit}>
        <label className="field"><span>الجهة</span><select value={provider} onChange={(event) => changeProvider(event.target.value as IntegrationProviderKey)} disabled={saving}>{data?.providers.map((item) => <option key={item.key} value={item.key}>{item.name} — {item.category}</option>)}</select></label>
        <label className="field"><span>نوع المتابعة</span><select value={action} onChange={(event) => changeAction(event.target.value as IntegrationActivityAction)} disabled={saving}>{ACTION_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        {formError ? <p className="form-error" role="alert">{formError}</p> : null}
        <div className="integration-dialog-actions"><button type="submit" className="button button-primary" disabled={saving}>{saving ? "جارٍ التسجيل…" : "حفظ المتابعة"}</button><button type="button" className="button button-outline" disabled={saving} onClick={() => setDialogOpen(false)}>إلغاء</button></div>
      </form>
    </dialog>
  </main>;
}
