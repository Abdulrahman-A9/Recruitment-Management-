import type { DashboardColors, WebsiteColors } from "@/types/dashboard-branding";

export const backendEnabled = process.env.NEXT_PUBLIC_BACKEND_ENABLED === "true";

export interface PlatformUser {
  id: number;
  email: string;
  fullName: string;
  role: "owner" | "staff" | "customer";
  permissions: string[];
}

export interface CustomerProfile {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  created_at: string;
  updated_at: string;
}

export interface PublicService {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  kind: "recruitment" | "rental";
  image_url: string;
}

export interface ManagedService extends PublicService {
  is_published: boolean;
  display_order: number;
}

export const RENTAL_PERIOD_OPTIONS = [
  { value: "hourly", label: "تأجير بالساعة", shortLabel: "بالساعة" },
  { value: "daily", label: "تأجير يومي", shortLabel: "يومي" },
  { value: "weekly", label: "تأجير أسبوعي", shortLabel: "أسبوعي" },
  { value: "monthly", label: "تأجير شهري", shortLabel: "شهري" },
  { value: "yearly", label: "فترة طويلة", shortLabel: "طويل الأمد" },
] as const;

export type RentalPeriodUnit = (typeof RENTAL_PERIOD_OPTIONS)[number]["value"];

export interface PublicRentalService {
  id: string;
  slug: string;
  name: string;
  summary: string;
  rates?: Partial<Record<RentalPeriodUnit, string>>;
}

export interface PublicWorker {
  id: string;
  public_reference: string;
  public_name: string;
  nationality: string;
  occupation: string;
  languages: string[];
  experience_years: number;
  biography: string;
  portrait_url: string;
  skills: string[];
  rental_services: PublicRentalService[];
  rental_period_units: RentalPeriodUnit[];
  availability: {
    status: "requires_operational_review" | "not_assessed";
    advisory_only: true;
    reason_codes: string[];
  };
}

export interface WorkerManagementProfile {
  id: string;
  public_reference: string;
  public_name: string;
  nationality: string;
  occupation: string;
  languages: string[];
  experience_years: number;
  biography: string;
  portrait_url: string;
  services: string[];
  rental_period_units: RentalPeriodUnit[];
  rental_rates: Record<string, Partial<Record<RentalPeriodUnit, string>>>;
  skill_names: string[];
  is_published: boolean;
}

export interface ApiPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface WorkerSearchFilters {
  nationality?: string;
  occupation?: string;
  skill?: string;
  min_experience?: string;
  max_experience?: string;
}

export interface WorkerSearchPage extends ApiPage<PublicWorker> {
  rental_services: PublicRentalService[];
  service_id: string;
  period: { starts_at: string; ends_at: string };
  advisory_only: true;
  filter_options: { nationalities: string[]; occupations: string[]; skills: string[] };
}

export interface WorkerDirectoryPage extends ApiPage<PublicWorker> {
  rental_services: PublicRentalService[];
  advisory_only: true;
  availability_scope: "not_assessed";
  filter_options: { nationalities: string[]; occupations: string[]; skills: string[] };
}

export interface RequestUpdate {
  id: string;
  status_after: string;
  message: string;
  customer_visible: boolean;
  created_at: string;
}

export interface RecruitmentRequest {
  id: string;
  service_id: string;
  service_name: string;
  nationality_preference: string;
  customer_note: string;
  status: "submitted" | "under_review" | "closed";
  created_at: string;
  updated_at: string;
  updates: RequestUpdate[];
  customer_id?: number;
}

export interface RentalRequest {
  id: string;
  service_id: string;
  service_name: string;
  requested_worker_id: string | null;
  requested_worker_name: string | null;
  requested_period_unit: RentalPeriodUnit | "";
  starts_at: string;
  ends_at: string;
  customer_note: string;
  payment_method_preference: "cash_at_office" | "electronic" | "";
  status: "submitted" | "under_review" | "closed";
  created_at: string;
  updated_at: string;
  updates: RequestUpdate[];
  customer_id?: number;
}

export interface StaffAccount {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  permissions: string[];
}

