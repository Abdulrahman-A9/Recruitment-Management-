"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  PlatformApiError,
  platformApi,
} from "@/lib/platform-api";
import type {
  PlatformUser,
  StaffColleague,
  StaffTicket,
  StaffTicketCategory,
  StaffTicketConfig,
  StaffTicketStatus,
} from "@/lib/platform-api";

const STATUS_LABELS: Record<StaffTicketStatus, string> = {
  open: "مفتوحة",
  in_progress: "قيد المعالجة",
  waiting_requester: "بانتظار مقدم الطلب",
  resolved: "تمت المعالجة",
};

const STATUS_OPTIONS: StaffTicketStatus[] = ["open", "in_progress", "waiting_requester", "resolved"];
const CATEGORY_OPTIONS: Array<{ value: StaffTicketCategory; label: string }> = [
  { value: "information", label: "طلب معلومات" },
  { value: "document", label: "مستند أو عقد" },
  { value: "operations", label: "متابعة إجراء" },
  { value: "other", label: "أخرى" },
];

function errorText(error: unknown) {
  if (error instanceof PlatformApiError) {
    if (error.status === 403) return "لا تملك صلاحية تنفيذ هذا الإجراء أو أن الخدمة غير مفعلة.";
    if (error.status === 404) return "تعذر العثور على التذكرة ضمن السجلات التي تملك صلاحية الوصول إليها.";
    if (error.status === 409) return "تغيرت التذكرة أو وصل طلب مكرر. حدّث القائمة ثم حاول مجددًا.";
    return error.message;
  }
  return "تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatSize(value: number) {
  return value >= 1024 * 1024 ? `${(value / (1024 * 1024)).toFixed(1)} م.ب` : `${Math.ceil(value / 1024)} ك.ب`;
}

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("") || "م";
}

function statusClass(status: StaffTicketStatus) {
  return `is-${status}`;
}

