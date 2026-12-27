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
  const [s