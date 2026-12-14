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
import type { DemoRole, DemoState, DemoWorker, PaymentMethod, RequestStatus, ServiceOffering } from "@/types/demo";
import { Badge, EmptyState, Icon, Notice, PageIntro, Portrait, SectionHeading, WorkerEligibility } from "@/components/ui";

export interface PublicPageProps {
  path: string;
  state: DemoState;
  onRoleChange: (role: DemoRole) => void;
  onSubmitRequest: (input: { serviceId: string; workerId?: string; periodStart: string; periodEnd: string; note: string; customerName: string; customerContact: string; paymentMethod?: PaymentMethod }) => string | null;
  onRequestReturn: (orderId: string) => void;
  onSendMessage: (message: string) => void;
  onToast: (message: string) => void;
}

function serviceById(services: ServiceOffering[], id: string) {
  return services.find((service) => service.id === id);
}

function requestLabel(status: RequestStatus) {
  const labels: Record<RequestStatus, string> = {
    submitted: "وصل الطلب للمراجعة",
    under_review: "قيد المراجعة",
    approved: "تمت المراجعة",
    active: "الخدمة جارية",
    finished: "مكتمل",
    cancelled: "ملغى",
  };
  return labels[status];
}

function PublicServiceCard({ service }: { service: ServiceOffering }) {
  const target = service.category === "recruitment" ? `/book/${service.id}` : `/book/${service.id}`;
  return (
    <article className={`service-card service-card-editorial service-card-${service.id}`}>
      <Link href={target} className={`service-card-media service-scene-${service.id}`} aria-label={`اكتشفي ${service.name}`} />
      <div className="service-card-content">
        <div className="service-card-top"><span className="service-index">{service.duration}</span><Icon name="arrow" size={18} /></div>
        <h3>{service.name}</h3>
        <p>{service.description}</p>
        <div className="service-card-bottom"><span>{service.illustrativePrice ? `يبدأ من ${service.illustrativePrice.toLocaleString("en-US")} ر.س` : "التفاصيل حسب الطلب"}</span><Link href={target} className="text-link">اكتشفي الخدمة <Icon name="arrow" size={15} /></Link></div>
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
      <Link href={`/workers/${worker.id}`} className="worker-card-image-link" aria-label={`عرض ملف ${worker.name}`}>
        <Portrait worker={worker} />
      </Link>
      <div className="worker-card-body">
        <div className="worker-card-heading"><div><span className="micro-label">{worker.reference}</span><h3>{worker.name}</h3></div><span className="worker-arrow"><Icon name="chevron" /></span></div>
        <p className="worker-meta">{worker.nationality} <span>·</span> خبرة {worker.experienceYears} سنوات</p>
        <div className="tag-row">{worker.skills.slice(0, 2).map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}</div>
        <WorkerEligibility result={result} />
        <div className="worker-card-footer"><span>{serviceById(state.services, serviceId)?.name ?? "الخدمة"} · {formatDemoDate(periodStart)} – {formatDemoDate(periodEnd)}</span><Link className="worker-profile-cta" href={`/workers/${worker.id}`}>عرض الملف</Link></div>
      </div>
    </article>
  );
}