export interface PermissionChoice {
  code: string;
  name: string;
    label: string;
    group: string;
}

export type DashboardBranding = {
  company_name: string;
  brand_mark: string;
  colors: DashboardColors;
  updated_at?: string;
};

export type WebsiteBranding = {
    company_name: string;
    brand_mark: string;
    website_colors: WebsiteColors;
};

export type WebsiteInformationSection = "about" | "contact" | "faq" | "terms" | "privacy";

export interface FAQEntry {
  question: string;
  answer: string;
}

export interface WebsiteInformation {
  about_title: string;
  about_body: string;
  about_published: boolean;
  contact_phone: string;
  contact_email: string;
  contact_address: string;
  contact_hours: string;
  contact_published: boolean;
  faq_entries: FAQEntry[];
  faq_published: boolean;
  terms_body: string;
  terms_published: boolean;
  privacy_body: string;
  privacy_published: boolean;
  updated_at: string;
}

export type PublicWebsiteInformation =
  | { section: "about"; title: string; body: string }
  | { section: "contact"; contact_phone: string; contact_email: string; contact_address: string; contact_hours: string }
  | { section: "faq"; entries: FAQEntry[] }
  | { section: "terms" | "privacy"; body: string };

export type OwnerBranding = DashboardBranding & { website_colors: WebsiteColors };

export interface StaffPermissionAuditEvent {
    id: number;
    staff_name: string;
    actor_name: string;
    action: "granted" | "revoked" | "created" | "deactivated" | "reactivated";
    action_label: string;
    permission_label: string | null;
    created_at: string;
}

export interface StaffCustomer {
  id: number;
  full_name: string;
  email: string;
  phone: string;
}

export type IntegrationProviderKey = "musaned" | "qiwa" | "mudad";
export type IntegrationActivityAction =
  | "manual_follow_up"
  | "access_request_submitted"
  | "documentation_received"
  | "security_review_completed"
  | "blocked_pending_authorization"
  | "manual_only_confirmed";

export interface IntegrationActivity {
  id: string;
  provider: IntegrationProviderKey;
  action: IntegrationActivityAction;
  action_label: string;
  actor_name: string;
  created_at: string;
}

export interface IntegrationProviderSummary {
  key: IntegrationProviderKey;
  name: string;
  category: string;
  description: string;
  boundary: string;
  mode: "manual_only";
  access_status: "not_verified";
  activity_count: number;
  activities: IntegrationActivity[];
}

export interface IntegrationManagementSummary {
  providers: IntegrationProviderSummary[];
  total_activities: number;
  integration_api_enabled: false;
  notice: string;
}

export interface PaymentSandboxCredentialState {
  mode: "sandbox";
  configured: boolean;
  provider_label: string;
  external_calls_enabled: false;
  encryption_ready: boolean;
  updated_at: string | null;
}

export type MaintenanceMode = "off" | "customers_only" | "full";

export interface SystemMaintenanceState {
  mode: MaintenanceMode;
  expected_return_at: string | null;
  revision: number;
  updated_at: string | null;
  updated_by: string | null;
}

export interface PublicMaintenanceStatus {
  mode: MaintenanceMode;
  expected_return_at: string | null;
  revision: number;
}

export interface SystemMaintenanceChange {
  revision: number;
  previous_mode: MaintenanceMode;
  mode: MaintenanceMode;
  previous_expected_return_at: string | null;
  expected_return_at: string | null;
  actor_name: string | null;
  created_at: string;
}

export interface SystemOverview {
  checked_at: string;
  api_status: "operational";
  database_status: "ready";
  maintenance: SystemMaintenanceState;
  recent_changes: SystemMaintenanceChange[];
}

export type StaffTicketStatus = "open" | "in_progress" | "waiting_requester" | "resolved";
export type StaffTicketCategory = "information" | "document" | "operations" | "other";

export interface StaffTicketAttachment {
  id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  is_deleted: boolean;
}

export interface StaffTicketMessage {
  id: string;
  author_id: number;
  author_name: string;
  body: string;
  created_at: string;
  attachments: StaffTicketAttachment[];
}

