import type { DemoOrder } from "@/types/demo";

export function DemoOrderPreview({ order, serviceName, workerName }: { order: DemoOrder; serviceName: string; workerName?: string }) {
  const range = order.periodStart
    ? `${order.periodStart}${order.periodEnd ? ` — ${order.periodEnd}` : ""}`
    : "تُحدد بعد مراجعة الطلب";
  const duration = order.durationAmount && order.durationUnit
    ? `${order.durationAmount} ${({ hour: "ساعة", day: "يوم", week: "أسبوع", month: "شهر", year: "سنة" } as const)[order.durationUnit]}`
    : "غير مسجلة في هذا الطلب";

  return (
    <article className="sample-order-sheet">
      <div className="sample-order-watermark" aria-hidden="true">غير تعاقدي</div>
      <header className="sample-order-header">
        <span className="eyebrow">معاينة مستند تجريبي · {order.id}</span>
        <h2>ملخص الطلب</h2>
        <p>معلومات العرض المحلي كما حُفظت في بيانات الطلب.</p>
      </header>
      <dl className="sample-order-facts">
        <div><dt>العميل</dt><dd>{order.customerName}</dd></div>
        <div><dt>رقم التواصل لهذا الطلب</dt><dd dir="ltr">{order.customerContact}</dd></div>
        <div><dt>الخدمة</dt><dd>{serviceName}</dd></div>
        <div><dt>الملف المختار</dt><dd>{workerName ?? "لم يُحدد ملف"}</dd></div>
        <div><dt>المدة المطلوبة</dt><dd>{duration}{order.serviceStartTime ? ` · تبدأ ${order.serviceStartTime}` : ""}</dd></div>
        <div><dt>فترة الخدمة</dt><dd>{range}</dd></div>
        {order.serviceAddress ? <div><dt>عنوان الخدمة المدخل</dt><dd>{order.serviceAddress}</dd></div> : null}
        {order.handoverDate || order.returnAppointmentDate ? <div><dt>المواعيد المفضلة</dt><dd>التسليم: {order.handoverDate || "—"} · {order.handoverTime || "—"}<br />العودة: {order.returnAppointmentDate || "—"} · {order.returnAppointmentTime || "—"}</dd></div> : null}
        <div><dt>حالة الطلب</dt><dd>{order.status}</dd></div>
        <div><dt>قيمة العرض</dt><dd>{order.totalLabel} · توضيحية</dd></div>
      </dl>
      <p className="sample-order-disclaimer">هذه معاينة غير ملزمة وليست عقدًا أو عرض سعر معتمدًا أو إثبات دفع أو حجز أو موعد مؤكد. لا تتضمن شروطًا قانونية أو توقيعًا.</p>
    </article>
  );
}
