"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui";
import { PlatformApiError, RENTAL_PERIOD_OPTIONS, platformApi } from "@/lib/platform-api";
import { formatDemoAmount } from "@/lib/rental-pricing";
import type { PublicWorker, RentalPeriodUnit } from "@/lib/platform-api";

type PeriodContext = { service_id: string; starts_at: string; ends_at: string };
type ProfileTab = "profile" | "services" | "pricing" | "documents";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function errorMessage(error: unknown) {
  if (error instanceof PlatformApiError && error.status === 404) return "لم يعد هذا الملف منشورًا. عودي إلى قائمة العاملات لتحديث النتائج.";
  return error instanceof Error ? error.message : "تعذر تحميل ملف العاملة الآن.";
}

function unitLabel(unit: RentalPeriodUnit) {
  return RENTAL_PERIOD_OPTIONS.find((option) => option.value === unit)?.shortLabel ?? unit;
}

export function PublicWorkerProfilePage({ workerId }: { workerId: string }) {
  const [worker, setWorker] = useState<PublicWorker | null>(null);
  const [period, setPeriod] = useState<PeriodContext | null>(null);
  const [tab, setTab] = useState<ProfileTab>("profile");
  const [serviceId, setServiceId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const params = new URLSearchParams(window.location.search);
      const service = params.get("service") || "";
      const startsAt = params.get("starts_at") || "";
      const endsAt = params.get("ends_at") || "";
      try {
        let result: PublicWorker;
        if (service && startsAt && endsAt) {
          const context = { service_id: service, starts_at: startsAt, ends_at: endsAt };
          result = await platformApi.workerProfile(workerId, context);
          if (active) setPeriod(context);
        } else {
          result = await platformApi.workerDirectoryProfile(workerId);
        }
        if (active) {
          setWorker(result);
          setServiceId(service && result.rental_services.some((item) => item.id === service) ? service : result.rental_services[0]?.id || "");
          if (window.location.hash === "#worker-periods") setTab("services");
        }
      } catch (reason) {
        if (active) setError(errorMessage(reason));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [workerId]);

  useEffect(() => {
    if (tab !== "services" || window.location.hash !== "#worker-periods") return;
    document.getElementById("worker-periods")?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [tab]);

  const selectedService = useMemo(() => worker?.rental_services.find((item) => item.id === serviceId) ?? null, [worker, serviceId]);
  const modes = worker?.rental_period_units ?? [];
  const bookingHref = useMemo(() => {
    const params = new URLSearchParams({ worker: workerId });
    if (serviceId) params.set("service", serviceId);
    if (period?.starts_at) params.set("starts_at", period.starts_at);
    if (period?.ends_at) params.set("ends_at", period.ends_at);
    return `/book?${params.toString()}`;
  }, [workerId, serviceId, period]);
  const resultsHref = period
    ? `/workers?${new URLSearchParams({ service: period.service_id, starts_at: period.starts_at, ends_at: period.ends_at }).toString()}`
    : "/workers";

  if (loading) return <main className="page-container page-content customer-worker-profile-page" role="status">جارٍ تحميل ملف العاملة…</main>;
  if (!worker || error) return <main className="page-container page-content customer-worker-profile-page"><header className="customer-journey-heading"><span className="eyebrow">ملفات العاملات</span><h1>تعذر عرض الملف</h1><p>{error || "الملف غير متاح حاليًا."}</p></header><Link className="button button-primary" href="/workers">العودة إلى قائمة العاملات</Link></main>;

  return <main className="page-container page-content worker-profile-experience">
    <nav className="worker-profile-breadcrumb" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><Icon name="chevron" size={13}/><Link href={resultsHref}>العاملات</Link><Icon name="chevron" size={13}/><span>{worker.public_name}</span></nav>

    <section className="worker-profile-hero" aria-labelledby="worker-profile-name">
      <div className="worker-profile-main">
        <div className="worker-profile-copy">
          <div className="worker-profile-title-row"><div><span className="eyebrow">ملف عام منشور من الشركة</span><h1 id="worker-profile-name">{worker.public_name}</h1><p className="worker-profile-occupation">{worker.occupation || "عاملة منزلية"} · {worker.nationality}</p></div><span className="worker-review-state"><i/>التوفر يحتاج مراجعة</span></div>
          <p className="worker-profile-intro">{worker.biography || "استعرضي بيانات الخبرة والمهارات المنشورة، ثم ارسلي طلبًا لمراجعته مع الشركة."}</p>
          <div className="worker-profile-fact-strip">
            <div><Icon name="users" size={20}/><span>الخبرة</span><strong>{worker.experience_years.toLocaleString("ar-SA-u-nu-latn")} {worker.experience_years === 1 ? "سنة" : "سنوات"}</strong></div>
            <div><Icon name="message" size={20}/><span>اللغات</span><strong>{worker.languages.length ? worker.languages.join("، ") : "غير مذكورة"}</strong></div>
            <div><Icon name="services" size={20}/><span>الخدمات المنشورة</span><strong>{worker.rental_services.length.toLocaleString("ar-SA-u-nu-latn")}</strong></div>
          </div>
          {worker.skills.length ? <div className="worker-profile-skills"><strong>أبرز المهارات</strong><div>{worker.skills.map((skill) => <span key={skill}><Icon name="check" size={14}/>{skill}</span>)}</div></div> : null}
        </div>
        <div className="worker-profile-photo-frame">
          {worker.portrait_url ? <Image src={worker.portrait_url} alt={`الصورة المنشورة لملف ${worker.public_name}`} fill priority sizes="(max-width: 900px) 100vw, 350px" unoptimized/> : <span className="worker-profile-photo-fallback">{worker.public_name.slice(0, 1)}</span>}
          <span className="worker-profile-photo-count">01 <i>/</i> 01</span>
        </div>
      </div>

      <aside className="worker-profile-booking-card">
        <div className="worker-booking-card-head"><span className="worker-booking-card-icon"><Icon name="calendar" size={21}/></span><div><h2>احجزي هذه العاملة</h2><p>اختاري خدمة مسموحة وارسلي الفترة المطلوبة.</p></div></div>
        <div className="worker-booking-quote"><span>أسعار تجربة غير معتمدة</span>{selectedService?.rates && Object.keys(selectedService.rates).length ? <div className="worker-profile-quote-rates">{modes.map((mode) => <span key={mode}>{unitLabel(mode)} <strong>{selectedService.rates?.[mode] ? `${formatDemoAmount(Number(selectedService.rates[mode]))} ر.س` : "غير محدد"}</strong></span>)}</div> : <strong>لم يضف سعر تجريبي بعد</strong>}<small>للتجربة فقط. السعر الفعلي تحدده الشركة بعد اعتماد سياساتها.</small></div>
        {worker.rental_services.length ? <label className="field worker-profile-service-select"><span>الخدمة</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)} aria-label="اختيار الخدمة"><option value="">اختاري خدمة</option>{worker.rental_services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label> : <p className="worker-profile-no-service">لا توجد خدمة تأجير منشورة مرتبطة بهذا الملف.</p>}
        <div className="worker-profile-booking-modes"><span>المدد المسموحة</span>{modes.length ? modes.map((unit) => <span key={unit}>{unitLabel(unit)}</span>) : <small>لم تحدد الشركة مدة لهذا الملف بعد.</small>}</div>
        <Link className="button button-primary button-wide" href={bookingHref}>اختاري الفترة <Icon name="arrow" size={16}/></Link>
        <Link className="worker-profile-contact" href="/contact"><Icon name="message" size={16}/>تواصلي مع الشركة</Link>
      </aside>
    </section>

    <nav className="worker-profile-tabs" aria-label="أقسام ملف العاملة" role="tablist">
      {[{ id: "profile", label: "تفاصيل الملف الشخصي", icon: "users" }, { id: "services", label: "الخدمات والمدد", icon: "services" }, { id: "pricing", label: "السعر ومدة الخدمة", icon: "wallet" }, { id: "documents", label: "الوثائق والاعتماد", icon: "file" }].map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? "is-active" : ""} onClick={() => setTab(item.id as ProfileTab)}><Icon name={item.icon} size={18}/><span>{item.label}</span></button>)}
    </nav>

    <section className="worker-profile-tab-panel" role="tabpanel" aria-live="polite">
      {tab === "profile" ? <div className="worker-profile-detail-grid"><article className="worker-profile-detail-card worker-profile-summary"><header><Icon name="file" size={21}/><h2>نبذة مهنية</h2></header><p>{worker.biography || "لم تضف الشركة نبذة مهنية لهذا الملف."}</p><div className="worker-profile-detail-divider"/><h3>اللغات</h3><div className="worker-profile-chip-list">{worker.languages.length ? worker.languages.map((language) => <span key={language}>{language}</span>) : <small>لا توجد لغات منشورة.</small>}</div></article><article className="worker-profile-detail-card"><header><Icon name="sparkle" size={21}/><h2>المهارات الرئيسية</h2></header><div className="worker-profile-skill-list">{worker.skills.length ? worker.skills.map((skill) => <div key={skill}><Icon name="check" size={16}/>{skill}</div>) : <p>لم تضف الشركة مهارات منشورة لهذا الملف.</p>}</div></article><article className="worker-profile-advisory-card"><Icon name="info" size={20}/><div><strong>{period ? "نتيجة مرتبطة بفترة" : "التوفر غير مقيم"}</strong><p>{period ? `الاستعلام الذي فتح هذا الملف يخص ${formatDate(period.starts_at)} إلى ${formatDate(period.ends_at)}. يظل التحقق تشغيليًا واستشاريًا.` : "ملف العاملة لا يثبت التوفر أو الجاهزية. ترسل الفترة للشركة للمراجعة قبل أي التزام."}</p></div></article></div> : null}
      {tab === "services" ? <div id="worker-periods" className="worker-profile-detail-card worker-profile-services-panel"><header><Icon name="services" size={21}/><h2>الخدمات والفترات المسموحة</h2></header><p>تعرض هذه القائمة ما ربطته الشركة بالملف. ظهور الخيار لا يعني تأكيد التوفر للفترة المختارة.</p><div className="worker-profile-service-list">{worker.rental_services.map((service) => <article key={service.id}><div><span className="worker-service-mark"><Icon name="home" size={19}/></span><div><h3>{service.name}</h3><p>{service.summary || "خدمة منشورة من الشركة."}</p></div></div><div className="worker-profile-service-modes">{modes.length ? modes.map((unit) => <span key={unit}><Icon name="check" size={13}/>{unitLabel(unit)}</span>) : <small>لم تحدد الشركة مددًا لهذا الملف.</small>}</div></article>)}{!worker.rental_services.length ? <p className="worker-profile-no-service">لا توجد خدمات تأجير مرتبطة بهذا الملف.</p> : null}</div></div> : null}
      {tab === "pricing" ? <div className="worker-profile-detail-card worker-profile-pricing-panel"><header><Icon name="wallet" size={21}/><h2>أسعار التجربة</h2></header><p>هذه أرقام اختبار قابلة للتعديل من إدارة ملف العاملة، وليست أسعارًا تجارية معتمدة أو مبالغ مستحقة.</p>{selectedService ? <div className="worker-profile-rate-grid">{modes.map((mode) => <article key={mode}><span>{unitLabel(mode)}</span><strong>{selectedService.rates?.[mode] ? `${formatDemoAmount(Number(selectedService.rates[mode]))} ر.س` : "غير محدد"}</strong><small>{selectedService.name}</small></article>)}</div> : <p>اختاري خدمة من بطاقة الحجز لعرض أسعارها التجريبية.</p>}</div> : null}
      {tab === "documents" ? <div className="worker-profile-detail-card worker-profile-policy-panel"><span className="worker-policy-icon"><Icon name="shield" size={24}/></span><div><span className="eyebrow">الخصوصية والاعتماد</span><h2>بيانات الملف المنشورة فقط</h2><p>تُعرض المعلومات التي نشرتها الشركة ضمن الملف العام. لا تُعرض وثائق الهوية أو الإقامة أو المرفقات الخاصة في هذه الصفحة.</p><p className="worker-profile-policy-note">لا يظهر في هذا الملف تصنيف تحقق أو اعتماد غير موجود في بيانات الشركة.</p></div></div> : null}
    </section>

    <aside className="worker-profile-bottom-note"><Icon name="shield" size={18}/><p>إرسال طلب لا ينشئ حجزًا مؤكدًا أو عقدًا أو دفعة. تراجع الشركة الخدمة والفترة والتوفر والجاهزية قبل اتخاذ أي إجراء تشغيلي.</p></aside>
  </main>;
}
