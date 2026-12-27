import type { DashboardColors } from "@/types/dashboard-branding";

export type DemoRole = "visitor" | "customer" | "customer_service" | "operations" | "finance" | "administrator" | "manager" | "owner";

export type DemoStaffPermission =
  | "requests.read"
  | "requests.review"
  | "customers.read"
  | "customers.update"
  | "workforce.read"
  | "workforce.update"
  | "returns.review"
  | "contracts.read"
  | "contracts.drafts.manage"
  | "finance.read"
  | "support.manage"
  | "reports.read"
  | "content.manage"
  | "employees.read"
  | "employees.manage";

export type DemoStaffAuditAction =
  | "created"
  | "updated"
  | "permission_granted"
  | "permission_revoked"
  | "deactivated"
  | "reactivated";

export type RequestStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "active"
  | "finished"
  | "cancelled";

export type ContractStatus = "draft" | "issued" | "approved" | "expired" | "none";
export type PaymentStatus = "not_started" | "pending" | "paid" | "failed";
export type PaymentSimulationStatus = "not_started" | "previewed";
export type PaymentMethod = "mada" | "visa" | "apple_pay";
export type ServiceDurationUnit = "hour" | "day" | "week" | "month" | "year";
export type FollowUpStatus = "requested" | "under_review";
export type DeliveryStatus = "not_scheduled" | "scheduled";
export type HandoverStatus = "not_handed_over" | "handed_over";
export type AssignmentStatus = "not_assigned" | "planned" | "active" | "ended";
export type PhysicalStatus = "not_assigned" | "with_customer" | "returned_verified";
export type ReadinessStatus = "ready" | "pending_review" | "blocked";

export interface Reservation {
  id: string;
  start: string;
  end: string;
  status: "confirmed" | "requested";
  label: string;
  risk?: boolean;
}

export interface DemoWorker {
  id: string;
  reference: string;
  name: string;
  nationality: string;
  languages: string[];
  experienceYears: number;
  skills: string[];
  serviceIds: string[];
  portraitIndex: number;
  previouslyAssigned: boolean;
  physicalStatus: PhysicalStatus;
  readiness: ReadinessStatus;
  activeAssignment?: { start: string; expectedReturn: string; overdue: boolean };
  reservations: Reservation[];
  bio: string;
  archived?: boolean;
}

export interface DemoCustomer {
  id: string;
  name: string;
  contact: string;
  email?: string;
  createdLabel: string;
  archived?: boolean;
}

export interface DemoStaffMember {
  id: string;
  name: string;
  department: string;
  role: string;
  status: "active" | "suspended";
  scope: string;
  permissions: DemoStaffPermission[];
}

export interface DemoStaffAuditEvent {
  id: string;
  staffId: string;
  staffName: string;
  action: DemoStaffAuditAction;
  detail: string;
  actor: DemoRole;
  createdAt: string;
}

export interface DemoSupportMessage {
  id: string;
  sender: "customer" | "staff";
  message: string;
  createdLabel: string;
}

export interface DemoSupportConversation {
  id: string;
  customerId: string;
  orderId?: string;
  subject: string;
  status: "open" | "closed";
  messages: DemoSupportMessage[];
  createdLabel: string;
}

export interface DemoMessageInput {
  conversationId?: string;
  orderId?: string;
  subject?: string;
  message: string;
  sender: "customer" | "staff";
}

export interface ServiceOffering {
  id: string;
  name: string;
  category: "recruitment" | "hourly" | "daily" | "weekly" | "monthly" | "long_term";
  duration: string;
  description: string;
  illustrativePrice: number;
  visible: boolean;
}

export interface DemoOrder {
  id: string;
  customerId?: string;
  customerName: string;
  customerContact: string;
  serviceId: string;
  requestedWorkerId?: string;
  countryPreference?: string;
  recruitmentUpdates?: RecruitmentProgressUpdate[];
  periodStart: string;
  periodEnd: string;
  durationAmount?: number;
  durationUnit?: ServiceDurationUnit;
  serviceStartTime?: string;
  serviceAddress?: string;
  handoverDate?: string;
  handoverTime?: string;
  returnAppointmentDate?: string;
  returnAppointmentTime?: string;
  cancellationFollowUp?: { status: FollowUpStatus; note: string };
  extensionFollowUp?: { requestedEnd: string; status: FollowUpStatus | "conflict" };
  status: RequestStatus;
  contractStatus: ContractStatus;
  paymentStatus: PaymentStatus;
  paymentSimulationStatus?: PaymentSimulationStatus;
  paymentMethod?: PaymentMethod;
  createdByCurrentCustomer?: boolean;
  deliveryStatus: DeliveryStatus;
  handoverStatus: HandoverStatus;
  assignmentStatus: AssignmentStatus;
  actualReturnStatus: PhysicalStatus;
  readinessStatus: ReadinessStatus;
  returnRequested: boolean;
  totalLabel: string;
  createdLabel: string;
  note: string;
  contractNote?: string;
}

export interface RecruitmentProgressUpdate {
  id: string;
  title: string;
  message: string;
  createdAt: string;
}

export interface ReturnTask {
  id: string;
  orderId: string;
  workerId: string;
  customerClaimed: boolean;
  status: "pending" | "verified" | "rejected";
  reason?: string;
}

export interface Promotion {
  id: string;
  title: string;
  copy: string;
  kind: "text" | "image" | "mixed";
  enabled: boolean;
  start: string;
  end: string;
  cta: string;
  href?: "/services" | "/workers" | "/book";
  imageUrl?: string;
  sortOrder?: number;
}

export interface DemoDocumentReview {
  id: string;
  workerId: string;
  label: string;
  reviewDate: string;
  status: "pending" | "reviewed";
}

export interface SiteSettings {
  displayName: string;
  brandMark?: string;
  heroTitle: string;
  heroCopy: string;
  footerCopy: string;
  primaryColor: string;
  dashboardColors?: DashboardColors;
}

export interface DemoState {
  schemaVersion?: number;
  demoDate?: string;
  role: DemoRole;
  signedIn: boolean;
  currentCustomerId?: string;
  customers: DemoCustomer[];
  staff: DemoStaffMember[];
  staffAuditEvents?: DemoStaffAuditEvent[];
  deletedWorkerIds?: string[];
  orders: DemoOrder[];
  workers: DemoWorker[];
  returnTasks: ReturnTask[];
  services: ServiceOffering[];
  promotions: Promotion[];
  settings: SiteSettings;
  supportConversations: DemoSupportConversation[];
  documentReviews?: DemoDocumentReview[];
}

export interface EligibilityResult {
  eligible: boolean;
  reason: string;
}
