export type DashboardColors = {
  primary: string;
  primary_hover: string;
  sidebar_background: string;
  sidebar_text: string;
  header_background: string;
  page_background: string;
  surface_background: string;
  section_background: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
};

export type WebsiteColors = {
  primary: string;
  primary_hover: string;
  page_background: string;
  surface_background: string;
  surface_alt: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  footer_background: string;
};

export const DEFAULT_DASHBOARD_COLORS: DashboardColors = {
  primary: "#704A32",
  primary_hover: "#573723",
  sidebar_background: "#3B291E",
  sidebar_text: "#F8F2EB",
  header_background: "#FFFCF8",
  page_background: "#F6F2ED",
  surface_background: "#FFFCF8",
  section_background: "#F0E8DF",
  text: "#2D231C",
  muted: "#776A60",
  border: "#E5DCD2",
  accent: "#B07C52",
};

export const DASHBOARD_COLOR_LABELS: Record<keyof DashboardColors, string> = {
  primary: "اللون الرئيسي والأزرار",
  primary_hover: "حالة مرور المؤشر",
  sidebar_background: "خلفية القائمة الجانبية",
  sidebar_text: "نص القائمة الجانبية",
  header_background: "خلفية الهيدر",
  page_background: "خلفية الصفحة",
  surface_background: "خلفية البطاقات",
  section_background: "خلفية الأقسام الثانوية",
  text: "النص الرئيسي",
  muted: "النص الثانوي",
  border: "الحدود والفواصل",
  accent: "لون التمييز",
};

export const DEFAULT_WEBSITE_COLORS: WebsiteColors = {
  primary: "#704A32",
  primary_hover: "#573723",
  page_background: "#F8F4EF",
  surface_background: "#FFFCF8",
  surface_alt: "#F0E8DF",
  text: "#2D231C",
  muted: "#776A60",
  border: "#E5DCD2",
  accent: "#B07C52",
  footer_background: "#35251C",
};

export const WEBSITE_COLOR_LABELS: Record<keyof WebsiteColors, string> = {
  primary: "الأزرار والعناصر الرئيسية",
  primary_hover: "حالة التفاعل مع الأزرار",
  page_background: "خلفية صفحات الموقع",
  surface_background: "خلفية البطاقات والنماذج",
  surface_alt: "خلفية الأقسام الثانوية",
  text: "النص الرئيسي",
  muted: "النص الثانوي",
  border: "الحدود والفواصل",
  accent: "لون التمييز",
  footer_background: "خلفية تذييل الموقع",
};
