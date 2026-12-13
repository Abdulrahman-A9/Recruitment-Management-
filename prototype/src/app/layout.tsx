import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AN — تجربة منصة الخدمات المنزلية",
  description: "نموذج تفاعلي توضيحي ببيانات خيالية. لا يقدم خدمات حقيقية ولا يعالج حجوزات أو مدفوعات.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
