"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { isFutureInterval } from "@/lib/period-validation";
import { calculateDemoRentalQuote, formatDemoAmount } from "@/lib/rental-pricing";
import { PlatformApiError, RENTAL_PERIOD_OPTIONS, platformApi } from "@/lib/platform-api";
import type { CustomerProfile, PlatformUser, PublicWorker, RentalPeriodUnit } from "@/lib/platform-api";

type Account = CustomerProfile | PlatformUser | null;
type CustomerAccount = CustomerProfile | (PlatformUser & { role: "customer" });
type PaymentPreference = "cash_at_office" | "electronic" | "";

function isCustomer(account: Account): account is CustomerAccount {
  return Boolean(account && (!("role" in account) || account.role === "customer"));
}

function accountName(account: CustomerAccount) {
  return "full_name" in account ? account.full_name : account.fullName;
}

function accountPhone(account: CustomerAccount) {
  return "phone" in account ? account.phone : "";
}

function localDateTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIso(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) throw new Error("تحققي من تاريخ ووقت البداية والنهاية.");
  return date.toISOString();
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "full", timeStyle: "short" }).format(new Date(value));
}

function apiError(error: unknown) {
  if (error instanceof PlatformApiError) {
    if (error.status === 400) return "راجعي الفترة ونوع الخدمة؛ قد يكون الخيار تغيّر في ملف العاملة.";
    if (error.status === 401 || error.status === 403) return "سجلي الدخول بحساب عميل لإرسال الطلب.";
    if (error.status === 404) return "لم يعد الملف أو الخدمة منشورًا. عودي إلى قائمة العاملات واختاري ملفًا آخر.";
    if (error.status === 409) return "تعذر تأكيد الحفظ بعد إعادة المحاولة. تحققي من طلباتك قبل الإرسال مرة أخرى.";
    return error.message;
  }
  return error instanceof Error ? error.message : "تعذر إرسال الطلب الآن.";
}

