"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DEMO_DATE } from "@/fixtures/demo-data";
import {
  checkWorkerEligibility,
  defaultPeriod,
  formatDemoDate,
} from "@/lib/demo-state";
import type { DemoRole, DemoState, DemoWorker, RequestStatus, ServiceOffering } from "@/types/demo";
import { Badge, EmptyState, Icon, Notice, PageIntro, Portrait, SectionHeading, WorkerEligibility } from "@/components/ui";

export interface PublicPageProps {
  path: string;
  state: DemoState;
  onRoleChange: (role: DemoRole) => void;
  onSubmitRequest: (input: { serviceId: string; workerId?: string; periodStart: string; periodEnd: string; note: string }) => string | null;
  onRequestReturn: (orderId: string) => void;
  onSendMessage: (message: string) => void;
  onToast: (message: string) => void;
}

function serviceById(services: ServiceOffering[], id: string) {
  return services.find((service) => service.id === id);
}

function requestLabel(status: RequestStatus) {
  const labels: Record<RequestStatus, string> = {
    submitted: "تم استلام الطلب التجريبي",
    under_review: "قيد المراجعة",
    approved: "موافقة توضيحية",
    active: "خدمة توضيحية جارية",
    finished: "منتهٍ في بيانات العرض",
    cancelled: "ملغى في بيانات العرض",
  };
  return labels[status];
}

function PublicServiceCard({ service }: { service: ServiceOffering }) {
  return (
    <article className="service-card">
      <div className="service-card-top"><span className="service-index">{String(service.id.length).padStart(2, "0")}</span><Icon name="sparkle" size={20} /></div>
      <h3>{service.name}</h3>
      <p>{service.description}</p>
      <div className="service-card-bottom">
        <span>{service.duration}</span>
        <Link href="/book" className="icon-link" aria-label={`ابدأ طلبًا تجريبيًا لخدمة ${service.name}`}><Icon name="arrow" /></Link>
      </div>
    </article>
  );
}

function WorkerCard({ worker, state, periodStart, periodEnd, serviceId }: {
  worker: DemoWorker;
  state: DemoState;
  periodStart: string;
  periodEnd: string;
  serviceId: string;
}) {
  const result = checkWorkerEligibility(worker, serviceId, periodStart, periodEnd);
  return (
    <article className="worker-card">
      <Link href={`/workers/${worker.id}`} className="worker-card-image-link" aria-label={`عرض الملف التوضيحي: ${worker.name}`}>
        <Portrait worker={worker} />
      </Link>
      <div className="worker-card-body">
        <div className="worker-card-heading"><div><span className="micro-label">ملف توضيحي · {worker.reference}</span><h3>{worker.name}</h3></div><span className="worker-arrow"><Icon name="chevron" /></span></div>
        <p className="worker-meta">{worker.nationality} <span>·</span> خبرة {worker.experienceYears} سنوات</p>
        <div className="tag-row">{worker.skills.slice(0, 2).map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}</div>
        <WorkerEligibility result={result} />
        <div className="worker-card-footer"><span>نتيجة {serviceById(state.services, serviceId)?.name ?? "الخدمة"} · {formatDemoDate(periodStart)} – {formatDemoDate(periodEnd)}</span><Link href={`/workers/${worker.id}`}>عرض الملف</Link></div>
      </div>
    </article>
  );
}

