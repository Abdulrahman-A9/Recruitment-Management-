import Image from "next/image";
import Link from "next/link";
import type { PublicWorker } from "@/lib/platform-api";

export type WorkerPeriodContext = { service_id: string; starts_at: string; ends_at: string };

export function PublicWorkerCard({
  worker,
  query,
  onChoose,
  selected = false,
}: {
  worker: PublicWorker;
  query?: WorkerPeriodContext;
  onChoose?: () => void;
  selected?: boolean;
}) {
  const hasRentalModes = worker.rental_period_units.length > 0;
  const detailsHref = query
    ? `/workers/${encodeURIComponent(worker.id)}?${new URLSearchParams({ service: query.service_id, starts_at: query.starts_at, ends_at: query.ends_at })}`
    : `/workers/${encodeURIComponent(worker.id)}`;

  return <article className={`customer-worker-card ${selected ? "is-selected" : ""}`}>
    <Link className="customer-worker-photo" href={detailsHref} aria-label={`عرض تفاصيل ${worker.public_name}`}>
      {worker.portrait_url ? <Image src={worker.portrait_url} alt={`ملف ${worker.public_name}`} fill sizes="(max-width: 700px) 45vw, 230px" unoptimized/> : <span>{worker.public_name.slice(0, 1)}</span>}
      <span className="live-review-badge">{worker.availability.status === "not_assessed" ? "التوفر غير محدد" : "تحتاج مراجعة"}</span>
    </Link>
    <div className="customer-worker-card-body">
      <span className="eyebrow">{worker.nationality}</span>
      <h3>{worker.public_name}</h3>
      <p>{worker.experience_years} سنوات خبرة</p>
      {worker.languages.length ? <p className="customer-worker-language">اللغات: {worker.languages.join("، ")}</p> : null}
      {worker.skills.length ? <div className="live-worker-tags">{worker.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}</div> : null}
      <p className="customer-journey-boundary">{query ? "النتيجة مرتبطة بالفترة ولا تؤكد التوفر أو التخصيص." : "استعراض الملف لا يحدد التوفر؛ يلزم اختيار خدمة وفترة للمراجعة."}</p>
      <div className="customer-worker-actions">
        <Link className="button button-outline button-compact" href={detailsHref}>تفاصيل العاملة</Link>
        {onChoose ? <button className="button button-primary button-compact" type="button" disabled={!hasRentalModes} title={!hasRentalModes ? "لم تحدد الشركة مدة خدمة لهذا الملف" : undefined} onClick={onChoose}>{selected ? "تم الاختيار المبدئي" : hasRentalModes ? "اختيار مبدئي" : "لا توجد مدة محددة"}</button> : null}
      </div>
    </div>
  </article>;
}