export function WorkerRentalBookingPage({ workerId, account, accountLoaded }: { workerId: string; account: Account; accountLoaded: boolean }) {
  const router = useRouter();
  const idempotencyKey = useRef<string | null>(null);
  const [worker, setWorker] = useState<PublicWorker | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [periodUnit, setPeriodUnit] = useState<RentalPeriodUnit | "">("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentPreference>("");
  const [note, setNote] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const customer = isCustomer(account) ? account : null;

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const profile = await platformApi.workerDirectoryProfile(workerId);
        const params = new URLSearchParams(window.location.search);
        const requestedService = params.get("service") || "";
        const requestedUnit = params.get("period_unit") || "";
        if (active) {
          setWorker(profile);
          setServiceId(profile.rental_services.some((service) => service.id === requestedService) ? requestedService : profile.rental_services[0]?.id || "");
          setPeriodUnit(profile.rental_period_units.includes(requestedUnit as RentalPeriodUnit) ? requestedUnit as RentalPeriodUnit : "");
          setStartsAt(localDateTime(params.get("starts_at")));
          setEndsAt(localDateTime(params.get("ends_at")));
        }
      } catch (reason) {
        if (active) setError(apiError(reason));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [workerId]);

  useEffect(() => {
    if (!reviewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) setReviewOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reviewOpen, busy]);

  const service = useMemo(() => worker?.rental_services.find((item) => item.id === serviceId) ?? null, [worker, serviceId]);
  const unit = periodUnit ? RENTAL_PERIOD_OPTIONS.find((item) => item.value === periodUnit) ?? null : null;
  const demoQuote = periodUnit && service
    ? calculateDemoRentalQuote(startsAt, endsAt, periodUnit, service.rates?.[periodUnit])
    : null;
  const nextUrl = useMemo(() => {
    const params = new URLSearchParams({ worker: workerId, step: "2" });
    if (serviceId) params.set("service", serviceId);
    if (periodUnit) params.set("period_unit", periodUnit);
    if (startsAt) params.set("starts_at", toIso(startsAt));
    if (endsAt) params.set("ends_at", toIso(endsAt));
    return `/book?${params.toString()}`;
  }, [workerId, serviceId, periodUnit, startsAt, endsAt]);

  const validate = () => {
    setError("");
    if (!service) { setError("اختاري خدمة مرتبطة بهذا الملف."); return false; }
    if (!periodUnit || !worker?.rental_period_units.includes(periodUnit)) { setError("اختاري مدة متاحة لهذا الملف."); return false; }
    if (!isFutureInterval(startsAt, endsAt)) { setError("اختاري بداية مستقبلية ونهاية بعدها."); return false; }
    return true;
  };

  const submit = async () => {
    if (!customer) { setError("سجلي الدخول بحساب عميل قبل إرسال الطلب."); return; }
    if (!paymentMethod) { setError("اختاري طريقة السداد المفضلة."); return; }
    if (!validate()) return;
    setBusy(true);
    setError("");
    try {
      await platformApi.workerProfile(worker!.id, {
        service_id: service!.id,
        starts_at: toIso(startsAt),
        ends_at: toIso(endsAt),
        period_unit: periodUnit as RentalPeriodUnit,
      });
      idempotencyKey.current ||= crypto.randomUUID();
      const request = await platformApi.createRentalRequest({
        service_id: service!.id,
        requested_worker_id: worker!.id,
        requested_period_unit: periodUnit as RentalPeriodUnit,
        starts_at: toIso(startsAt),
        ends_at: toIso(endsAt),
        customer_note: note,
        payment_method_preference: paymentMethod,
      }, idempotencyKey.current);
      router.push(`/account/requests/rental/${encodeURIComponent(request.id)}`);
    } catch (reason) {
      setError(apiError(reason));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <main className="page-container page-content worker-booking-page" role="status">جارٍ تجهيز خيارات الحجز…</main>;
  if (!worker || error && !worker) return <main className="page-container page-content worker-booking-page"><section className="worker-booking-error"><Icon name="warning" size={23}/><div><h1>تعذر تحميل ملف العاملة</h1><p>{error}</p><Link className="button button-outline" href="/workers">العودة إلى العاملات</Link></div></section></main>;

  return <main className="page-container page-content worker-booking-page">
    <nav className="worker-profile-breadcrumb" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><Icon name="chevron" size={13}/><Link href={`/workers/${encodeURIComponent(worker.id)}`}>ملف العاملة</Link><Icon name="chevron" size={13}/><span>اختيار الفترة</span></nav>
    <header className="worker-booking-heading"><div><span className="eyebrow">الخطوة الثانية من رحلتك</span><h1>حددي الفترة المطلوبة</h1><p>اختاري خدمة ومدّة مفعّلتين لهذا الملف، ثم حددي البداية والنهاية لإرسال طلبك.</p></div><div className="worker-booking-progress"><span className="is-complete"><b>✓</b>ملف العاملة</span><i/><span className="is-current"><b>02</b>الفترة والطلب</span></div></header>

    <div className="worker-booking-layout">
      <section className="worker-booking-form-card">
        <header className="worker-booking-section-heading"><span className="worker-booking-section-icon"><Icon name="calendar" size={22}/></span><div><span className="eyebrow">تفاصيل طلب التأجير</span><h2>اختاري الخدمة والفترة</h2><p>تظهر هنا أنواع الخدمة التي سمحت بها الشركة لهذا الملف فقط.</p></div></header>
        <div className="worker-booking-selected-worker"><span className="worker-booking-avatar">{worker.portrait_url ? <Image src={worker.portrait_url} alt="" fill sizes="72px" unoptimized/> : worker.public_name.slice(0, 1)}</span><div><strong>{worker.public_name}</strong><span>{worker.nationality} · {worker.experience_years} سنوات خبرة</span></div><span className="worker-review-state"><i/>مراجعة الشركة</span></div>

        <label className="field worker-booking-service-field"><span>نوع الخدمة</span><select value={serviceId} onChange={(event) => { setServiceId(event.target.value); idempotencyKey.current = null; }} required><option value="">اختاري خدمة</option>{worker.rental_services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <fieldset className="worker-booking-period-fieldset"><legend>مدة الخدمة</legend><p>اختاري من الخيارات المرتبطة بملف العاملة؛ لا تظهر مدة غير مفعلة في الملف.</p><div className="worker-booking-period-options">{worker.rental_period_units.map((value) => {
          const option = RENTAL_PERIOD_OPTIONS.find((item) => item.value === value)!;
          return <label key={value} className={periodUnit === value ? "is-selected" : ""}><input type="radio" name="rental-period-unit" value={value} checked={periodUnit === value} onChange={() => { setPeriodUnit(value); idempotencyKey.current = null; }}/><span className="worker-period-option-icon"><Icon name={value === "hourly" ? "clock" : "calendar"} size={18}/></span><strong>{option.label}</strong>{service?.rates?.[value] ? <small>{formatDemoAmount(Number(service.rates[value]))} ر.س / {option.shortLabel}</small> : <small>لا يوجد سعر تجريبي</small>}{periodUnit === value ? <Icon className="worker-period-option-check" name="check" size={16}/> : null}</label>;
        })}</div>{!worker.rental_period_units.length ? <div className="worker-booking-no-periods"><Icon name="info"/><p>لم تحدد الشركة نوع مدة لهذا الملف بعد؛ لا يمكن إرسال طلب حجز قبل ضبط الخيارات من صفحة إدارة العاملة.</p></div> : null}</fieldset>

        <div className="worker-booking-date-panel"><div><span className="eyebrow">الفترة المطلوبة</span><h3>{unit ? unit.label : "حددي نوع الخدمة أولًا"}</h3><p>الفترة طلب مبدئي يراجعه المكتب؛ لا تمثل حجزًا مؤكدًا أو وعدًا بالتوفر.</p></div><div className="worker-booking-date-fields"><label className="field"><span>تاريخ ووقت البداية</span><input type="datetime-local" value={startsAt} onChange={(event) => { setStartsAt(event.target.value); idempotencyKey.current = null; }} required/></label><label className="field"><span>تاريخ ووقت النهاية</span><input type="datetime-local" value={endsAt} onChange={(event) => { setEndsAt(event.target.value); idempotencyKey.current = null; }} required/></label></div></div>
        <div className="worker-booking-live-quote" role="status"><span className="eyebrow">عرض تجريبي غير معتمد</span>{demoQuote ? <><strong>{formatDemoAmount(demoQuote.total)} ر.س</strong><p>{demoQuote.units.toLocaleString("ar-SA-u-nu-latn")} × {formatDemoAmount(demoQuote.unitRate)} ر.س لكل {unit?.shortLabel}</p></> : <p>اختاري مدة لها سعر تجريبي وأدخلي فترة صحيحة لعرض تقدير الاختبار.</p>}<small>يحتسب العرض كل وحدة جزئية كوحدة كاملة. لا ينشئ سعرًا تعاقديًا أو مبلغًا مستحقًا.</small></div>

        {customer ? <section className="worker-booking-account-data"><header><Icon name="users" size={19}/><div><h3>بيانات حسابك</h3><p>سنرفق بيانات التواصل المحفوظة في حسابك، ولن نطلب إدخالها مرة ثانية.</p></div></header><dl><div><dt>الاسم</dt><dd>{accountName(customer)}</dd></div><div><dt>الجوال</dt><dd dir="ltr">{accountPhone(customer) || "غير مسجل في الحساب"}</dd></div><div><dt>البريد الإلكتروني</dt><dd>{customer.email}</dd></div></dl><Link href="/account">مراجعة بيانات الحساب</Link></section> : accountLoaded ? <section className="worker-booking-auth-gate"><Icon name="users" size={20}/><div><strong>أرسلي الطلب بحساب العميل</strong><p>أنشئي حسابًا أو سجلي الدخول لحفظ الطلب وبيانات التواصل.</p><div><Link className="button button-primary" href={`/register?next=${encodeURIComponent(nextUrl)}`}>إنشاء حساب</Link><Link className="button button-outline" href={`/login?next=${encodeURIComponent(nextUrl)}`}>تسجيل الدخول</Link></div></div></section> : <p role="status" className="worker-booking-account-loading">جارٍ التحقق من حسابك…</p>}

        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="worker-booking-form-actions"><Link className="button button-outline" href={`/workers/${encodeURIComponent(worker.id)}`}>العودة إلى الملف</Link><button className="button button-primary" type="button" disabled={!service || !periodUnit || !worker.rental_period_units.length} onClick={() => { if (validate()) setReviewOpen(true); }}>مراجعة الطلب والسعر <Icon name="arrow" size={16}/></button></div>
      </section>

      <aside className="worker-booking-summary-card"><span className="worker-booking-summary-art"><Icon name="calendar" size={25}/></span><span className="eyebrow">ملخص الطلب</span><h2>{service?.name || "اختاري الخدمة"}</h2><div className="worker-booking-summary-worker"><span>{worker.portrait_url ? <Image src={worker.portrait_url} alt="" fill sizes="48px" unoptimized/> : worker.public_name.slice(0, 1)}</span><div><strong>{worker.public_name}</strong><small>{worker.nationality}</small></div></div><dl><div><dt>نوع المدة</dt><dd>{unit?.label || "لم تحدد"}</dd></div><div><dt>البداية</dt><dd>{startsAt ? formatDate(toIso(startsAt)) : "لم تحدد"}</dd></div><div><dt>النهاية</dt><dd>{endsAt ? formatDate(toIso(endsAt)) : "لم تحدد"}</dd></div></dl><div className="worker-booking-summary-price"><span>السعر التجريبي · غير معتمد</span><strong>{demoQuote ? `${formatDemoAmount(demoQuote.total)} ر.س` : "غير متاح بعد"}</strong><small>{demoQuote ? `${demoQuote.units.toLocaleString("ar-SA-u-nu-latn")} وحدة · تقدير للتجربة فقط` : "اختاري مدة وسعرًا تجريبيًا وفترة صحيحة."}</small></div><p><Icon name="shield" size={16}/> إرسال الطلب لا يؤكد تخصيص العاملة أو تنفيذ الدفع.</p></aside>
    </div>

    {reviewOpen ? <div className="worker-booking-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setReviewOpen(false); }}><section className="worker-booking-modal" role="dialog" aria-modal="true" aria-labelledby="worker-booking-modal-title"><header><div><span className="eyebrow">مراجعة قبل الإرسال</span><h2 id="worker-booking-modal-title">تفاصيل طلبك</h2><p>راجعي الفترة، ثم اختاري طريقة السداد المفضلة.</p></div><button type="button" className="worker-booking-modal-close" aria-label="إغلاق" disabled={busy} onClick={() => setReviewOpen(false)}><Icon name="close" size={19}/></button></header>
      <div className="worker-booking-modal-worker"><span>{worker.portrait_url ? <Image src={worker.portrait_url} alt="" fill sizes="64px" unoptimized/> : worker.public_name.slice(0, 1)}</span><div><strong>{worker.public_name}</strong><small>{worker.nationality} · {service?.name}</small></div></div>
      <dl className="worker-booking-modal-facts"><div><dt>نوع المدة</dt><dd>{unit?.label}</dd></div><div><dt>البداية</dt><dd>{formatDate(toIso(startsAt))}</dd></div><div><dt>النهاية</dt><dd>{formatDate(toIso(endsAt))}</dd></div><div><dt>بيانات التواصل</dt><dd>{customer ? `${accountName(customer)} · ${accountPhone(customer) || customer.email}` : "يلزم تسجيل الدخول بحساب عميل"}</dd></div></dl>
      <div className="worker-booking-modal-price"><span>السعر التجريبي · غير معتمد</span><strong>{demoQuote ? `${formatDemoAmount(demoQuote.total)} ر.س` : "لم يحدد سعر تجريبي لهذه الفترة"}</strong><small>{demoQuote ? `${demoQuote.units.toLocaleString("ar-SA-u-nu-latn")} × ${formatDemoAmount(demoQuote.unitRate)} ر.س لكل ${unit?.shortLabel}. لا ينشئ مبلغًا مستحقًا.` : "لا يتم تحصيل مبلغ ولا اعتماد سعر في هذه النسخة."}</small></div>
      {customer ? <fieldset className="worker-booking-payment-choice"><legend>طريقة السداد المفضلة</legend><label className={paymentMethod === "cash_at_office" ? "is-selected" : ""}><input type="radio" name="payment-method" value="cash_at_office" checked={paymentMethod === "cash_at_office"} onChange={() => { setPaymentMethod("cash_at_office"); idempotencyKey.current = null; }}/><span className="worker-payment-icon"><Icon name="wallet" size={19}/></span><span><strong>نقدًا في مكتب الشركة</strong><small>تفضيل محفوظ للطلب؛ لا يسجل تحصيلًا.</small></span></label><label className={paymentMethod === "electronic" ? "is-selected" : ""}><input type="radio" name="payment-method" value="electronic" checked={paymentMethod === "electronic"} onChange={() => { setPaymentMethod("electronic"); idempotencyKey.current = null; }}/><span className="worker-payment-icon"><Icon name="wallet" size={19}/></span><span><strong>الدفع الإلكتروني</strong><small>لا توجد بوابة دفع مرتبطة ولا يتم تحصيل مبلغ.</small></span></label></fieldset> : <div className="worker-booking-auth-gate"><Icon name="users" size={20}/><div><strong>سجلي الدخول لإرسال الطلب</strong><div><Link className="button button-primary" href={`/register?next=${encodeURIComponent(nextUrl)}`}>إنشاء حساب</Link><Link className="button button-outline" href={`/login?next=${encodeURIComponent(nextUrl)}`}>تسجيل الدخول</Link></div></div></div>}
      <label className="field worker-booking-note-field"><span>ملاحظة للشركة (اختياري)</span><textarea maxLength={1200} value={note} onChange={(event) => { setNote(event.target.value); idempotencyKey.current = null; }}/></label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="worker-booking-modal-actions"><button type="button" className="button button-outline" disabled={busy} onClick={() => setReviewOpen(false)}>تعديل الفترة</button><button type="button" className="button button-primary" disabled={busy || !customer || !paymentMethod} onClick={() => void submit()}>{busy ? "جارٍ إرسال الطلب…" : "إرسال الطلب للمراجعة"}<Icon name="arrow" size={16}/></button></div>
    </section></div> : null}
  </main>;
}
