export type Role = 'owner' | 'family' | 'helper';

export type Language = 'en' | 'hi';

export type ScreenId =
  | 'home'
  | 'planner'
  | 'review'
  | 'missing_cover'
  | 'compare'
  | 'family'
  | 'mailboxes';

export type PolicyStatus =
  | 'due_soon'
  | 'active'
  | 'looks_lapsed'
  | 'to_confirm'
  | 'no_renewal_needed'
  | 'cancelled';

export type PolicyType = 'motor' | 'health' | 'life' | 'accident' | 'home';

export type EmailCategory =
  | 'policy_issued'
  | 'premium_due'
  | 'payment_received'
  | 'payment_failed'
  | 'statement'
  | 'quote'
  | 'cancellation'
  | 'marketing';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type RuleLevel = 'legal' | 'important' | 'consider';

export type RuleResult = 'present' | 'missing' | 'unclear' | 'not_applicable';

export interface Member {
  id: string;
  name: string;
  relationship: string;
  dob: string;
  role: Role;
  email: string;
  earningAdult: boolean;
  homeOwner: boolean;
  notes?: string;
}

export interface Vehicle {
  id: string;
  name: string;
  registration: string;
  type: 'car' | 'two_wheeler';
  ownerType: 'individual' | 'company';
  ownerLabel: string;
  purchaseYear: number;
  usedOnPublicRoads: boolean;
  sold: boolean;
  financed: boolean;
}

export interface Mailbox {
  id: string;
  address: string;
  label: string;
  status: 'connected' | 'disconnected' | 'scanning';
  lastScan: string;
  stoppedSince?: string;
  periodStart: string;
  periodEnd: string;
  emailsScanned: number;
  insuranceEmailsFound: number;
  categoryCounts: Partial<Record<EmailCategory, number>>;
  scopes: string[];
}

export interface EvidenceItem {
  id: string;
  field: string;
  value: string;
  sourceEmailId: string;
  sourceMailbox: string;
  sourceSubject: string;
  sourceDate: string;
  documentPage?: string;
  confidence: ConfidenceLevel;
  confirmedBy?: string;
  isEstimate?: boolean;
  estimateReason?: string;
}

export interface PolicyDocument {
  id: string;
  name: string;
  type: 'schedule' | 'receipt' | 'endorsement' | 'id_card';
  pages: number;
  uploadedAt: string;
  locked: boolean;
  passwordHint?: string;
  unlockedInSession?: boolean;
  passwordSaved?: boolean;
  checksum: string;
}

export interface CoverSection {
  id: string;
  name: string;
  kind: 'third_party' | 'own_damage' | 'owner_driver_pa' | 'passenger_liability';
  status: PolicyStatus;
  startDate: string;
  endDate: string;
  coverAmount: number;
  optional: boolean;
  note?: string;
}

export interface PolicyTerm {
  id: string;
  startDate: string;
  endDate: string;
  premium: number;
  coverAmount: number;
  isEstimate: boolean;
  estimateReason?: string;
  status: 'current' | 'renewed_history' | 'lapsed' | 'cancelled';
  confirmedAt?: string;
}

export interface PolicyFeature {
  name: string;
  value: string;
  status: 'present' | 'missing' | 'unclear';
  limit?: string;
  waitingPeriod?: string;
  sourcePage?: string;
}

export interface EmailRecord {
  id: string;
  mailboxId: string;
  mailboxAddress: string;
  from: string;
  subject: string;
  date: string;
  category: EmailCategory;
  snippet: string;
  attachmentName?: string;
  lockedPdf?: boolean;
  passwordHint?: string;
  injectionFlag?: string;
  gmailMessageId?: string;
  gmailThreadId?: string;
  gmailUrl?: string;
}

export interface ReminderConfig {
  daysBefore: number[];
  channels: ('phone' | 'email')[];
  stoppedAfterPayment: boolean;
  healthSwitchReminder60d: boolean;
}