function HomePage({ state }: { state: DemoState }) {
  const router = useRouter();
  const [activePromotion, setActivePromotion] = useState(0);
  const promotions = state.promotions.filter((promotion) => promotion.enabled);
  const visibleServices = state.services.filter((service) => service.visible).slice(0, 4);
  const featuredWorkers = state.workers.slice(0, 3);
  const active = promotions.length ? promotions[activePromotion % promotions.length] : undefined;

  return (
    <main>
      <section className="hero-shell page-container">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" />تجربة رقمية أكثر وضوحًا</div>
          <h1>{state.settings.heroTitle}</h1>
          <p>{state.settings.heroCopy}</p>
          <div className="hero-actions"><Link href="/services" className="button button-primary">استعرض الخدمات <Icon name="arrow" /></Link><Link href="/workers" className="button button-quiet">تعرّف على الملفات <Icon name="chevron" /></Link></div>
          <div className="hero-trust"><span className="trust-mark"><Icon name="check" size={14} /></span><span>كل البيانات في هذه الصفحة توضيحية وخيالية</span></div>
        </div>
        <div className="hero-visual">
          <Image src="/demo-assets/hero-interior.jpg" alt="مشهد منزلي توضيحي دافئ ضمن العرض التجريبي" fill priority sizes="(max-width: 800px) 100vw, 52vw" className="hero-image" />
          <div className="hero-image-wash" />
          <div className="hero-photo-caption"><span className="caption-dot" />مشهد توضيحي مولّد — ليس صورة موظفة فعلية</div>
          <div className="hero-note"><span className="hero-note-icon"><Icon name="grid" size={17} /></span><div><strong>رحلة واحدة مترابطة</strong><small>من استكشاف الخدمة إلى متابعة الطلب</small></div></div>
        </div>
        <div className="hero-index" aria-hidden="true">01 / تجربة AN</div>
      </section>

      <section className="section-block page-container">
        <SectionHeading eyebrow="مسارات الخدمة" title="خدمات واضحة، وخيارات أسهل" description="نماذج توضيحية لأنواع الخدمات التي قد تديرها المنصة. التفاصيل النهائية تعتمدها الشركة." action={<Link href="/services" className="text-link">جميع الخدمات <Icon name="arrow" size={16} /></Link>} />
        <div className="service-grid">{visibleServices.map((service) => <PublicServiceCard key={service.id} service={service} />)}</div>
      </section>

      {active ? (
        <section className={`promo-band page-container promo-${active.kind}`} aria-label="عرض ترويجي تجريبي">
          <div className="promo-backdrop" />
          <div className="promo-content">{active.kind === "image" ? <span className="promo-image-label">صورة ترويجية توضيحية · دون نص داخل الصورة</span> : <><span className="eyebrow eyebrow-light">رسالة تجريبية · {active.start} — {active.end}</span><h2>{active.title}</h2><p>{active.copy}</p><Link href={active.cta.includes("ملف") ? "/workers" : "/services"} className="button button-light">{active.cta} <Icon name="arrow" /></Link></>}</div>
          <div className="promo-controls"><button type="button" className="round-button round-button-light" onClick={() => setActivePromotion((index) => (index - 1 + promotions.length) % promotions.length)} aria-label="الرسالة السابقة">‹</button><span aria-live="polite">{promotions.length ? String((activePromotion % promotions.length) + 1).padStart(2, "0") : "00"} / {String(promotions.length).padStart(2, "0")}</span><button type="button" className="round-button round-button-light" onClick={() => setActivePromotion((index) => (index + 1) % promotions.length)} aria-label="الرسالة التالية">›</button></div>
        </section>
      ) : null}

      <section id="how-it-works" className="section-block page-container how-section">
        <div className="how-intro"><div className="eyebrow">منظومة مترابطة</div><h2>تجربة تبدأ باختيار، وتستمر بمتابعة أوضح</h2><p>الواجهة تعرض طلبًا للمراجعة؛ ولا تنشئ التزامًا فعليًا أو تؤكد التوفر.</p><Link href="/book" className="text-link">جرّب إرسال طلب توضيحي <Icon name="arrow" size={16} /></Link></div>
        <div className="steps-list"><div className="step-row"><span className="step-number">01</span><div><h3>اختر الخدمة</h3><p>استكشف المسارات والملفات التوضيحية.</p></div><Icon name="chevron" /></div><div className="step-row"><span className="step-number">02</span><div><h3>حدد احتياجك</h3><p>اختر فترة ومواعيد ضمن سيناريو العرض.</p></div><Icon name="chevron" /></div><div className="step-row"><span className="step-number">03</span><div><h3>تابع الطلب</h3><p>شاهد كيف تتصل تجربة العميل بعمليات الفريق.</p></div><Icon name="chevron" /></div></div>
      </section>

      <section className="section-block featured-section">
        <div className="page-container"><SectionHeading eyebrow="نماذج للعرض" title="تعرّف على بعض الملفات" description="صور وشخصيات مصطنعة بالكامل، وليست ملفات موظفات لدى شركة حقيقية." action={<Link href="/workers" className="text-link">استعرض الملفات <Icon name="arrow" size={16} /></Link>} />
          <div className="featured-workers">{featuredWorkers.map((worker) => <Link href={`/workers/${worker.id}`} className="featured-worker" key={worker.id}><Portrait worker={worker} size="small" /><span><strong>{worker.name}</strong><small>{worker.nationality} · ملف خيالي</small></span><Icon name="arrow" size={16} /></Link>)}</div>
          <div className="inline-note"><Icon name="shield" size={18} /><span>عرض الملفات لا يعني توافرًا عامًا. افحص الخدمة والفترة المختارتين لمشاهدة نتيجة توضيحية فقط.</span></div>
        </div>
      </section>

      <section className="section-block page-container faq-section">
        <SectionHeading eyebrow="أسئلة سريعة" title="ما الذي يوضحه هذا العرض؟" description="الواجهة نموذج تفاعلي لخدمة مستقبلية، وليست نظام تشغيل فعليًا." />
        <div className="faq-grid"><details><summary>هل الطلب يذهب إلى شركة؟</summary><p>لا. الطلب يحفظ محليًا في متصفحك ويظهر بوضوح أنه تجريبي.</p></details><details><summary>هل السعر أو التوفر نهائي؟</summary><p>لا. الأسعار والنتائج بيانات اصطناعية ولا تشكل عرضًا تجاريًا.</p></details><details><summary>هل يمكن اعتبار طلب الإرجاع إثباتًا؟</summary><p>لا. طلب العميل منفصل عن تأكيد الاستلام المادي ومراجعة الجاهزية التشغيلية.</p></details></div>
      </section>

      <div className="floating-demo-link"><button type="button" onClick={() => router.push("/login")}><Icon name="sparkle" size={16} /> جرّب تبديل الأدوار</button></div>
    </main>
  );
}