function HomePage({ state }: { state: DemoState }) {
  const [activePromotion, setActivePromotion] = useState(0);
  const promotions = state.promotions.filter((promotion) => promotion.enabled);
  const visibleServices = state.services.filter((service) => service.visible).slice(0, 4);
  const featuredWorkers = state.workers.slice(0, 3);
  const active = promotions.length ? promotions[activePromotion % promotions.length] : undefined;

  return (
    <main>
      <section className="hero-shell page-container">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" />خدمات منزلية برؤية أوضح</div>
          <h1>{state.settings.heroTitle}</h1>
          <p>{state.settings.heroCopy}</p>
          <div className="hero-actions"><Link href="/services" className="button button-primary">استعرض الخدمات <Icon name="arrow" /></Link><Link href="/workers" className="button button-quiet">تعرّف على الملفات <Icon name="chevron" /></Link></div>
          <div className="hero-trust"><span className="trust-mark"><Icon name="check" size={14} /></span><span>اختيارات واضحة من البداية إلى المتابعة</span></div>
        </div>
        <div className="hero-visual">
          <Image src="/demo-assets/hero-interior.jpg" alt="مساحة معيشة منزلية بألوان دافئة" fill priority sizes="(max-width: 800px) 100vw, 52vw" className="hero-image" />
          <div className="hero-image-wash" />
          <div className="hero-photo-caption"><span className="caption-dot" />تفاصيل منزلية بعناية</div>
          <div className="hero-note"><span className="hero-note-icon"><Icon name="grid" size={17} /></span><div><strong>رحلة واحدة مترابطة</strong><small>من استكشاف الخدمة إلى متابعة الطلب</small></div></div>
        </div>
        <div className="hero-index" aria-hidden="true">01 / تجربة AN</div>
      </section>

      <section className="section-block page-container">
        <SectionHeading eyebrow="مسارات الخدمة" title="خدمات واضحة، وخيارات أسهل" description="استكشفي خدمات الاستقدام والتأجير واختاري المسار الأقرب لاحتياج منزلك." action={<Link href="/services" className="text-link">جميع الخدمات <Icon name="arrow" size={16} /></Link>} />
        <div className="service-grid">{visibleServices.map((service) => <PublicServiceCard key={service.id} service={service} />)}</div>
      </section>

      {active ? (
        <section className={`promo-band page-container promo-${active.kind}`} aria-label="العروض والخدمات">
          <div className="promo-backdrop" />
          <div className="promo-content">{active.kind === "image" ? <span className="promo-image-label">خدمات منزلية بخيارات مرنة</span> : <><span className="eyebrow eyebrow-light">خدمات تناسب احتياجك</span><h2>{active.title}</h2><p>{active.copy}</p><Link href={active.cta.includes("ملف") ? "/workers" : "/services"} className="button button-light">{active.cta} <Icon name="arrow" /></Link></>}</div>
          <div className="promo-controls"><button type="button" className="round-button round-button-light" onClick={() => setActivePromotion((index) => (index - 1 + promotions.length) % promotions.length)} aria-label="الرسالة السابقة">‹</button><span aria-live="polite">{promotions.length ? String((activePromotion % promotions.length) + 1).padStart(2, "0") : "00"} / {String(promotions.length).padStart(2, "0")}</span><button type="button" className="round-button round-button-light" onClick={() => setActivePromotion((index) => (index + 1) % promotions.length)} aria-label="الرسالة التالية">›</button></div>
        </section>
      ) : null}

      <section id="how-it-works" className="section-block page-container how-section">
        <div className="how-intro"><div className="eyebrow">خطوات مترابطة</div><h2>من اكتشاف الخدمة إلى متابعة الطلب</h2><p>رحلة واضحة تجمع تفاصيل الطلب ومراجعته في مكان واحد.</p><Link href="/book" className="text-link">ابدئي طلبك <Icon name="arrow" size={16} /></Link></div>
        <div className="steps-list"><div className="step-row"><span className="step-number">01</span><div><h3>اختاري الخدمة</h3><p>استكشفي المسارات المتاحة.</p></div><Icon name="chevron" /></div><div className="step-row"><span className="step-number">02</span><div><h3>حددي الفترة</h3><p>راجعي المدة ونتيجة الأهلية.</p></div><Icon name="chevron" /></div><div className="step-row"><span className="step-number">03</span><div><h3>تابعي الطلب</h3><p>اطلعي على الحالة من حسابك.</p></div><Icon name="chevron" /></div></div>
      </section>

      <section className="section-block featured-section">
        <div className="page-container"><SectionHeading eyebrow="العاملات" title="خبرات ومهارات متنوعة" description="تصفحي الملفات، ثم حددي الخدمة والفترة لمعرفة نتيجة الأهلية المرتبطة باختيارك." action={<Link href="/workers" className="text-link">استعرضي العاملات <Icon name="arrow" size={16} /></Link>} />
          <div className="featured-workers">{featuredWorkers.map((worker) => <Link href={`/workers/${worker.id}`} className="featured-worker" key={worker.id}><Portrait worker={worker} size="small" /><span><strong>{worker.name}</strong><small>{worker.nationality} · {worker.experienceYears} سنوات خبرة</small></span><Icon name="arrow" size={16} /></Link>)}</div>
          <div className="inline-note"><Icon name="shield" size={18} /><span>نتيجة الأهلية مرتبطة بالخدمة والفترة المختارتين، ولا تعني تأكيد الحجز.</span></div>
        </div>
      </section>

      <section className="section-block page-container faq-section">
        <SectionHeading eyebrow="أسئلة متكررة" title="تفاصيل تهمك" description="إجابات مختصرة حول الطلب والتوفر والعودة الفعلية." />
        <div className="faq-grid"><details><summary>هل إرسال الطلب يؤكد الخدمة؟</summary><p>لا. يبقى الطلب بانتظار المراجعة ولا يصبح حجزًا مؤكدًا بمجرد إرساله.</p></details><details><summary>هل سيُخصم مبلغ عند إرسال الطلب؟</summary><p>لا. لن يتم خصم مبلغ ولا توجد بوابة دفع متصلة.</p></details><details><summary>متى تصبح العاملة مؤهلة لفترة جديدة؟</summary><p>بعد التحقق من العودة الفعلية ومراجعة الجاهزية والتأكد من عدم وجود تعارض.</p></details></div>
      </section>
    </main>
  );
}

function ServicesPage({ state }: { state: DemoState }) {
  const [category, setCategory] = useState("all");
  const visible = state.services.filter((service) => service.visible && (category === "all" || (category === "rental" ? service.category !== "recruitment" : service.category === category)));
  return (
    <main className="services-page">
      <section className="services-hero page-container">
        <div className="services-hero-media"><Image src="/demo-assets/services-hero.jpg" alt="جلسة منزلية هادئة بتفاصيل دافئة" fill priority sizes="(max-width: 800px) 100vw, 88vw" className="services-hero-image" /><div className="services-hero-shade" /></div>
        <div className="services-hero-copy"><span className="eyebrow">مساحة أوسع لحياتك</span><h1>خدمات منزلية<br />تبدأ من احتياجك</h1><p>اختاري من خدمات الاستقدام والتأجير، ثم اكتشفي التفاصيل التي تناسب أسرتك.</p><Link href="/book" className="button button-primary">ابدئي طلبك <Icon name="arrow" /></Link></div>
        <span className="services-hero-caption">خدمات منزلية بخيارات واضحة</span>
      </section>
      <div className="services-lower page-container">
        <nav className="service-category-tabs" aria-label="تصنيف الخدمات">{[{ id: "all", label: "جميع الخدمات" }, { id: "recruitment", label: "الاستقدام" }, { id: "rental", label: "التأجير" }].map((item) => <button type="button" key={item.id} className={category === item.id ? "service-category-active" : ""} onClick={() => setCategory(item.id)}>{item.label}</button>)}</nav>
        <div className="service-list-heading"><div><span className="eyebrow">اختاري المسار المناسب</span><h2>{category === "recruitment" ? "خدمات الاستقدام" : category === "rental" ? "خيارات التأجير" : "خدماتنا المنزلية"}</h2></div><span>{visible.length} خدمات</span></div>
        <div className="service-grid service-grid-large">{visible.map((service) => <PublicServiceCard service={service} key={service.id} />)}</div>
      </div>
    </main>
  );
}