async function fileDigest(file: File | null) {
  if (!file) return null;
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function StaffSupportPage({ account }: { account: PlatformUser }) {
  const owner = account.role === "owner";
  const [scope, setScope] = useState<"all" | "assigned" | "created">(owner ? "all" : "assigned");
  const [statusFilter, setStatusFilter] = useState<StaffTicketStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [pageNumber, setPageNumber] = useState(1);
  const [tickets, setTickets] = useState<StaffTicket[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<StaffTicketStatus, number>>({
    open: 0,
    in_progress: 0,
    waiting_requester: 0,
    resolved: 0,
  });
  const [selected, setSelected] = useState<StaffTicket | null>(null);
  const [colleagues, setColleagues] = useState<StaffColleague[]>([]);
  const [config, setConfig] = useState<StaffTicketConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<StaffTicketCategory>("information");
  const [assigneeId, setAssigneeId] = useState("");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const requestSequence = useRef(0);
  const createRequestKey = useRef<{ fingerprint: string; key: string } | null>(null);
  const replyRequestKey = useRef<{ fingerprint: string; key: string } | null>(null);

  const keyForSubmission = (reference: typeof createRequestKey, fingerprint: string) => {
    if (reference.current?.fingerprint === fingerprint) return reference.current.key;
    const key = crypto.randomUUID();
    reference.current = { fingerprint, key };
    return key;
  };

  const loadList = useCallback(async () => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      const result = await platformApi.staffTickets(scope, {
        status: statusFilter === "all" ? undefined : statusFilter,
        q: query,
        page: pageNumber,
      });
      if (sequence !== requestSequence.current) return;
      setTickets(result.results);
      setTotalCount(result.count);
      setStatusCounts(result.status_counts);
    } catch (reason) {
      if (sequence === requestSequence.current) setError(errorText(reason));
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [scope, statusFilter, query, pageNumber]);

  useEffect(() => {
    let active = true;
    void Promise.all([platformApi.staffTicketConfig(), platformApi.staffTicketColleagues()])
      .then(([staffConfig, staffColleagues]) => {
        if (!active) return;
        setConfig(staffConfig);
        setColleagues(staffColleagues);
      })
      .catch((reason: unknown) => {
        if (active) setError(errorText(reason));
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const scheduled = window.setTimeout(() => { void loadList(); }, 180);
    return () => {
      window.clearTimeout(scheduled);
      requestSequence.current += 1;
    };
  }, [loadList]);

  const visibleCount = totalCount;
  const pageCount = Math.max(1, Math.ceil(totalCount / 50));
  const counts = useMemo(() => ({
    open: statusCounts.open,
    inProgress: statusCounts.in_progress,
    waiting: statusCounts.waiting_requester,
    resolved: statusCounts.resolved,
  }), [statusCounts]);

  const refreshDetail = async (ticketId: string) => {
    try {
      const latest = await platformApi.staffTicket(ticketId);
      setSelected(latest);
      setTickets((current) => current.map((ticket) => ticket.id === latest.id ? latest : ticket));
      return latest;
    } catch (reason) {
      setError(errorText(reason));
      return null;
    }
  };

  const selectTicket = async (ticket: StaffTicket) => {
    setSelected(ticket);
    setDetailLoading(true);
    setError("");
    try {
      setSelected(await platformApi.staffTicket(ticket.id));
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setDetailLoading(false);
    }
  };

  const clearForm = () => {
    setSubject("");
    setCategory("information");
    setAssigneeId("");
    setMessage("");
    setAttachment(null);
    createRequestKey.current = null;
  };

  const checkFile = (file: File | null) => {
    if (!file || !config) return "";
    if (!config.attachments_enabled) return "رفع المرفقات غير مفعّل في هذه البيئة.";
    if (file.size > config.attachment_max_bytes) return `الحد الأعلى للمرفق ${formatSize(config.attachment_max_bytes)}.`;
    const extension = file.name.split(".").pop()?.toLowerCase();
    const accepted = config.attachment_allowed_types.includes(file.type)
      || (file.type === "" && ["pdf", "png", "jpg", "jpeg"].includes(extension ?? ""));
    if (!accepted) return "الأنواع المقبولة: PDF وPNG وJPEG.";
    return "";
  };

  const createTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fileError = checkFile(attachment);
    if (fileError) { setError(fileError); return; }
    if (!assigneeId) { setError("اختر الموظف المسؤول عن الطلب."); return; }
    setBusy(true);
    setError("");
    try {
      const input = { assignee_id: Number(assigneeId), category, subject: subject.trim(), body: message.trim() };
      const fingerprint = JSON.stringify({ ...input, attachment_sha256: await fileDigest(attachment) });
      const created = await platformApi.createStaffTicket(input, attachment, keyForSubmission(createRequestKey, fingerprint));
      createRequestKey.current = null;
      setShowCreate(false);
      clearForm();
      setScope(owner ? "all" : "created");
      setStatusFilter("all");
      setPageNumber(1);
      setSelected(created);
      setNotice("أُرسلت التذكرة للموظف المحدد. لا ترسل المنصة تنبيهًا خارجيًا حاليًا.");
      window.setTimeout(() => setNotice(""), 6500);
      setSelected(await platformApi.staffTicket(created.id));
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const fileError = checkFile(attachment);
    if (fileError) { setError(fileError); return; }
    setBusy(true);
    setError("");
    try {
      const body = message.trim();
      const fingerprint = JSON.stringify({ ticket: selected.id, body, attachment_sha256: await fileDigest(attachment) });
      const latest = await platformApi.replyToStaffTicket(selected.id, body, attachment, keyForSubmission(replyRequestKey, fingerprint));
      replyRequestKey.current = null;
      setSelected(latest);
      setMessage("");
      setAttachment(null);
      await loadList();
      setSelected(latest);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const updateTicket = async (input: { status?: StaffTicketStatus; assignee_id?: number }) => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const latest = await platformApi.updateStaffTicket(selected.id, { expected_status: selected.status, ...input });
      setSelected(latest);
      setNotice("حُفظ تحديث التذكرة.");
      await loadList();
      setSelected(latest);
    } catch (reason) {
      setError(errorText(reason));
      if (reason instanceof PlatformApiError && reason.status === 409) await refreshDetail(selected.id);
    } finally {
      setBusy(false);
    }
  };

  const downloadAttachment = async (id: string, filename: string) => {
    try {
      const blob = await platformApi.downloadStaffTicketAttachment(id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (reason) { setError(errorText(reason)); }
  };

  const removeAttachment = async (id: string) => {
    if (!owner || !window.confirm("سيُحذف محتوى الملف نهائيًا من قاعدة البيانات. هل تريد المتابعة؟")) return;
    try {
      await platformApi.removeStaffTicketAttachment(id);
      if (selected) await refreshDetail(selected.id);
      setNotice("حُذف محتوى المرفق وسُجل الإجراء.");
    } catch (reason) { setError(errorText(reason)); }
  };

  const selectedIsParticipant = selected && (selected.requester_id === account.id || selected.assignee_id === account.id);
  const canManageStatus = Boolean(selected && (owner || selected.assignee_id === account.id));
  const availableColleagues = colleagues.filter((person) => person.id !== account.id);

  return <main className="page-container page-content staff-support-page">
    <header className="owner-dashboard-heading staff-support-heading">
      <div><span className="eyebrow">مساحة العمل الداخلية</span><h1>تذاكر الموظفين</h1><p>أرسل طلبًا واضحًا لزميل، تابع الردود، وأرفق ملفًا داخليًا محدودًا عند الحاجة. وصول التذكرة محصور بمقدمها والمسؤول الحالي والمالك.</p></div>
      <div className="owner-dashboard-actions"><button className="button button-primary" type="button" onClick={() => { clearForm(); setError(""); setShowCreate(true); }}>إنشاء تذكرة</button></div>
    </header>

    <div className="staff-support-boundary" role="note"><strong>استخدام العرض التجريبي</strong><span>استخدم بيانات وملفات اصطناعية فقط. لا ترفق ملفات عملاء أو عاملات أو عقود فعلية. المرفقات PDF وPNG وJPEG حتى 5 م.ب، ولا توجد إشعارات بريدية أو رسائل خارجية.</span></div>

    {notice ? <p className="admin-inline-success" role="status">{notice}</p> : null}
    {error ? <p className="owner-dashboard-error" role="alert"><strong>تعذر إكمال الإجراء</strong><span>{error}</span></p> : null}

    <section className="staff-support-metrics" aria-label="ملخص التذاكر المعروضة">
      <article><span>المعروضة</span><strong>{visibleCount}</strong><small>حسب التصفية الحالية</small></article>
      <article><span>مفتوحة</span><strong>{counts.open}</strong><small>بانتظار بدء المعالجة</small></article>
      <article><span>قيد المعالجة</span><strong>{counts.inProgress}</strong><small>لدى الموظف المسؤول</small></article>
      <article><span>مغلقة</span><strong>{counts.resolved}</strong><small>يمكن لمقدمها إعادة فتحها برسالة</small></article>
    </section>

    <section className={`staff-support-workspace ${selected ? "has-selection" : ""}`}>
      <div className="admin-resource-surface staff-support-list-surface">
        <div className="admin-resource-toolbar staff-support-toolbar">
          <div><h2>صندوق التذاكر</h2><p>اختر تذكرة لعرض المحادثة والإجراءات المتاحة لحسابك.</p></div>
          <div className="admin-resource-controls">
            <label className="admin-resource-search"><span className="sr-only">البحث في التذاكر</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPageNumber(1); }} placeholder="ابحث بالعنوان أو اسم الموظف"/></label>
            <select aria-label="تصفية حسب الحالة" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as StaffTicketStatus | "all"); setPageNumber(1); }}><option value="all">كل الحالات</option>{STATUS_OPTIONS.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select>
          </div>
        </div>
        <div className="staff-support-scope-tabs" role="tablist" aria-label="نطاق صندوق التذاكر">
          {owner ? <button type="button" role="tab" aria-selected={scope === "all"} className={scope === "all" ? "is-active" : ""} onClick={() => { setScope("all"); setPageNumber(1); }}>كل التذاكر</button> : null}
          <button type="button" role="tab" aria-selected={scope === "assigned"} className={scope === "assigned" ? "is-active" : ""} onClick={() => { setScope("assigned"); setPageNumber(1); }}>المسندة لي</button>
          <button type="button" role="tab" aria-selected={scope === "created"} className={scope === "created" ? "is-active" : ""} onClick={() => { setScope("created"); setPageNumber(1); }}>أنشأتها</button>
          <button className="staff-support-refresh" type="button" onClick={() => void loadList()}>تحديث</button>
        </div>
        {loading ? <div className="owner-dashboard-loading"><span className="loading-indicator"/>جار تحميل التذاكر…</div> : tickets.length ? <><div className="staff-ticket-list">{tickets.map((ticket) => <button type="button" key={ticket.id} className={`staff-ticket-row ${selected?.id === ticket.id ? "is-selected" : ""}`} onClick={() => void selectTicket(ticket)}>
          <span className="staff-ticket-avatar">{initials(scope === "created" ? ticket.assignee_name : ticket.requester_name)}</span>
          <span className="staff-ticket-row-copy"><strong>{ticket.subject}</strong><small>{scope === "created" ? `إلى: ${ticket.assignee_name}` : `من: ${ticket.requester_name}`} · {ticket.category_label}</small></span>
          <span className={`admin-state-pill ${statusClass(ticket.status)}`}>{ticket.status_label}</span>
          <time>{formatDate(ticket.updated_at)}</time>
        </button>)}</div><nav className="staff-ticket-pagination" aria-label="صفحات التذاكر"><span>عرض {tickets.length} من {visibleCount} تذكرة</span><div><button type="button" disabled={pageNumber <= 1 || loading} onClick={() => setPageNumber((value) => Math.max(1, value - 1))}>السابق</button><span>صفحة {pageNumber} من {pageCount}</span><button type="button" disabled={pageNumber >= pageCount || loading} onClick={() => setPageNumber((value) => Math.min(pageCount, value + 1))}>التالي</button></div></nav></> : <div className="owner-empty-activity"><span className="owner-empty-icon">ت</span><strong>لا توجد تذاكر في هذا العرض</strong><p>جرّب نطاقًا أو حالة مختلفة، أو أنشئ تذكرة جديدة.</p></div>}
      </div>

      <aside className="staff-ticket-detail">
        {!selected ? <div className="staff-ticket-detail-empty"><span>ت</span><h2>تفاصيل التذكرة</h2><p>اختر تذكرة من القائمة لعرض المحادثة وحالتها ومرفقاتها.</p></div> : <>
          <header className="staff-ticket-detail-heading"><div><span className="eyebrow">{selected.category_label} · {formatDate(selected.created_at)}</span><h2>{selected.subject}</h2><div className="staff-ticket-people"><span>من: <strong>{selected.requester_name}</strong></span><span>المسؤول: <strong>{selected.assignee_name}</strong></span></div></div><span className={`admin-state-pill ${statusClass(selected.status)}`}>{selected.status_label}</span></header>
          {owner ? <label className="staff-ticket-reassign"><span>الموظف المسؤول</span><select value={selected.assignee_id} disabled={busy} onChange={(event) => void updateTicket({ assignee_id: Number(event.target.value) })}><option value={selected.assignee_id}>{selected.assignee_name}</option>{colleagues.filter((person) => person.id !== selected.requester_id && person.id !== selected.assignee_id).map((person) => <option key={person.id} value={person.id}>{person.full_name}</option>)}</select></label> : null}
          {detailLoading ? <div className="staff-ticket-detail-loading" role="status">جار تحديث المحادثة…</div> : <div className="staff-ticket-thread">{(selected.messages ?? []).map((item) => <article key={item.id} className={`staff-ticket-message ${item.author_id === account.id ? "is-mine" : ""}`}>
            <header><strong>{item.author_name}</strong><time>{formatDate(item.created_at)}</time></header>
            {item.body ? <p>{item.body}</p> : null}
            {item.attachments.map((file) => <div className={`staff-ticket-file ${file.is_deleted ? "is-deleted" : ""}`} key={file.id}><span aria-hidden="true">{file.mime_type === "application/pdf" ? "PDF" : "IMG"}</span><div><strong>{file.original_name}</strong><small>{file.is_deleted ? "حُذف المحتوى" : formatSize(file.size_bytes)}</small></div>{file.is_deleted ? null : <button type="button" onClick={() => void downloadAttachment(file.id, file.original_name)}>تنزيل</button>}{owner && !file.is_deleted ? <button className="is-danger" type="button" onClick={() => void removeAttachment(file.id)}>حذف الملف</button> : null}</div>)}
          </article>)}</div>}
          {canManageStatus ? <div className="staff-ticket-actions"><label><span>حالة التذكرة</span><select value={selected.status} disabled={busy} onChange={(event) => { const next = event.target.value as StaffTicketStatus; if (next !== selected.status) void updateTicket({ status: next }); }}>{[selected.status, ...(owner ? STATUS_OPTIONS : ["in_progress", "waiting_requester", "resolved"] as StaffTicketStatus[])].filter((status, index, all) => all.indexOf(status) === index).map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select></label></div> : null}
          {selectedIsParticipant ? <form className="staff-ticket-reply" onSubmit={(event) => void sendReply(event)}><label className="staff-support-label"><span>الرد في المحادثة</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={4000} rows={3} placeholder="اكتب تحديثًا مرتبطًا بهذه التذكرة…"/></label><div className="staff-ticket-reply-actions">{config?.attachments_enabled ? <label className="staff-ticket-file-input">إرفاق PDF أو صورة<input type="file" accept="application/pdf,image/png,image/jpeg" onChange={(event) => setAttachment(event.target.files?.[0] ?? null)}/></label> : null}<span>{attachment ? `${attachment.name} · ${formatSize(attachment.size)}` : ""}</span><button className="button button-primary" type="submit" disabled={busy || (!message.trim() && !attachment)}>{busy ? "جار الإرسال…" : "إرسال الرد"}</button></div></form> : <p className="staff-ticket-no-access">لا يمكن الرد لأن الحساب ليس مقدم التذكرة أو المسؤول الحالي.</p>}
        </>}
      </aside>
    </section>

    {showCreate ? <div className="staff-ticket-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}><section className="staff-ticket-modal" role="dialog" aria-modal="true" aria-labelledby="staff-ticket-create-title"><div className="dashboard-dialog-card"><header className="dashboard-dialog-header"><div><span className="eyebrow">تواصل داخلي</span><h2 id="staff-ticket-create-title">إنشاء تذكرة لموظف</h2><p>اكتب عنوانًا واضحًا وحدد الشخص المطلوب منه الإجراء أو المعلومات.</p></div><button type="button" className="dashboard-dialog-close" aria-label="إغلاق" onClick={() => setShowCreate(false)}>×</button></header>
      <form className="staff-ticket-create-form" onSubmit={(event) => void createTicket(event)}>
        <label className="staff-support-label"><span>الموظف المسؤول</span><select required value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}><option value="">اختر موظفًا</option>{availableColleagues.map((person) => <option value={person.id} key={person.id}>{person.full_name}</option>)}</select></label>
        <label className="staff-support-label"><span>نوع الطلب</span><select value={category} onChange={(event) => setCategory(event.target.value as StaffTicketCategory)}>{CATEGORY_OPTIONS.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label>
        <label className="staff-support-label"><span>عنوان التذكرة</span><input value={subject} onChange={(event) => setSubject(event.target.value)} required minLength={3} maxLength={140} placeholder="مثال: أحتاج نسخة من نموذج الإجراء"/></label>
        <label className="staff-support-label"><span>التفاصيل</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={4} maxLength={4000} placeholder="اذكر المطلوب والخلفية الضرورية دون بيانات حساسة فعلية."/></label>
        {config?.attachments_enabled ? <label className="staff-ticket-file-input">إرفاق PDF أو صورة (حتى {formatSize(config.attachment_max_bytes)})<input type="file" accept="application/pdf,image/png,image/jpeg" onChange={(event) => setAttachment(event.target.files?.[0] ?? null)}/></label> : null}
        {attachment ? <p className="staff-ticket-selected-file">المرفق المحدد: {attachment.name} · {formatSize(attachment.size)}</p> : null}
        <p className="staff-ticket-form-boundary">لا ترفق بيانات أو عقود حقيقية في نسخة العرض. المرفق خاص ولا يراه إلا مقدم التذكرة والمسؤول الحالي والمالك.</p>
        <div className="button-row"><button className="button button-outline" type="button" disabled={busy} onClick={() => setShowCreate(false)}>إلغاء</button><button className="button button-primary" type="submit" disabled={busy || !subject.trim() || !assigneeId || (!message.trim() && !attachment)}>{busy ? "جار إنشاء التذكرة…" : "إرسال التذكرة"}</button></div>
      </form>
    </div></section></div> : null}
  </main>;
}