export interface StaffTicket {
  id: string;
  requester_id: number;
  requester_name: string;
  assignee_id: number;
  assignee_name: string;
  category: StaffTicketCategory;
  category_label: string;
  subject: string;
  status: StaffTicketStatus;
  status_label: string;
  created_at: string;
  updated_at: string;
  messages?: StaffTicketMessage[];
}

export interface StaffTicketConfig {
  attachments_enabled: boolean;
  attachment_max_bytes: number;
  attachment_allowed_types: string[];
}

export interface StaffTicketPage extends ApiPage<StaffTicket> {
  status_counts: Record<StaffTicketStatus, number>;
}

export interface StaffColleague {
  id: number;
  full_name: string;
}

export interface DashboardRequestCounts {
  total: number;
  submitted: number;
  under_review: number;
  closed: number;
  open: number;
}

export interface OwnerDashboardSummary {
  as_of: string;
  timezone: string;
  catalog: { total: number; published: number; draft: number; recruitment: number; rental: number };
  workforce: { total: number; published: number; draft: number };
  customers: { total: number };
  staff: { total: number; active: number; inactive: number };
  advertisements: { total: number; published: number; visible_now: number };
  requests: {
    recruitment: DashboardRequestCounts;
    rental: DashboardRequestCounts;
    total: number;
    open: number;
  };
  daily_requests: Array<{ date: string; recruitment: number; rental: number; total: number }>;
  recent_activity: Array<{
    id: string;
    kind: "recruitment" | "rental";
    service_name: string;
    status: "submitted" | "under_review" | "closed";
    created_at: string;
  }>;
}

export interface StaffDashboardSummary {
  as_of: string;
  timezone: string;
  metrics: {
    catalog: OwnerDashboardSummary["catalog"] | null;
    workforce: OwnerDashboardSummary["workforce"] | null;
    customers: OwnerDashboardSummary["customers"] | null;
    recruitment: DashboardRequestCounts | null;
    rental: DashboardRequestCounts | null;
      advertisements: OwnerDashboardSummary["advertisements"] | null;
  };
  daily_requests: Array<{ date: string; recruitment: number | null; rental: number | null; total: number }>;
  recent_activity: OwnerDashboardSummary["recent_activity"];
}

export type PublicAdvertisement = Pick<ManagedAdvertisement, "id" | "title" | "body" | "content_type" | "image_url" | "call_to_action_label" | "target_url" | "display_order">;

export interface ManagedAdvertisement {
  id: string;
  title: string;
  body: string;
  content_type: "image" | "text" | "mixed";
  image_url: string;
  channel: "web" | "both" | "mobile";
  call_to_action_label: string;
  target_url: string;
  is_published: boolean;
  is_enabled: boolean;
  display_order: number;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export type AdvertisementInput = Omit<ManagedAdvertisement, "id" | "created_at" | "updated_at">;

export class PlatformApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = "PlatformApiError";
    this.status = status;
    this.body = body;
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string"
      ? body.detail
      : typeof body === "object" && body !== null && "code" in body && typeof body.code === "string"
        ? body.code
        : "تعذر إكمال الطلب. تحققي من البيانات أو حاولي لاحقًا.";
    throw new PlatformApiError(response.status, body, detail);
  }
  return body as T;
}

async function csrfToken(): Promise<string> {
  const response = await fetch("/backend-api/identity/csrf", { credentials: "same-origin", cache: "no-store" });
  const body = await parseResponse<{ csrfToken: string }>(response);
  return body.csrfToken;
}

const readCache = new Map<string, { expiresAt: number; value: unknown }>();
const readCacheLifetimeMs = 4_000;
type CurrentAccount = PlatformUser | CustomerProfile;
let currentAccountPromise: Promise<CurrentAccount | null> | null = null;

function rememberCurrentAccount(account: CurrentAccount | null) {
  currentAccountPromise = Promise.resolve(account);
}

