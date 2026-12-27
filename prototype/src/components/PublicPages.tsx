"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getDemoDate } from "@/fixtures/demo-data";
import {
  checkWorkerEligibility,
  calculateServicePeriod,
  defaultPeriod,
  formatDemoDate,
  safeDemoPromotionHref,
  safeDemoPromotionImage,
  validateBookingAppointments,
} from "@/lib/demo-state";
import type { DemoMessageInput, DemoRole, DemoState, DemoWorker, PaymentMethod, RecruitmentProgressUpdate, RequestStatus, ServiceOffering } from "@/types/demo";
import { Badge, EmptyState, Icon, Notice, PageIntro, Portrait, SectionHeading, WorkerEligibility } from "@/components/ui";
import { DemoOrderPreview } from "@/components/DemoOrderPreview";

export interface PublicPageProps {
  path: string;
  state: DemoState;
  onRoleChange: (role: DemoRole) => void;
  onCreateAccount: (input: { name: string; contact: string; email?: string }) => void;
  onUpdateCustomer: (customerId: string, changes: { name?: string; contact?: string; email?: string }) => void;
  onSubmitRequest: (input: { serviceId: string; workerId?: string; countryPreference?: string; periodStart: string; periodEnd: string; note: string; customerName: string; customerContact: string; paymentMethod?: PaymentMethod; durationAmount?: number; serviceStartTime?: string; serviceAddress?: string; handoverDate?: string; handoverTime?: string; returnAppointmentDate?: string; returnAppointmentTime?: string }) => string | null;
  onRequestReturn: (orderId: string) => void;
  onRequestCancellation: (orderId: string) => void;
  onRequestExtension: (orderId: string, endDate: string) => void;
  onPreviewPayment: (orderId: string) => void;
  onSendMessage: (input: DemoMessageInput) => void;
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

function recruitmentUpdateTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "وقت غير متاح"
    : new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function RecruitmentUpdates({ updates, emptyText }: { updates: RecruitmentProgressUpdate[]; emptyText: string }) {
  if (!updates.length) return <p className="recruitment-updates-empty">{emptyText}</p>;
  return <ol className="recruitment-update-timeline">{updates.map((update) => <li key={update.id}><span className="recruitment-update-marker"><Icon name="check" size={15} /></span><div><div className="recruitment-update-heading"><strong>{update.title}</strong><time dateTime={update.createdAt}>{recruitmentUpdateTimestamp(update.createdAt)}</time></div><p>{update.message}</p></div></li>)}</ol>;
}

function PublicServiceCard({ service }: { service: ServiceOffering }) {
  const target = service.category === "recruitment" ? `/book/${service.id}` : `/workers?service=${encodeURIComponent(service.id)}`;
  return (
    <article className={`service-card service-card-editorial service-card-${service.id}`}>
      <Link href={target} className={`service-card-media service-scene-${service.id}`} aria-label={`اكتشفي ${service.name}`} />
      <div className="service-card-content">
        <div className="service-card-top"><span className="service-index">{service.duration}</span><Icon name="arrow" size={18} /></div>
        <h3>{service.name}</h3>
        <p>{service.description}</p>
        <div className="service-card-bottom"><span>{service.illustrativePrice ? `يبدأ من ${service.illustrativePrice.toLocaleString("en-US")} ر.س` : "التفاصيل حسب الطلب"}</span><Link href={target} className="text-link">{service.category === "recruitment" ? "ابدئي الطلب" : "اختاري عاملة"} <Icon name="arrow" size={15} /></Link></div>
      </div>
    </article>
  );
}

function WorkerCard({ worker, state, periodStart, periodEnd, serviceId, viewMode }: {
  worker: DemoWorker;
  state: DemoState;
  periodStart: string;
  periodEnd: string;
  serviceId: string;
  viewMode: "grid" | "list";
}) {
  const result = checkWorkerEligibility(worker, serviceId, periodStart, periodEnd);
  const profileHref = `/workers/${worker.id}?service=${encodeURIComponent(serviceId)}`;
  return (
    <article className={`worker-card ${viewMode === "list" ? "worker-card-list" : ""}`}>
      <Link href={profileHref} className="worker-card-image-link" aria-label={`عرض ملف ${worker.name}`}>
        <Portrait worker={worker} />
        <span className={`worker-photo-status ${result.eligible ? "worker-photo-status-good" : ""}`}>{result.eligible ? "ملائمة مبدئيًا" : "تحتاج مراجعة"}</span>
      </Link>
      <div className="worker-card-body">
        <div className="worker-card-heading"><div><h3 dir="auto">{worker.name}</h3></div></div>
        <p className="worker-meta">{worker.nationality} <span>·</span> خبرة {worker.experienceYears} {worker.experienceYears === 1 ? "سنة" : "سنوات"}</p>
        <div className="tag-row">{worker.skills.slice(0, 3).map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}</div>
        <WorkerEligibility result={result} />
        <div className="worker-card-footer"><span>{serviceById(state.services, serviceId)?.name ?? "الخدمة"} · {formatDemoDate(periodStart)} – {formatDemoDate(periodEnd)}<small>التكلفة والتفاصيل تُراجع مع الطلب</small></span><Link className="worker-profile-cta" href={profileHref}>عرض الملف <Icon name="chevron" size={14} /></Link></div>
      </div>
    </article>
  );
}

function campaignImage(promotion: DemoState["promotions"][number] | undefined, fallback: { src: string; alt: string }) {
  return promotion ? { src: safeDemoPromotionImage(promotion.imageUrl), alt: "صورة ترويجية محلية من مكتبة المعاينة" } : fallback;
}

function HomePage({ state }: { state: DemoState }) {
  const [activePromotion, setActivePromotion] = useState(0);
  const today = getDemoDate();
  const promotions = state.promotions.filter((promotion) => promotion.enabled && promotion.start <= today && today <= promotion.end).sort((left, right) => (left.sortOrder ?? 999) - (right.sortOrder ?? 999));
  const [isHoveringCampaign, setIsHoveringCampaign] = useState(false);
  const [isFocusedCampaign, setIsFocusedCampaign] = useState(false);
  const [campaignPaused, setCampaignPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const visibleServices = state.services.filter((service) => service.visible);
  const featuredWorkers = state.workers.filter((worker) => !worker.archived).slice(0, 3);
  const campaignImages = [
    { src: "/demo-assets/services-hero.jpg", alt: "مساحة منزلية هادئة ومهيأة للحياة اليومية" },
    { src: "/demo-assets/campaign-banner-wide.png", alt: "إعلان تصويري عريض لخدمة منزلية في مساحة معيشة سعودية" },
    { src: "/demo-assets/hero-interior.jpg", alt: "عاملة منزلية في مساحة معيشة دافئة" },
  ];
  const fallbackCampaigns = [
    { title: "خدمات منزلية تبدأ من احتياجك", copy: "استكشفي خيارات الاستقدام والتأجير واختاري المسار الأقرب لك.", cta: "استكشفي الخدمات", href: "/services" },
    { title: "تفاصيل تساعدك على الاختيار", copy: "تعرّفي على الملفات والمهارات قبل بدء طلبك.", cta: "استعرضي العاملات", href: "/workers" },
    { title: "ابدئي طلبك بخطوات واضحة", copy: "اختاري الخدمة وراجعي التفاصيل في مسار واحد.", cta: "ابدئي طلبك", href: "/book" },
  ];
  const campaignSlides = Array.from({ length: Math.max(campaignImages.length, promotions.length) }, (_, index) => ({
    image: campaignImage(promotions[index], campaignImages[index % campaignImages.length]),
    promotion: promotions[index],
    fallback: fallbackCampaigns[index % fallbackCampaigns.length],
  }));
  const activeCampaignIndex = activePromotion % campaignSlides.length;
  const currentCampaign = campaignSlides[activeCampaignIndex];
  const currentPromotion = currentCampaign.promotion;
  const campaignTitle = currentPromotion?.title || currentCampaign.fallback.title;
  const campaignCopy = currentPromotion?.copy || currentCampaign.fallback.copy;
  const campaignCta = currentPromotion?.cta || currentCampaign.fallback.cta;
  const campaignHref = currentPromotion ? safeDemoPromotionHref(currentPromotion.href) : currentCampaign.fallback.href;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (reduceMotion || campaignPaused || isHoveringCampaign || isFocusedCampaign || campaignSlides.length < 2) return;
    const timer = window.setInterval(() => setActivePromotion((index) => (index + 1) % campaignSlides.length), 5600);
    return () => window.clearInterval(timer);
  }, [campaignSlides.length, campaignPaused, isFocusedCampaign, isHoveringCampaign, reduceMotion]);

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

