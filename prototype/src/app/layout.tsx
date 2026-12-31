import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AN — خدمات العمالة المنزلية",
  description: "استعرض الخدمات والعاملات، أنشئ طلبك، وتابع تفاصيله من حسابك.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
