"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { PlatformApiError, platformApi } from "@/lib/platform-api";
import { RENTAL_PERIOD_OPTIONS } from "@/lib/platform-api";
import type { ApiPage, CustomerProfile, PlatformUser, PublicRentalService, PublicService, PublicWorker, RentalPeriodUnit, WorkerDirectoryPage, WorkerSearchPage } from "@/lib/platform-api";
import { PublicWorkerCard } from "@/components/PublicWorkerCard";
import { isFutureInterval } from "@/lib/period-validation";

type JourneyAccount = CustomerProfile | PlatformUser | null;
type CustomerJourneyAccount = CustomerProfile | (PlatformUser & { role: "customer" });
type PaymentPreference = "" | "cash_at_office" | "electronic";
type WorkerPeriod = { service_id: string; starts_at: string; ends_at: string };

function isCustomer(account: JourneyAccount): account is CustomerJourneyAccount {
  return Boolean(account && (!("role" in account) || account.role === "customer"));
}

function customerName(account: CustomerJourneyAccount) {
  return "full_name" in account ? account.full_name : account.fullName;
}

function customerPhone(account: CustomerJourneyAccount) {
  return "phone" in account ? account.phone : "";
}

function asLocalDateTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function asIso(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) throw new Error("تحققي من التاريخ والوقت المحددين.");
  return date.toISOString();
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function apiError(error: unknown) {
  if (error instanceof PlatformApiError) {
    if (error.status === 400) return error.message || "راجعي الخدمة والفترة المدخلة.";
    if (error.status === 401 || error.status === 403) return "سجلي الدخول بحساب عميل لمتابعة الطلب.";
    if (error.status === 404) return "لم يعد هذا الملف منشورًا لهذه الخدمة. أعيدي البحث عن العاملات.";
    if (error.status === 409) return "وصل الطلب إلى الخادم بحالة مختلفة. افتحي حسابك للتحقق قبل إعادة الإرسال.";
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "تعذر الوصول إلى الخادم. حاولي مرة أخرى بعد التحقق من الاتصال.";
}

function periodQuery(serviceId: string, startsAt: string, endsAt: string) {
  return { service_id: serviceId, starts_at: asIso(startsAt), ends_at: asIso(endsAt) };
}

function bookingHref(query: WorkerPeriod, workerId?: string) {
  const params = new URLSearchParams({ service: query.service_id, starts_at: query.starts_at, ends_at: query.ends_at, step: "3" });
  if (workerId) params.set("worker", workerId);
  return `/book?${params.toString()}`;
}

function JourneyHeading({ title, description }: { title: string; description: string }) {
  return <header className="customer-journey-heading"><span className="eyebrow">رحلة طلب واضحة</span><h1>{title}</h1><p>{description}</p></header>;
}

function JourneySteps({ current, recruitment = false }: { current: number; recruitment?: boolean }) {
  const labels = recruitment ? ["الخدمة", "بيانات الطلب", "المراجعة والإرسال"] : ["الخدمة والفترة", "العاملة", "بيانات العميل", "المراجعة والسداد"];
  return <ol className={`customer-journey-steps ${recruitment ? "is-recruitment" : ""}`} aria-label="مراحل الطلب">
    {labels.map((label, index) => <li className={index + 1 === current ? "is-current" : index + 1 < current ? "is-complete" : ""} key={label} aria-current={index + 1 === current ? "step" : undefined}><span>{index + 1 < current ? "✓" : String(index + 1).padStart(2, "0")}</span><strong>{label}</strong></li>)}
  </ol>;
}

export function CustomerWorkerSearchPage() {
  const [services, setServices] = useState<PublicRentalService[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [filters, setFilters] = useState({ nationality: "", occupation: "", skill: "", min_experience: "", max_experience: "" });
  const [page, setPage] = useState<WorkerSearchPage | WorkerDirectoryPage | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const requestedService = params.get("service") || "";
        const requestedStart = asLocalDateTime(params.get("starts_at"));
        const requestedEnd = asLocalDateTime(params.get("ends_at"));
        const searchValue = params.get("q") || "";
        const initialFilters = {
          nationality: params.get("nationality") || "",
          occupation: params.get("occupation") || "",
          skill: params.get("skill") || "",
          min_experience: params.get("min_experience") || "",
          max_experience: params.get("max_experience") || "",
        };
        const workerRequest = requestedService && requestedStart && requestedEnd
          ? platformApi.workers({ ...periodQuery(requestedService, requestedStart, requestedEnd), q: searchValue, ...initialFilters })
          : platformApi.workerDirectory({ q: searchValue, ...initialFilters });
        const pageResult = await workerRequest;
        if (!active) return;
        setServiceId(requestedService);
        setStartsAt(requestedStart);
        setEndsAt(requestedEnd);
        setSearch(searchValue);
        setAppliedSearch(searchValue);
        setFilters(initialFilters);
        setPage(pageResult);
        if (Array.isArray(pageResult.rental_services)) {
          setServices(pageResult.rental_services);
        } else {
          // Keep the page usable while a rolling deploy still serves the older API shape.
          const catalog = await platformApi.services();
          if (active) setServices(catalog.results.filter((service) => service.kind === "rental"));
        }
      } catch (reason) {
        if (active) setError(apiError(reason));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const searchWorkers = async (event?: React.FormEvent, targetPage = 1, term = search, selectedFilters = filters) => {
    event?.preventDefault();
    setError("");
    const hasPeriodContext = Boolean(serviceId || startsAt || endsAt);
    if (hasPeriodContext && (!serviceId || !startsAt || !endsAt)) {
      setError("للبحث حسب الفترة، اختاري خدمة التأجير والبداية والنهاية. ويمكنك تركها فارغة لاستعراض الملفات.");
      return;
    }
    if (hasPeriodContext && !isFutureInterval(startsAt, endsAt)) {
      setError("اختاري فترة مستقبلية، على أن تكون النهاية بعد البداية.");
      return;
    }
    setBusy(true);
    try {
      const result = hasPeriodContext
        ? await platformApi.workers({ ...periodQuery(serviceId, startsAt, endsAt), page: targetPage, q: term, ...selectedFilters })
        : await platformApi.workerDirectory({ page: targetPage, q: term, ...selectedFilters });
      setPage(result);
      setPageNumber(targetPage);
      setAppliedSearch(term.trim());
    } catch (reason) {
      setError(apiError(reason));
      setPage(null);
    } finally {
      setBusy(false);
    }
  };

  const query = useMemo(() => serviceId && startsAt && endsAt ? periodQuery(serviceId, startsAt, endsAt) : null, [serviceId, startsAt, endsAt]);
  const workers = page?.results || [];
  const clearFilters = () => {
    const empty = { nationality: "", occupation: "", skill: "", min_experience: "", max_experience: "" };
    setFilters(empty);
    setSearch("");
    void searchWorkers(undefined, 1, "", empty);
  };
  const filtersApplied = Boolean(appliedSearch || Object.values(filters).some(Boolean));
  return <main className="page-container page-content customer-worker-search-page">
    <JourneyHeading title="استعرضي ملفات العاملات" description="تصفحي الملفات المنشورة مباشرة. ويمكنك إضافة خدمة وفترة مستقبلية لعرض نتيجة مرتبطة بطلبك."/>
    <section className="customer-journey-panel customer-worker-search-panel" id="worker-search">
      <h2>البحث والمرشحات</h2>
      <form className="customer-journey-fields" onSubmit={(event) => searchWorkers(event, 1)}>
        <label className="field"><span>خدمة التأجير · اختيارية</span><select value={serviceId} onChange={(event) => setServiceId(event.target.value)}><option value="">كل الملفات المنشورة</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
        <label className="field"><span>بداية الفترة · اختيارية</span><input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)}/></label>
        <label className="field"><span>نهاية الفترة · اختيارية</span><input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)}/></label>
        <label className="field customer-worker-query"><span>بحث عام بالاسم أو البيانات</span><input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={120} placeholder="اكتبي اسمًا أو كلمة مفتاحية"/></label>
        <div className="customer-worker-filters" aria-label="مرشحات العاملات">
          <label className="field"><span>الجنسية</span><select value={filters.nationality} onChange={(event) => setFilters({ ...filters, nationality: event.target.value })}><option value="">كل الجنسيات</option>{(page?.filter_options.nationalities || []).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="field"><span>المهنة</span><select value={filters.occupation} onChange={(event) => setFilters({ ...filters, occupation: event.target.value })}><option value="">كل المهن</option>{(page?.filter_options.occupations || []).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="field"><span>المهارة</span><select value={filters.skill} onChange={(event) => setFilters({ ...filters, skill: event.target.value })}><option value="">كل المهارات</option>{(page?.filter_options.skills || []).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="field"><span>خبرة من (سنوات)</span><input type="number" min="0" max="60" value={filters.min_experience} onChange={(event) => setFilters({ ...filters, min_experience: event.target.value })}/></label>
          <label className="field"><span>إلى (سنوات)</span><input type="number" min="0" max="60" value={filters.max_experience} onChange={(event) => setFilters({ ...filters, max_experience: event.target.value })}/></label>
        </div>
        <button className="button button-primary" disabled={loading || busy}>{busy ? "جار البحث…" : serviceId || startsAt || endsAt ? "عرض ملفات الفترة" : "عرض العاملات"}<Icon name="search" size={16}/></button>
      </form>
      <p className="customer-journey-boundary">يمكنك التصفح دون اختيار خدمة أو تاريخ. لا تُثبت هذه الملفات التوفر؛ ويظل التوفر والتخصيص بحاجة إلى تحقق منفصل.</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </section>
    {page ? <section className="customer-worker-results" aria-live="polite"><header><div><span className="eyebrow">{"availability_scope" in page ? "ملفات منشورة" : "نتائج الفترة"}</span><h2>{page.count.toLocaleString("ar-SA-u-nu-latn")} ملف</h2><p>{query ? "النتيجة مرتبطة بالخدمة والفترة؛ لا تؤكد التوفر أو التخصيص." : "تصفحي الملفات دون اختيار خدمة أو فترة. لم يُقيّم التوفر لهذه الملفات."}</p></div>{filtersApplied ? <button type="button" className="button button-outline button-compact" onClick={clearFilters}>إعادة ضبط البحث والمرشحات</button> : null}</header>
      {workers.length ? <div className="customer-worker-grid">{workers.map((worker) => <PublicWorkerCard key={worker.id} worker={worker} query={query || undefined}/>)}</div> : <div className="live-empty-state"><span className="live-empty-illustration"><Icon name="users" size={28}/></span><div><h3>لم تظهر ملفات مطابقة</h3><p>عدّلي مرشحات البحث أو استعرضي جميع الملفات المنشورة.</p><Link className="button button-primary" href="/services">عرض الخدمات</Link></div></div>}
      {page.count > 24 ? <nav className="customer-journey-pagination" aria-label="صفحات العاملات"><button className="button button-outline button-compact" type="button" disabled={!page.previous || busy} onClick={() => void searchWorkers(undefined, Math.max(1, pageNumber - 1), appliedSearch)}>السابق</button><span>صفحة {pageNumber.toLocaleString("ar-SA-u-nu-latn")}</span><button className="button button-outline button-compact" type="button" disabled={!page.next || busy} onClick={() => void searchWorkers(undefined, pageNumber + 1, appliedSearch)}>التالي</button></nav> : null}
    </section> : null}
  </main>;
}

export function WorkerProfilePage({ workerId }: { workerId: string }) {
  const [query, setQuery] = useState<WorkerPeriod | null>(null);
  const [worker, setWorker] = useState<(PublicWorker & { advisory_only: true }) | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      await Promise.resolve();
      if (!active) return;
      const params = new URLSearchParams(window.location.search);
      const serviceId = params.get("service") || "";
      const startsAt = params.get("starts_at") || "";
      const endsAt = params.get("ends_at") || "";
      if (!serviceId || !startsAt || !endsAt) {
        setError("\u0644\u0645 \u064a\u062a\u0645 \u062a\u062d\u062f\u064a\u062f \u0627\u0644\u062e\u062f\u0645\u0629 \u0648\u0627\u0644\u0641\u062a\u0631\u0629 \u0644\u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062d\u0629. \u0627\u062e\u062a\u0627\u0631\u064a\u0647\u0645\u0627 \u0645\u0646 \u0635\u0641\u062d\u0629 \u0627\u0644\u0628\u062d\u062b \u0623\u0648\u0644\u064b\u0627.");
        setLoading(false);
        return;
      }
      const scopedQuery = { service_id: serviceId, starts_at: startsAt, ends_at: endsAt };
      setQuery(scopedQuery);
      try {
        const result = await platformApi.workerProfile(workerId, scopedQuery);
        if (active) setWorker(result);
      } catch (reason) {
        if (active) setError(apiError(reason));
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProfile();
    return () => { active = false; };
  }, [workerId]);
  if (loading) return <main className="page-container page-content" role="status">جار تحميل الملف…</main>;
  if (error || !worker || !query) return <main className="page-container page-content"><JourneyHeading title="تعذر عرض الملف" description={error || "الملف غير متاح لهذه الخدمة والفترة."}/><Link className="button button-primary" href="/workers">العودة للبحث</Link></main>;
  return <main className="page-container page-content customer-worker-profile-page"><nav className="live-service-breadcrumb" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><Icon name="chevron" size={13}/><Link href={`/workers?service=${encodeURIComponent(query.service_id)}&starts_at=${encodeURIComponent(query.starts_at)}&ends_at=${encodeURIComponent(query.ends_at)}`}>نتائج العاملات</Link><Icon name="chevron" size={13}/><span>{worker.public_name}</span></nav>
    <section className="customer-worker-profile-card"><div className="customer-worker-profile-photo">{worker.portrait_url ? <Image src={worker.portrait_url} alt={`ملف ${worker.public_name}`} fill priority sizes="(max-width: 760px) 100vw, 460px" unoptimized/> : <span>{worker.public_name.slice(0, 1)}</span>}</div><div className="customer-worker-profile-info"><span className="eyebrow">{worker.nationality}</span><h1>{worker.public_name}</h1><p className="customer-worker-profile-lead">{worker.experience_years} سنوات خبرة</p><p>{worker.biography || "تفاصيل الملف المهني المنشورة من الشركة."}</p><dl className="customer-worker-facts"><div><dt>اللغات</dt><dd>{worker.languages.join("، ") || "غير مذكورة"}</dd></div><div><dt>المهارات</dt><dd>{worker.skills.length ? worker.skills.join("، ") : "لا توجد مهارات منشورة"}</dd></div><div><dt>الفترة المطلوبة</dt><dd>{formatDate(query.starts_at)} — {formatDate(query.ends_at)}</dd></div></dl><div className="customer-journey-alert"><Icon name="info" size={18}/><p>نتيجة الملف مرتبطة بالفترة التي اخترتها، لكنها لا تؤكد التوفر أو الجاهزية أو التخصيص. تعتمد الشركة الطلب بعد المراجعة التشغيلية.</p></div><div className="customer-worker-profile-actions"><Link className="button button-primary" href={bookingHref(query, worker.id)}>اختيارها ومتابعة الطلب<Icon name="arrow" size={16}/></Link><Link className="button button-outline" href={`/workers?service=${encodeURIComponent(query.service_id)}&starts_at=${encodeURIComponent(query.starts_at)}&ends_at=${encodeURIComponent(query.ends_at)}`}>العودة للنتائج</Link></div></div></section>
  </main>;
}

export function CustomerBookingJourney({ account, accountLoaded }: { account: JourneyAccount; accountLoaded: boolean }) {
  const router = useRouter();
  const idempotencyKey = useRef<string | null>(null);
  const [services, setServices] = useState<PublicService[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [selectedWorker, setSelectedWorker] = useState<PublicWorker | null>(null);
  const [rentalPeriodUnit, setRentalPeriodUnit] = useState<RentalPeriodUnit | "">("");
  const [workers, setWorkers] = useState<ApiPage<PublicWorker> | null>(null);
  const [workerSearch, setWorkerSearch] = useState("");
  const [workerPage, setWorkerPage] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentPreference>("");
  const [nationality, setNationality] = useState("");
  const [note, setNote] = useState("");
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const loadJourney = async () => {
      await Promise.resolve();
      try {
        const result = await platformApi.services();
        if (!active) return;
        setServices(result.results);
        const params = new URLSearchParams(window.location.search);
        const requestedService = params.get("service") || "";
        const requestedStart = asLocalDateTime(params.get("starts_at"));
        const requestedEnd = asLocalDateTime(params.get("ends_at"));
        const requestedWorker = params.get("worker") || "";
        setServiceId(requestedService);
        setStartsAt(requestedStart);
        setEndsAt(requestedEnd);
        setWorkerId(requestedWorker);
        if (requestedWorker && requestedService && requestedStart && requestedEnd) {
          const profile = await platformApi.workerProfile(requestedWorker, periodQuery(requestedService, requestedStart, requestedEnd));
          if (active) { setSelectedWorker(profile); setRentalPeriodUnit(profile.rental_period_units[0] || ""); setStep(3); }
        } else {
          const requestedStep = Number(params.get("step"));
          if (requestedService && requestedStep === 3 && active) setStep(3);
        }
      } catch (reason) {
        if (active) setError(apiError(reason));
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadJourney();
    return () => { active = false; };
  }, []);

  const service = services.find((item) => item.id === serviceId) || null;
  const rental = service?.kind === "rental";
  const scopedPeriod = useMemo(() => service && rental && startsAt && endsAt ? periodQuery(service.id, startsAt, endsAt) : null, [service, rental, startsAt, endsAt]);
  const customer = isCustomer(account) ? account : null;
  const nextAuthPath = useMemo(() => {
    const params = new URLSearchParams({ service: serviceId, step: "3" });
    if (startsAt) params.set("starts_at", asIso(startsAt));
    if (endsAt) params.set("ends_at", asIso(endsAt));
    if (workerId) params.set("worker", workerId);
    return `/book?${params.toString()}`;
  }, [serviceId, startsAt, endsAt, workerId]);

  const searchWorkers = async (targetPage = 1, term = workerSearch) => {
    if (!scopedPeriod) throw new Error("حددي الخدمة والفترة أولًا.");
    setSearchLoading(true);
    setError("");
    try {
      const result = await platformApi.workers({ ...scopedPeriod, page: targetPage, q: term });
      setWorkers(result);
      setWorkerPage(targetPage);
      setStep(2);
    } catch (reason) {
      setError(apiError(reason));
    } finally {
      setSearchLoading(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      if (!service) throw new Error("اختاري خدمة منشورة أولًا.");
      if (!customer) throw new Error("سجلي الدخول بحساب عميل لإرسال الطلب.");
      if (rental) {
        if (!scopedPeriod) throw new Error("حددي بداية الفترة ونهايتها.");
        if (workerId && !rentalPeriodUnit) throw new Error("اختاري مدة من المدد المسموحة في ملف العاملة.");
        if (!paymentMethod) throw new Error("اختاري طريقة السداد المفضلة قبل إرسال الطلب.");
        idempotencyKey.current ||= crypto.randomUUID();
        const saved = await platformApi.createRentalRequest({
          service_id: service.id,
          starts_at: scopedPeriod.starts_at,
          ends_at: scopedPeriod.ends_at,
          requested_worker_id: workerId || undefined,
          requested_period_unit: workerId ? rentalPeriodUnit || undefined : undefined,
          customer_note: note,
          payment_method_preference: paymentMethod,
        }, idempotencyKey.current);
        router.push(`/account/requests/rental/${encodeURIComponent(saved.id)}`);
        return;
      }
      idempotencyKey.current ||= crypto.randomUUID();
      const saved = await platformApi.createRecruitmentRequest({ service_id: service.id, nationality_preference: nationality, customer_note: note }, idempotencyKey.current);
      router.push(`/account/requests/recruitment/${encodeURIComponent(saved.id)}`);
    } catch (reason) {
      setError(apiError(reason));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <main className="page-container page-content" role="status">جار تحميل خيارات الطلب…</main>;
  if (account && !customer) return <main className="page-container page-content"><JourneyHeading title="استخدمي حساب العميل" description="إرسال طلب خدمة متاح لحساب العميل. سجلي الخروج من مساحة الموظفين أو المدير ثم تابعي الطلب."/><Link className="button button-outline" href="/">العودة للرئيسية</Link></main>;
  if (error && !services.length) return <main className="page-container page-content"><JourneyHeading title="تعذر تحميل الخدمات" description={error}/><Link className="button button-outline" href="/services">عرض الخدمات</Link></main>;

  const canContinueFromPeriod = Boolean(service);
  const activeStep = step;
  const progressRecruitment = service?.kind === "recruitment";
  const paymentLabel = paymentMethod === "cash_at_office" ? "نقدًا في مكتب الشركة" : paymentMethod === "electronic" ? "الدفع الإلكتروني بعد مراجعة الطلب" : "لم يتم اختيارها بعد";

  return <main className="page-container page-content customer-booking-page">
    <JourneyHeading title="إرسال طلب الخدمة" description="راجعي الخدمة والفترة والملف المفضل، ثم أرسلي طلبًا محفوظًا لمراجعة الشركة."/>
    <JourneySteps current={activeStep} recruitment={progressRecruitment}/>
    <div className="customer-booking-layout">
      <section className="customer-journey-panel customer-booking-main">
        {step === 1 ? <>
          <header><span className="eyebrow">الخطوة الأولى</span><h2>اختاري الخدمة والفترة</h2><p>التاريخ والفترة طلب مبدئي. تعتمد الشركة التفاصيل بعد التحقق من الخدمة والتعارضات.</p></header>
          <div className="customer-journey-fields">
            <label className="field"><span>الخدمة المنشورة</span><select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setWorkerId(""); setSelectedWorker(null); setRentalPeriodUnit(""); setWorkers(null); setPaymentMethod(""); idempotencyKey.current = null; }} required><option value="">اختاري خدمة</option>{services.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.kind === "rental" ? "تأجير" : "استقدام"}</option>)}</select></label>
            {rental ? <><label className="field"><span>بداية الفترة المطلوبة</span><input type="datetime-local" value={startsAt} onChange={(event) => { setStartsAt(event.target.value); setWorkerId(""); setSelectedWorker(null); setRentalPeriodUnit(""); setWorkers(null); idempotencyKey.current = null; }} required/></label><label className="field"><span>نهاية الفترة المطلوبة</span><input type="datetime-local" value={endsAt} onChange={(event) => { setEndsAt(event.target.value); setWorkerId(""); setSelectedWorker(null); setRentalPeriodUnit(""); setWorkers(null); idempotencyKey.current = null; }} required/></label></> : null}
            {progressRecruitment ? <label className="field"><span>الجنسية المفضلة (اختياري)</span><input maxLength={80} value={nationality} onChange={(event) => setNationality(event.target.value)}/></label> : null}
          </div>
          {progressRecruitment ? <p className="customer-journey-alert"><Icon name="info" size={18}/> طلب الاستقدام مسار مراجعة منفصل. لا يتضمن اختيار عاملة تأجير أو موعد تسليم أو دفعًا مؤكدًا.</p> : null}
          <button className="button button-primary" type="button" disabled={!canContinueFromPeriod} onClick={() => { setError(""); if (rental) { if (!isFutureInterval(startsAt, endsAt)) { setError("اختاري فترة مستقبلية، على أن تكون النهاية بعد البداية."); return; } void searchWorkers(); } else setStep(3); }}>{rental ? "عرض العاملات للفترة" : "متابعة بيانات الطلب"}<Icon name="arrow" size={16}/></button>
        </> : null}

        {step === 2 && rental && scopedPeriod ? <>
          <header><span className="eyebrow">الخطوة الثانية</span><h2>اختاري ملفًا مفضلًا</h2><p>القائمة مرتبطة بالخدمة والفترة. الاختيار تفضيل يراجع قبل أي تخصيص.</p></header>
          <div className="customer-selected-period"><strong>{service?.name}</strong><span>{formatDate(scopedPeriod.starts_at)} — {formatDate(scopedPeriod.ends_at)}</span></div>
          <form className="customer-worker-filter" onSubmit={(event) => { event.preventDefault(); void searchWorkers(1, workerSearch); }}><label className="field"><span>بحث بالاسم أو الجنسية أو المهارة</span><input value={workerSearch} onChange={(event) => setWorkerSearch(event.target.value)} maxLength={120}/></label><button className="button button-outline" disabled={searchLoading}>بحث</button></form>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {searchLoading ? <p role="status">جار تحميل النتائج…</p> : workers?.results.length ? <><div className="customer-worker-grid">{workers.results.map((worker) => <PublicWorkerCard key={worker.id} worker={worker} query={scopedPeriod} selected={workerId === worker.id} onChoose={() => { setWorkerId(worker.id); setSelectedWorker(worker); setRentalPeriodUnit(worker.rental_period_units[0] || ""); idempotencyKey.current = null; }}/>)}</div><div className="customer-journey-pagination"><button className="button button-outline button-compact" type="button" disabled={!workers.previous || searchLoading} onClick={() => void searchWorkers(Math.max(1, workerPage - 1), workerSearch)}>السابق</button><span>{workers.count.toLocaleString("ar-SA-u-nu-latn")} ملف · صفحة {workerPage.toLocaleString("ar-SA-u-nu-latn")}</span><button className="button button-outline button-compact" type="button" disabled={!workers.next || searchLoading} onClick={() => void searchWorkers(workerPage + 1, workerSearch)}>التالي</button></div>{selectedWorker ? <fieldset className="customer-booking-period-choices"><legend>مدة التأجير المسموحة لهذه العاملة</legend><p>تظهر فقط المدد التي ضبطتها الشركة في ملفها.</p><div>{selectedWorker.rental_period_units.map((unit) => { const option = RENTAL_PERIOD_OPTIONS.find((item) => item.value === unit)!; return <label key={unit} className={rentalPeriodUnit === unit ? "is-selected" : ""}><input type="radio" name="customer-worker-period" checked={rentalPeriodUnit === unit} onChange={() => setRentalPeriodUnit(unit)}/>{option.label}</label>; })}</div>{!selectedWorker.rental_period_units.length ? <small>لم تحدد الشركة مدة مسموحة لهذه العاملة.</small> : null}</fieldset> : null}</> : <div className="live-empty-state"><div><h3>لا توجد ملفات مطابقة للفترة</h3><p>يمكنك متابعة الطلب بلا تفضيل عاملة، وستراجعه الشركة.</p></div></div>}
          <div className="customer-journey-actions"><button className="button button-outline" type="button" onClick={() => { setStep(1); idempotencyKey.current = null; }}>تعديل الخدمة والفترة</button><button className="button button-primary" type="button" disabled={Boolean(workerId && !rentalPeriodUnit)} onClick={() => setStep(3)}>{workerId ? "متابعة بالاختيار المبدئي" : "متابعة دون اختيار عاملة"}<Icon name="arrow" size={16}/></button></div>
        </> : null}

        {step === 3 ? <>
          <header><span className="eyebrow">{progressRecruitment ? "الخطوة الثانية" : "الخطوة الثالثة"}</span><h2>بيانات العميل والطلب</h2><p>تُحفظ بيانات الطلب في حسابك وتُعرض التحديثات التي تنشرها الشركة.</p></header>
          {!accountLoaded ? <p role="status">جار التحقق من حساب العميل…</p> : !customer ? <div className="customer-auth-gate"><p>أنشئي حسابًا أو سجلي الدخول لحفظ الطلب ومتابعته.</p><div><Link className="button button-primary" href={`/register?next=${encodeURIComponent(nextAuthPath)}`}>إنشاء حساب</Link><Link className="button button-outline" href={`/login?next=${encodeURIComponent(nextAuthPath)}`}>لدي حساب</Link></div></div> : <>
            <dl className="customer-account-summary"><div><dt>الاسم</dt><dd>{customerName(customer)}</dd></div><div><dt>البريد الإلكتروني</dt><dd>{customer.email}</dd></div><div><dt>الجوال</dt><dd dir="ltr">{customerPhone(customer) || "—"}</dd></div></dl>
            {progressRecruitment ? <label className="field"><span>تفاصيل أو ملاحظات الطلب (اختياري)</span><textarea maxLength={1200} value={note} onChange={(event) => { setNote(event.target.value); idempotencyKey.current = null; }}/></label> : <label className="field"><span>ملاحظات الطلب (اختياري)</span><textarea maxLength={1200} value={note} onChange={(event) => { setNote(event.target.value); idempotencyKey.current = null; }}/></label>}
          </>}
          {customer ? <div className="customer-journey-actions"><button className="button button-outline" type="button" onClick={() => { setStep(progressRecruitment ? 1 : 2); idempotencyKey.current = null; }}>رجوع</button><button className="button button-primary" type="button" onClick={() => setStep(4)}>مراجعة الطلب<Icon name="arrow" size={16}/></button></div> : null}
        </> : null}

        {step === 4 ? <>
          <header><span className="eyebrow">{progressRecruitment ? "الخطوة الثالثة" : "الخطوة الرابعة"}</span><h2>{progressRecruitment ? "مراجعة طلب الاستقدام" : "مراجعة الطلب وطريقة السداد"}</h2><p>تأكدي من التفاصيل قبل إرسال الطلب إلى الشركة.</p></header>
          {!customer ? <div className="customer-auth-gate"><p>سجلي الدخول بحساب عميل لحفظ الطلب.</p><div><Link className="button button-primary" href={`/register?next=${encodeURIComponent(nextAuthPath)}`}>إنشاء حساب</Link><Link className="button button-outline" href={`/login?next=${encodeURIComponent(nextAuthPath)}`}>تسجيل الدخول</Link></div></div> : <>
            <dl className="customer-request-review"><div><dt>الخدمة</dt><dd>{service?.name}</dd></div>{rental && scopedPeriod ? <><div><dt>الفترة المطلوبة</dt><dd>{formatDate(scopedPeriod.starts_at)} — {formatDate(scopedPeriod.ends_at)}</dd></div><div><dt>العاملة المفضلة</dt><dd>{selectedWorker?.public_name || "لم يتم تحديد تفضيل"}{selectedWorker ? " — يخضع الاختيار للمراجعة" : ""}</dd></div>{selectedWorker ? <div><dt>نوع المدة المفضلة</dt><dd>{RENTAL_PERIOD_OPTIONS.find((item) => item.value === rentalPeriodUnit)?.label || "لم تحدد"}</dd></div> : null}</> : <div><dt>الجنسية المفضلة</dt><dd>{nationality || "لم تحدد"}</dd></div>}<div><dt>ملاحظاتك</dt><dd>{note || "لا توجد ملاحظات إضافية"}</dd></div></dl>
            {rental ? <><section className="customer-payment-choice"><div className="customer-payment-heading"><span className="eyebrow">طريقة السداد المفضلة</span><h3>اختاري الطريقة التي تفضلينها</h3></div><label className={paymentMethod === "cash_at_office" ? "is-selected" : ""}><input type="radio" name="payment-preference" value="cash_at_office" checked={paymentMethod === "cash_at_office"} onChange={() => { setPaymentMethod("cash_at_office"); idempotencyKey.current = null; }}/><span><strong>نقدًا في مكتب الشركة</strong><small>يُناقش المبلغ مع الشركة؛ لا يُسجل دفع نقدي في هذا الطلب.</small></span></label><label className={paymentMethod === "electronic" ? "is-selected" : ""}><input type="radio" name="payment-preference" value="electronic" checked={paymentMethod === "electronic"} onChange={() => { setPaymentMethod("electronic"); idempotencyKey.current = null; }}/><span><strong>الدفع الإلكتروني</strong><small>تفضيل محفوظ فقط. لا يوجد مزود دفع مرتبط ولا يتم تحصيل مبلغ الآن.</small></span></label></section><dl className="customer-request-review customer-payment-summary"><div><dt>التكلفة</dt><dd>تؤكدها الشركة بعد مراجعة الخدمة والفترة</dd></div><div><dt>المبلغ المحصل الآن</dt><dd>لا يوجد</dd></div><div><dt>طريقة السداد المختارة</dt><dd>{paymentLabel}</dd></div></dl></> : <div className="customer-journey-alert"><Icon name="info" size={18}/><p>يرسل طلب الاستقدام للمراجعة. لا ينشأ عقد أو التزام مالي في هذه الخطوة.</p></div>}
            <div className="customer-journey-alert"><Icon name="info" size={18}/><p>إرسال الطلب يحفظ طلب مراجعة فقط؛ لا يؤكد توفر العاملة أو تخصيصها أو موعدها أو إتمام الدفع. تابعي تحديثات الشركة من تفاصيل الطلب.</p></div>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
          </>}
          {customer ? <div className="customer-journey-actions"><button className="button button-outline" type="button" disabled={busy} onClick={() => { idempotencyKey.current = null; setStep(3); }}>تعديل البيانات</button><button className="button button-primary" type="button" disabled={busy || Boolean(rental && workerId && !rentalPeriodUnit)} onClick={() => void submit()}>{busy ? "جار حفظ الطلب…" : "إرسال الطلب ومتابعته"}<Icon name="arrow" size={16}/></button></div> : null}
        </> : null}
        {error && step !== 4 ? <p className="form-error" role="alert">{error}</p> : null}
      </section>
      <aside className="customer-booking-aside"><span className="eyebrow">متابعة آمنة</span><h2>طلبك محفوظ في حسابك</h2><p>بعد الإرسال يظهر رقم الطلب وحالته والتحديثات المنشورة من الشركة.</p><ul><li>الطلب لا يؤكد التخصيص.</li><li>لا يتم تحصيل مبلغ في هذه الخطوة.</li><li>يمكنك الرجوع لتفاصيل الطلب من حسابك.</li></ul><Link className="text-link" href="/account">فتح حساب العميل<Icon name="arrow" size={14}/></Link></aside>
    </div>
  </main>;
}