      <section
        className={`campaign-rotator page-container ${currentPromotion?.kind === "image" ? "campaign-rotator-image-only" : ""}`}
        aria-label="العروض والخدمات"
        aria-roledescription="عارض ترويجي"
        onPointerEnter={() => setIsHoveringCampaign(true)}
        onPointerLeave={() => setIsHoveringCampaign(false)}
        onFocusCapture={() => setIsFocusedCampaign(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFocusedCampaign(false);
        }}
      >
        <div className={`campaign-window ${currentPromotion?.kind === "image" ? "campaign-window-image-only" : ""}`}>
          <div className="campaign-image-stack" aria-hidden="true">
            {campaignSlides.map((slide, index) => (
              <Image
                key={`${slide.image.src}-${index}`}
                src={slide.image.src}
                alt=""
                fill
                sizes="(max-width: 720px) calc(100vw - 32px), (max-width: 1456px) calc(100vw - 64px), min(2160px, calc(100vw - 64px))"
                className={`campaign-image ${index === activeCampaignIndex ? "campaign-image-active" : ""}`}
                priority={index === 0}
              />
            ))}
          </div>
          {currentPromotion?.kind === "image" ? (
            <Link href={campaignHref} className="campaign-image-link" aria-label={campaignCta} />
          ) : (
            <div className="campaign-copy">
              <h2>{campaignTitle}</h2>
              <p>{campaignCopy}</p>
              <Link href={campaignHref} className="campaign-cta">
                {campaignCta}<Icon name="arrow" size={16} />
              </Link>
            </div>
          )}
        </div>
        <div className="campaign-footer">
          <span className="campaign-count" aria-label={`الشريحة ${activeCampaignIndex + 1} من ${campaignSlides.length}`}>
            {String(activeCampaignIndex + 1).padStart(2, "0")} <span>/</span> {String(campaignSlides.length).padStart(2, "0")}
          </span>
          <div className="campaign-navigation">
            <div className="campaign-image-controls" role="group" aria-label="التحكم في العروض">
              <button
                type="button"
                className="campaign-arrow"
                onClick={() => setActivePromotion((index) => (index - 1 + campaignSlides.length) % campaignSlides.length)}
                aria-label="العرض السابق"
              >
                <Icon name="chevron" size={18} />
              </button>
              <button
                type="button"
                className="campaign-arrow campaign-arrow-next"
                onClick={() => setActivePromotion((index) => (index + 1) % campaignSlides.length)}
                aria-label="العرض التالي"
              >
                <Icon name="chevron" size={18} />
              </button>
            </div>
            <div className="campaign-dots" role="group" aria-label="اختيار العرض">
              {campaignSlides.map((slide, index) => (
                <button
                  key={`${slide.image.src}-dot-${index}`}
                  type="button"
                  className={`campaign-dot ${index === activeCampaignIndex ? "campaign-dot-active" : ""}`}
                  onClick={() => setActivePromotion(index)}
                  aria-label={`عرض الشريحة ${index + 1}`}
                  aria-pressed={index === activeCampaignIndex}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            className="campaign-pause"
            onClick={() => setCampaignPaused((paused) => !paused)}
            disabled={reduceMotion}
            aria-pressed={campaignPaused || reduceMotion}
            aria-label={reduceMotion ? "الحركة التلقائية متوقفة حسب إعداد جهازك" : campaignPaused ? "استئناف العرض" : "إيقاف العرض"}
          >
            {reduceMotion ? "حركة متوقفة" : campaignPaused ? "استئناف" : "إيقاف"}
          </button>
        </div>
      </section>

      <section className="section-block page-container">
        <SectionHeading eyebrow="مسارات الخدمة" title="خدمات واضحة، وخيارات أسهل" description="استكشفي خدمات الاستقدام والتأجير واختاري المسار الأقرب لاحتياج منزلك." action={<Link href="/services" className="text-link">جميع الخدمات <Icon name="arrow" size={16} /></Link>} />
        <div className="service-grid">{visibleServices.map((service) => <PublicServiceCard key={service.id} service={service} />)}</div>
      </section>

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
  const visibleServices = state.services.filter((service) => service.visible && service.category !== "recruitment");
  const catalogWorkers = state.workers.filter((worker) => !worker.archived);
  const [search, setSearch] = useState("");
  const [serviceId, setServiceId] = useState(visibleServices.find((service) => service.id === "monthly")?.id ?? visibleServices[0]?.id ?? "");
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [nationalities, setNationalities] = useState<string[]>([]);
  const [experience, setExperience] = useState("all");
  const [eligibilityFilter, setEligibilityFilter] = useState<"all" | "eligible" | "review">("all");
  const [sort, setSort] = useState("experience-desc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  useEffect(() => {
    const requestedService = new URLSearchParams(window.location.search).get("service");
    if (requestedService && state.services.some((service) => service.id === requestedService && service.visible && service.category !== "recruitment")) {
      const frame = window.requestAnimationFrame(() => setServiceId(requestedService));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [state.services]);
  const currentServiceId = visibleServices.some((service) => service.id === serviceId) ? serviceId : visibleServices[0]?.id ?? "";
  const nationalityOptions = Array.from(new Set(catalogWorkers.map((worker) => worker.nationality))).sort((a, b) => a.localeCompare(b, "ar"));
  const workers = catalogWorkers.filter((worker) => {
    const searchMatch = `${worker.name} ${worker.nationality} ${worker.skills.join(" ")} ${worker.reference}`.toLocaleLowerCase("ar").includes(search.trim().toLocaleLowerCase("ar"));
    const nationalityMatch = nationalities.length === 0 || nationalities.includes(worker.nationality);
    const experienceMatch = experience === "all" || (experience === "under-3" ? worker.experienceYears < 3 : experience === "3-to-5" ? worker.experienceYears >= 3 && worker.experienceYears <= 5 : worker.experienceYears > 5);
    const result = checkWorkerEligibility(worker, currentServiceId, start, end);
    const eligibilityMatch = eligibilityFilter === "all" || (eligibilityFilter === "eligible" ? result.eligible : !result.eligible);
    return searchMatch && nationalityMatch && experienceMatch && eligibilityMatch;
  }).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name, "ar") : sort === "experience-asc" ? a.experienceYears - b.experienceYears : b.experienceYears - a.experienceYears);
  const pageSize = 12;
  const pageCount = Math.max(1, Math.ceil(workers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageWorkers = workers.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const resetFilters = () => {
    setPage(1);
    setSearch("");
    setNationalities([]);
    setExperience("all");
    setEligibilityFilter("all");
    setServiceId(visibleServices.find((service) => service.id === "monthly")?.id ?? visibleServices[0]?.id ?? "");
    setStart(initial.start);
    setEnd(initial.end);
  };

  return (
    <main className="page-container page-content workers-page">
      <div className="workers-page-head"><div><span className="eyebrow">ملفات العاملات</span><h1>العاملة المنزلية</h1><p>استعرضي الملفات والمهارات، ثم اختاري الخدمة والفترة لمراجعة نتيجة الأهلية الأولية.</p></div><Link href="/services" className="text-link">استعراض الخدمات <Icon name="arrow" size={16} /></Link></div>
      <div className="worker-catalog-layout">
        <aside className={`worker-filters ${mobileFiltersOpen ? "worker-filters-open" : ""}`} aria-label="تصفية نتائج العاملات">
          <div className="worker-filter-heading"><div><Icon name="grid" size={18} /><h2>تصفية النتائج</h2></div><div className="worker-filter-heading-actions"><button type="button" className="worker-filter-mobile-toggle" aria-expanded={mobileFiltersOpen} aria-controls="worker-filter-body" onClick={() => setMobileFiltersOpen((open) => !open)}>{mobileFiltersOpen ? "إخفاء" : "فتح التصفية"}</button><button type="button" onClick={resetFilters}>إعادة الضبط</button></div></div>
          <div className="worker-filter-body" id="worker-filter-body">
          <div className="worker-filter-section"><label className="field"><span>الخدمة</span><select value={currentServiceId} onChange={(event) => { setServiceId(event.target.value); setPage(1); }}>{visibleServices.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label></div>
          <div className="worker-filter-section"><h3>الفترة المطلوبة</h3><label className="field"><span>من تاريخ</span><input type="date" value={start} min={getDemoDate()} onChange={(event) => { setStart(event.target.value); if (event.target.value > end) setEnd(event.target.value); setPage(1); }} /></label><label className="field"><span>إلى تاريخ</span><input type="date" value={end} min={start || getDemoDate()} onChange={(event) => { setEnd(event.target.value); setPage(1); }} /></label></div>
          <fieldset className="worker-filter-section worker-filter-choice"><legend>الجنسية</legend>{nationalityOptions.length ? nationalityOptions.map((nationality) => <label className="worker-check-option" key={nationality}><input type="checkbox" checked={nationalities.includes(nationality)} onChange={(event) => { setNationalities((selected) => event.target.checked ? [...selected, nationality] : selected.filter((item) => item !== nationality)); setPage(1); }} /><span>{nationality}</span><small>{catalogWorkers.filter((worker) => worker.nationality === nationality).length}</small></label>) : <p className="worker-filter-empty">لا توجد ملفات متاحة.</p>}</fieldset>
          <div className="worker-filter-section"><label className="field"><span>سنوات الخبرة</span><select value={experience} onChange={(event) => { setExperience(event.target.value); setPage(1); }}><option value="all">كل الخبرات</option><option value="under-3">أقل من 3 سنوات</option><option value="3-to-5">من 3 إلى 5 سنوات</option><option value="over-5">أكثر من 5 سنوات</option></select></label></div>
          <fieldset className="worker-filter-section worker-filter-choice"><legend>نتيجة الأهلية الأولية</legend>{([ ["all", "كل النتائج"], ["eligible", "لا يظهر تعارض للفترة"], ["review", "تحتاج مراجعة"] ] as const).map(([value, label]) => <label className="worker-check-option" key={value}><input type="radio" name="worker-eligibility" checked={eligibilityFilter === value} onChange={() => { setEligibilityFilter(value); setPage(1); }} /><span>{label}</span></label>)}</fieldset>
          <p className="worker-filter-note">تتغير النتيجة حسب الخدمة والتواريخ المختارة، ولا تؤكد توفرًا نهائيًا أو حجزًا.</p>
          </div>
        </aside>
        <section className="worker-catalog-results" aria-label="ملفات العاملات">
          <div className="worker-toolbar">
            <label className="worker-search"><Icon name="search" size={20} /><span className="sr-only">ابحثي بالاسم أو الجنسية أو المهارة أو رقم الملف</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="ابحثي بالاسم أو الجنسية أو المهارة..." /></label>
            <div className="worker-toolbar-actions"><label className="worker-sort"><span>ترتيب حسب</span><select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option value="experience-desc">الأكثر خبرة</option><option value="experience-asc">الأقل خبرة</option><option value="name">الاسم</option></select></label><div className="worker-view-switch" role="group" aria-label="طريقة عرض النتائج"><button type="button" className={viewMode === "grid" ? "is-active" : ""} aria-label="عرض شبكي" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}><Icon name="grid" size={17} /></button><button type="button" className={viewMode === "list" ? "is-active" : ""} aria-label="عرض قائمة" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}><Icon name="menu" size={18} /></button></div></div>
          </div>
          <div className="catalog-summary"><span>عرض <strong>{workers.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, workers.length)}</strong> من {workers.length} ملفًا مطابقًا · إجمالي السجل {catalogWorkers.length}</span><span>{serviceById(state.services, currentServiceId)?.name ?? "لا توجد خدمة ظاهرة"} · {formatDemoDate(start)} – {formatDemoDate(end)}</span></div>
          <div className="catalog-result-note"><Icon name="shield" size={16} /><span>نتيجة الأهلية أولية للفترة والخدمة المختارتين، ولا تعني تأكيد الحجز أو تخصيص العاملة.</span></div>
          {workers.length ? <><div className={`worker-grid ${viewMode === "list" ? "worker-grid-list" : ""}`}>{pageWorkers.map((worker) => <WorkerCard key={worker.id} worker={worker} state={state} periodStart={start} periodEnd={end} serviceId={currentServiceId} viewMode={viewMode} />)}</div>{pageCount > 1 ? <nav className="record-pagination" aria-label="صفحات ملفات العاملات"><button type="button" className="button button-outline button-small" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>السابق</button><span>صفحة <strong>{currentPage}</strong> من {pageCount}</span><button type="button" className="button button-outline button-small" disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>التالي</button></nav> : null}</> : <EmptyState title="لا توجد ملفات مطابقة" description={visibleServices.length ? "أزيلي بعض عوامل التصفية أو اختاري فترة أخرى." : "لا توجد خدمة ظاهرة للاختيار حاليًا."} action={<button type="button" className="button button-outline" onClick={resetFilters}>مسح عوامل التصفية</button>} />}
        </section>
      </div>
    </main>
  );
}

function WorkerProfilePage({ path, state }: { path: string; state: DemoState }) {
  const workerId = path.split("/").filter(Boolean).at(-1);
  const worker = state.workers.find((item) => item.id === workerId && !item.archived);
  const initial = defaultPeriod();
  const [serviceId, setServiceId] = useState(worker?.serviceIds.find((id) => id === "monthly") ?? worker?.serviceIds[0] ?? "monthly");
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const availableServices = worker ? state.services.filter((service) => service.visible && worker.serviceIds.includes(service.id) && service.category !== "recruitment") : [];
  useEffect(() => {
    const requestedService = new URLSearchParams(window.location.search).get("service");
    const isAvailable = Boolean(requestedService && state.services.some((service) => service.id === requestedService && service.visible && service.category !== "recruitment" && worker?.serviceIds.includes(service.id)));
    if (requestedService && isAvailable) {
      const frame = window.requestAnimationFrame(() => setServiceId(requestedService));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [state.services, worker?.id, worker?.serviceIds]);
  const currentServiceId = availableServices.some((service) => service.id === serviceId) ? serviceId : availableServices[0]?.id ?? "";
  const result = worker && currentServiceId
    ? checkWorkerEligibility(worker, currentServiceId, start, end)
    : { eligible: false, reason: availableServices.length ? "اختاري خدمة ظاهرة لعرض الأهلية." : "لا توجد خدمة متاحة لهذا الملف حاليًا." };
  if (!worker) return <main className="page-container page-content"><EmptyState title="الملف غير موجود" description="لم نعثر على الملف المطلوب." action={<Link href="/workers" className="button button-primary">العودة للعاملات</Link>} /></main>;
  const bookingHref = `/book/${currentServiceId}/${worker.id}`;
  const bookingAction = result?.eligible ? <Link href={bookingHref} className="button button-primary button-wide">متابعة طلب هذه العاملة <Icon name="arrow" /></Link> : <button type="button" className="button button-primary button-wide" onClick={() => document.getElementById("profile-availability")?.scrollIntoView({ behavior: "smooth", block: "center" })}>راجعي الخدمة والفترة <Icon name="arrow" /></button>;
  return (
    <main className="page-container page-content worker-profile-v2">
      <div className="breadcrumbs"><Link href="/workers">العاملات</Link><Icon name="chevron" size={14} /><span>{worker.name}</span></div>
      <header className="worker-profile-hero">
        <div className="worker-profile-portrait"><Portrait worker={worker} size="large" /><span className="profile-photo-note">صورة توضيحية ضمن بيانات العرض</span></div>
        <div className="worker-profile-overview">
          <span className="eyebrow">ملف تعريفي · {worker.reference}</span>
          <h1>{worker.name}</h1>
          <p className="worker-profile-lead">{worker.bio}</p>
          <div className="worker-profile-stat-grid">
            <div><span>الجنسية</span><strong>{worker.nationality}</strong></div>
            <div><span>الخبرة</span><strong>{worker.experienceYears} سنوات</strong></div>
            <div><span>اللغات</span><strong>{worker.languages.join("، ")}</strong></div>
          </div>
          <section className="worker-profile-skills"><div><span className="eyebrow">مجالات الخبرة</span><h2>المهارات المتاحة في الملف</h2></div><div className="tag-row">{worker.skills.map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}</div></section>
        </div>
        <aside className="profile-booking-card"><span className="eyebrow">ابدئي بطلب</span><h2>اختاري خدمة وفترة</h2><p>تُعرض نتيجة الأهلية بناءً على الملف والخدمة والفترة فقط، ثم يراجع الفريق الطلب.</p><div className="profile-booking-result">{result?.eligible ? <><span className="profile-result-dot profile-result-ready" /><strong>لا يظهر تعارض في الفحص الحالي</strong></> : <><span className="profile-result-dot profile-result-blocked" /><strong>{result?.reason ?? "اختاري خدمة وفترة لعرض النتيجة."}</strong></>}</div>{bookingAction}<small>النتيجة لا تمثل تأكيدًا للحجز أو التخصيص.</small></aside>
      </header>
      <div className="worker-profile-content-grid">
        <div className="worker-profile-sections">
          <section className="panel-card profile-content-card"><span className="eyebrow">نبذة</span><h2>عن {worker.name}</h2><p>{worker.bio}</p><p>تُعرض المعلومات المتاحة في هذا الملف فقط. تفاصيل الخدمة والتوفر النهائي تحدد بعد مراجعة الشركة للطلب.</p></section>
          <section className="panel-card profile-content-card"><span className="eyebrow">اللغات</span><h2>التواصل</h2><div className="profile-languages">{worker.languages.map((language) => <span key={language}><Icon name="message" size={17} />{language}</span>)}</div></section>
          <section id="profile-availability" className="panel-card profile-availability-card"><div className="profile-availability-heading"><div><span className="eyebrow">فحص أولي</span><h2>اختاري الخدمة والفترة</h2><p>النتيجة تُعاد قراءتها عند متابعة الطلب، وقد تتغير بعد مراجعة الشركة.</p></div><span className="profile-availability-icon"><Icon name="calendar" size={21} /></span></div><div className="profile-availability-form"><label className="field"><span>الخدمة</span><select value={currentServiceId} onChange={(event) => setServiceId(event.target.value)}>{availableServices.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label><label className="field"><span>من تاريخ</span><input type="date" min={getDemoDate()} value={start} onChange={(event) => setStart(event.target.value)} /></label><label className="field"><span>إلى تاريخ</span><input type="date" min={start || getDemoDate()} value={end} onChange={(event) => setEnd(event.target.value)} /></label></div><WorkerEligibility result={result} /><div className="availability-criteria"><span><Icon name="check" size={15} /> نوع الخدمة</span><span><Icon name="calendar" size={15} /> الفترة المحددة</span><span><Icon name="shield" size={15} /> الجاهزية والتعارض</span></div></section>
        </div>
        <aside className="profile-side-panel"><div className="profile-side-mark"><Icon name="users" /></div><span className="eyebrow">ما الذي تشمله النتيجة؟</span><h2>فحص مرتبط باختيارك</h2><ul><li>توافق الملف مع الخدمة المحددة.</li><li>جاهزية الملف للفترة المطلوبة.</li><li>وجود تعارضات أو حيازة فعلية قائمة.</li></ul><Notice>طلبك لا ينشئ تخصيصًا. وإذا سبق تخصيص الملف، يلزم التحقق من العودة الفعلية قبل إعادة النظر في إتاحته.</Notice><Link href="/account/support" className="text-link">تحتاجين مساعدة؟ <Icon name="arrow" size={15} /></Link></aside>
      </div>
      <div className="profile-mobile-action">{bookingAction}</div>
    </main>
  );
}

function BookingPage({ state, path, onRoleChange, onSubmitRequest }: Pick<PublicPageProps, "state" | "path" | "onRoleChange" | "onSubmitRequest">) {
  const router = useRouter();
  const routeParts = path.split("/").filter(Boolean);
  const requestedService = routeParts[1] && state.services.some((service) => service.id === routeParts[1]) ? routeParts[1] : "monthly";
  const [serviceId, setServiceId] = useState(requestedService);
  const [workerId, setWorkerId] = useState(routeParts[2] ?? "");
  const initial = defaultPeriod();
  const [start, setStart] = useState(initial.start);
  const [durationAmount, setDurationAmount] = useState(1);
  const [serviceStartTime, setServiceStartTime] = useState("");
  const [countryPreference, setCountryPreference] = useState("");
  const [recruitmentNote, setRecruitmentNote] = useState("");
  const currentCustomer = state.customers.find((customer) => customer.id === state.currentCustomerId && !customer.archived);
  const [customerName, setCustomerName] = useState(currentCustomer?.name ?? "");
  const [customerContact, setCustomerContact] = useState(currentCustomer?.contact ?? "");
  const [serviceAddress, setServiceAddress] = useState("");
  const [handoverTime, setHandoverTime] = useState("");
  const [returnAppointmentDate, setReturnAppointmentDate] = useState("");
  const [returnAppointmentTime, setReturnAppointmentTime] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mada");
  const [step, setStep] = useState(1);
  const [demoGatePassed, setDemoGatePassed] = useState(state.signedIn && state.role === "customer");
  const [error, setError] = useState("");
  const service = state.services.find((item) => item.id === serviceId);
  const selectedWorker = state.workers.find((worker) => worker.id === workerId && !worker.archived);
  const isRecruitment = service?.category === "recruitment";
  const period = service ? calculateServicePeriod(service.category, start, durationAmount, serviceStartTime) : null;
  const end = period?.end ?? "";
  const handoverDate = start;
  const requestedReturnDate = returnAppointmentDate || end;
  const eligibility = selectedWorker && period ? checkWorkerEligibility(selectedWorker, serviceId, start, end) : undefined;
  const periodGuidance = "المدة في هذا النموذج توضيحية. النتيجة مبدئية وتخضع لمراجعة الشركة؛ لا تُنشئ التزامًا أو توفرًا مؤكدًا.";
  const unitLabels = { hour: "ساعة", day: "يوم", week: "أسبوع", month: "شهر", year: "سنة" } as const;
  const durationUnit = period?.unit;
  const price = service?.illustrativePrice ?? 0;
  const options: { id: PaymentMethod; label: string; detail: string }[] = [
    { id: "mada", label: "مدى", detail: "معاينة محلية" },
    { id: "visa", label: "بطاقة بنكية", detail: "معاينة محلية" },
    { id: "apple_pay", label: "Apple Pay", detail: "معاينة محلية" },
  ];

  const goToPeriod = () => {
    setError("");
    if (!isRecruitment && !selectedWorker) { setError("اختاري ملفًا لمتابعة طلب الخدمة."); return; }
    if (!isRecruitment && (!period || start < getDemoDate())) { setError("أدخلي بداية ومدة صالحتين للخدمة."); return; }
    if (selectedWorker && period && !checkWorkerEligibility(selectedWorker, serviceId, start, end).eligible) {
      setError(checkWorkerEligibility(selectedWorker, serviceId, start, end).reason);
      return;
    }
    setStep(2);
  };

  const goToContact = () => {
    setError("");
    if (isRecruitment && !countryPreference.trim()) { setError("أدخلي الدولة التي تفضلينها للعاملـة."); return; }
    if (isRecruitment && !recruitmentNote.trim()) { setError("اكتبي نبذة قصيرة عن احتياجك."); return; }
    if (!isRecruitment && (!period || start < getDemoDate())) { setError("راجعي تاريخ البداية ووحدة المدة."); return; }
    if (selectedWorker && period && !checkWorkerEligibility(selectedWorker, serviceId, start, end).eligible) {
      setError(checkWorkerEligibility(selectedWorker, serviceId, start, end).reason);
      return;
    }
    setStep(3);
  };

  const goToReview = () => {
    setError("");
    if (!customerName.trim() || !customerContact.trim()) { setError("أكملي الاسم ورقم التواصل للمتابعة."); return; }
    if (!isRecruitment) {
      const appointments = validateBookingAppointments({ serviceAddress, serviceStart: start, serviceEnd: end, handoverDate, handoverTime, returnAppointmentDate: requestedReturnDate, returnAppointmentTime });
      if (!appointments.valid) { setError(appointments.reason); return; }
    }
    setStep(4);
  };

  const submit = () => {
    setError("");
    if (!customerName.trim() || !customerContact.trim()) { setError("أكملي الاسم ورقم التواصل قبل الإرسال."); setStep(3); return; }
    if (isRecruitment && (!countryPreference.trim() || !recruitmentNote.trim())) { setError("راجعي الدولة المفضلة ونبذة الاحتياج."); setStep(2); return; }
    if (!isRecruitment && (!period || start < getDemoDate())) { setError("الفترة المختارة غير صحيحة. راجعي تاريخ البداية والمدة."); setStep(2); return; }
    if (!isRecruitment) {
      const appointments = validateBookingAppointments({ serviceAddress, serviceStart: start, serviceEnd: end, handoverDate, handoverTime, returnAppointmentDate: requestedReturnDate, returnAppointmentTime });
      if (!appointments.valid) { setError(appointments.reason); setStep(3); return; }
    }
    if (selectedWorker && period && !checkWorkerEligibility(selectedWorker, serviceId, start, end).eligible) {
      setError(checkWorkerEligibility(selectedWorker, serviceId, start, end).reason);
      setStep(1);
      return;
    }
    const id = onSubmitRequest({
      serviceId,
      workerId: selectedWorker?.id,
      countryPreference: isRecruitment ? countryPreference.trim() : undefined,
      periodStart: isRecruitment ? "" : start,
      periodEnd: isRecruitment ? "" : end,
      durationAmount: isRecruitment ? undefined : durationAmount,
      serviceStartTime: service?.category === "hourly" ? serviceStartTime : undefined,
      serviceAddress: isRecruitment ? undefined : serviceAddress,
      handoverDate: isRecruitment ? undefined : handoverDate,
      handoverTime: isRecruitment ? undefined : handoverTime,
       returnAppointmentDate: isRecruitment ? undefined : requestedReturnDate,
      returnAppointmentTime: isRecruitment ? undefined : returnAppointmentTime,
      customerName,
      customerContact,
      paymentMethod: isRecruitment ? undefined : paymentMethod,
      note: isRecruitment ? recruitmentNote.trim() : "الفترة والمواعيد تفضيلات للمعاينة وتخضع لمراجعة الشركة.",
    });
    if (id) router.push("/account/orders/" + id);
  };

  const stepNames = ["الخدمة والملف", "المدة", "جلسة العميل والتفاصيل", isRecruitment ? "المراجعة والإرسال" : "المراجعة والدفع"];
  return (
    <main className="page-container page-content booking-content">
      <div className="booking-heading"><div><div className="eyebrow">مسار طلب تجريبي</div><h1>طلب الخدمة</h1><p>اختاري الخدمة والمدة، ثم راجعي بيانات الطلب قبل حفظه محليًا.</p></div><span className="step-counter" dir="ltr">{String(step).padStart(2, "0")} / 04</span></div>
      <nav className="booking-steps" aria-label="خطوات الطلب">{stepNames.map((name, index) => <span key={name} className={step === index + 1 ? "step-active" : step > index + 1 ? "step-complete" : ""} aria-current={step === index + 1 ? "step" : undefined}><i>{step > index + 1 ? "✓" : String(index + 1).padStart(2, "0")}</i><b>{name}</b></span>)}</nav>
      <div className="booking-layout"><section className="booking-form-card">
        {step === 1 ? <><div className="eyebrow">01 · اختيار الخدمة</div><h2>ما الخدمة التي تناسبك؟</h2><label className="field"><span>نوع الخدمة</span><select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setWorkerId(""); setDurationAmount(1); setServiceStartTime(""); setCountryPreference(""); setError(""); }}>{state.services.filter((item) => item.visible).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>{isRecruitment ? <p className="form-intro">طلب الاستقدام منفصل عن جدولة خدمات التأجير. تراجع الشركة التفاصيل والتكلفة لاحقًا.</p> : <><label className="field"><span>اختيار ملف عاملة</span><select value={workerId} onChange={(event) => { setWorkerId(event.target.value); setError(""); }}><option value="">اختاري ملفًا</option>{state.workers.filter((worker) => !worker.archived && worker.serviceIds.includes(serviceId)).map((worker) => { const result = checkWorkerEligibility(worker, serviceId, start, period?.end ?? start); return <option key={worker.id} value={worker.id}>{worker.name} · {result.eligible ? "لا يظهر تعارض مبدئي" : "تحتاج مراجعة"}</option>; })}</select></label>{eligibility ? <WorkerEligibility result={eligibility} /> : <p className="field-hint">الأهلية مرتبطة بالخدمة والفترة والجاهزية والتعارض، وليست تأكيدًا للتوفر.</p>}</>}<button type="button" className="button button-primary button-wide" onClick={goToPeriod}>متابعة <Icon name="arrow" /></button></> : null}
        {step === 2 ? <><div className="eyebrow">02 · تحديد المدة</div><h2>{isRecruitment ? "صفي احتياج الاستقدام" : "حددي بداية الخدمة ومدتها"}</h2>{isRecruitment ? <><p className="form-intro">لا تعرض المعاينة سياسة أو مدة ملزمة لخدمة الاستقدام.</p><label className="field"><span>الدولة المفضلة</span><input value={countryPreference} maxLength={80} onChange={(event) => setCountryPreference(event.target.value)} placeholder="مثال: الفلبين" required /></label><p className="field-hint">هذا تفضيل أولي؛ لا يؤكد توفر مرشحة أو موعد استقدام.</p><label className="field"><span>نبذة عن احتياجك</span><textarea rows={5} maxLength={280} value={recruitmentNote} onChange={(event) => setRecruitmentNote(event.target.value)} placeholder="اكتبي وصفًا مختصرًا" /></label></> : <><p className="form-intro">{periodGuidance}</p><div className="form-grid-two"><label className="field"><span>تاريخ بداية الخدمة</span><input type="date" value={start} min={getDemoDate()} onChange={(event) => setStart(event.target.value)} required /></label>{service?.category === "hourly" ? <label className="field"><span>وقت بداية الخدمة</span><input type="time" value={serviceStartTime} onChange={(event) => setServiceStartTime(event.target.value)} required /></label> : null}<label className="field"><span>المدة ({durationUnit ? unitLabels[durationUnit] : "وحدة"})</span><input type="number" min="1" step="1" value={durationAmount} onChange={(event) => setDurationAmount(Number(event.target.value))} required /></label></div>{period ? <div className="calculated-period"><span>نهاية الفترة المحسوبة</span><strong>{formatDemoDate(period.end)}</strong><small>{durationAmount} {unitLabels[period.unit]} · تقدير أولي للمعاينة</small></div> : <p className="form-error" role="status">أدخلي مدة صحيحة{service?.category === "hourly" ? " ووقت بداية" : ""} لعرض نهاية الفترة.</p>}{selectedWorker && period ? <WorkerEligibility result={checkWorkerEligibility(selectedWorker, serviceId, start, end)} /> : null}</>}<div className="button-row"><button type="button" className="button button-outline" onClick={() => { setError(""); setStep(1); }}>رجوع</button><button type="button" className="button button-primary" onClick={goToContact}>متابعة <Icon name="arrow" /></button></div></> : null}
        {step === 3 ? <><div className="eyebrow">03 · جلسة العميل وبيانات الطلب</div><h2>أكملي بيانات الطلب</h2>{!((state.signedIn && state.role === "customer") || demoGatePassed) ? <div className="demo-signin-gate"><span className="aside-mark"><Icon name="users" /></span><h3>ابدئي بجلسة عميلة تجريبية</h3><p>لا يوجد تسجيل دخول حقيقي. الجلسة تحفظ دور العرض محليًا وتبقي الخدمة والملف والمدة التي اخترتها.</p><button type="button" className="button button-primary" onClick={() => { onRoleChange("customer"); setDemoGatePassed(true); }}>متابعة بجلسة تجريبية</button></div> : <><p className="form-intro">تُحفظ بيانات التواصل التي تراجعينها مع الطلب كما هي. لا تُرسل إلى خدمة خارجية.</p><div className="form-grid-two"><label className="field"><span>الاسم المستخدم في هذا الطلب</span><input value={customerName} maxLength={80} onChange={(event) => setCustomerName(event.target.value)} autoComplete="name" required /></label><label className="field"><span>رقم التواصل لهذا الطلب</span><input type="tel" value={customerContact} maxLength={30} onChange={(event) => setCustomerContact(event.target.value)} autoComplete="tel" dir="ltr" placeholder="05X XXX XXXX" required /></label></div>{!isRecruitment ? <><label className="field"><span>عنوان الخدمة</span><textarea rows={2} maxLength={240} value={serviceAddress} onChange={(event) => setServiceAddress(event.target.value)} placeholder="المدينة والحي والعنوان" required /></label><div className="booking-appointment-grid"><fieldset className="booking-appointment"><legend>تفضيل موعد التسليم</legend><label className="field"><span>التاريخ</span><input type="date" value={handoverDate} readOnly aria-label="تاريخ بداية الفترة المختارة" /></label><label className="field"><span>الوقت</span><input type="time" value={handoverTime} onChange={(event) => setHandoverTime(event.target.value)} required /></label></fieldset><fieldset className="booking-appointment"><legend>تفضيل موعد العودة</legend><label className="field"><span>التاريخ</span><input type="date" min={end || getDemoDate()} value={requestedReturnDate} onChange={(event) => setReturnAppointmentDate(event.target.value)} required /></label><label className="field"><span>الوقت</span><input type="time" value={returnAppointmentTime} onChange={(event) => setReturnAppointmentTime(event.target.value)} required /></label></fieldset></div><Notice>هذه تفضيلات للمراجعة فقط. لا تؤكد الموعد أو التسليم أو العودة الفعلية.</Notice></> : null}</>}{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button type="button" className="button button-outline" onClick={() => { setError(""); setStep(2); }}>رجوع</button><button type="button" className="button button-primary" disabled={!((state.signedIn && state.role === "customer") || demoGatePassed)} onClick={goToReview}>مراجعة الطلب <Icon name="arrow" /></button></div></> : null}
        {step === 4 ? <><div className="eyebrow">04 · مراجعة الطلب</div><h2>راجعي التفاصيل كما ستُحفظ</h2><div className="review-list"><div><span>الخدمة</span><strong>{service?.name}</strong></div>{selectedWorker ? <div><span>العاملة المختارة</span><strong>{selectedWorker.name} · {selectedWorker.nationality}</strong></div> : null}{!isRecruitment ? <><div><span>المدة</span><strong>{durationAmount} {durationUnit ? unitLabels[durationUnit] : ""}{service?.category === "hourly" ? ` · ${serviceStartTime}` : ""}</strong></div><div><span>فترة الخدمة المطلوبة</span><strong>{formatDemoDate(start)} – {formatDemoDate(end)}</strong></div><div><span>عنوان الخدمة</span><strong>{serviceAddress}</strong></div><div><span>موعدا التسليم والعودة المفضلان</span><strong>{handoverDate} · {handoverTime} / {requestedReturnDate} · {returnAppointmentTime}</strong></div></> : <><div><span>الدولة المفضلة</span><strong>{countryPreference}</strong></div><div><span>احتياجك</span><strong>{recruitmentNote}</strong></div></>}<div><span>اسم التواصل في الطلب</span><strong>{customerName}</strong></div><div><span>رقم التواصل في الطلب</span><strong dir="ltr">{customerContact}</strong></div>{!isRecruitment ? <div><span>قيمة العرض التوضيحية</span><strong>{price ? price.toLocaleString("en-US") + " ر.س" : "تحدد بعد المراجعة"}</strong></div> : null}</div>{isRecruitment ? <Notice>تحدد الشركة التفاصيل والتكلفة لاحقًا. الإرسال لا ينشئ عقدًا أو دفعًا.</Notice> : <><fieldset className="payment-choice"><legend>اختيار وسيلة للمعاينة فقط</legend><div className="payment-method-grid">{options.map((option) => <label className={paymentMethod === option.id ? "payment-method payment-method-selected" : "payment-method"} key={option.id}><input type="radio" name="payment-method" value={option.id} checked={paymentMethod === option.id} onChange={() => setPaymentMethod(option.id)} /><span className="payment-method-check">{paymentMethod === option.id ? "✓" : ""}</span><strong>{option.label}</strong><small>{option.detail}</small></label>)}</div></fieldset><Notice tone="warning">لا تُحصّل أموال ولا تتغير حالة الدفع. هذا اختيار واجهة فقط.</Notice></>}<p className="local-data-note">حفظ محلي فقط. لا ينشئ حجزًا مؤكدًا أو تخصيصًا أو عقدًا أو دفعة.</p>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button type="button" className="button button-outline" onClick={() => { setError(""); setStep(3); }}>تعديل البيانات</button><button type="button" className="button button-primary" onClick={submit}>إرسال للمراجعة <Icon name="arrow" /></button></div></> : null}
        {error && step !== 4 ? <p className="form-error" role="alert">{error}</p> : null}
      </section><aside className="booking-aside"><div className="aside-mark"><Icon name="calendar" size={23} /></div><h3>ملخص الطلب</h3><div className="aside-summary"><span>الخدمة</span><strong>{service?.name ?? "اختاري الخدمة"}</strong></div>{selectedWorker ? <div className="aside-summary"><span>العاملة</span><strong>{selectedWorker.name}</strong></div> : null}{isRecruitment && countryPreference ? <div className="aside-summary"><span>الدولة المفضلة</span><strong>{countryPreference}</strong></div> : null}{!isRecruitment && period ? <div className="aside-summary"><span>المدة والفترة</span><strong>{durationAmount} {durationUnit ? unitLabels[durationUnit] : ""} · {formatDemoDate(start)} — {formatDemoDate(end)}</strong></div> : null}<div className="aside-divider" /><div className="aside-summary"><span>حالة الطلب</span><strong>بانتظار المراجعة</strong></div><div className="aside-summary"><span>قيمة المعاينة</span><strong>{price ? price.toLocaleString("en-US") + " ر.س" : "بعد المراجعة"}</strong><small>ليست مبلغًا مستحقًا</small></div><div className="aside-summary"><span>الدفع</span><strong>محاكاة واجهة فقط</strong></div></aside></div>
    </main>
  );
}
function LoginPage({ onRoleChange }: Pick<PublicPageProps, "onRoleChange">) {
  const router = useRouter();
  const [workspaceRole, setWorkspaceRole] = useState<DemoRole>("operations");
  const continueAs = (role: DemoRole) => {
    onRoleChange(role);
    const destination: Partial<Record<DemoRole, string>> = {
      customer: "/account",
      customer_service: "/demo/support",
      operations: "/demo/operations",
      finance: "/demo/finance",
      administrator: "/demo/operations",
      manager: "/demo/manager",
      owner: "/demo/owner",
    };
    router.push(destination[role] ?? "/");
  };
  const staffRoles: { value: DemoRole; label: string }[] = [
    { value: "customer_service", label: "خدمة العملاء" },
    { value: "operations", label: "فريق العمليات" },
    { value: "finance", label: "المالية" },
    { value: "administrator", label: "الإدارة" },
    { value: "manager", label: "مدير العمليات" },
  ];
  return <main className="page-container page-content login-content"><div className="login-card demo-workspace-picker"><div className="login-symbol"><span>AN</span></div><div className="eyebrow">معاينة المنصة</div><h1>اختر مساحة العمل</h1><p>هذه نسخة عرض ببيانات محلية. اختر دورًا لاستعراض الصفحات والمهام المناسبة له.</p><div className="login-options"><button type="button" onClick={() => continueAs("customer")}><span className="option-icon"><Icon name="home" /></span><span><strong>معاينة حساب العميل</strong><small>الطلبات والمتابعة والدعم</small></span><Icon name="arrow" /></button></div><section className="login-role-choice demo-role-choice"><div><strong>مساحة الموظف</strong><small>قوائم العمل حسب الدور؛ لا تتضمن إعدادات المالك أو إدارة حسابات الفريق.</small></div><label className="field"><span>الدور التجريبي</span><select value={workspaceRole} onChange={(event) => setWorkspaceRole(event.target.value as DemoRole)}>{staffRoles.map((role) => <option value={role.value} key={role.value}>{role.label}</option>)}</select></label><button type="button" className="button button-primary button-wide" onClick={() => continueAs(workspaceRole)}>فتح مساحة الموظف <Icon name="arrow" /></button></section><section className="demo-owner-choice"><div><strong>معاينة المالك</strong><small>الملخص التنفيذي وإدارة حسابات الموظفين وهوية لوحة التحكم.</small></div><button type="button" className="button button-outline button-wide" onClick={() => continueAs("owner")}>فتح مساحة المالك <Icon name="arrow" /></button></section><Link href="/register" className="button button-outline button-wide">إنشاء حساب عميل تجريبي</Link><Notice>لا توجد حسابات حقيقية في هذه البيئة. اختيار الدور للمعاينة فقط ولا يمنح صلاحيات فعلية.</Notice><Link href="/" className="text-link">العودة إلى الموقع</Link></div></main>;
}

function RegisterPage({ onCreateAccount }: Pick<PublicPageProps, "onCreateAccount">) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  return <main className="page-container page-content login-content"><section className="login-card"><div className="login-symbol"><span>AN</span></div><div className="eyebrow">حساب محلي</div><h1>إنشاء حساب معاينة</h1><p>أدخلي بيانات اصطناعية لتجربة حفظ الطلبات ومتابعتها على هذا الجهاز.</p><form className="manage-form" onSubmit={(event) => { event.preventDefault(); if (!name.trim() || !contact.trim()) { setError("أدخلي الاسم ورقم التواصل."); return; } onCreateAccount({ name, contact, email: email || undefined }); router.push("/account"); }}><label className="field"><span>الاسم الكامل</span><input value={name} maxLength={80} autoComplete="name" onChange={(event) => setName(event.target.value)} required /></label><label className="field"><span>رقم التواصل</span><input type="tel" value={contact} maxLength={30} dir="ltr" autoComplete="tel" onChange={(event) => setContact(event.target.value)} required /></label><label className="field"><span>البريد الإلكتروني، اختياري</span><input type="email" value={email} maxLength={120} dir="ltr" autoComplete="email" onChange={(event) => setEmail(event.target.value)} /></label>{error ? <p className="form-error" role="alert">{error}</p> : null}<button type="submit" className="button button-primary button-wide">إنشاء الحساب المحلي ومتابعة الطلبات</button></form><Notice tone="warning">هذا نموذج محلي بلا كلمة مرور أو مصادقة حقيقية؛ لا تدخلي بيانات شخصية فعلية.</Notice><Link href="/login" className="text-link">العودة لتسجيل الدخول التجريبي</Link></section></main>;
}

function customerOrderGroup(order: DemoState["orders"][number]) {
  if (order.status === "finished" || order.status === "cancelled" || order.assignmentStatus === "ended") return "closed";
  if (order.status === "active" || order.assignmentStatus === "active") return "active";
  return "upcoming";
}

function AccountPage({ state, onRequestReturn }: Pick<PublicPageProps, "state" | "onRequestReturn">) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const currentCustomer = state.customers.find((customer) => customer.id === state.currentCustomerId && !customer.archived);
  const sampleCustomerName = currentCustomer?.name ?? state.orders.find((order) => order.id === "AN-2504")?.customerName;
  const customerOrders = state.currentCustomerId
    ? state.orders.filter((order) => order.customerId === state.currentCustomerId || (!order.customerId && order.customerName === sampleCustomerName))
    : state.orders.filter((order) => order.createdByCurrentCustomer || order.customerName === sampleCustomerName);
  const awaitingReview = customerOrders.filter((order) => order.status === "submitted" || order.status === "under_review").length;
  const activeOrders = customerOrders.filter((order) => customerOrderGroup(order) === "active").length;
  const pendingReturns = state.returnTasks.filter((task) => task.status === "pending" && customerOrders.some((order) => order.id === task.orderId)).length;
  const groups = [
    { id: "upcoming", title: "طلبات قيد المتابعة", description: "الطلبات التي تنتظر المراجعة أو خطوة قادمة.", orders: customerOrders.filter((order) => customerOrderGroup(order) === "upcoming") },
    { id: "active", title: "خدمات جارية", description: "خدمات لديها تخصيص فعلي قائم.", orders: customerOrders.filter((order) => customerOrderGroup(order) === "active") },
    { id: "closed", title: "سجل الطلبات السابقة", description: "الطلبات المكتملة أو الملغاة.", orders: customerOrders.filter((order) => customerOrderGroup(order) === "closed") },
  ];
  const visibleGroups = groups.filter((group) => filter === "all" || group.id === filter).map((group) => ({
    ...group,
    orders: group.orders.filter((order) => `${order.id} ${serviceById(state.services, order.serviceId)?.name ?? ""} ${order.customerName} ${state.workers.find((worker) => worker.id === order.requestedWorkerId)?.name ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())),
  }));
  const orderCount = customerOrders.length;
  return (
    <main className="page-container page-content customer-account-v2">
      <header className="customer-dashboard-hero"><div><span className="eyebrow">مساحة العميل</span><h1>أهلًا بك، {currentCustomer?.name.split(" ")[0] ?? customerOrders[0]?.customerName.split(" ")[0] ?? "عميلتنا"}</h1><p>راجعي طلباتك وخطوتها التالية من مساحة واحدة.</p><div className="customer-dashboard-hero-note"><Icon name="shield" size={16} /><span>حالات الطلب والعقد والدفع والتسليم معروضة كلٌ على حدة.</span></div></div><Link href="/services" className="button button-primary">اختيار خدمة <Icon name="arrow" /></Link></header>
      <section className="customer-dashboard-stats" aria-label="ملخص الحساب"><article className="customer-dashboard-stat customer-stat-total"><span>كل الطلبات</span><strong>{orderCount}</strong><small>سجل هذه المساحة</small></article><article className="customer-dashboard-stat"><span>بانتظار المراجعة</span><strong>{awaitingReview}</strong><small>تحديث حالة الطلب فقط</small></article><article className="customer-dashboard-stat"><span>خدمات جارية</span><strong>{activeOrders}</strong><small>لها تخصيص فعلي قائم</small></article><article className="customer-dashboard-stat"><span>طلبات عودة معلّقة</span><strong>{pendingReturns}</strong><small>تنتظر تحقق الفريق</small></article></section>
      <div className="customer-account-work-grid">
         <section id="requests" className="customer-history-section">
          <div className="customer-history-heading"><div><span className="eyebrow">سجل الخدمة</span><h2>طلباتك في مكان واحد</h2><p>افتحي أي سجل لمراجعة تفاصيله وخطواته.</p></div><Link href="/account/support" className="customer-help-link"><Icon name="message" size={18} /><span>مركز المساعدة</span><Icon name="arrow" size={14} /></Link></div>
          <div className="customer-order-toolbar"><div className="customer-order-filters" role="group" aria-label="تصفية الطلبات">{[{ id: "all", title: "الكل", count: orderCount }, { id: "upcoming", title: "قيد المتابعة", count: groups[0].orders.length }, { id: "active", title: "جارية", count: groups[1].orders.length }, { id: "closed", title: "سابقة", count: groups[2].orders.length }].map((item) => <button type="button" key={item.id} aria-pressed={filter === item.id} className={filter === item.id ? "customer-filter-active" : ""} onClick={() => setFilter(item.id)}>{item.title}<span>{item.count}</span></button>)}</div><label className="customer-order-search"><Icon name="search" size={17} /><span className="sr-only">بحث في الطلبات</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="رقم الطلب أو الخدمة" /></label></div>
          <div className="customer-history-groups">{visibleGroups.map((group) => <section className="customer-history-group" key={group.id}><div className="customer-history-group-heading"><div><h3>{group.title}</h3><p>{group.description}</p></div><span>{group.orders.length} طلب</span></div>{group.orders.length ? <div className="customer-history-list">{group.orders.map((order) => {
            const service = serviceById(state.services, order.serviceId);
            const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
            const task = state.returnTasks.find((item) => item.orderId === order.id);
            const isActive = customerOrderGroup(order) === "active";
            const isRecruitment = service?.category === "recruitment";
            const latestRecruitmentUpdate = order.recruitmentUpdates?.at(-1);
            const nextStep = isRecruitment ? latestRecruitmentUpdate?.title ?? (order.status === "submitted" ? "بانتظار مراجعة الشركة" : "الفريق يراجع الطلب") : order.status === "submitted" ? "بانتظار مراجعة الشركة" : order.status === "under_review" ? "الفريق يراجع الطلب" : order.status === "approved" ? "تُستكمل التفاصيل كلٌ على حدة" : order.status === "active" ? "الخدمة جارية" : order.status === "finished" ? "اكتملت الخدمة" : "أُغلق الطلب";
            return <article className="customer-history-card" key={order.id}>
              <div className="history-card-main"><span className={`history-status-mark history-status-${group.id}`}><Icon name={group.id === "active" ? "users" : group.id === "closed" ? "check" : "file"} size={19} /></span><div className="history-card-title"><div><span className="history-order-id">{order.id}</span><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : order.status === "cancelled" ? "neutral" : "dark"}>{requestLabel(order.status)}</Badge></div><h4>{service?.name ?? "طلب خدمة"}</h4><p>{worker ? `${worker.name} · ${worker.nationality}` : isRecruitment ? `الدولة المفضلة: ${order.countryPreference || "تُحدد مع الشركة"}` : "لم يُحدد ملف عاملة"}</p></div><Link href={`/account/orders/${order.id}`} className="history-open-link">فتح الطلب <Icon name="arrow" size={15} /></Link></div>
              <div className="history-card-details"><span><small>{isRecruitment ? "الدولة المفضلة" : "الفترة المطلوبة"}</small><strong>{isRecruitment ? order.countryPreference || "تُحدد مع الشركة" : order.periodStart ? `${formatDemoDate(order.periodStart)}${order.periodEnd ? ` — ${formatDemoDate(order.periodEnd)}` : ""}` : "تُحدد بعد مراجعة الطلب"}</strong></span><span><small>{isRecruitment ? "آخر تحديث" : "الخطوة التالية"}</small><strong>{nextStep}</strong></span><span><small>العقد</small><strong>{order.contractStatus === "none" ? "لا يوجد عقد مسجل" : order.contractStatus === "approved" ? "حالة العقد: معتمد في السجل" : "حالة العقد: " + order.contractStatus}</strong></span><span><small>الدفع</small><strong>{order.paymentStatus === "not_started" ? "لم يتم التحصيل" : "حالة الدفع: " + order.paymentStatus}</strong></span></div>
              {order.assignmentStatus === "planned" && worker?.reservations.some((reservation) => reservation.risk && reservation.status === "confirmed") ? <div className="history-risk-note"><Icon name="warning" size={16} /><span>الحجز المؤكد محفوظ، والتسليم المتعارض متوقف حتى التحقق من العودة والجاهزية.</span></div> : null}
              <div className="history-card-footer"><span className="history-value"><small>قيمة العرض</small><strong>{order.totalLabel}</strong><em>توضيحية وليست مبلغًا مستحقًا</em></span><div className="history-card-actions">{isActive && order.actualReturnStatus === "with_customer" ? <button type="button" className="text-button" disabled={task?.status === "pending"} onClick={() => onRequestReturn(order.id)}>{task?.status === "pending" ? "بانتظار تحقق الفريق" : task?.status === "rejected" ? "إعادة طلب مراجعة العودة" : "إبلاغ الفريق بانتهاء الخدمة"}</button> : null}<Link href={`/account/orders/${order.id}`} className="button button-outline">التفاصيل الكاملة <Icon name="arrow" size={15} /></Link></div></div>
            </article>;
          })}</div> : <div className="customer-history-empty"><span><Icon name="file" size={22} /></span><strong>{search ? "لا توجد طلبات مطابقة" : "لا توجد طلبات في هذا القسم"}</strong><p>{search ? "غيّري كلمات البحث أو اختاري تصنيفًا آخر." : "ستظهر الطلبات هنا بعد إرسالها من مسار الخدمة."}</p>{!search && group.id === "upcoming" ? <Link href="/services" className="button button-primary">استكشاف الخدمات <Icon name="arrow" /></Link> : null}</div>}</section>)}</div>
        </section>
        <aside className="customer-account-aside-v2"><section className="account-next-step-card"><div className="account-next-step-icon"><Icon name="calendar" size={21} /></div><span className="eyebrow">خطوتك التالية</span><h2>{awaitingReview ? "طلبك لدى الفريق" : "اختاري ما يناسبك"}</h2><p>{awaitingReview ? "تابعي حالة الطلب من هنا. المراجعة لا تنشئ عقدًا أو دفعًا تلقائيًا." : "استعرضي الخدمات ثم اختاري ملفًا وفترة لطلب المراجعة."}</p><Link href={awaitingReview ? `/account/orders/${customerOrders.find((order) => order.status === "submitted" || order.status === "under_review")?.id}` : "/services"} className="button button-primary button-wide">{awaitingReview ? "متابعة آخر طلب" : "استعراض الخدمات"} <Icon name="arrow" /></Link></section>
          <section className="account-help-card"><div className="account-help-icon"><Icon name="message" size={19} /></div><div><span className="eyebrow">مركز المساعدة</span><h3>هل تحتاجين مساعدة؟</h3><p>اكتبي رسالة ضمن هذه الجلسة واربطِيها بسياق طلبك.</p><Link href="/account/support" className="text-link">فتح الرسائل <Icon name="arrow" size={14} /></Link></div></section>
          <section className="account-truth-card"><Icon name="shield" size={18} /><div><strong>تحديثات واضحة</strong><p>طلب العودة يسجل مطالبة فقط. لا يثبت الاستلام المادي أو يحرر العاملة.</p></div></section>
          <Link href="/" className="account-return-site"><Icon name="home" size={16} /> العودة إلى الموقع</Link>
        </aside>
      </div>
    </main>
  );
}
function CustomerProfilePage({ state, onUpdateCustomer, onToast }: Pick<PublicPageProps, "state" | "onUpdateCustomer" | "onToast">) {
  const customer = state.customers.find((item) => item.id === state.currentCustomerId && !item.archived);
  const [name, setName] = useState(customer?.name ?? "");
  const [contact, setContact] = useState(customer?.contact ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [error, setError] = useState("");
  if (!customer) return <main className="page-container page-content"><EmptyState title="لا يوجد حساب معاينة مفتوح" description="أنشئي حسابًا محليًا أو اختاري حساب عميلة تجريبيًا قبل تعديل البيانات." action={<Link href="/register" className="button button-primary">إنشاء حساب معاينة</Link>} /></main>;
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!name.trim() || !contact.trim()) { setError("أكملي الاسم ورقم التواصل."); return; }
    const duplicate = state.customers.some((item) => item.id !== customer.id && !item.archived && item.contact === contact.trim());
    if (duplicate) { setError("رقم التواصل مستخدم في سجل تجريبي آخر."); return; }
    onUpdateCustomer(customer.id, { name, contact, email });
    onToast("حُفظت بيانات الحساب في هذا المتصفح فقط.");
  };
  return <main className="page-container page-content customer-profile-form"><header className="customer-profile-heading"><span className="eyebrow">إعدادات الحساب</span><h1>بيانات التواصل</h1><p>راجعي بيانات حساب المعاينة التي تظهر على طلباتك.</p></header><section className="panel-card"><form className="manage-form" onSubmit={save}><label className="field"><span>الاسم الكامل</span><input value={name} maxLength={80} autoComplete="name" onChange={(event) => setName(event.target.value)} required /></label><label className="field"><span>رقم التواصل</span><input type="tel" value={contact} maxLength={30} autoComplete="tel" dir="ltr" onChange={(event) => setContact(event.target.value)} required /></label><label className="field"><span>البريد الإلكتروني، اختياري</span><input type="email" value={email} maxLength={120} autoComplete="email" dir="ltr" onChange={(event) => setEmail(event.target.value)} /></label>{error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><Link href="/account" className="button button-outline">العودة للحساب</Link><button type="submit" className="button button-primary">حفظ البيانات <Icon name="check" size={15} /></button></div></form><Notice tone="warning">بيانات العرض تُخزن في هذا المتصفح ولا يوجد تسجيل دخول أو مزامنة خادمية. استخدمي معلومات اصطناعية فقط.</Notice></section></main>;
}

function CustomerOrderPage({ path, state, onRequestReturn, onRequestCancellation, onRequestExtension, onPreviewPayment }: Pick<PublicPageProps, "path" | "state" | "onRequestReturn" | "onRequestCancellation" | "onRequestExtension" | "onPreviewPayment">) {
  const [extensionEnd, setExtensionEnd] = useState("");
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return <main className="page-container page-content"><EmptyState title="الطلب غير موجود" description="لم نعثر على الطلب المطلوب." action={<Link href="/account" className="button button-primary">العودة إلى حسابي</Link>} /></main>;
  const service = serviceById(state.services, order.serviceId);
  const isRecruitment = service?.category === "recruitment";
  const recruitmentUpdates = order.recruitmentUpdates ?? [];
  const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
  const task = state.returnTasks.find((item) => item.orderId === order.id);
  const riskyFutureReservation = Boolean(worker && order.assignmentStatus === "planned" && worker.reservations.some((reservation) => reservation.status === "confirmed" && reservation.risk && order.periodStart <= reservation.end && reservation.start <= order.periodEnd));
  const paymentMethod = order.paymentMethod === "mada" ? "مدى" : order.paymentMethod === "visa" ? "بطاقة بنكية" : order.paymentMethod === "apple_pay" ? "Apple Pay" : "لم يتم اختيار وسيلة";
  const contractLabel = order.contractStatus === "none" ? "لا يوجد عقد مسجل" : order.contractStatus === "draft" ? "مسودة في سجل العرض" : order.contractStatus === "issued" ? "إصدار مسجل" : order.contractStatus === "approved" ? "اعتماد مسجل" : "منتهي في السجل";
  const paymentLabel = order.paymentStatus === "not_started" ? "لم يبدأ التحصيل" : order.paymentStatus === "pending" ? "قيد المعالجة في السجل" : order.paymentStatus === "paid" ? "مسجل كمدفوع في بيانات العرض" : "غير مكتمل في السجل";
  const physicalReturn = order.actualReturnStatus === "returned_verified" ? "عودة فعلية موثقة" : order.actualReturnStatus === "with_customer" ? "الحيازة ما زالت مع العميلة" : "لا توجد عودة سابقة";
  const readiness = order.readinessStatus === "ready" ? "جاهزية مكتملة" : order.readinessStatus === "pending_review" ? "الجاهزية قيد المراجعة" : "الجاهزية محجوبة";
  const assignment = order.assignmentStatus === "active" ? "تخصيص فعلي قائم" : order.assignmentStatus === "planned" ? "تخصيص مخطط" : order.assignmentStatus === "ended" ? "التخصيص منتهٍ" : "لا يوجد تخصيص فعلي";
  const requestSteps = [
    { title: "استلام الطلب", done: true, current: false, note: order.createdLabel },
    { title: "مراجعة الشركة", done: ["approved", "active", "finished"].includes(order.status), current: order.status === "submitted" || order.status === "under_review", note: order.status === "submitted" ? "بانتظار بدء المراجعة" : order.status === "under_review" ? "قيد المراجعة" : order.status === "cancelled" ? "أُلغي الطلب" : "تم تجاوز المراجعة" },
    { title: "حالة الطلب", done: order.status !== "submitted" && order.status !== "under_review", current: false, note: requestLabel(order.status) },
  ];
  const facts = [
    { title: "بيانات التواصل في هذا الطلب", value: order.customerName, note: order.customerContact || "لا يوجد رقم تواصل مسجل", icon: "users" },
    { title: "الطلب", value: requestLabel(order.status), note: `رقم ${order.id} · ${order.createdLabel}`, icon: "file" },
    { title: "العقد", value: contractLabel, note: "حالة مستقلة؛ لا يوجد توقيع إلكتروني", icon: "file" },
    { title: "الدفع", value: paymentLabel, note: order.paymentMethod ? `وسيلة مختارة للمعاينة: ${paymentMethod}` : "لا توجد وسيلة مختارة", icon: "wallet" },
    { title: "موعد التسليم", value: order.deliveryStatus === "scheduled" ? "مسجل في الحالة" : "غير مجدول", note: "الموعد المخطط لا يثبت التسليم الفعلي", icon: "calendar" },
    { title: "التسليم الفعلي", value: order.handoverStatus === "handed_over" ? "تم تسجيل التسليم الفعلي" : "لم يُسجل التسليم الفعلي", note: "حقيقة منفصلة عن الموعد", icon: "check" },
    { title: "تخصيص العاملة", value: assignment, note: worker ? `${worker.name} · ${worker.nationality}` : "لم يُحدد ملف بعينه", icon: "users" },
    { title: "العودة الفعلية", value: physicalReturn, note: task?.status === "pending" ? "طلب العميل قيد تحقق الفريق فقط" : task?.status === "rejected" ? "لم يثبت الاستلام في المراجعة السابقة" : task?.status === "verified" ? "تم تسجيل الاستلام الفعلي" : "طلب العودة لا يثبت الاستلام", icon: "shield" },
    { title: "الجاهزية", value: readiness, note: "مراجعة مستقلة قبل إعادة التخصيص", icon: "check" },
  ];
  const nextAction = order.assignmentStatus === "active" && order.actualReturnStatus === "with_customer"
    ? task?.status === "pending" ? "طلبك وصل إلى الفريق وينتظر التحقق من الاستلام الفعلي." : task?.status === "rejected" ? "يمكنك إعادة طلب مراجعة العودة." : "أبلغي الفريق إذا انتهت الخدمة؛ الطلب لا يثبت الاستلام."
    : order.status === "submitted" || order.status === "under_review" ? "طلبك بانتظار مراجعة الشركة. لا يوجد إجراء مطلوب منك الآن." : "راجعي حالات الطلب والعقد والدفع والتسليم كلًا على حدة.";
  return (
    <main className="page-container page-content customer-order-workspace">
      <div className="breadcrumbs"><Link href="/account">حسابي</Link><Icon name="chevron" size={14} /><span>{order.id}</span></div>
      <header className="customer-order-hero"><div><span className="eyebrow">ملف الطلب · {order.id}</span><h1>{service?.name ?? "طلب خدمة"}</h1><p>{order.periodStart ? `${formatDemoDate(order.periodStart)}${order.periodEnd ? ` — ${formatDemoDate(order.periodEnd)}` : ""}` : "تُحدد الفترة بعد مراجعة الطلب"}</p></div><div className="order-hero-status"><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : order.status === "cancelled" ? "neutral" : "dark"}>{requestLabel(order.status)}</Badge><span>آخر ما في السجل: {order.createdLabel}</span></div></header>
      {riskyFutureReservation ? <Notice tone="warning"><strong>هذا الحجز المستقبلي محفوظ ومعرّض لخطر تشغيلي.</strong> لا يُلغى الحجز المؤكد. {worker?.physicalStatus === "with_customer" ? "يبقى التسليم المتعارض متوقفًا حتى التحقق من العودة الفعلية ومراجعة الجاهزية." : "العودة موثقة، والجاهزية التشغيلية ما زالت قيد المراجعة."}</Notice> : null}
      <div className="customer-order-layout-v2">
        <div className="customer-order-main-v2">
          <section className="panel-card customer-request-progress">
            <div className="customer-panel-heading"><div><span className="eyebrow">المسار</span><h2>{isRecruitment ? "متابعة الاستقدام" : "تقدم الطلب"}</h2><p>{isRecruitment ? "تظهر هنا التحديثات التي يضيفها فريق الشركة عن طلبك." : "يعرض هذا المسار حالة الطلب فقط، ولا يؤكد خطوات العقد أو الدفع."}</p></div><Badge tone={order.status === "active" ? "warning" : order.status === "finished" ? "success" : "neutral"}>{requestLabel(order.status)}</Badge></div>
            {isRecruitment ? <RecruitmentUpdates updates={recruitmentUpdates} emptyText="لا توجد تحديثات تفصيلية مسجلة بعد. عند إضافة تحديث قابل للمشاركة سيظهر هنا." /> : <ol className="customer-request-timeline">{requestSteps.map((step, index) => <li className={(step.done ? "timeline-step-done " : "") + (step.current ? "timeline-step-current" : "")} key={step.title}><span>{step.done ? <Icon name="check" size={16} /> : String(index + 1).padStart(2, "0")}</span><div><strong>{step.title}</strong><small>{step.note}</small></div></li>)}</ol>}
          </section>
          <section className="customer-order-facts-section"><div className="customer-panel-heading"><div><span className="eyebrow">متابعة منفصلة</span><h2>كل حالة في مكانها</h2><p>لا تعني حالة أي عنصر اكتمال العناصر الأخرى.</p></div></div><div className="customer-order-fact-list">{facts.map((fact) => <article className="customer-order-fact" key={fact.title}><span className="order-fact-icon"><Icon name={fact.icon} size={18} /></span><div><strong>{fact.title}</strong><small>{fact.note}</small></div><b>{fact.value}</b>{fact.title === "العقد" ? <Link href={`/account/contracts/${order.id}`} aria-label="عرض حالة العقد">عرض</Link> : null}{fact.title === "تخصيص العاملة" && worker ? <Link href={`/workers/${worker.id}`} aria-label="عرض الملف العام">الملف</Link> : null}</article>)}</div></section>
          {order.assignmentStatus === "active" && order.actualReturnStatus === "with_customer" ? <section className="customer-return-panel"><div className="return-panel-icon"><Icon name="shield" size={21} /></div><div><span className="eyebrow">طلب مراجعة العودة</span><h2>{task?.status === "pending" ? "طلبك لدى الفريق" : task?.status === "rejected" ? "لم يُثبت الاستلام في المراجعة السابقة" : "هل انتهت الخدمة؟"}</h2><p>{task?.status === "pending" ? "ينتظر الفريق التحقق من الاستلام الفعلي. لا يغيّر الطلب حيازة العاملة." : "يمكنك إبلاغ الفريق بطلب المراجعة. الإبلاغ أو أي رمز لا يثبت الاستلام المادي."}</p></div><button type="button" className="button button-outline" disabled={task?.status === "pending"} onClick={() => onRequestReturn(order.id)}>{task?.status === "pending" ? "بانتظار التحقق" : task?.status === "rejected" ? "إعادة الطلب" : "إبلاغ الفريق"}</button></section> : null}
          <section className="customer-follow-up-panel"><div><span className="eyebrow">تغييرات على الطلب · معاينة محلية</span><h2>طلب مراجعة إلغاء أو تمديد</h2><p>هذه الطلبات لا تغيّر الفترة أو الحالة أو الحيازة تلقائيًا. الإلغاء والتمديد يحتاجان سياسة واعتمادًا تشغيليًا منفصلًا.</p></div><div className="customer-follow-up-actions"><button type="button" className="button button-outline" disabled={Boolean(order.cancellationFollowUp) || ["finished", "cancelled"].includes(order.status)} onClick={() => onRequestCancellation(order.id)}>{order.cancellationFollowUp ? order.cancellationFollowUp.status === "under_review" ? "الإلغاء قيد المراجعة" : "وصل طلب مراجعة الإلغاء" : "طلب مراجعة الإلغاء"}</button>{order.assignmentStatus === "active" && order.periodEnd ? <label className="field"><span>تاريخ نهاية مقترح للتمديد</span><input type="date" min={order.periodEnd} value={extensionEnd} onChange={(event) => setExtensionEnd(event.target.value)} /></label> : null}{order.assignmentStatus === "active" && order.periodEnd ? <button type="button" className="button button-outline" disabled={!extensionEnd || Boolean(order.extensionFollowUp && order.extensionFollowUp.status !== "conflict")} onClick={() => onRequestExtension(order.id, extensionEnd)}>طلب مراجعة التمديد</button> : null}</div>{order.cancellationFollowUp ? <Notice tone="info">طلب الإلغاء {order.cancellationFollowUp.status === "requested" ? "وصل وينتظر المراجعة" : "قيد المراجعة"}. لم تتغير حالة الطلب أو التخصيص أو الحيازة.</Notice> : null}{order.extensionFollowUp ? <Notice tone={order.extensionFollowUp.status === "conflict" ? "warning" : "info"}>{order.extensionFollowUp.status === "conflict" ? "يتعارض التاريخ المقترح مع التزام محفوظ؛ لم تُمدد الفترة الحالية." : order.extensionFollowUp.status === "under_review" ? "طلب التمديد قيد المراجعة، والفترة الحالية كما هي." : "وصل طلب التمديد للمراجعة. لا يُعد التمديد مؤكدًا."}</Notice> : null}</section>
           <div className="customer-order-payment-preview"><div><strong>{order.paymentSimulationStatus === "previewed" ? "تم استعراض خيارات الدفع في المعاينة" : "خطوة الدفع غير متصلة"}</strong><small>لا يتم تحصيل أي مبلغ، ولا تتغير حالة الدفع المسجلة.</small></div>{order.paymentSimulationStatus === "previewed" ? <Badge tone="neutral">معاينة فقط</Badge> : <button type="button" className="button button-outline" onClick={() => onPreviewPayment(order.id)}>استعراض خيارات الدفع <Icon name="wallet" size={15} /></button>}</div>
           <div className="customer-order-detail-actions"><Link href="/account/support" className="button button-outline"><Icon name="message" size={16} /> تواصلي مع مركز المساعدة</Link><Link href="/account" className="text-link">العودة إلى طلباتي <Icon name="arrow" size={15} /></Link></div>
        </div>
        <aside className="customer-order-side-v2">
          <section className="order-side-worker-card">{worker ? <Link href={`/workers/${worker.id}`} className="order-side-worker-link"><Portrait worker={worker} size="small" /><span><small>الملف المختار في الطلب</small><strong>{worker.name}</strong><em>{worker.nationality} · {worker.experienceYears} سنوات خبرة</em></span><Icon name="arrow" size={15} /></Link> : <div className="order-side-worker-link"><span className="order-side-empty-icon"><Icon name="users" /></span><span><small>العاملة</small><strong>لم يتم اختيار ملف</strong><em>لا يوجد تخصيص فعلي</em></span></div>}<div className="order-side-summary"><span>الخدمة</span><strong>{service?.name ?? "طلب خدمة"}</strong></div><div className="order-side-summary"><span>القيمة المعروضة</span><strong>{order.totalLabel}</strong><small>قيمة توضيحية وليست مبلغًا مستحقًا</small></div><div className="order-side-summary"><span>الدفع</span><strong>{paymentLabel}</strong></div><div className="order-side-summary"><span>وسيلة معاينة</span><strong>{order.paymentMethod ? paymentMethod : "غير محددة"}</strong></div></section>
          <section className="order-side-next"><span className="eyebrow">الخطوة التالية</span><h2>{order.assignmentStatus === "active" && order.actualReturnStatus === "with_customer" ? "التواصل مع الفريق" : order.status === "submitted" || order.status === "under_review" ? "انتظار المراجعة" : "متابعة السجل"}</h2><p>{nextAction}</p><Link href={order.assignmentStatus === "active" ? "/account/support" : "/services"} className="button button-primary button-wide">{order.assignmentStatus === "active" ? "فتح مركز المساعدة" : "استعراض الخدمات"} <Icon name="arrow" /></Link></section>
          <Notice tone={order.actualReturnStatus === "with_customer" ? "warning" : "info"}>{order.actualReturnStatus === "with_customer" ? "الحيازة قائمة حتى التحقق من الاستلام الفعلي. انتهاء الفترة لا يغيّر حالة العاملة." : "تُحفظ معلومات الطلب محليًا في هذا المتصفح."}</Notice>
        </aside>
      </div>
    </main>
  );
}
function ContractPage({ path, state }: Pick<PublicPageProps, "path" | "state">) {
  const orderId = path.split("/").filter(Boolean).at(-1);
  const order = state.orders.find((item) => item.id === orderId);
  const service = order ? serviceById(state.services, order.serviceId) : undefined;
  if (!order) return <main className="page-container page-content"><EmptyState title="الطلب غير موجود" description="لا يوجد سجل عقد مرتبط بالطلب المطلوب." action={<Link href="/account" className="button button-primary">العودة إلى الحساب</Link>} /></main>;
  const contractStatus = order.contractStatus === "none" ? "لا يوجد عقد مسجل" : order.contractStatus === "draft" ? "مسودة في سجل العرض" : order.contractStatus === "issued" ? "إصدار مسجل" : order.contractStatus === "approved" ? "اعتماد مسجل في بيانات العرض" : "منتهي في سجل العرض";
  const worker = state.workers.find((item) => item.id === order.requestedWorkerId);
  return <main className="page-container page-content contract-workspace">
    <div className="breadcrumbs"><Link href="/account">حسابي</Link><Icon name="chevron" size={14} /><Link href={`/account/orders/${order.id}`}>{order.id}</Link><Icon name="chevron" size={14} /><span>معاينة المستند</span></div>
    <header className="contract-workspace-heading"><div><span className="eyebrow">المستندات · {order.id}</span><h1>ملخص الطلب</h1><p>حالة السجل: {contractStatus} · {service?.name ?? "طلب خدمة"}</p></div><div className="button-row"><button type="button" className="button button-outline" onClick={() => window.print()}>طباعة المعاينة <Icon name="file" size={15} /></button><Link href={`/account/orders/${order.id}`} className="button button-outline">تفاصيل الطلب <Icon name="arrow" size={15} /></Link></div></header>
    <DemoOrderPreview order={order} serviceName={service?.name ?? "طلب خدمة"} workerName={worker?.name} />
    <Notice tone="warning">هذه معاينة توضيحية للبيانات المحفوظة، وليست عقدًا أو عرض سعر معتمدًا أو إثبات دفع. لا تتضمن شروطًا قانونية أو توقيعًا إلكترونيًا.</Notice>
  </main>;
}

function CustomerContractsPage({ state }: { state: DemoState }) {
  const sampleCustomerName = state.orders.find((order) => order.id === "AN-2504")?.customerName;
  const orders = state.orders.filter((order) =>
    (order.createdByCurrentCustomer || order.customerName === sampleCustomerName) && order.contractStatus !== "none",
  );
  const statusLabel = (status: DemoState["orders"][number]["contractStatus"]) =>
    status === "draft" ? "مسودة في سجل العرض"
      : status === "issued" ? "إصدار مسجل في العرض"
        : status === "approved" ? "اعتماد مسجل في بيانات العرض"
          : "منتهي في سجل العرض";

  return <main className="page-container page-content customer-contracts-page">
    <div className="breadcrumbs"><Link href="/account">حسابي</Link><Icon name="chevron" size={14} /><span>العقود والمستندات</span></div>
    <PageIntro eyebrow="مساحة العميل" title="العقود والمستندات" description="راجعي حالة السجلات المرتبطة بطلباتك. هذه المعاينة لا تحتوي على مستند قانوني أو توقيع إلكتروني." side={<Link href="/account#requests" className="button button-outline">العودة إلى طلباتي <Icon name="arrow" size={15} /></Link>} />
    {orders.length ? <section className="customer-contract-list" aria-label="العقود المرتبطة بالطلبات">{orders.map((order) => {
      const service = serviceById(state.services, order.serviceId);
      return <article className="customer-contract-row panel-card" key={order.id}>
        <span className="customer-contract-icon"><Icon name="file" size={20} /></span>
        <div className="customer-contract-main"><span className="eyebrow">{order.id} · {service?.name ?? "طلب خدمة"}</span><h2>{statusLabel(order.contractStatus)}</h2><p>{order.periodStart ? `${formatDemoDate(order.periodStart)}${order.periodEnd ? ` — ${formatDemoDate(order.periodEnd)}` : ""}` : "الفترة تحدد بعد مراجعة الطلب"}</p></div>
        <Badge tone={order.contractStatus === "approved" ? "success" : "warning"}>{order.contractStatus === "approved" ? "حالة مسجلة" : "قيد المعاينة"}</Badge>
        <Link href={`/account/contracts/${order.id}`} className="button button-outline">عرض الحالة <Icon name="arrow" size={15} /></Link>
      </article>;
    })}</section> : <EmptyState title="لا توجد سجلات عقود بعد" description="ستظهر هنا حالة المستندات المرتبطة بطلباتك عند توفرها في بيانات العرض." action={<Link href="/account#requests" className="button button-primary">العودة إلى الطلبات <Icon name="arrow" /></Link>} />}
    <Notice>حالة السجل لا تثبت وجود عقد معتمد أو توقيع ملزم. راجعي صفحة الطلب لمعرفة بقية الحالات بصورة منفصلة.</Notice>
  </main>;
}

function SupportPage({ state, onSendMessage, onToast }: Pick<PublicPageProps, "state" | "onSendMessage" | "onToast">) {
  const [message, setMessage] = useState("");
  const [subject, setSubject] = useState("");
  const [orderId, setOrderId] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [creating, setCreating] = useState(false);
  const customerId = state.currentCustomerId;
  const customerOrders = state.orders.filter((order) => order.customerId === customerId);
  const conversations = state.supportConversations.filter((conversation) => conversation.customerId === customerId);
  const selected = conversations.find((conversation) => conversation.id === selectedId) ?? conversations[0];
  const send = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!message.trim()) return;
    if (!customerId) {
      onToast("أنشئي حساب معاينة محليًا قبل بدء محادثة.");
      return;
    }
    onSendMessage({
      sender: "customer",
      message,
      ...(!creating && selected ? { conversationId: selected.id } : {}),
      ...(creating && orderId ? { orderId } : {}),
      ...(creating && subject.trim() ? { subject: subject.trim() } : {}),
    });
    setMessage("");
    setSubject("");
    setOrderId("");
    setCreating(false);
    onToast("حُفظت الرسالة على هذا الجهاز.");
  };
  return <main className="page-container page-content support-content">
    <PageIntro eyebrow="مركز المساعدة" title="متابعة رسائلك" description="راجعي المحادثات المرتبطة بحساب العرض. لا تُرسل الرسائل خارج هذا الجهاز." />
    <div className="customer-support-layout">
      <section className="customer-support-threads panel-card" aria-label="محادثات الحساب">
        <div className="panel-heading"><div><span className="eyebrow">محادثاتك</span><h2>{conversations.length} محادثة</h2></div><button type="button" className="button button-outline button-compact" onClick={() => { setCreating(true); setSelectedId(""); }}>استفسار جديد</button></div>
        {conversations.length ? <div className="customer-support-thread-list">{conversations.map((conversation) => <button type="button" key={conversation.id} className={`customer-support-thread ${selected?.id === conversation.id && !creating ? "is-selected" : ""}`} onClick={() => { setSelectedId(conversation.id); setCreating(false); }}><span><strong>{conversation.subject}</strong><small>{conversation.orderId ? `الطلب ${conversation.orderId}` : "استفسار عام"} · {conversation.messages.length} رسائل</small></span><Badge tone={conversation.status === "open" ? "warning" : "neutral"}>{conversation.status === "open" ? "مفتوحة" : "مغلقة"}</Badge></button>)}</div> : <EmptyState title="لا توجد محادثات بعد" description="ابدئي استفسارًا جديدًا وسيظهر هنا في بيانات هذا المتصفح." />}
      </section>
      <section className="support-chat customer-support-chat">
        <div className="chat-heading"><span className="chat-avatar">AN</span><div><strong>{creating ? "استفسار جديد" : selected?.subject ?? "ابدئي محادثة"}</strong><small>{selected?.orderId && !creating ? `الطلب ${selected.orderId} · ` : ""}معاينة محفوظة على هذا الجهاز</small></div>{selected && !creating ? <Badge tone={selected.status === "open" ? "warning" : "neutral"}>{selected.status === "open" ? "مفتوحة" : "مغلقة"}</Badge> : null}</div>
        {creating ? <div className="customer-support-compose-fields"><label className="field"><span>موضوع الاستفسار</span><input value={subject} maxLength={80} onChange={(event) => setSubject(event.target.value)} placeholder="مثال: سؤال عن طلب قائم" /></label><label className="field"><span>طلب مرتبط، اختياري</span><select value={orderId} onChange={(event) => setOrderId(event.target.value)}><option value="">استفسار عام</option>{customerOrders.map((order) => <option value={order.id} key={order.id}>{order.id} · {serviceById(state.services, order.serviceId)?.name ?? "طلب خدمة"}</option>)}</select></label></div> : null}
        <div className="chat-messages" aria-live="polite">{selected && !creating ? selected.messages.map((item) => <div key={item.id} className={`chat-message ${item.sender === "staff" ? "chat-message-staff" : "chat-message-customer"}`}><p>{item.message}</p><small>{item.sender === "staff" ? "فريق العناية" : "أنت"} · {item.createdLabel}</small></div>) : <p className="customer-support-empty">{creating ? "اكتبي رسالتك لبدء محادثة محلية." : "اختاري محادثة أو ابدئي استفسارًا جديدًا."}</p>}</div>
        {selected?.status === "closed" && !creating ? <Notice>أُغلقت هذه المحادثة في بيانات العرض. ابدئي استفسارًا جديدًا إذا رغبتِ في المتابعة.</Notice> : null}
        <form className="chat-form" onSubmit={send}><label htmlFor="support-message" className="sr-only">رسالتك</label><input id="support-message" value={message} maxLength={500} onChange={(event) => setMessage(event.target.value)} placeholder="اكتبي رسالتك" disabled={!creating && selected?.status === "closed"} /><button type="submit" className="button button-primary" disabled={!message.trim() || (!creating && selected?.status === "closed")}>إرسال <Icon name="arrow" /></button></form>
      </section>
    </div>
    <Notice>هذه محادثات محلية للمعاينة وليست قناة دعم متصلة أو سجلًا محفوظًا على خادم.</Notice>
  </main>;
}

export function PublicRoute(props: PublicPageProps) {
  const path = props.path;
  if (path === "/" || path === "") return <HomePage state={props.state} />;
  if (path === "/services") return <ServicesPage state={props.state} />;
  if (path === "/workers") return <WorkersPage state={props.state} />;
  if (path.startsWith("/workers/")) return <WorkerProfilePage path={path} state={props.state} />;
  if (path === "/book" || path.startsWith("/book/")) return <BookingPage path={path} state={props.state} onRoleChange={props.onRoleChange} onSubmitRequest={props.onSubmitRequest} />;
  if (path === "/login") return <LoginPage onRoleChange={props.onRoleChange} />;
  if (path === "/register") return <RegisterPage onCreateAccount={props.onCreateAccount} />;
  if (path === "/account") return <AccountPage state={props.state} onRequestReturn={props.onRequestReturn} />;
  if (path === "/account/profile") return <CustomerProfilePage state={props.state} onUpdateCustomer={props.onUpdateCustomer} onToast={props.onToast} />;
  if (path.startsWith("/account/orders/")) return <CustomerOrderPage path={path} state={props.state} onRequestReturn={props.onRequestReturn} onRequestCancellation={props.onRequestCancellation} onRequestExtension={props.onRequestExtension} onPreviewPayment={props.onPreviewPayment} />;
  if (path === "/account/contracts") return <CustomerContractsPage state={props.state} />;
  if (path.startsWith("/account/contracts/")) return <ContractPage path={path} state={props.state} />;
  if (path === "/account/support") return <SupportPage state={props.state} onSendMessage={props.onSendMessage} onToast={props.onToast} />;
  return <main className="page-container page-content"><EmptyState title="الصفحة غير موجودة" description="لم نعثر على الصفحة المطلوبة." action={<Link href="/" className="button button-primary">العودة للرئيسية</Link>} /></main>;
}
