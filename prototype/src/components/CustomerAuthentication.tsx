"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlatformApiError, platformApi } from "@/lib/platform-api";
import type { CustomerProfile, MaintenanceMode, PlatformUser, WebsiteBranding } from "@/lib/platform-api";

function safeReturnTarget(fallback: string) {
  if (typeof window === "undefined") return fallback;
  const raw = new URLSearchParams(window.location.search).get("next");
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  try {
    const target = new URL(raw, window.location.origin);
    return target.origin === window.location.origin ? `${target.pathname}${target.search}${target.hash}` : fallback;
  } catch {
    return fallback;
  }
}

function messageFor(error: unknown) {
  if (error instanceof PlatformApiError && error.status === 400) return "تحققي من البريد الإلكتروني وكلمة المرور ثم حاولي مجددًا.";
  if (error instanceof PlatformApiError && error.status === 409) return "تعذر إكمال العملية بهذه البيانات. راجعي الإدخال أو حاولي تسجيل الدخول.";
  if (error instanceof PlatformApiError && error.status === 429) return "تكررت المحاولات خلال وقت قصير. انتظري قليلًا ثم أعيدي المحاولة.";
  if (error instanceof PlatformApiError && (error.status === 401 || error.status === 403)) return "انتهت صلاحية الجلسة أو لا تملكين صلاحية إكمال هذه الخطوة.";
  return "تعذر إكمال الطلب الآن. تحققي من الاتصال ثم حاولي مرة أخرى.";
}

function AuthLayout({ mode, branding, children }: { mode: "login" | "register"; branding: WebsiteBranding; children: React.ReactNode }) {
  const registering = mode === "register";
  return <main className="page-container page-content customer-auth-page" dir="rtl">
    <section className="customer-auth-layout">
      <div className="customer-auth-form-panel">
        <div className="customer-auth-form-heading">
          <span className="customer-auth-step">{registering ? "حساب عميل جديد" : "مرحبًا بعودتك"}</span>
          <h1>{registering ? "أنشئي حسابك" : "تسجيل الدخول"}</h1>
          <p>{registering ? "أدخلي بياناتك لحفظ طلباتك ومتابعة تحديثاتها من مكان واحد." : "ادخلي إلى حسابك لمتابعة طلباتك وتحديثاتها المنشورة."}</p>
        </div>
        {children}
        <div className="customer-auth-privacy"><span aria-hidden="true">✓</span><p>بيانات الحساب محمية، ولا تظهر طلباتك إلا بعد تسجيل الدخول إلى حسابك.</p></div>
      </div>
      <aside className="customer-auth-story" aria-label="عن حساب العميل">
        <div className="customer-auth-story-mark" aria-hidden="true"><span>{branding.brand_mark}</span><i /><i /></div>
        <div className="customer-auth-story-copy"><span className="customer-auth-story-label">خدمات الاستقدام والتأجير</span><h2>كل تفاصيل طلبك، في حساب واحد.</h2><p>تابعي ما أرسلته للشركة، واطلعي على التحديثات التي تنشرها لك.</p>
          <ol><li><span>01</span><strong>استعراض الخدمات</strong></li><li><span>02</span><strong>إرسال الطلب</strong></li><li><span>03</span><strong>متابعة المستجدات</strong></li></ol>
        </div>
        <span className="customer-auth-story-footer">حسابك الشخصي · {registering ? "إنشاء حساب" : "دخول آمن"}</span>
      </aside>
    </section>
  </main>;
}

function PasswordField({ value, onChange, autoComplete, minLength }: {
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return <label className="field customer-auth-field"><span>كلمة المرور</span><span className="customer-auth-password-control"><input type={visible ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} maxLength={128} value={value} onChange={(event) => onChange(event.target.value)} required/><button type="button" aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={visible} onClick={() => setVisible((current) => !current)}>{visible ? "إخفاء" : "إظهار"}</button></span>{minLength ? <small>استخدمي كلمة مرور لا تقل عن {minLength} أحرف.</small> : null}</label>;
}

export function CustomerAuthentication({ mode, maintenanceMode = "off", branding, onSignedIn, onRegistered }: {
  mode: "login" | "register";
  maintenanceMode?: MaintenanceMode;
  branding: WebsiteBranding;
  onSignedIn: (user: PlatformUser | CustomerProfile) => void;
  onRegistered: (profile: CustomerProfile) => void;
}) {
  const router = useRouter();
  const nextTarget = safeReturnTarget("/account");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        const result = await platformApi.login({ email: email.trim(), password });
        let account: PlatformUser | CustomerProfile = result.user;
        if (result.user.role === "customer") {
          try {
            account = await platformApi.currentAccount() || result.user;
          } catch {
            account = result.user;
          }
        }
        onSignedIn(account);
        router.push(result.user.role === "customer" ? nextTarget : result.user.role === "owner" ? maintenanceMode === "full" ? "/manager/systems" : "/manager" : "/workspace");
      } else {
        const profile = await platformApi.registerCustomer({ email: email.trim(), password, full_name: fullName.trim(), phone: phone.trim() });
        onRegistered(profile);
        router.push(nextTarget);
      }
    } catch (reason) {
      setError(messageFor(reason));
    } finally {
      setBusy(false);
    }
  };

  const loginTarget = `/login?next=${encodeURIComponent(nextTarget)}`;
  const registerTarget = `/register?next=${encodeURIComponent(nextTarget)}`;

  return <AuthLayout mode={mode} branding={branding}>
    <form className="customer-auth-form" onSubmit={submit} aria-busy={busy}>
      {mode === "register" ? <label className="field customer-auth-field"><span>الاسم الكامل</span><input autoComplete="name" maxLength={150} value={fullName} onChange={(event) => setFullName(event.target.value)} required/></label> : null}
      {mode === "register" ? <label className="field customer-auth-field"><span>رقم الجوال</span><input type="tel" autoComplete="tel" maxLength={32} dir="ltr" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required/></label> : null}
      <label className="field customer-auth-field"><span>البريد الإلكتروني</span><input type="email" autoComplete="email" maxLength={254} dir="ltr" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} required/></label>
      <PasswordField value={password} onChange={setPassword} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 8 : undefined}/>
      {error ? <p className="customer-auth-error" role="alert">{error}</p> : null}
      <button className="button button-primary customer-auth-submit" type="submit" disabled={busy}>{busy ? "جارٍ التحقق…" : mode === "login" ? "الدخول إلى حسابي" : "إنشاء حساب العميل"}<span aria-hidden="true">←</span></button>
      <div className="customer-auth-switch">{mode === "login" ? <><span>ليس لديك حساب؟</span><Link href={registerTarget}>إنشاء حساب جديد</Link></> : <><span>لديك حساب بالفعل؟</span><Link href={loginTarget}>تسجيل الدخول</Link></>}</div>
      {mode === "login" ? <p className="customer-auth-limits">التحقق من البريد واستعادة كلمة المرور غير متاحين في هذه المرحلة.</p> : <p className="customer-auth-limits">إنشاء الحساب لا يرسل رسالة تحقق؛ مزود التحقق سيُحدد قبل تفعيل هذه الخدمة.</p>}
    </form>
  </AuthLayout>;
}
