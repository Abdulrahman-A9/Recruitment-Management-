"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui";
import { PlatformApiError, platformApi } from "@/lib/platform-api";
import type { FAQEntry, PublicWebsiteInformation, WebsiteInformation, WebsiteInformationSection } from "@/lib/platform-api";

const SECTION_COPY: Record<WebsiteInformationSection, { title: string; label: string; description: string }> = {
  about: { title: "عن الشركة", label: "نبذة الشركة", description: "المعلومات التي تعتمدها الشركة للتعريف بخدماتها وخبرتها." },
  contact: { title: "تواصل معنا", label: "قنوات التواصل", description: "قنوات التواصل والعنوان وساعات العمل التي تنشرها الشركة." },
  faq: { title: "الأسئلة الشائعة", label: "الأسئلة والأجوبة", description: "إجابات تراجعها الشركة وتنشرها للزوار." },
  terms: { title: "الشروط والأحكام", label: "الشروط والأحكام", description: "النص الذي تعتمد الشركة نشره لشروطها." },
  privacy: { title: "الخصوصية", label: "معلومات الخصوصية", description: "المعلومات التي تعتمد الشركة نشرها حول الخصوصية." },
};

function sectionForPath(path: string): WebsiteInformationSection {
  const section = path.split("/").filter(Boolean).at(-1);
  return section === "contact" || section === "faq" || section === "terms" || section === "privacy" ? section : "about";
}