function WorkersPage({ state }: { state: DemoState }) {
  const initial = defaultPeriod();
  const [search, setSearch] = useState("");
  const [serviceId, setServiceId] = useState("monthly");
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [onlyEligible, setOnlyEligible] = useState(true);
  const workers = useMemo(() => state.workers.filter((worker) => {
    const searchMatch = `${worker.name} ${worker.nationality} ${worker.skills.join(" ")} ${worker.reference}`.toLowerCase().includes(search.toLowerCase());
    const result = checkWorkerEligibility(worker, serviceId, start, end);
    return searchMatch && (!onlyEligible || result.eligible);
  }), [state.workers, search, serviceId, start, end, onlyEligible]);

  return (
    <main className="page-container page-content workers-page">
      <div className="workers-page-head"><div><span className="eyebrow">اختاري من ملفات العاملات</span><h1>عاملة تناسب إيقاع منزلك</h1><p>قارني الخبرات والمهارات، ثم حددي الخدمة والفترة لمعرفة نتيجة الأهلية الخاصة باختيارك.</p></div><Link href="/services" className="text-link">استكشاف الخدمات <Icon name="arrow" size={16} /></Link></div>
      <section className="filter-panel worker-filter-panel" aria-label="بحث وتصفية العاملات"><label className="field search-field"><span>بحث</span><div><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="الاسم أو المهارة" /></div></label><label className="field"><span>الخدمة المطلوبة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>{state.services.filter((service) => service.visible && service.category !== "recruitment").map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label><label className="field"><span>من تاريخ</span><input type="date" value={start} min={DEMO_DATE} onChange={(event) => setStart(event.target.value)} /></label><label className="field"><span>إلى تاريخ</span><input type="date" value={end} min={start || DEMO_DATE} onChange={(event) => setEnd(event.target.value)} /></label><label className="checkbox-field worker-filter-check"><input type="checkbox" checked={onlyEligible} onChange={(event) => setOnlyEligible(event.target.checked)} /><span>إظهار المؤهلات لهذه الفترة</span></label></section>
      <div className="catalog-summary"><span><strong>{workers.length}</strong> من {state.workers.length} ملفات العاملات</span><span>نتيجة مرتبطة بـ {serviceById(state.services, serviceId)?.name} · {formatDemoDate(start)} – {formatDemoDate(end)}</span></div>
      {workers.length ? <div className="worker-grid">{workers.map((worker) => <WorkerCard key={worker.id} worker={worker} state={state} periodStart={start} periodEnd={end} serviceId={serviceId} />)}</div> : <EmptyState title="ما لقينا ملفات مطابقة" description="جرّب إزالة بعض عوامل التصفية أو توسيع الفترة." action={<button type="button" className="button button-outline" onClick={() => { setSearch(""); setOnlyEligible(false); }}>مسح عوامل التصفية</button>} />}
    </main>
  );
}

function WorkerProfilePage({ path, state }: { path: string; state: DemoState }) {
  const workerId = path.split("/").filter(Boolean).at(-1);
  const worker = state.workers.find((item) => item.id === workerId);
  const initial = defaultPeriod();
  const [serviceId, setServiceId] = useState(worker?.serviceIds.find((id) => id === "monthly") ?? worker?.serviceIds[0] ?? "monthly");
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const result = worker ? checkWorkerEligibility(worker, serviceId, start, end) : undefined;
  if (!worker) return <main className="page-container page-content"><EmptyState title="الملف غير موجود" description="لم نعثر على الملف المطلوب." action={<Link href="/workers" className="button button-primary">العودة للعاملات</Link>} /></main>;
  return (
    <main className="page-container page-content worker-profile-page">
      <div className="breadcrumbs"><Link href="/workers">العاملات</Link><Icon name="chevron" size={14} /><span>{worker.name}</span></div>
      <div className="profile-layout"><div className="profile-portrait-wrap"><Portrait worker={worker} size="large" /></div><section className="profile-copy"><div className="eyebrow">{worker.reference}</div><h1>{worker.name}</h1><p className="profile-lead">{worker.bio}</p><div className="profile-highlights"><div><span>الجنسية</span><strong>{worker.nationality}</strong></div><div><span>الخبرة</span><strong>{worker.experienceYears} سنوات</strong></div><div><span>اللغات</span><strong>{worker.languages.join("، ")}</strong></div></div><div className="profile-skills"><span className="field-static-label">المهارات</span><div className="tag-row">{worker.skills.map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}</div></div><section id="eligibility" className="profile-availability"><div><span className="eyebrow">نتيجة الفترة المختارة</span><p>تُراجع الأهلية بحسب الخدمة والمدة والجاهزية والتعارضات.</p></div><div className="form-grid-three"><label className="field"><span>الخدمة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>{state.services.filter((service) => service.visible && worker.serviceIds.includes(service.id) && service.category !== "recruitment").map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label><label className="field"><span>من تاريخ</span><input type="date" min={DEMO_DATE} value={start} onChange={(event) => setStart(event.target.value)} /></label><label className="field"><span>إلى تاريخ</span><input type="date" min={start || DEMO_DATE} value={end} onChange={(event) => setEnd(event.target.value)} /></label></div>{result ? <WorkerEligibility result={result} /> : null}<Link aria-disabled={!result?.eligible} className={`button button-primary ${!result?.eligible ? "button-unavailable" : ""}`} href={result?.eligible ? `/book/${serviceId}/${worker.id}` : "#eligibility"} onClick={(event) => { if (!result?.eligible) { event.preventDefault(); document.getElementById("eligibility")?.scrollIntoView({ behavior: "smooth", block: "center" }); } }}>متابعة الطلب <Icon name="arrow" /></Link></section><Link href="/workers" className="text-link">العودة إلى العاملات <Icon name="arrow" size={15} /></Link></section></div>
    </main>
  );
}

function BookingPage({ state, path, onSubmitRequest }: Pick<PublicPageProps, "state" | "path" | "onSubmitRequest">) {
  const router = useRouter();
  const routeParts = path.split("/").filter(Boolean);
  const requestedService = routeParts[1] && state.services.some((service) => service.id === routeParts[1]) ? routeParts[1] : "monthly";
  const [serviceId, setServiceId] = useState(requestedService);
  const [workerId, setWorkerId] = useState(routeParts[2] ?? "");
  const initial = defaultPeriod();
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [recruitmentNote, setRecruitmentNote] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mada");
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const service = state.services.find((item) => item.id === serviceId);
  const selectedWorker = state.workers.find((worker) => worker.id === workerId);
  const eligibility = selectedWorker ? checkWorkerEligibility(selectedWorker, serviceId, start, end) : undefined;
  const isRecruitment = service?.category === "recruitment";
  const price = service?.illustrativePrice ?? 0;
  const options: { id: PaymentMethod; label: string; detail: string }[] = [
    { id: "mada", label: "مدى", detail: "بطاقة مدى" },
    { id: "visa", label: "بطاقة بنكية", detail: "Visa" },
    { id: "apple_pay", label: "Apple Pay", detail: "محفظة رقمية" },
  ];

  const goToPeriod = () => {
    setError("");
    if (!isRecruitment && !selectedWorker) {
      setError("اختاري عاملة لمتابعة طلب التأجير.");
      return;
    }
    if (!isRecruitment && eligibility && !eligibility.eligible) {
      setError(eligibility.reason);
      return;
    }
    setStep(2);
  };

  const goToCustomer = () => {
    setError("");
    if (isRecruitment) {
      if (!recruitmentNote.trim()) {
        setError("اكتبي نبذة قصيرة عن احتياجك.");
        return;
      }
    } else if (!start || !end || start < DEMO_DATE || start > end) {
      setError("اختاري فترة صحيحة تبدأ من اليوم أو بعده.");
      return;
    }
    if (selectedWorker) {
      const currentEligibility = checkWorkerEligibility(selectedWorker, serviceId, start, end);
      if (!currentEligibility.eligible) {
        setError(currentEligibility.reason);
        return;
      }
    }
    setStep(3);
  };

  const goToReview = () => {
    setError("");
    if (!customerName.trim() || !customerContact.trim()) {
      setError("أكملي الاسم ورقم التواصل للمتابعة.");
      return;
    }
    setStep(4);
  };

  const submit = () => {
    setError("");
    if (!customerName.trim() || !customerContact.trim()) {
      setError("أكملي الاسم ورقم التواصل قبل إرسال الطلب.");
      setStep(3);
      return;
    }
    if (!isRecruitment && (!start || !end || start < DEMO_DATE || start > end)) {
      setError("الفترة المختارة غير صحيحة. راجعي تاريخ البداية والنهاية.");
      setStep(2);
      return;
    }
    if (selectedWorker && !checkWorkerEligibility(selectedWorker, serviceId, start, end).eligible) {
      setError(checkWorkerEligibility(selectedWorker, serviceId, start, end).reason);
      setStep(1);
      return;
    }
    const id = onSubmitRequest({
      serviceId,
      workerId: selectedWorker?.id,
      periodStart: isRecruitment ? "" : start,
      periodEnd: isRecruitment ? "" : end,
      customerName,
      customerContact,
      paymentMethod: isRecruitment ? undefined : paymentMethod,
      note: isRecruitment ? recruitmentNote.trim() : "تُراجع تفاصيل الخدمة والفترة قبل أي تأكيد.",
    });
    if (id) router.push("/account/orders/" + id);
  };

  const stepNames = ["الخدمة والعاملة", "الفترة", "بيانات التواصل", "المراجعة والدفع"];
  return (
    <main className="page-container page-content booking-content">
      <div className="booking-heading"><div><div className="eyebrow">ابدئي من هنا</div><h1>طلب الخدمة</h1><p>اختاري الخدمة، راجعي تفاصيلها، ثم أرسلي طلبك.</p></div><span className="step-counter">{String(step).padStart(2, "0")} / 04</span></div>
      <nav className="booking-steps" aria-label="خطوات الطلب">{stepNames.map((name, index) => <span key={name} className={step === index + 1 ? "step-active" : step > index + 1 ? "step-complete" : ""}><i>{step > index + 1 ? "✓" : String(index + 1).padStart(2, "0")}</i>{name}</span>)}</nav>
      <div className="booking-layout"><section className="booking-form-card">
        {step === 1 ? <><div className="eyebrow">01 · اختيار الخدمة</div><h2>ما الخدمة التي تناسبك؟</h2><label className="field"><span>نوع الخدمة</span><select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setWorkerId(""); setError(""); }}>{state.services.filter((item) => item.visible).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>{isRecruitment ? <p className="form-intro">خدمات الاستقدام تسير كطلب مستقل عن جدولة التأجير.</p> : <><label className="field"><span>اختاري العاملة</span><select value={workerId} onChange={(event) => { setWorkerId(event.target.value); setError(""); }}><option value="">اختيار عاملة</option>{state.workers.filter((worker) => worker.serviceIds.includes(serviceId)).map((worker) => { const result = checkWorkerEligibility(worker, serviceId, start, end); return <option key={worker.id} value={worker.id}>{worker.name} · {result.eligible ? "مؤهلة للفترة" : "تحتاج مراجعة"}</option>; })}</select></label>{eligibility ? <WorkerEligibility result={eligibility} /> : <p className="field-hint">تتحدد الأهلية بعد فحص الخدمة والفترة والجاهزية والتعارضات.</p>}</>}<button type="button" className="button button-primary button-wide" onClick={goToPeriod}>متابعة <Icon name="arrow" /></button></> : null}
        {step === 2 ? <><div className="eyebrow">02 · الفترة المطلوبة</div><h2>{isRecruitment ? "صفي احتياج الاستقدام" : "حددي فترة الخدمة"}</h2>{isRecruitment ? <><p className="form-intro">تراجع الشركة الطلب وتحدد الإجراءات والتكلفة بعد استلام التفاصيل.</p><label className="field"><span>نبذة عن احتياجك</span><textarea rows={5} maxLength={280} value={recruitmentNote} onChange={(event) => setRecruitmentNote(event.target.value)} placeholder="اكتبي وصفًا مختصرًا" /></label></> : <><p className="form-intro">نتيجة الأهلية مرتبطة بهذه الخدمة والتواريخ، وقد تتغير بعد المراجعة.</p><div className="form-grid-two"><label className="field"><span>من تاريخ</span><input type="date" value={start} min={DEMO_DATE} onChange={(event) => setStart(event.target.value)} required /></label><label className="field"><span>إلى تاريخ</span><input type="date" value={end} min={start || DEMO_DATE} onChange={(event) => setEnd(event.target.value)} required /></label></div>{selectedWorker ? <WorkerEligibility result={checkWorkerEligibility(selectedWorker, serviceId, start, end)} /> : null}</>}<div className="button-row"><button type="button" className="button button-outline" onClick={() => { setError(""); setStep(1); }}>رجوع</button><button type="button" className="button button-primary" onClick={goToCustomer}>متابعة <Icon name="arrow" /></button></div></> : null}
        {step === 3 ? <><div className="eyebrow">03 · بيانات التواصل</div><h2>كيف يمكننا التواصل معك؟</h2><p className="form-intro">تبقى هذه البيانات في هذا المتصفح ولا تُرسل إلى جهة خارجية.</p><div className="form-grid-two"><label className="field"><span>الاسم الكامل</span><input value={customerName} maxLength={80} onChange={(event) => setCustomerName(event.target.value)} autoComplete="name" placeholder="الاسم" /></label><label className="field"><span>رقم التواصل</span><input type="tel" value={customerContact} maxLength={30} onChange={(event) => setCustomerContact(event.target.value)} autoComplete="tel" dir="ltr" placeholder="05X XXX XXXX" /></label></div><div className="button-row"><button type="button" className="button button-outline" onClick={() => { setError(""); setStep(2); }}>رجوع</button><button type="button" className="button button-primary" onClick={goToReview}>مراجعة الطلب <Icon name="arrow" /></button></div></> : null}
        {step === 4 ? <><div className="eyebrow">04 · مراجعة الطلب</div><h2>راجعي تفاصيلك قبل الإرسال</h2><div className="review-list"><div><span>الخدمة</span><strong>{service?.name}</strong></div>{selectedWorker ? <div><span>العاملة</span><strong>{selectedWorker.name} · {selectedWorker.nationality}</strong></div> : null}{!isRecruitment ? <div><span>الفترة المطلوبة</span><strong>{formatDemoDate(start)} – {formatDemoDate(end)}</strong></div> : <div><span>احتياجك</span><strong>{recruitmentNote}</strong></div>}<div><span>الاسم</span><strong>{customerName}</strong></div><div><span>رقم التواصل</span><strong dir="ltr">{customerContact}</strong></div>{!isRecruitment ? <div><span>التكلفة التقديرية</span><strong>{price ? price.toLocaleString("en-US") + " ر.س" : "تحدد بعد مراجعة الطلب"}</strong></div> : null}</div>{isRecruitment ? <Notice>تُحدد التكلفة وطريقة السداد بعد مراجعة طلب الاستقدام.</Notice> : <><fieldset className="payment-choice"><legend>طريقة الدفع</legend><div className="payment-method-grid">{options.map((option) => <label className={paymentMethod === option.id ? "payment-method payment-method-selected" : "payment-method"} key={option.id}><input type="radio" name="payment-method" value={option.id} checked={paymentMethod === option.id} onChange={() => setPaymentMethod(option.id)} /><span className="payment-method-check">{paymentMethod === option.id ? "✓" : ""}</span><strong>{option.label}</strong><small>{option.detail}</small></label>)}</div></fieldset><Notice tone="warning">لن يتم خصم أي مبلغ. بوابة الدفع غير متصلة.</Notice></>}<p className="local-data-note">إرسال الطلب يحفظه في هذا المتصفح فقط؛ لا ينشئ حجزًا مؤكدًا أو عقدًا أو دفعة.</p>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button type="button" className="button button-outline" onClick={() => { setError(""); setStep(3); }}>تعديل البيانات</button><button type="button" className="button button-primary" onClick={submit}>إرسال الطلب للمراجعة <Icon name="arrow" /></button></div></> : null}
        {error && step !== 4 ? <p className="form-error" role="alert">{error}</p> : null}
      </section><aside className="booking-aside"><div className="aside-mark"><Icon name="calendar" size={23} /></div><h3>ملخص الطلب</h3><div className="aside-summary"><span>الخدمة</span><strong>{service?.name ?? "اختاري الخدمة"}</strong></div>{selectedWorker ? <div className="aside-summary"><span>العاملة</span><strong>{selectedWorker.name}</strong></div> : null}{!isRecruitment ? <div className="aside-summary"><span>الفترة</span><strong>{formatDemoDate(start)} — {formatDemoDate(end)}</strong></div> : null}<div className="aside-divider" /><div className="aside-summary"><span>حالة الطلب</span><strong>بانتظار المراجعة</strong></div><div className="aside-summary"><span>التكلفة</span><strong>{price ? price.toLocaleString("en-US") + " ر.س" : "بعد المراجعة"}</strong></div><div className="aside-summary"><span>الدفع</span><strong>لا يتم تحصيل أي مبلغ</strong></div></aside></div>
    </main>
  );
}
function LoginPage({ onRoleChange }: Pick<PublicPageProps, "onRoleChange">) {
  const router = useRouter();
  const continueAs = (role: DemoRole) => {
    onRoleChange(role);
    router.push(role === "customer" ? "/account" : role === "operations" ? "/demo/operations" : "/demo/owner");
  };
  return <main className="page-container page-content login-content"><div className="login-card"><div className="login-symbol"><span>AN</span></div><div className="eyebrow">مرحبًا بك</div><h1>اختاري مساحة العمل</h1><p>انتقلي إلى حساب العميل أو أدوات إدارة الشركة.</p><div className="login-options"><button type="button" onClick={() => continueAs("customer")}><span className="option-icon"><Icon name="home" /></span><span><strong>حساب العميل</strong><small>الطلبات والمتابعة والدعم</small></span><Icon name="arrow" /></button><button type="button" onClick={() => continueAs("operations")}><span className="option-icon"><Icon name="grid" /></span><span><strong>فريق العمليات</strong><small>الطلبات والجدولة والعودة</small></span><Icon name="arrow" /></button><button type="button" onClick={() => continueAs("owner")}><span className="option-icon"><Icon name="sparkle" /></span><span><strong>إدارة الشركة</strong><small>المؤشرات والخدمات والمحتوى</small></span><Icon name="arrow" /></button></div><Notice>هذه الجلسة محلية؛ لا يتم التحقق من حساب أو صلاحيات.</Notice><Link href="/" className="text-link">العودة إلى الموقع</Link></div></main>;
}

function AccountPage({ state, onRequestReturn }: Pick<PublicPageProps, "state" | "onRequestReturn">) {
  const customerOrders = state.orders.filter((order) => order.createdByCurrentCustomer || order.id === "AN-2504" || order.id === "AN-2497");
  const openOrders = customerOrders.filter((order) => order.status === "submitted" || order.status === "under_review").length;
  const activeOrders = customerOrders.filter((order) => order.assignmentStatus === "active").length;
  return (
    <main className="page-container page-content customer-account">
      <div className="account-welcome"><div><span className="eyebrow">مساحة العميل</span><h1>مرحبًا بعودتك</h1><p>كل طلباتك وتفاصيل خدمتك في مكان واحد.</p></div><Link href="/book" className="button button-primary">طلب خدمة جديدة <Icon name="arrow" /></Link></div>
      <div className="account-summary"><article><span>إجمالي الطلبات</span><strong>{customerOrders.length}</strong><small>طلباتك المسجلة</small></article><article><span>بانتظار المراجعة</span><strong>{openOrders}</strong><small>تحديثاتك الأخيرة</small></article><article><span>خدمات جارية</span><strong>{activeOrders}</strong><small>تابعي تفاصيل الخدمة</small></article></div>
      <div className="customer-dashboard-grid">
        <section className="panel-card customer-orders-panel"><div className="panel-heading"><div><div className="eyebrow">سجل الطلبات</div><h2>طلباتك</h2></div><Link href="/services" className="text-link">اكتشفي الخدمات <Icon name="arrow" size={16} /></Link></div>
          {customerOrders.length ? <div className="customer-order-list">{customerOrders.map((order) => { const service = serviceById(state.services, order.serviceId); const worker = state.workers.find((item) => item.id === order.requestedWorkerId); const task = state.returnTasks.find((item) => item.orderId === order.id); return <article className="customer-order-card" key={order.id}><div className="customer-order-top"><span className="order-id-mark"><Icon name="file" /></span><div className="customer-order-name"><span>{order.id}</span><strong>{service?.name ?? "طلب خدمة"}</strong></div><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : "neutral"}>{requestLabel(order.status)}</Badge></div><div className="customer-order-meta"><span>{formatDemoDate(order.periodStart)}{order.periodEnd ? " — " + formatDemoDate(order.periodEnd) : ""}</span><span>{worker ? worker.name : "لم يتم اختيار عاملة"}</span></div><div className="customer-order-bottom">{order.assignmentStatus === "active" ? <button type="button" className="text-button" disabled={task?.status === "pending"} onClick={() => onRequestReturn(order.id)}>{task?.status === "pending" ? "طلب العودة لدى الفريق" : "طلب مراجعة العودة"}</button> : <span className="customer-order-payment">الدفع: لم يتم التحصيل</span>}<Link href={"/account/orders/" + order.id} className="text-link">تفاصيل الطلب <Icon name="arrow" size={15} /></Link></div></article>; })}</div> : <EmptyState title="لا توجد طلبات بعد" description="ابدئي باختيار الخدمة التي تناسب احتياجك." action={<Link href="/services" className="button button-primary">استكشاف الخدمات</Link>} />}
          <Notice tone="warning">طلب العودة لا يثبت الاستلام الفعلي ولا يغيّر حالة العاملة.</Notice>
        </section>
        <aside className="customer-account-aside"><article className="account-aside-feature"><span className="aside-mark"><Icon name="sparkle" /></span><span className="eyebrow">خطوتك التالية</span><h2>خدمة جديدة؟</h2><p>اختاري الخدمة والفترة، ثم تابعي حالة الطلب من حسابك.</p><Link href="/services" className="button button-light">استكشاف الخدمات <Icon name="arrow" /></Link></article><article className="account-aside-card"><Icon name="message" /><div><strong>تحتاجين مساعدة؟</strong><p>اكتبي رسالتك لفريق العناية.</p><Link href="/account/support" className="text-link">مركز المساعدة <Icon name="arrow" size={14} /></Link></div></article><div className="account-local-note"><Icon name="shield" size={17} /> معلومات هذه الجلسة محفوظة على هذا الجهاز.</div></aside>
      </div>
    </main>
  );
}
function CustomerOrderPage({ path, state, onRequestReturn }: Pick<PublicPageProps, "path" | "state" | "onRequestReturn">) {
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return <main className="page-container page-content"><EmptyState title="الطلب غير موجود" description="لم نعثر على الطلب المطلوب." action={<Link href="/account" className="button button-primary">العودة إلى حسابي</Link>} /></main>;
  const service = serviceById(state.services, order.serviceId);
  const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
  const task = state.returnTasks.find((item) => item.orderId === order.id);
  const riskyFutureReservation = Boolean(worker && order.assignmentStatus === "planned" && worker.reservations.some((reservation) => reservation.status === "confirmed" && reservation.risk && order.periodStart <= reservation.end && reservation.start <= order.periodEnd));
  const paymentMethod = order.paymentMethod === "mada" ? "مدى" : order.paymentMethod === "visa" ? "بطاقة بنكية" : order.paymentMethod === "apple_pay" ? "Apple Pay" : "لم يتم اختيار وسيلة";
  const contractLabel = order.contractStatus === "none" ? "لا يوجد عقد" : "سجل بانتظار الإجراء";
  const paymentLabel = order.paymentStatus === "not_started" ? "لم يتم التحصيل" : "لا توجد عملية مالية متصلة";
  return (
    <main className="page-container page-content order-details-page">
      <div className="breadcrumbs"><Link href="/account">حسابي</Link><Icon name="chevron" size={14} /><span>{order.id}</span></div>
      <header className="order-detail-heading"><div><span className="eyebrow">{order.id}</span><h1>{service?.name ?? "طلب خدمة"}</h1><p>{order.periodStart ? formatDemoDate(order.periodStart) + (order.periodEnd ? " — " + formatDemoDate(order.periodEnd) : "") : "بانتظار تحديد التفاصيل"}</p></div><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : "neutral"}>{requestLabel(order.status)}</Badge></header>
      {riskyFutureReservation ? <Notice tone="warning"><strong>التزام مستقبلي محفوظ ومعرّض للخطر.</strong> لا يُلغى الحجز السابق؛ {worker?.physicalStatus === "with_customer" ? "يبقى التسليم متوقفًا حتى التحقق من العودة الفعلية ومراجعة الجاهزية." : "تم توثيق العودة؛ وتبقى الجاهزية التشغيلية قيد المراجعة قبل استئناف التسليم."}</Notice> : null}
      <section className="order-truth-grid">
        <article className="truth-card"><span className="truth-icon"><Icon name="file" /></span><small>الطلب</small><strong>{requestLabel(order.status)}</strong><span>أُنشئ: {order.createdLabel}</span></article>
        <article className="truth-card"><span className="truth-icon"><Icon name="file" /></span><small>العقد</small><strong>{contractLabel}</strong><span>مستقل عن الطلب والدفع</span></article>
        <article className="truth-card"><span className="truth-icon"><Icon name="wallet" /></span><small>الدفع</small><strong>{paymentLabel}</strong><span>{order.paymentMethod ? "الوسيلة المختارة: " + paymentMethod : "لا توجد بوابة دفع متصلة"}</span></article>
        <article className="truth-card"><span className="truth-icon"><Icon name="users" /></span><small>تخصيص العاملة</small><strong>{order.assignmentStatus === "active" ? "تخصيص قائم" : order.assignmentStatus === "planned" ? "مخطط" : order.assignmentStatus === "ended" ? "منتهٍ" : "لا يوجد تخصيص"}</strong><span>{worker ? worker.name : "لم يتم اختيار عاملة"}</span></article>
        <article className="truth-card"><span className="truth-icon"><Icon name="calendar" /></span><small>التسليم</small><strong>{order.deliveryStatus === "handed_over" ? "تم التسليم" : order.deliveryStatus === "scheduled" ? "موعد مجدول" : "غير مجدول"}</strong><span>التسليم مستقل عن فترة الخدمة</span></article>
        <article className="truth-card"><span className="truth-icon"><Icon name="shield" /></span><small>العودة الفعلية</small><strong>{order.actualReturnStatus === "returned_verified" ? "تم التحقق من الاستلام" : order.actualReturnStatus === "with_customer" ? "الحيازة ما زالت قائمة" : "لا ينطبق"}</strong><span>الجاهزية: {order.readinessStatus === "ready" ? "مكتملة" : order.readinessStatus === "pending_review" ? "قيد المراجعة" : "غير مكتملة"}</span></article>
      </section>
      <div className="order-customer-layout"><section className="panel-card order-detail-panel"><div className="panel-heading"><div><span className="eyebrow">تقدم الطلب</span><h2>خطوات المتابعة</h2></div><strong className="order-total-label">{order.totalLabel}</strong></div><div className="timeline"><div className="timeline-step timeline-done"><span><Icon name="check" /></span><div><strong>استلام الطلب</strong><small>{order.createdLabel}</small></div></div><div className={"timeline-step " + (order.status === "under_review" ? "timeline-current" : "")}><span>02</span><div><strong>مراجعة الشركة</strong><small>بانتظار قرار الفريق</small></div></div><div className="timeline-step"><span>03</span><div><strong>العقد والدفع</strong><small>كل منهما يتطلب إجراءً مستقلاً</small></div></div><div className="timeline-step"><span>04</span><div><strong>التسليم الفعلي</strong><small>لا يثبت بمجرد تحديد موعد</small></div></div></div>{order.assignmentStatus === "active" ? <div className="return-request-box"><div><span className="eyebrow">طلب العودة</span><h3>هل تريدين إبلاغ الفريق بانتهاء الخدمة؟</h3><p>الطلب ينشئ مهمة مراجعة فقط ولا يثبت الاستلام أو يحرر التخصيص.</p></div><button type="button" className="button button-outline" disabled={task?.status === "pending"} onClick={() => onRequestReturn(order.id)}>{task?.status === "pending" ? "لدى الفريق للمراجعة" : task?.status === "rejected" ? "إعادة إرسال الطلب" : "طلب مراجعة العودة"}</button></div> : null}<Notice tone={order.actualReturnStatus === "with_customer" ? "warning" : "info"}>{order.actualReturnStatus === "with_customer" ? "الحيازة قائمة حتى التحقق من الاستلام الفعلي. انتهاء المدة لا يغيّر حالة العاملة." : "يظل التخصيص والعودة والجاهزية حالات منفصلة."}</Notice><div className="order-detail-actions"><Link href="/account" className="text-link">العودة إلى طلباتي <Icon name="arrow" size={15} /></Link><span>لن يتم خصم مبلغ من هذا الطلب.</span></div></section><aside className="order-customer-summary"><div className="order-summary-worker">{worker ? <><Portrait worker={worker} size="small" /><span><small>العاملة المختارة</small><strong>{worker.name}</strong></span></> : <><span className="aside-mark"><Icon name="users" /></span><span><small>العاملة</small><strong>لم يتم اختيار عاملة</strong></span></>}</div><div className="order-summary-line"><span>الخدمة</span><strong>{service?.name ?? "طلب خدمة"}</strong></div><div className="order-summary-line"><span>القيمة التقديرية</span><strong>{order.totalLabel}</strong></div><div className="order-summary-line"><span>حالة الدفع</span><strong>{paymentLabel}</strong></div><div className="order-local-note"><Icon name="shield" size={17} /> لا يُرسل الطلب خارج هذا المتصفح.</div></aside></div>
    </main>
  );
}
function ContractPage({ path, state }: Pick<PublicPageProps, "path" | "state">) {
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  const service = order ? serviceById(state.services, order.serviceId) : undefined;
  return <main className="page-container page-content contract-status-page"><div className="breadcrumbs"><Link href="/account">حسابي</Link><Icon name="chevron" size={14} /><span>المستندات</span></div><PageIntro eyebrow={order ? order.id : "المستندات"} title="حالة العقد" description={service ? service.name + " · " + order?.customerName : "تفاصيل المستند المرتبط بطلبك."} side={<Link href={order ? "/account/orders/" + order.id : "/account"} className="button button-outline">العودة إلى الطلب</Link>} /><section className="contract-status-card"><span className="contract-status-icon"><Icon name="file" size={25} /></span><div><span className="eyebrow">مستند الطلب</span><h2>{order?.contractStatus && order.contractStatus !== "none" ? "قيد الإجراء" : "لم يصدر عقد لهذا الطلب"}</h2><p>لا يوجد مستند للتوقيع أو التحميل في هذه المرحلة. أي عقد يتطلب مراجعة واعتمادًا منفصلين.</p></div></section><Notice>إرسال الطلب لا ينشئ عقدًا أو يوافق على شروط غير معتمدة.</Notice></main>;
}
function SupportPage({ state, onSendMessage, onToast }: Pick<PublicPageProps, "state" | "onSendMessage" | "onToast">) {
  const [message, setMessage] = useState("");
  const send = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!message.trim()) return;
    onSendMessage(message);
    setMessage("");
    onToast("حُفظت الرسالة على هذا الجهاز.");
  };
  return <main className="page-container page-content support-content"><PageIntro eyebrow="مركز المساعدة" title="نحن هنا لمساعدتك" description="أرسل رسالة قصيرة لمراجعتها ضمن هذه الجلسة." /><div className="support-layout"><section className="support-chat"><div className="chat-heading"><span className="chat-avatar">AN</span><div><strong>فريق العناية</strong><small>تُحفظ الرسائل على هذا الجهاز فقط</small></div></div><div className="chat-messages" aria-live="polite">{state.chatMessages.map((item, index) => <div key={`${index}-${item}`} className={`chat-message ${index === 0 ? "chat-message-staff" : "chat-message-customer"}`}><p>{item}</p><small>{index === 0 ? "فريق العناية" : "أنت"}</small></div>)}</div><form className="chat-form" onSubmit={send}><label htmlFor="support-message" className="sr-only">رسالتك</label><input id="support-message" value={message} maxLength={280} onChange={(event) => setMessage(event.target.value)} placeholder="اكتب رسالتك" /><button type="submit" className="button button-primary" disabled={!message.trim()}>إرسال <Icon name="arrow" /></button></form></section><aside className="support-aside"><Icon name="message" size={22} /><h3>رسالة خاصة بهذه الجلسة</h3><p>لن تُرسل الرسالة إلى موظف أو خدمة خارجية.</p><Link href="/account" className="text-link">العودة إلى الحساب</Link></aside></div></main>;
}