function ServicesPage({ state }: { state: DemoState }) {
  const visible = state.services.filter((service) => service.visible);
  return (
    <main className="page-container page-content">
      <PageIntro eyebrow="دليل الخدمات · عرض توضيحي" title="اختر المسار الذي يناسب احتياجك" description="خدمات افتراضية لتجربة التنقل والطلب. السعر والسياسات النهائية غير محددة في هذا النموذج." />
      <Notice>الأسعار والفترات أمثلة للعرض فقط؛ لا يوجد تسعير معتمد أو حجز فعلي هنا.</Notice>
      <div className="service-grid service-grid-large">{visible.map((service) => <article className="service-card service-card-tall" key={service.id}><div className="service-card-top"><span className="service-index">AN · 0{visible.indexOf(service) + 1}</span><Icon name="sparkle" size={21} /></div><h2>{service.name}</h2><p>{service.description}</p><div className="service-detail-lines"><span><Icon name="clock" size={16} /> {service.duration}</span><span><Icon name="wallet" size={16} /> {service.illustrativePrice ? `${service.illustrativePrice.toLocaleString("en-US")} ر.س — سعر توضيحي` : "السعر النهائي تحدده الشركة"}</span></div><div className="service-card-bottom"><Link href={service.category === "recruitment" ? "/book/recruitment" : "/workers"} className="button button-outline">استكشف المسار <Icon name="arrow" /></Link></div></article>)}</div>
      <div className="section-cta"><div><span className="eyebrow">خطوة تجريبية</span><h2>أرسل طلبًا غير ملزم للمراجعة</h2><p>لن يتم إرسال بيانات إلى أي جهة خارج هذا المتصفح.</p></div><Link href="/book" className="button button-primary">ابدأ الطلب <Icon name="arrow" /></Link></div>
    </main>
  );
}