function readCurrentAccount(): Promise<CurrentAccount | null> {
  if (!currentAccountPromise) {
    currentAccountPromise = request<CurrentAccount>("/identity/me").catch((reason) => {
      if (reason instanceof PlatformApiError && (reason.status === 401 || reason.status === 403)) return null;
      currentAccountPromise = null;
      throw reason;
    });
  }
  return currentAccountPromise;
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs?: number): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const cacheable = method === "GET" && (
    path === "/catalog/services" ||
    path.startsWith("/catalog/services/") ||
    path.startsWith("/workforce/workers?") ||
    path.startsWith("/workforce/directory?") ||
    path === "/workforce/directory" ||
    path.startsWith("/workforce/directory/") ||
    path === "/cms/branding"
  );
  const cached = cacheable ? readCache.get(path) : undefined;
  if (cached && cached.expiresAt > Date.now()) return cached.value as T;
  if (method !== "GET" && method !== "HEAD") readCache.clear();
  const headers = new Headers(init.headers);
  if (typeof init.body === "string") headers.set("Content-Type", "application/json");
  if (!(["GET", "HEAD", "OPTIONS"].includes(method))) headers.set("X-CSRFToken", await csrfToken());
  const controller = timeoutMs ? new AbortController() : null;
  const timeout = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  let value: T;
  try {
    value = await parseResponse<T>(await fetch(`/backend-api${path}`, {
      ...init,
      method,
      headers,
      credentials: "same-origin",
      cache: "no-store",
      signal: init.signal ?? controller?.signal,
    }));
  } finally {
    if (timeout !== null) window.clearTimeout(timeout);
  }
  if (cacheable) readCache.set(path, { expiresAt: Date.now() + readCacheLifetimeMs, value });
  return value;
}