export interface Policy {
  id: string;
  insurer: string;
  plan: string;
  policyNumber: string;
  type: PolicyType;
  subType?: 'third_party' | 'own_damage' | 'comprehensive' | 'floater' | 'senior' | 'term' | 'pa';
  holderName: string;
  holderId: string;
  forwardedBy?: string;
  status: PolicyStatus;
  premium: number;
  coverAmount: number;
  startDate: string;
  endDate: string;
  dueDate: string;
  isEstimate: boolean;
  estimateReason?: string;
  gracePeriodDays?: number;
  ncbPercent?: number;
  ncbDeadlineDate?: string;
  waitingPeriodCompletedYears?: number;
  nominee?: string;
  emergencyPhone: string;
  coveredMemberIds: string[];
  coveredVehicleId?: string;
  sharedWithMemberIds: string[];
  assignedToHelper: boolean;
  sourceMailboxAddresses: string[];
  mergedCount: number;
  coverSections?: CoverSection[];
  features: PolicyFeature[];
  evidence: EvidenceItem[];
  documents: PolicyDocument[];
  emails: EmailRecord[];
  history: PolicyTerm[];
  reminders: ReminderConfig;
  calendarEventId?: string;
  calendarEventLink?: string;
}

export interface ReviewItem {
  id: string;
  kind: 'marketing_warning' | 'payment_link' | 'forwarded_parent' | 'estimated_date' | 'duplicate_merge' | 'prompt_injection' | 'new_extraction';
  title: string;
  proposedPolicyId?: string;
  proposedAction: string;
  insurer: string;
  policyNumber?: string;
  holderDetected: string;
  amount?: number;
  dueDate?: string;
  isEstimate?: boolean;
  estimateReason?: string;
  confidence: ConfidenceLevel;
  sourceEmail: EmailRecord;
  whyFlagged: string;
  honestRuleNote: string;
  status: 'pending' | 'confirmed' | 'rejected' | 'ignored_logged';
}

export interface CoverageTargets {
  healthCoverTarget: number;
  lifeCoverTarget: number;
}

export interface RuleResolution {
  ruleId: string;
  kind: 'dismissed' | 'vehicle_sold' | 'covered_elsewhere';
  note: string;
  date: string;
  policyVersionHash: string;
}

export interface RuleEvaluation {
  id: string;
  area: 'Motor' | 'Health' | 'Life' | 'Income' | 'Home';
  title: string;
  level: RuleLevel;
  appliesWhen: string;
  result: RuleResult;
  reason: string;
  whatCouldGoWrong: string;
  whatToAskInsurer: string;
  deadlineNote?: string;
  documentSource: string;
  ruleSource: string;
  effectiveDate: string;
  version: string;
  relatedPolicyId?: string;
  canDismiss: boolean;
  resolution?: RuleResolution;
}

export interface Quote {
  id: string;
  policyId: string;
  insurer: string;
  plan: string;
  sourceKind: 'personal' | 'published_sample';
  addedVia: 'typed' | 'forwarded_email' | 'pdf_upload' | 'reference_table';
  sourceDate: string;
  sourceLabel: string;
  validUntil?: string;
  premium: number;
  coverAmount: number;
  roomRentLimit: string;
  copay: string;
  waitingPeriod: string;
  addOns: string[];
  ageBasis: string;
  cityBasis: string;
  notes?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  who: string;
  role: Role;
  action: string;
  target: string;
  oldValue?: string;
  newValue?: string;
  category: 'view' | 'edit' | 'confirm' | 'share' | 'security' | 'mailbox' | 'export';
}

export interface AppState {
  role: Role;
  language: Language;
  largeText: boolean;
  lockScreenPrivacy: boolean;
  includeEstimatesInTotal: boolean;
  simulateEmptyState: boolean;
  members: Member[];
  vehicles: Vehicle[];
  mailboxes: Mailbox[];
  policies: Policy[];
  reviewItems: ReviewItem[];
  quotes: Quote[];
  targets: CoverageTargets;
  ruleResolutions: Record<string, RuleResolution>;
  auditLog: AuditEntry[];
}