function WorkersPage({ state }: { state: DemoState }) {
  const initial = defaultPeriod();
  const [search, setSearch] = useState("");
  const [serviceId, setServiceId] = useState("monthly");
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [onlyEligible, setOnlyEligible] = useState(false);
  const workers = useMemo(() => state.workers.filter((worker) => {
    const searchMatch = `${worker.name} ${worker.nationality} ${worker.skills.join(" ")} ${worker.reference}`.toLowerCase().includes(search.toLowerCase());
    const result = checkWorkerEligibility(worker, serviceId, start, end);
    return searchMatch && (!onlyEligible || result.eligible);
  }), [state.workers, search, serviceId, start, end, onlyEligible]);

  return (
    <main className="page-container page-content">
      <PageIntro eyebrow="ملفات تعريفية اصطناعية" title="استكشف الملفات حسب احتياجك" description="الملف المعروض ليس تأكيدًا للتوفر. نتيجة الأهلية هنا مرتبطة بالخدمة والفترة المختارتين، وهي محاكاة محلية فقط." />
      <section className="filter-panel" aria-label="تصفية الملفات التوضيحية"><label className="field search-field"><span>ابحث في الملفات</span><div><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="اسم توضيحي، مهارة، أو مرجع" /></div></label><label className="field"><span>الخدمة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>{state.services.filter((service) => service.visible && service.category !== "recruitment").map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label><label className="field"><span>من تاريخ</span><input type="date" value={start} min={DEMO_DATE} onChange={(event) => setStart(event.target.value)} /></label><label className="field"><span>إلى تاريخ</span><input type="date" value={end} min={start || DEMO_DATE} onChange={(event) => setEnd(event.target.value)} /></label><label className="checkbox-field"><input type="checkbox" checked={onlyEligible} onChange={(event) => setOnlyEligible(event.target.checked)} /><span>أظهر نتيجة الأهلية لهذه الفترة فقط</span></label></section>
      <div className="catalog-summary"><span>نتيجة العرض: <strong>{workers.length}</strong> من {state.workers.length} ملفات</span><span>الفترة: {formatDemoDate(start)} – {formatDemoDate(end)}</span></div>
      {workers.length ? <div className="worker-grid">{workers.map((worker) => <WorkerCard key={worker.id} worker={worker} state={state} periodStart={start} periodEnd={end} serviceId={serviceId} />)}</div> : <EmptyState title="ما لقينا ملفات مطابقة" description="جرّب إزالة بعض عوامل التصفية أو توسيع الفترة." action={<button type="button" className="button button-outline" onClick={() => { setSearch(""); setOnlyEligible(false); }}>مسح عوامل التصفية</button>} />}
    </main>
  );
}

function WorkerProfilePage({ path, state }: { path: string; state: DemoState }) {
  const workerId = path.split("/").filter(Boolean).at(-1);
  const worker = state.workers.find((item) => item.id === workerId);
  const period = defaultPeriod();
  const result = worker ? checkWorkerEligibility(worker, "monthly", period.start, period.end) : undefined;
  if (!worker) return <main className="page-container page-content"><EmptyState title="الملف غير موجود" description="هذا المسار غير موجود ضمن بيانات العرض التوضيحي." action={<Link href="/workers" className="button button-primary">العودة للملفات</Link>} /></main>;
  return (
    <main className="page-container page-content">
      <div className="breadcrumbs"><Link href="/workers">الملفات</Link><Icon name="chevron" size={14} /><span>{worker.name}</span></div>
      <div className="profile-layout"><div className="profile-portrait-wrap"><Portrait worker={worker} size="large" /><span className="portrait-label profile-photo-label">صورة مولّدة للعرض فقط</span></div><section className="profile-copy"><div className="eyebrow">ملف خيالي · {worker.reference}</div><h1>{worker.name}</h1><p className="profile-lead">{worker.bio}</p><div className="profile-highlights"><div><span>الجنسية التوضيحية</span><strong>{worker.nationality}</strong></div><div><span>سنوات الخبرة</span><strong>{worker.experienceYears} سنوات</strong></div><div><span>اللغات المدرجة</span><strong>{worker.languages.join("، ")}</strong></div></div><div className="profile-skills"><span className="field-static-label">المهارات</span><div className="tag-row">{worker.skills.map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}</div></div>{result ? <WorkerEligibility result={result} /> : null}<p className="small-disclaimer">هذه نتيجة مشروطة بخدمة شهرية وفترة 18–20 ديسمبر 2026. الطلب التجريبي لا يؤكد تخصيصًا أو تسليمًا.</p><div className="hero-actions"><Link href={`/book/monthly/${worker.id}`} className="button button-primary">أرسل طلبًا تجريبيًا <Icon name="arrow" /></Link><Link href="/workers" className="button button-outline">عودة للملفات</Link></div></section></div>
    </main>
  );
}

function BookingPage({ state, path, onSubmitRequest, onRoleChange }: Pick<PublicPageProps, "state" | "path" | "onSubmitRequest" | "onRoleChange">) {
  const router = useRouter();
  const routeParts = path.split("/").filter(Boolean);
  const [serviceId, setServiceId] = useState(routeParts[1] && state.services.some((service) => service.id === routeParts[1]) ? routeParts[1] : "monthly");
  const [workerId, setWorkerId] = useState(routeParts[2] ?? "");
  const period = defaultPeriod();
  const [start, setStart] = useState(period.start);
  const [end, setEnd] = useState(period.end);
  const [slot, setSlot] = useState("10:00–12:00");
  const [district, setDistrict] = useState("حي النخيل — مثال توضيحي");
  const [recruitmentNote, setRecruitmentNote] = useState("");
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const selectedWorker = state.workers.find((worker) => worker.id === workerId);
  const eligibility = selectedWorker ? checkWorkerEligibility(selectedWorker, serviceId, start, end) : undefined;
  const isRecruitment = state.services.find((service) => service.id === serviceId)?.category === "recruitment";

  const submit = () => {
    setError("");
    if (!state.signedIn) {
      setError("تابع بصفة عميلة تجريبية لإكمال هذا السيناريو.");
      return;
    }
    if (start > end) {
      setError("تأكد من ترتيب تاريخ البداية والنهاية.");
      return;
    }
    if (selectedWorker && eligibility && !eligibility.eligible) {
      setError(eligibility.reason);
      return;
    }
    const id = onSubmitRequest({
      serviceId,
      workerId: selectedWorker?.id,
      periodStart: start,
      periodEnd: end,
      note: `${isRecruitment ? `احتياج توضيحي: ${recruitmentNote || "لم يحدد"}. ` : ""}موعد تسليم مطلوب: ${slot}. نطاق تجريبي: ${district}. لا يوجد تأكيد فعلي.`,
    });
    if (id) router.push(`/account/orders/${id}`);
  };

  return (
    <main className="page-container page-content booking-content">
      <PageIntro eyebrow="إرسال طلب غير ملزم" title="لنبدأ بتحديد احتياجك" description="هذا المسار يحفظ طلبًا اصطناعيًا محليًا؛ ولا ينشئ حجزًا أو عقدًا أو دفعًا أو تخصيصًا فعليًا." side={<span className="step-counter">الخطوة {step} من 3</span>} />
      <div className="booking-steps" aria-label="مراحل الطلب"><span className={step >= 1 ? "step-active" : ""}>الخدمة والملف</span><i /><span className={step >= 2 ? "step-active" : ""}>الفترة والتسليم</span><i /><span className={step >= 3 ? "step-active" : ""}>المراجعة</span></div>
      <div className="booking-layout"><section className="booking-form-card">
        {step === 1 ? <><div className="eyebrow">01 · تفاصيل الاختيار</div><h2>ما الخدمة التي تريد استعراضها؟</h2><label className="field"><span>نوع الخدمة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>{state.services.filter((service) => service.visible).map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>{!isRecruitment ? <><label className="field"><span>ملف العاملـة (اختياري في الطلب)</span><select value={workerId} onChange={(event) => setWorkerId(event.target.value)}><option value="">لا أختار ملفًا الآن</option>{state.workers.filter((worker) => worker.serviceIds.includes(serviceId)).map((worker) => <option key={worker.id} value={worker.id}>{worker.name} · {worker.reference}</option>)}</select></label>{eligibility ? <WorkerEligibility result={eligibility} /> : <p className="field-hint">إذا لم تختر ملفًا، يبقى الطلب عامًا للمراجعة التجريبية.</p>}</> : <label className="field"><span>ملاحظات احتياج تجريبية</span><textarea rows={4} maxLength={280} value={recruitmentNote} onChange={(event) => setRecruitmentNote(event.target.value)} placeholder="اكتب وصفًا مختصرًا غير حساس لاحتياج افتراضي" /></label>}<button type="button" className="button button-primary button-wide" onClick={() => setStep(2)}>متابعة <Icon name="arrow" /></button></> : null}
        {step === 2 ? <><div className="eyebrow">02 · الفترة والتسليم</div><h2>حدد فترة الطلب والموعد المطلوب</h2><p className="form-intro">الفترة المطلوبة والموعد المفضل للتسليم حقيقتان منفصلتان. لا يعني أي منهما وجود موعد مؤكد.</p><div className="form-grid-two"><label className="field"><span>بداية فترة الخدمة</span><input type="date" value={start} min={DEMO_DATE} onChange={(event) => setStart(event.target.value)} required /></label><label className="field"><span>نهاية فترة الخدمة</span><input type="date" value={end} min={start || DEMO_DATE} onChange={(event) => setEnd(event.target.value)} required /></label></div><div className="form-grid-two"><label className="field"><span>موعد التسليم المطلوب — مثال</span><select value={slot} onChange={(event) => setSlot(event.target.value)}><option>10:00–12:00</option><option>14:00–16:00</option><option>18:00–20:00</option></select></label><label className="field"><span>نطاق جغرافي توضيحي</span><select value={district} onChange={(event) => setDistrict(event.target.value)}><option>حي النخيل — مثال توضيحي</option><option>حي الربيع — مثال توضيحي</option><option>حي الملقا — مثال توضيحي</option></select></label></div>{selectedWorker && eligibility ? <WorkerEligibility result={eligibility} /> : null}{isRecruitment ? <Notice>الاستقدام لا يتضمن تاريخ تسليم مضمونًا؛ هذا التاريخ في النموذج تفضيل توضيحي للمراجعة فقط.</Notice> : null}<div className="button-row"><button type="button" className="button button-outline" onClick={() => setStep(1)}>رجوع</button><button type="button" className="button button-primary" onClick={() => setStep(3)}>مراجعة الطلب <Icon name="arrow" /></button></div></> : null}
        {step === 3 ? <><div className="eyebrow">03 · مراجعة قبل الإرسال</div><h2>تأكد من بيانات العرض</h2><div className="review-list"><div><span>الخدمة</span><strong>{state.services.find((service) => service.id === serviceId)?.name}</strong></div><div><span>ملف مختار</span><strong>{selectedWorker ? `${selectedWorker.name} · طلب اختيار فقط` : "بدون اختيار محدد"}</strong></div><div><span>فترة الخدمة</span><strong>{formatDemoDate(start)} – {formatDemoDate(end)}</strong></div><div><span>موعد التسليم المطلوب</span><strong>{slot} · غير مؤكد</strong></div><div><span>النطاق التوضيحي</span><strong>{district}</strong></div><div><span>التقدير</span><strong>{state.services.find((service) => service.id === serviceId)?.illustrativePrice ? `${state.services.find((service) => service.id === serviceId)?.illustrativePrice.toLocaleString("en-US")} ر.س — سعر توضيحي` : "تحدده الشركة لاحقًا"}</strong></div></div><Notice tone="warning">هذا طلب تجريبي محلي فقط. لا ينشئ حجزًا مؤكدًا أو عقدًا أو دفعة أو تخصيصًا أو تسليمًا.</Notice>{!state.signedIn ? <div className="login-gate"><div><strong>يلزم دخول العرض التجريبي للمتابعة</strong><small>لا يوجد تسجيل دخول حقيقي أو كلمة مرور.</small></div><button type="button" className="button button-outline" onClick={() => onRoleChange("customer")}>متابعة بصفة عميلة تجريبية</button></div> : null}{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button type="button" className="button button-outline" onClick={() => setStep(2)}>تعديل التفاصيل</button><button type="button" className="button button-primary" onClick={submit}>إرسال طلب تجريبي <Icon name="arrow" /></button></div></> : null}
      </section><aside className="booking-aside"><div className="aside-mark"><Icon name="shield" size={23} /></div><h3>خصوصية العرض</h3><p>لا تدخل بيانات حقيقية. جميع الطلبات والأسماء والأرقام هنا خيالية ومحفوظة في متصفحك.</p><div className="aside-divider" /><div className="aside-summary"><span>اليوم التجريبي</span><strong>13 ديسمبر 2026</strong></div><div className="aside-summary"><span>الحالة بعد الإرسال</span><strong>بانتظار مراجعة توضيحية</strong></div><div className="aside-summary"><span>الدفع</span><strong>لا توجد معالجة مالية</strong></div></aside></div>
    </main>
  );
}

function LoginPage({ onRoleChange }: Pick<PublicPageProps, "onRoleChange">) {
  const router = useRouter();
  const continueAs = (role: DemoRole) => {
    onRoleChange(role);
    router.push(role === "customer" ? "/account" : role === "operations" ? "/demo/operations" : "/demo/owner");
  };
  return <main className="page-container page-content login-content"><div className="login-card"><div className="login-symbol"><span>AN</span></div><div className="eyebrow">محاكاة دور فقط</div><h1>ادخل إلى نسخة العرض</h1><p>اختر منظورًا لاستكشاف المسارات. لا توجد حسابات أو كلمات مرور أو صلاحيات فعلية.</p><div className="login-options"><button type="button" onClick={() => continueAs("customer")}><span className="option-icon"><Icon name="home" /></span><span><strong>عميل تجريبي</strong><small>الطلبات والمتابعة والدعم</small></span><Icon name="arrow" /></button><button type="button" onClick={() => continueAs("operations")}><span className="option-icon"><Icon name="grid" /></span><span><strong>فريق العمليات</strong><small>المراجعة والجدولة والعودة</small></span><Icon name="arrow" /></button><button type="button" onClick={() => continueAs("owner")}><span className="option-icon"><Icon name="sparkle" /></span><span><strong>المالك</strong><small>المؤشرات وإدارة المحتوى</small></span><Icon name="arrow" /></button></div><Notice>تبديل الدور لا يطبق أي حماية فعلية؛ كل البيانات اصطناعية.</Notice><Link href="/" className="text-link">العودة إلى الموقع</Link></div></main>;
}

function AccountPage({ state, onRequestReturn }: Pick<PublicPageProps, "state" | "onRequestReturn">) {
  const customerOrders = state.orders.filter((order) => order.customerName === "عميلة تجريبية" || order.id === "AN-DEMO-2504" || order.id === "AN-DEMO-2497");
  return <main className="page-container page-content"><PageIntro eyebrow="مساحة العميل · وضع تجريبي" title="مرحبًا بك في متابعتك" description="بيانات محلية اصطناعية تعرض حالات مستقلة للطلب والعقد والدفع والتسليم والعودة." side={<Link href="/account/support" className="button button-outline"><Icon name="message" /> الدعم التجريبي</Link>} /><div className="account-summary"><article><span>الطلبات المعروضة</span><strong>{customerOrders.length}</strong><small>بيانات تجريبية</small></article><article><span>عقود توضيحية</span><strong>{customerOrders.filter((order) => order.contractStatus !== "none").length}</strong><small>غير ملزمة</small></article><article><span>طلبات متابعة</span><strong>{state.returnTasks.filter((task) => task.status === "pending").length}</strong><small>محاكاة محلية</small></article></div><section className="panel-card"><div className="panel-heading"><div><div className="eyebrow">آخر المستجدات</div><h2>طلباتك في هذا العرض</h2></div><Link href="/book" className="button button-primary">طلب جديد <Icon name="plus" /></Link></div><div className="order-list">{customerOrders.map((order) => { const service = serviceById(state.services, order.serviceId); const worker = state.workers.find((item) => item.id === order.requestedWorkerId); const task = state.returnTasks.find((item) => item.orderId === order.id); return <article className="order-list-row" key={order.id}><div className="order-id"><span className="order-id-mark"><Icon name="file" /></span><div><strong>{order.id}</strong><small>{service?.name} · {order.createdLabel}</small></div></div><div className="order-main-status"><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : "neutral"}>{requestLabel(order.status)}</Badge><small>{worker ? `اختيار ملف: ${worker.name}` : "لا يوجد ملف محدد"}</small></div><div className="order-facts-mini"><span>الدفع</span><strong>{order.paymentStatus === "paid" ? "مدفوع توضيحي" : order.paymentStatus === "pending" ? "قيد المعالجة في المثال" : order.paymentStatus === "failed" ? "فشل في المثال" : "لم يبدأ"}</strong></div><div className="order-row-actions">{order.assignmentStatus === "active" ? <button type="button" className="text-button" disabled={task?.status === "pending"} onClick={() => onRequestReturn(order.id)}>{task?.status === "pending" ? "طلب الإرجاع قيد المراجعة" : task?.status === "rejected" ? "إعادة إرسال طلب مراجعة" : "طلب تأكيد الإرجاع"}</button> : null}<Link href={`/account/orders/${order.id}`}>التفاصيل <Icon name="arrow" size={15} /></Link></div></article>; })}</div><Notice tone="warning">انتهاء مدة الطلب أو إرسال طلب الإرجاع لا يثبت عودة العاملـة فعليًا ولا يحرر التخصيص.</Notice></section></main>;
}

function CustomerOrderPage({ path, state, onRequestReturn }: Pick<PublicPageProps, "path" | "state" | "onRequestReturn">) {
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return <main className="page-container page-content"><EmptyState title="الطلب غير موجود" description="لم نعثر على هذا السجل داخل بيانات العرض." action={<Link href="/account" className="button button-primary">العودة لحساب العرض</Link>} /></main>;
  const service = serviceById(state.services, order.serviceId);
  const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
  const task = state.returnTasks.find((item) => item.orderId === order.id);
  return <main className="page-container page-content"><div className="breadcrumbs"><Link href="/account">حساب العرض</Link><Icon name="chevron" size={14} /><span>{order.id}</span></div><PageIntro eyebrow={`طلب تجريبي · ${order.id}`} title={service?.name ?? "طلب"} description={order.note} side={<Badge tone="warning">{requestLabel(order.status)}</Badge>} /><div className="order-truth-grid"><article className="truth-card"><span className="truth-icon"><Icon name="file" /></span><small>الطلب</small><strong>{requestLabel(order.status)}</strong><span>تم إنشاؤه: {order.createdLabel}</span></article><article className="truth-card"><span className="truth-icon"><Icon name="file" /></span><small>العقد</small><strong>{order.contractStatus === "none" ? "لا يوجد عقد" : `${order.contractStatus} — توضيحي`}</strong><Link href={`/account/contracts/${order.id}`}>معاينة غير ملزمة</Link></article><article className="truth-card"><span className="truth-icon"><Icon name="wallet" /></span><small>الدفع</small><strong>{order.paymentStatus === "paid" ? "مسجل في البيانات التجريبية" : order.paymentStatus === "pending" ? "قيد المعالجة التوضيحية" : order.paymentStatus === "failed" ? "فشل توضيحي" : "لم يبدأ"}</strong><span>لا توجد عملية دفع حقيقية</span></article><article className="truth-card"><span className="truth-icon"><Icon name="users" /></span><small>التخصيص</small><strong>{order.assignmentStatus === "active" ? "تخصيص فعلي في سجل العرض" : order.assignmentStatus === "planned" ? "مخطط توضيحي" : "لا يوجد تخصيص فعلي"}</strong><span>{worker ? `الملف المطلوب: ${worker.name}` : "ملف غير محدد"}</span></article><article className="truth-card"><span className="truth-icon"><Icon name="calendar" /></span><small>التسليم</small><strong>{order.deliveryStatus === "handed_over" ? "تم التسليم في المثال" : order.deliveryStatus === "scheduled" ? "موعد مطلوب / مجدول توضيحي" : "غير مجدول"}</strong><span>وقت التسليم منفصل عن فترة الخدمة</span></article><article className="truth-card"><span className="truth-icon"><Icon name="shield" /></span><small>العودة الفعلية</small><strong>{order.actualReturnStatus === "returned_verified" ? "استلام مادي موثق في المثال" : order.actualReturnStatus === "with_customer" ? "ما زالت في حيازة العميلة" : "لا ينطبق حتى الآن"}</strong><span>طلب العميل لا يثبت الإرجاع</span></article></div><section className="panel-card order-detail-panel"><div className="panel-heading"><div><div className="eyebrow">الفترة المطلوبة</div><h2>{formatDemoDate(order.periodStart)} — {formatDemoDate(order.periodEnd)}</h2></div><div><span className="micro-label">القيمة</span><strong>{order.totalLabel}</strong></div></div><div className="timeline"><div className="timeline-step timeline-done"><span><Icon name="check" /></span><div><strong>تم إرسال الطلب التوضيحي</strong><small>{order.createdLabel}</small></div></div><div className={`timeline-step ${order.status === "under_review" ? "timeline-current" : ""}`}><span>02</span><div><strong>مراجعة الشركة</strong><small>محاكاة حالة الطلب فقط</small></div></div><div className="timeline-step"><span>03</span><div><strong>عقد أو التزام (إن اعتمد)</strong><small>غير منشأ فعليًا</small></div></div><div className="timeline-step"><span>04</span><div><strong>تسليم مادي موثق</strong><small>حدث مستقل عن موعد الخدمة</small></div></div></div>{order.assignmentStatus === "active" ? <div className="return-request-box"><div><div className="eyebrow">طلب العميل ليس إثباتًا</div><h3>هل انتهت الخدمة وتريد طلب مراجعة الإرجاع؟</h3><p>ينشئ الزر مهمة تجريبية للفريق فقط. لا يغير الحيازة ولا الجاهزية.</p></div><button type="button" className="button button-outline" onClick={() => onRequestReturn(order.id)}>{task?.status === "pending" ? "طلب الإرجاع لدى الفريق" : task?.status === "rejected" ? "إعادة إرسال طلب مراجعة" : "طلب تأكيد الإرجاع"}</button></div> : null}<Notice tone={order.actualReturnStatus === "with_customer" ? "warning" : "info"}>{order.actualReturnStatus === "with_customer" ? "الحيازة الفعلية ما زالت قائمة. مدة الحجز وطلب العميل لا يغيران هذه الحقيقة." : "كل حالات الطلب والعقد والدفع والعودة معروضة كلٌّ على حدة لأغراض التوضيح."}</Notice><Link href="/account" className="text-link">العودة إلى طلباتي <Icon name="arrow" size={16} /></Link></section></main>;
}

function ContractPage({ path, state }: Pick<PublicPageProps, "path" | "state">) {
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  return <main className="page-container page-content"><PageIntro eyebrow="معاينة مستند تجريبي" title="نموذج عقد غير معتمد" description="هذا التصميم لا ينشئ عقدًا قانونيًا أو توقيعًا إلكترونيًا ولا يمثل مستندًا رسميًا." side={<button type="button" className="button button-outline" onClick={() => window.print()}>طباعة المعاينة</button>} /><article className="contract-sheet"><div className="contract-watermark">نموذج توضيحي — غير معتمد</div><div className="contract-header"><div className="brand-mark brand-mark-large">AN</div><div><small>معاينة غير ملزمة</small><h2>اتفاق خدمة منزلية</h2><p>نموذج واجهة فقط — لا يمثل عقدًا أو اعتمادًا رسميًا</p></div><div className="contract-number">{order?.id ?? "AN-DEMO-SAMPLE"}<small>مرجع عرض خيالي</small></div></div><div className="contract-parties"><div><span>الطرف الأول</span><strong>شركة افتراضية للتجربة</strong><small>لا توجد شركة فعلية مرتبطة بهذا النموذج</small></div><div><span>العميلة</span><strong>{order?.customerName ?? "اسم تجريبي"}</strong><small>{order?.customerContact ?? "رقم تواصل خيالي"}</small></div></div><div className="contract-details"><div><span>الخدمة التوضيحية</span><strong>{serviceById(state.services, order?.serviceId ?? "monthly")?.name}</strong></div><div><span>فترة مطلوبة</span><strong>{order ? `${formatDemoDate(order.periodStart)} — ${formatDemoDate(order.periodEnd)}` : "فترة عينة"}</strong></div><div><span>حالة العقد</span><strong>{order?.contractStatus ?? "مسودة للعرض"}</strong></div><div><span>القيمة</span><strong>{order?.totalLabel ?? "غير محددة"}</strong></div></div><div className="contract-terms"><h3>ملاحظات على المعاينة</h3><p>الشروط المعروضة ليست سياسة أو التزامًا تجاريًا. لا توقيع أو تحصيل أو تكامل رسمي. تحتاج البنود والإجراءات إلى اعتماد الشركة والجهات المختصة قبل أي استخدام حقيقي.</p><p>يظل التخصيص والتسليم والعودة الفعلية حالات مستقلة، ولا يحل انتهاء المدة أو طلب العميل محل توثيق الاستلام المادي.</p></div><div className="signature-grid"><span>توقيع الطرف الأول<br /><small>غير متاح في العرض</small></span><span>توقيع العميلة<br /><small>غير متاح في العرض</small></span></div></article></main>;
}

function SupportPage({ state, onSendMessage, onToast }: Pick<PublicPageProps, "state" | "onSendMessage" | "onToast">) {
  const [message, setMessage] = useState("");
  const send = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!message.trim()) return;
    onSendMessage(message);
    setMessage("");
    onToast("أُضيفت الرسالة إلى المحادثة المحلية التجريبية.");
  };
  return <main className="page-container page-content support-content"><PageIntro eyebrow="الدعم · محاكاة محلية" title="نحن هنا لمساعدتك" description="أرسل رسالة قصيرة لتشاهد التفاعل داخل العرض فقط؛ لن تصل إلى موظف أو خدمة خارجية." /><div className="support-layout"><section className="support-chat"><div className="chat-heading"><span className="chat-avatar">AN</span><div><strong>فريق العناية — عرض توضيحي</strong><small><span className="online-dot" /> مثال غير متصل بفريق فعلي</small></div></div><div className="chat-messages" aria-live="polite">{state.chatMessages.map((item, index) => <div key={`${index}-${item}`} className={`chat-message ${index === 0 ? "chat-message-staff" : "chat-message-customer"}`}><p>{item}</p><small>{index === 0 ? "فريق العرض" : "أنت · محلي"}</small></div>)}</div><form className="chat-form" onSubmit={send}><label htmlFor="support-message" className="sr-only">رسالة تجريبية</label><input id="support-message" value={message} maxLength={280} onChange={(event) => setMessage(event.target.value)} placeholder="اكتب رسالة توضيحية" /><button type="submit" className="button button-primary" disabled={!message.trim()}>إرسال <Icon name="arrow" /></button></form></section><aside className="support-aside"><Icon name="message" size={22} /><h3>تواصل تجريبي</h3><p>هذه الواجهة لا ترسل رسائل ولا تحفظ معلومات خارج متصفحك.</p><Link href="/account" className="text-link">العودة إلى الحساب</Link></aside></div></main>;
}