export function PublicCompanyInformationPage({ path }: { path: string }) {
  const section = sectionForPath(path);
  const [information, setInformation] = useState<PublicWebsiteInformation | null>(null);
  const [loading, setLoading] = useState(true);
  const [unpublished, setUnpublished] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    platformApi.publicWebsiteInformation(section).then((value) => { if (active) setInformation(value); }).catch((reason) => {
      if (!active) return;
      if (reason instanceof PlatformApiError && reason.status === 404) setUnpublished(true);
      else setError(reason instanceof Error ? reason.message : "تعذر تحميل معلومات الشركة.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [section]);

  const title = information?.section === "about" ? information.title : SECTION_COPY[section].title;
  return <main className="page-container page-content website-information-page">
    <nav className="website-information-breadcrumb" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><span aria-hidden="true">/</span><span>{SECTION_COPY[section].title}</span></nav>
    <header className="website-information-hero"><div><span className="eyebrow">معلومات الشركة</span><h1>{title}</h1><p>{SECTION_COPY[section].description}</p></div><span className="website-information-hero-icon" aria-hidden="true"><Icon name={section === "contact" ? "support" : section === "faq" ? "info" : "file"} size={28}/></span></header>
    {loading ? <section className="website-information-card" role="status"><span className="loading-indicator"/> جارٍ تحميل الصفحة…</section> : error ? <section className="website-information-card website-information-empty" role="alert"><strong>تعذر عرض الصفحة</strong><p>{error}</p><button type="button" className="button button-outline" onClick={() => window.location.reload()}>إعادة المحاولة</button></section> : unpublished ? <section className="website-information-card website-information-empty"><span className="website-information-empty-icon"><Icon name="info" size={24}/></span><h2>لم تنشر الشركة هذا القسم بعد</h2><p>ستظهر المعلومات هنا بعد أن تراجعها الشركة وتعتمد نشرها.</p><Link href="/services" className="button button-primary">استعراض الخدمات <Icon name="arrow" size={15}/></Link></section> : section === "about" && information?.section === "about" ? <article className="website-information-card website-information-prose"><p>{information.body}</p></article> : (section === "terms" || section === "privacy") && information && (information.section === "terms" || information.section === "privacy") ? <article className="website-information-card website-information-prose"><p>{information.body}</p></article> : section === "faq" && information?.section === "faq" ? <section className="website-information-faq">{information.entries.map((entry, index) => <details className="website-information-faq-item" key={`${entry.question}-${index}`}><summary><span>{entry.question}</span><i aria-hidden="true">+</i></summary><p>{entry.answer}</p></details>)}</section> : <section className="website-information-contact-grid">
      {information?.section === "contact" && information.contact_phone ? <a className="website-information-contact-card" href={`tel:${information.contact_phone}`}><span><Icon name="support" size={20}/></span><small>الهاتف</small><strong dir="ltr">{information.contact_phone}</strong></a> : null}
      {information?.section === "contact" && information.contact_email ? <a className="website-information-contact-card" href={`mailto:${information.contact_email}`}><span><Icon name="message" size={20}/></span><small>البريد الإلكتروني</small><strong dir="ltr">{information.contact_email}</strong></a> : null}
      {information?.section === "contact" && information.contact_address ? <article className="website-information-contact-card"><span><Icon name="home" size={20}/></span><small>العنوان</small><strong>{information.contact_address}</strong></article> : null}
      {information?.section === "contact" && information.contact_hours ? <article className="website-information-contact-card"><span><Icon name="clock" size={20}/></span><small>ساعات العمل</small><strong>{information.contact_hours}</strong></article> : null}
    </section>}
    <aside className="website-information-footer-action"><span>هل تبحثين عن خدمة؟</span><Link className="text-link" href="/services">استعراض كتالوج الشركة <Icon name="arrow" size={15}/></Link></aside>
  </main>;
}

const EMPTY_INFORMATION: WebsiteInformation = {
  about_title: "عن الشركة", about_body: "", about_published: false,
  contact_phone: "", contact_email: "", contact_address: "", contact_hours: "", contact_published: false,
  faq_entries: [], faq_published: false, terms_body: "", terms_published: false,
  privacy_body: "", privacy_published: false, updated_at: "",
};

const sectionFields: Record<WebsiteInformationSection, Array<keyof WebsiteInformation>> = {
  about: ["about_title", "about_body", "about_published"],
  contact: ["contact_phone", "contact_email", "contact_address", "contact_hours", "contact_published"],
  faq: ["faq_entries", "faq_published"],
  terms: ["terms_body", "terms_published"],
  privacy: ["privacy_body", "privacy_published"],
};

function copySection(section: WebsiteInformationSection, value: WebsiteInformation): Partial<WebsiteInformation> {
  return Object.fromEntries(sectionFields[section].map((key) => [key, value[key]]));
}

export function WebsiteInformationManagementPage() {
  const [information, setInformation] = useState<WebsiteInformation>(EMPTY_INFORMATION);
  const [draft, setDraft] = useState<WebsiteInformation>(EMPTY_INFORMATION);
  const [active, setActive] = useState<WebsiteInformationSection | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let current = true;
    platformApi.ownerWebsiteInformation().then((value) => { if (current) { setInformation(value); setDraft(value); } }).catch((reason) => { if (current) setError(reason instanceof Error ? reason.message : "تعذر تحميل المحتوى."); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, []);

  const startEdit = (section: WebsiteInformationSection) => {
    setDraft({ ...information, faq_entries: information.faq_entries.map((item) => ({ ...item })) });
    setActive(section);
    setError("");
    setMessage("");
  };
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!active) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const updated = await platformApi.updateOwnerWebsiteInformation(copySection(active, draft));
      setInformation(updated);
      setDraft(updated);
      setActive(null);
      setMessage(`تم حفظ ${SECTION_COPY[active].label}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر حفظ المحتوى.");
    } finally {
      setBusy(false);
    }
  };
  const cards: Array<{ section: WebsiteInformationSection; published: boolean; summary: string }> = [
    { section: "about", published: information.about_published, summary: information.about_body ? `${information.about_body.slice(0, 140)}${information.about_body.length > 140 ? "…" : ""}` : "لم تُكتب نبذة الشركة." },
    { section: "contact", published: information.contact_published, summary: [information.contact_phone, information.contact_email, information.contact_address].filter(Boolean).join(" · ") || "لم تُضف قناة تواصل." },
    { section: "faq", published: information.faq_published, summary: `${information.faq_entries.length} سؤال معتمد` },
    { section: "terms", published: information.terms_published, summary: information.terms_body ? `${information.terms_body.slice(0, 140)}${information.terms_body.length > 140 ? "…" : ""}` : "لم يُضف نص معتمد." },
    { section: "privacy", published: information.privacy_published, summary: information.privacy_body ? `${information.privacy_body.slice(0, 140)}${information.privacy_body.length > 140 ? "…" : ""}` : "لم تُضف معلومات معتمدة." },
  ];
  const updateFaq = (index: number, key: keyof FAQEntry, value: string) => setDraft((current) => ({ ...current, faq_entries: current.faq_entries.map((entry, entryIndex) => entryIndex === index ? { ...entry, [key]: value } : entry) }));

  return <main className="page-container page-content website-content-management">
    <header className="website-content-heading"><div><span className="eyebrow">إدارة الموقع العام</span><h1>معلومات الشركة والسياسات</h1><p>أضيفي المعلومات التي اعتمدتها الشركة، وراجعي حالتها قبل نشرها للزوار.</p></div><div className="website-content-summary"><strong>{cards.filter((card) => card.published).length} / {cards.length}</strong><span>أقسام منشورة</span></div></header>
    {error && !active ? <p className="form-error" role="alert">{error}</p> : null}
    {message ? <p className="form-success" role="status">{message}</p> : null}
    {loading ? <section className="website-information-card" role="status">جارٍ تحميل المحتوى…</section> : <section className="website-content-card-grid">{cards.map((card) => <article className="website-content-card" key={card.section}><div className="website-content-card-top"><span className={`website-content-state ${card.published ? "is-published" : "is-draft"}`}>{card.published ? "منشور للزوار" : "مسودة"}</span><Icon name={card.section === "contact" ? "support" : card.section === "faq" ? "info" : "file"} size={22}/></div><h2>{SECTION_COPY[card.section].label}</h2><p>{card.summary}</p><button className="button button-outline" type="button" onClick={() => startEdit(card.section)}>{card.published ? "تحرير القسم" : "إعداد القسم"}</button></article>)}</section>}
    {active ? <section className="website-content-editor" aria-labelledby="website-content-editor-title"><header><div><span className="eyebrow">تحرير قسم</span><h2 id="website-content-editor-title">{SECTION_COPY[active].label}</h2><p>لا ينشر النص إلا بعد تفعيل خيار النشر وحفظه. اكتبي نصًا راجعته الشركة.</p></div><button className="button button-outline button-compact" type="button" disabled={busy} onClick={() => { setActive(null); setError(""); }}>إغلاق التحرير</button></header><form className="website-content-form" onSubmit={save}>
      {active === "about" ? <><label className="field"><span>عنوان الصفحة</span><input maxLength={120} value={draft.about_title} onChange={(event) => setDraft({ ...draft, about_title: event.target.value })} required/></label><label className="field"><span>نبذة الشركة المعتمدة</span><textarea maxLength={5000} rows={7} value={draft.about_body} onChange={(event) => setDraft({ ...draft, about_body: event.target.value })}/></label><PublishToggle label="نشر صفحة عن الشركة" checked={draft.about_published} onChange={(value) => setDraft({ ...draft, about_published: value })}/></> : null}
      {active === "contact" ? <><div className="website-content-form-grid"><label className="field"><span>رقم الهاتف</span><input maxLength={40} dir="ltr" value={draft.contact_phone} onChange={(event) => setDraft({ ...draft, contact_phone: event.target.value })}/></label><label className="field"><span>البريد الإلكتروني</span><input type="email" maxLength={254} dir="ltr" value={draft.contact_email} onChange={(event) => setDraft({ ...draft, contact_email: event.target.value })}/></label><label className="field"><span>العنوان</span><input maxLength={250} value={draft.contact_address} onChange={(event) => setDraft({ ...draft, contact_address: event.target.value })}/></label><label className="field"><span>ساعات العمل</span><input maxLength={250} value={draft.contact_hours} onChange={(event) => setDraft({ ...draft, contact_hours: event.target.value })}/></label></div><PublishToggle label="نشر معلومات التواصل" checked={draft.contact_published} onChange={(value) => setDraft({ ...draft, contact_published: value })}/></> : null}
      {active === "faq" ? <><div className="website-content-faq-editor">{draft.faq_entries.map((entry, index) => <article key={index}><header><strong>سؤال {index + 1}</strong><button className="button button-outline button-compact" type="button" onClick={() => setDraft({ ...draft, faq_entries: draft.faq_entries.filter((_, itemIndex) => itemIndex !== index) })}>حذف السؤال</button></header><label className="field"><span>السؤال</span><input minLength={2} maxLength={120} value={entry.question} onChange={(event) => updateFaq(index, "question", event.target.value)} required/></label><label className="field"><span>الإجابة</span><textarea minLength={2} maxLength={600} rows={3} value={entry.answer} onChange={(event) => updateFaq(index, "answer", event.target.value)} required/></label></article>)}</div><button className="button button-outline" type="button" disabled={draft.faq_entries.length >= 8} onClick={() => setDraft({ ...draft, faq_entries: [...draft.faq_entries, { question: "", answer: "" }] })}>إضافة سؤال ({draft.faq_entries.length}/8)</button><PublishToggle label="نشر الأسئلة الشائعة" checked={draft.faq_published} onChange={(value) => setDraft({ ...draft, faq_published: value })}/></> : null}
      {active === "terms" || active === "privacy" ? <><label className="field"><span>{active === "terms" ? "نص الشروط المعتمد" : "معلومات الخصوصية المعتمدة"}</span><textarea maxLength={12000} rows={10} value={active === "terms" ? draft.terms_body : draft.privacy_body} onChange={(event) => setDraft(active === "terms" ? { ...draft, terms_body: event.target.value } : { ...draft, privacy_body: event.target.value })}/></label><PublishToggle label={active === "terms" ? "نشر الشروط والأحكام" : "نشر معلومات الخصوصية"} checked={active === "terms" ? draft.terms_published : draft.privacy_published} onChange={(value) => setDraft(active === "terms" ? { ...draft, terms_published: value } : { ...draft, privacy_published: value })}/></> : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}<div className="button-row"><button className="button button-primary" disabled={busy}>{busy ? "جار الحفظ…" : "حفظ القسم"}</button><button className="button button-outline" type="button" disabled={busy} onClick={() => setActive(null)}>إلغاء</button></div>
    </form></section> : null}
  </main>;
}

function PublishToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="website-content-publish-toggle"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)}/><span><strong>{label}</strong><small>حفظ المحتوى وحده لا ينشره.</small></span></label>;
}
