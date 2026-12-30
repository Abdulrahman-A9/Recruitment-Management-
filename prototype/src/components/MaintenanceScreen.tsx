import { useEffect, useState } from "react";
import type { MaintenanceMode } from "@/lib/platform-api";

function formatExpectedReturn(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    dateStyle: "full",
    timeStyle: "short",
  }).format(date);
}

export function MaintenanceScreen({ mode, expectedReturnAt }: {
  mode: Exclude<MaintenanceMode, "off">;
  expectedReturnAt: string | null;
}) {
  const expectedReturn = expectedReturnAt ? formatExpectedReturn(expectedReturnAt) : null;
  const [estimatePassed, setEstimatePassed] = useState(false);
  useEffect(() => {
    const updateEstimate = () => setEstimatePassed(expectedReturnAt ? new Date(expectedReturnAt).getTime() <= Date.now() : false);
    const firstCheck = window.setTimeout(updateEstimate, 0);
    const timer = window.setInterval(updateEstimate, 60000);
    return () => { window.clearTimeout(firstCheck); window.clearInterval(timer); };
  }, [expectedReturnAt]);

  return <main className="platform-maintenance-screen" dir="rtl" aria-labelledby="platform-maintenance-title">
    <section className="platform-maintenance-card">
      <div className="platform-maintenance-art" aria-hidden="true">
        <span className="platform-maintenance-orbit platform-maintenance-orbit-one" />
        <span className="platform-maintenance-orbit platform-maintenance-orbit-two" />
        <span className="platform-maintenance-center"><i /></span>
        <span className="platform-maintenance-spark platform-maintenance-spark-one" />
        <span className="platform-maintenance-spark platform-maintenance-spark-two" />
      </div>
      <div className="platform-maintenance-copy">
        <span className="platform-maintenance-kicker"><i aria-hidden="true" /> أعمال صيانة</span>
        <h1 id="platform-maintenance-title">نعود إليك قريبًا</h1>
        <p>{mode === "full"
          ? "المنصة متوقفة مؤقتًا لإجراء صيانة شاملة. نعمل على استعادة الخدمة بأمان."
          : "خدمات العملاء متوقفة مؤقتًا لإجراء الصيانة. ستعود الخدمة فور اكتمال العمل."}</p>
        <div className={`platform-maintenance-return${estimatePassed ? " is-past" : ""}`}>
          <span className="platform-maintenance-clock" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>
          </span>
          <div>
            <span>الوقت المتوقع للعودة · توقيت الرياض</span>
            <strong>{expectedReturn ?? "لم يُحدد وقت العودة بعد"}</strong>
            {estimatePassed ? <small>انقضى الموعد المعلن؛ ما زالت الصيانة مستمرة.</small> : null}
          </div>
        </div>
        <div className="platform-maintenance-footnote"><span aria-hidden="true">✓</span><span>لم تُحذف بياناتك. سنعيد الخدمة بعد اكتمال التحقق.</span></div>
      </div>
    </section>
  </main>;
}

export function MaintenanceCheckScreen({ failed = false, onRetry }: { failed?: boolean; onRetry?: () => void }) {
  return <main className="platform-maintenance-check" dir="rtl" role={failed ? "alert" : "status"}>
    <span className={`platform-maintenance-check-mark${failed ? " is-error" : ""}`} aria-hidden="true">{failed ? "!" : <i />}</span>
    <h1>{failed ? "تعذر التحقق من حالة المنصة" : "جارٍ التحقق من حالة المنصة"}</h1>
    <p>{failed ? "تعذر تحميل حالة الخدمة الآن. أعد المحاولة بعد التأكد من الاتصال." : "لحظات ونفتح لك الصفحة المناسبة."}</p>
    {failed && onRetry ? <button className="button button-primary" type="button" onClick={onRetry}>إعادة المحاولة</button> : null}
  </main>;
}