export function PublicRoute(props: PublicPageProps) {
  const path = props.path;
  if (path === "/" || path === "") return <HomePage state={props.state} />;
  if (path === "/services") return <ServicesPage state={props.state} />;
  if (path === "/workers") return <WorkersPage state={props.state} />;
  if (path.startsWith("/workers/")) return <WorkerProfilePage path={path} state={props.state} />;
  if (path === "/book" || path.startsWith("/book/")) return <BookingPage path={path} state={props.state} onSubmitRequest={props.onSubmitRequest} onRoleChange={props.onRoleChange} />;
  if (path === "/login") return <LoginPage onRoleChange={props.onRoleChange} />;
  if (path === "/account") return <AccountPage state={props.state} onRequestReturn={props.onRequestReturn} />;
  if (path.startsWith("/account/orders/")) return <CustomerOrderPage path={path} state={props.state} onRequestReturn={props.onRequestReturn} />;
  if (path.startsWith("/account/contracts/")) return <ContractPage path={path} state={props.state} />;
  if (path === "/account/support") return <SupportPage state={props.state} onSendMessage={props.onSendMessage} onToast={props.onToast} />;
  return <main className="page-container page-content"><EmptyState title="الصفحة غير موجودة" description="هذا المسار غير مضاف إلى العرض التجريبي." action={<Link href="/" className="button button-primary">العودة للرئيسية</Link>} /></main>;
}