export const platformApi = {
  currentAccount: () => readCurrentAccount(),
  registerCustomer: async (input: { email: string; password: string; full_name: string; phone: string }) => {
    const profile = await request<CustomerProfile>("/identity/register", { method: "POST", body: JSON.stringify(input) });
    rememberCurrentAccount(profile);
    return profile;
  },
  login: async (input: { email: string; password: string }) => {
    const result = await request<{ user: PlatformUser }>("/identity/login", { method: "POST", body: JSON.stringify(input) });
    rememberCurrentAccount(result.user);
    return result;
  },
  customerProfile: async () => {
    const current = await request<CurrentAccount>("/identity/me");
    if ("role" in current) throw new PlatformApiError(403, { code: "customer_profile_required" }, "تعذر تحميل ملف العميل لهذا الحساب.");
    return current;
  },
  logout: async () => {
    try { await request<void>("/identity/logout", { method: "POST" }); }
    finally { rememberCurrentAccount(null); }
  },
  updateCustomerProfile: async (input: { full_name: string; phone: string }) => {
    const profile = await request<CustomerProfile>("/identity/me", { method: "PATCH", body: JSON.stringify(input) });
    rememberCurrentAccount(profile);
    return profile;
  },
  services: () => request<ApiPage<PublicService>>("/catalog/services"),
  service: (slug: string) => request<PublicService>(`/catalog/services/${encodeURIComponent(slug)}`),
  staffServices: () => request<ManagedService[]>("/catalog/staff/services"),
  createStaffService: (input: { slug: string; name: string; summary: string; description: string; kind: PublicService["kind"]; image_url: string; is_published: boolean; display_order: number }) =>
    request<ManagedService>("/catalog/staff/services", { method: "POST", body: JSON.stringify(input) }),
  updateStaffService: (id: string, input: Partial<{ slug: string; name: string; summary: string; description: string; kind: PublicService["kind"]; image_url: string; is_published: boolean; display_order: number }>) =>
    request<ManagedService>(`/catalog/staff/services/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  staffWorkers: () => request<WorkerManagementProfile[]>("/workforce/staff/workers"),
  createStaffWorker: (input: { public_reference: string; public_name: string; nationality: string; occupation: string; languages: string[]; experience_years: number; biography: string; portrait_url: string; services: string[]; rental_period_units: RentalPeriodUnit[]; rental_rates: Record<string, Partial<Record<RentalPeriodUnit, string>>>; skill_names: string[]; is_published: boolean }) =>
    request<WorkerManagementProfile>("/workforce/staff/workers", { method: "POST", body: JSON.stringify(input) }),
  updateStaffWorker: (id: string, input: Partial<{ public_reference: string; public_name: string; nationality: string; occupation: string; languages: string[]; experience_years: number; biography: string; portrait_url: string; services: string[]; rental_period_units: RentalPeriodUnit[]; rental_rates: Record<string, Partial<Record<RentalPeriodUnit, string>>>; skill_names: string[]; is_published: boolean }>) =>
    request<WorkerManagementProfile>(`/workforce/staff/workers/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  workerDirectory: (query: { page?: number; page_size?: number; q?: string } & WorkerSearchFilters = {}) => {
    const params = new URLSearchParams();
    for (const key of ["page", "page_size", "q", "nationality", "occupation", "skill", "min_experience", "max_experience"] as const) {
      const value = query[key];
      if (value !== undefined && String(value).trim()) params.set(key, String(value).trim());
    }
    const queryString = params.toString();
    return request<WorkerDirectoryPage>(`/workforce/directory${queryString ? `?${queryString}` : ""}`);
  },
  workerDirectoryProfile: (workerId: string) =>
    request<PublicWorker>(`/workforce/directory/${encodeURIComponent(workerId)}`),
  workers: (query: { service_id: string; starts_at: string; ends_at: string; period_unit?: RentalPeriodUnit; page?: number; page_size?: number; q?: string } & WorkerSearchFilters) => {
    const params = new URLSearchParams({ service_id: query.service_id, starts_at: query.starts_at, ends_at: query.ends_at });
    if (query.period_unit) params.set("period_unit", query.period_unit);
    if (query.page && query.page > 1) params.set("page", String(query.page));
    if (query.page_size) params.set("page_size", String(query.page_size));
    if (query.q?.trim()) params.set("q", query.q.trim());
    for (const key of ["nationality", "occupation", "skill", "min_experience", "max_experience"] as const) {
      if (query[key]?.trim()) params.set(key, query[key]!.trim());
    }
    return request<WorkerSearchPage>(`/workforce/workers?${params.toString()}`);
  },
  workerProfile: (workerId: string, query: { service_id: string; starts_at: string; ends_at: string; period_unit?: RentalPeriodUnit }) => {
    const params = new URLSearchParams(query);
    return request<PublicWorker & { service_id: string; period: { starts_at: string; ends_at: string }; advisory_only: true }>(`/workforce/workers/${encodeURIComponent(workerId)}?${params.toString()}`);
  },
  recruitmentRequests: () => request<RecruitmentRequest[]>("/recruitment/requests"),
  recruitmentRequest: (id: string) => request<RecruitmentRequest>(`/recruitment/requests/${encodeURIComponent(id)}`),
  createRecruitmentRequest: (input: { service_id: string; nationality_preference: string; customer_note: string }, idempotencyKey = crypto.randomUUID()) =>
    request<RecruitmentRequest>("/recruitment/requests", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    }),
  rentalRequests: () => request<RentalRequest[]>("/rentals/requests"),
  rentalRequest: (id: string) => request<RentalRequest>(`/rentals/requests/${encodeURIComponent(id)}`),
  createRentalRequest: (input: { service_id: string; requested_worker_id?: string; requested_period_unit?: RentalPeriodUnit; starts_at: string; ends_at: string; customer_note: string; payment_method_preference?: "cash_at_office" | "electronic" }, idempotencyKey = crypto.randomUUID()) =>
    request<RentalRequest>("/rentals/requests", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    }),
  staffRecruitmentRequests: (input: { page?: number; status?: RecruitmentRequest["status"]; q?: string } = {}) => {
    const params = new URLSearchParams();
    if (input.page && input.page > 1) params.set("page", String(input.page));
    if (input.status) params.set("status", input.status);
    if (input.q?.trim()) params.set("q", input.q.trim());
    const suffix = params.size ? `?${params.toString()}` : "";
    return request<ApiPage<RecruitmentRequest>>(`/recruitment/staff/requests${suffix}`);
  },
  staffRentalRequests: (input: { page?: number; status?: RentalRequest["status"]; q?: string } = {}) => {
    const params = new URLSearchParams();
    if (input.page && input.page > 1) params.set("page", String(input.page));
    if (input.status) params.set("status", input.status);
    if (input.q?.trim()) params.set("q", input.q.trim());
    const suffix = params.size ? `?${params.toString()}` : "";
    return request<ApiPage<RentalRequest>>(`/rentals/staff/requests${suffix}`);
  },
  staffCustomers: (search = "", page = 1) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (page > 1) params.set("page", String(page));
    const suffix = params.size ? `?${params.toString()}` : "";
    return request<ApiPage<StaffCustomer>>(`/staff/customers${suffix}`);
  },
  staffAccounts: () => request<StaffAccount[]>("/staff/accounts"),
  permissionChoices: () => request<PermissionChoice[]>("/staff/accounts/permissions"),
  staffAccountAudit: () => request<StaffPermissionAuditEvent[]>("/staff/accounts/audit"),
  ownerDashboard: () => request<OwnerDashboardSummary>("/reporting/owner-dashboard"),
  staffDashboard: () => request<StaffDashboardSummary>("/reporting/staff-dashboard"),
  integrationManagement: () => request<IntegrationManagementSummary>("/integrations/management"),
  ownerPaymentSandboxCredentials: () => request<PaymentSandboxCredentialState>("/integrations/owner/payment-sandbox-credentials"),
  replaceOwnerPaymentSandboxCredentials: (input: { provider_label: string; credential_values: Record<string, string> }) =>
    request<PaymentSandboxCredentialState>("/integrations/owner/payment-sandbox-credentials", {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  clearOwnerPaymentSandboxCredentials: () =>
    request<PaymentSandboxCredentialState>("/integrations/owner/payment-sandbox-credentials", { method: "DELETE" }),
  maintenanceStatus: () => request<PublicMaintenanceStatus>("/systems/maintenance", {}, 5_000),
  systemOverview: () => request<SystemOverview>("/systems/owner/overview"),
  updateMaintenance: (input: { mode: MaintenanceMode; expected_return_at: string | null; revision: number }) =>
    request<SystemMaintenanceState>("/systems/owner/maintenance", { method: "PUT", body: JSON.stringify(input) }),
  recordIntegrationActivity: (input: { provider: IntegrationProviderKey; action: IntegrationActivityAction }, idempotencyKey: string) =>
    request<IntegrationActivity>("/integrations/activities", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    }),
  advertisements: () => request<PublicAdvertisement[]>("/cms/advertisements"),
  managedAdvertisements: () => request<ManagedAdvertisement[]>("/cms/staff/advertisements"),
  createAdvertisement: (input: AdvertisementInput) =>
    request<ManagedAdvertisement>("/cms/staff/advertisements", { method: "POST", body: JSON.stringify(input) }),
  updateAdvertisement: (id: string, input: Partial<AdvertisementInput>) =>
    request<ManagedAdvertisement>(`/cms/staff/advertisements/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  branding: () => request<WebsiteBranding>("/cms/branding"),
  publicWebsiteInformation: (section: WebsiteInformationSection) => request<PublicWebsiteInformation>(`/cms/information/${section}`),
  ownerWebsiteInformation: () => request<WebsiteInformation>("/cms/owner/information"),
  updateOwnerWebsiteInformation: (input: Partial<WebsiteInformation>) => request<WebsiteInformation>("/cms/owner/information", { method: "PATCH", body: JSON.stringify(input) }),
  dashboardBranding: () => request<DashboardBranding>("/cms/dashboard-branding"),
  ownerBranding: () => request<OwnerBranding>("/cms/owner/branding"),
  updateOwnerBranding: (input: Partial<Pick<OwnerBranding, "company_name" | "brand_mark" | "colors" | "website_colors">>) =>
    request<OwnerBranding>("/cms/owner/branding", { method: "PATCH", body: JSON.stringify(input) }),
  createStaffAccount: (input: { email: string; full_name: string; password: string; permissions: string[] }) =>
    request<StaffAccount>("/staff/accounts", { method: "POST", body: JSON.stringify(input) }),
  updateStaffPermissions: (id: number, permissions: string[]) =>
    request<StaffAccount>(`/staff/accounts/${id}/permissions`, { method: "PUT", body: JSON.stringify({ permissions }) }),
  updateStaffStatus: (id: number, is_active: boolean) =>
    request<StaffAccount>(`/staff/accounts/${id}/status`, { method: "PATCH", body: JSON.stringify({ is_active }) }),
  createStaffRecruitmentRequest: (customerId: number, input: { service_id: string; nationality_preference: string; customer_note: string }) =>
    request<RecruitmentRequest>(`/recruitment/staff/customers/${customerId}/requests`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(input),
    }),
  createStaffRentalRequest: (customerId: number, input: { service_id: string; requested_worker_id?: string; requested_period_unit?: RentalPeriodUnit; starts_at: string; ends_at: string; customer_note: string; payment_method_preference?: RentalRequest["payment_method_preference"] }, idempotencyKey = crypto.randomUUID()) =>
    request<RentalRequest>(`/rentals/staff/customers/${customerId}/requests`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    }),
  updateRecruitmentRequest: (id: string, input: { status_after?: RecruitmentRequest["status"]; message?: string; customer_visible: boolean }) =>
    request<RecruitmentRequest>(`/recruitment/staff/requests/${id}/updates`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(input),
    }),
  updateRentalRequest: (id: string, input: { status_after?: RentalRequest["status"]; message?: string; customer_visible: boolean }) =>
    request<RentalRequest>(`/rentals/staff/requests/${id}/updates`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(input),
    }),
  staffTicketConfig: () => request<StaffTicketConfig>("/support/staff/config"),
  staffTicketColleagues: () => request<StaffColleague[]>("/support/staff/colleagues"),
  staffTickets: (scope: "all" | "assigned" | "created", input: { status?: StaffTicketStatus; q?: string; page?: number } = {}) => {
    const params = new URLSearchParams({ scope, page_size: "50" });
    if (input.status) params.set("status", input.status);
    if (input.q?.trim()) params.set("q", input.q.trim());
    if (input.page && input.page > 1) params.set("page", String(input.page));
    return request<StaffTicketPage>(`/support/staff/tickets?${params.toString()}`);
  },
  staffTicket: (id: string) => request<StaffTicket>(`/support/staff/tickets/${encodeURIComponent(id)}`),
  createStaffTicket: (input: { assignee_id: number; category: StaffTicketCategory; subject: string; body: string }, attachment?: File | null, idempotencyKey = crypto.randomUUID()) => {
    const form = new FormData();
    form.set("assignee_id", String(input.assignee_id));
    form.set("category", input.category);
    form.set("subject", input.subject);
    form.set("body", input.body);
    if (attachment) form.set("attachment", attachment);
    return request<StaffTicket>("/support/staff/tickets", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: form,
    });
  },
  replyToStaffTicket: (id: string, body: string, attachment?: File | null, idempotencyKey = crypto.randomUUID()) => {
    const form = new FormData();
    form.set("body", body);
    if (attachment) form.set("attachment", attachment);
    return request<StaffTicket>(`/support/staff/tickets/${encodeURIComponent(id)}/messages`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: form,
    });
  },
  updateStaffTicket: (id: string, input: { expected_status: StaffTicketStatus; status?: StaffTicketStatus; assignee_id?: number }) =>
    request<StaffTicket>(`/support/staff/tickets/${encodeURIComponent(id)}/manage`, { method: "PATCH", body: JSON.stringify(input) }),
  downloadStaffTicketAttachment: async (id: string) => {
    const response = await fetch(`/backend-api/support/staff/attachments/${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new PlatformApiError(response.status, body, "تعذر تنزيل المرفق. تحقق من صلاحية الوصول.");
    }
    return response.blob();
  },
  removeStaffTicketAttachment: (id: string) =>
    request<void>(`/support/staff/attachments/${encodeURIComponent(id)}/remove`, { method: "DELETE" }),
};
