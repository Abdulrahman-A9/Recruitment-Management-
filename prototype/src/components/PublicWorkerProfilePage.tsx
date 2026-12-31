"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui";
import { PlatformApiError, platformApi } from "@/lib/platform-api";
import type { PublicWorker } from "@/lib/platform-api";

type PeriodContext = { service_id: string; starts_at: string; ends_at: string };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function errorMessage(error: unknown) {
  if (error instanceof PlatformApiError && error.status === 404) return "لم يعد هذا الملف منشورًا. عودي إلى قائمة العاملات لتحديث النتائج.";
  return error instanceof Error ? error.message : "تعذر تحميل ملف العاملة الآن.";
}

export function PublicWorkerProfilePage({ workerId }: { workerId: string }) {
  const [worker, setWorker] = useState<PublicWorker | null>(null);
  const [period, setPeriod] = useState<PeriodContext | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const params = new URLSearchParams(window.location.search);
      const serviceId = params.get("service") || "";
      const startsAt = params.get("starts_at") || "";
      const endsAt = params.get("ends_at") || "";
      const anyContext = Boolean(serviceId || startsAt || endsAt);
      try {
        if (anyContext && (!serviceId || !startsAt || !endsAt)) {
          throw new Error("لاكتشاف التوفر المرتبط بفترة، أدخلي الخدمة والبداية والنهاية معًا.");
        }
        if (anyContext) {
          const context = { service_id: serviceId, starts_at: startsAt, ends_at: endsAt };
          const result = await platformApi.workerProfile(workerId, context);
          if (active) { setPeriod(context); setWorker(result); }
        } else {
          const result = await platformApi.workerDirectoryProfile(workerId);
          if (active) setWorker(result);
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

  if (loading) return <main className="page-container page-content" role="status">جارٍ تحميل ملف العاملة…</main>;
  if (!worker || error) return <main className="page-container page-content"><header className="customer-journey-heading"><span className="eyebrow">ملفات العاملات</span><h1>تعذر عرض الملف</h1><p>{error || "الملف غير متاح حاليًا."}</p></header><Link className="button button-primary" href="/workers">العودة إلى العاملات</Link></main>;

  const directoryOnly = !period;
  const resultsHref = period
    ? `/workers?${new URLSearchParams({ service: period.service_id, starts_at: period.starts_at, ends_at: period.ends_at }).toString()}`
    : "/workers";
  const bookingHref = period
    ? `/book?${new URLSearchParams({ service: period.service_id, starts_at: period.starts_at, ends_at: period.ends_at, worker: worker.id, step: "3" }).toString()}`
    : "/services";

  return <main className="page-container page-content customer-worker-profile-page">
    <nav className="live-service-breadcrumb" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><Icon name="chevron" size={13}/><Link href={resultsHref}>العاملات</Link><Icon name="chevron" size={13}/><span>{worker.public_name}</span></nav>
    <section className="customer-worker-profile-card">
      <div className="customer-worker-profile-photo">{worker.portrait_url ? <Image src={worker.portrait_url} alt={`ملف ${worker.public_name}`} fill priority sizes="(max-width: 760px) 100vw, 460px" unoptimized/> : <span>{worker.public_name.slice(0, 1)}</span>}</div>
      <div className="customer-worker-profile-info"><span className="eyebrow">{worker.nationality}</span><h1>{worker.public_name}</h1><p className="customer-worker-profile-lead">{worker.experience_years.toLocaleString("ar-SA-u-nu-latn")} سنوات خبرة</p><p>{worker.biography || "تفاصيل الملف المهني المنشورة من الشركة."}</p>
        <dl className="customer-worker-facts"><div><dt>اللغات</dt><dd>{worker.languages.join("، ") || "غير مذكورة"}</dd></div><div><dt>المهارات</dt><dd>{worker.skills.length ? worker.skills.join("، ") : "لا توجد مهارات منشورة"}</dd></div>{period ? <div><dt>الفترة المطلوبة</dt><dd>{formatDate(period.starts_at)} — {formatDate(period.ends_at)}</dd></div> : null}</dl>
        <div className="customer-journey-alert"><Icon name="info" size={18}/><p>{directoryOnly ? "استعراض الملف لا يحدد التوفر. يلزم اختيار خدمة وفترة لإجراء استعلام مرتبط، كما تراجع الشركة الجاهزية والتعارضات قبل أي تخصيص." : "نتيجة الملف مرتبطة بالخدمة والفترة المحددتين، لكنها لا تؤكد التوفر أو الجاهزية أو التخصيص. تعتمد الشركة الطلب بعد المراجعة التشغيلية."}</p></div>
        <div className="customer-worker-profile-actions">{period ? <Link className="button button-primary" href={bookingHref}>اختيارها ومتابعة الطلب <Icon name="arrow" size={16}/></Link> : <Link className="button button-primary" href={bookingHref}>اختيار خدمة ومتابعة الطلب <Icon name="arrow" size={16}/></Link>}<Link className="button button-outline" href={resultsHref}>العودة إلى العاملات</Link></div>
      </div>
    </section>
  </main>;
}