export function PublicRoute(props: PublicPageProps) {
  const path = props.path;
  if (path === "/" || path === "") return <HomePage state={props.state} />;
  if (path === "/services") return <ServicesPage state={props.state} />;
  if (path === "/workers") return <WorkersPage state={props.state} />;
  if (path.startsWith("/workers/")) return <WorkerProfilePage path={path} state={props.state} />;
  if (path === "/book" || path.startsWith("/book/")) return <BookingPage path={path} state={props.state} onSubmitRequest={props.onSubmitRequest} />;
  if (path === "/login") return <LoginPage onRoleChange={props.onRoleChange} />;
  if (path === "/account") return <AccountPage state={props.state} onRequestReturn={props.onRequestReturn} />;
  if (path.startsWith("/account/orders/")) return <CustomerOrderPage path={path} state={props.state} onRequestReturn={props.onRequestReturn} />;
  if (path.startsWith("/account/contracts/")) return <ContractPage path={path} state={props.state} />;
  if (path === "/account/support") return <SupportPage state={props.state} onSendMessage={props.onSendMessage} onToast={props.onToast} />;
  return <main className="page-container page-content"><EmptyState title="الصفحة غير موجودة" description="لم نعثر على الصفحة المطلوبة." action={<Link href="/" className="button button-primary">العودة للرئيسية</Link>} /></main>;
}
