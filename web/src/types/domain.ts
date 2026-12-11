export type ActorRoleId =
  | 'ACT-01' // Kinh doanh (BD / Sales)
  | 'ACT-02' // Điều phối Hub
  | 'ACT-03' // Anh Hữu — Đầu mối nghiệp vụ / Vận hành
  | 'ACT-04' // Tuyển dụng (Recruiter)
  | 'ACT-05' // Onsite
  | 'ACT-06' // Quản trị nguồn (VMS)
  | 'ACT-09' // GMD & Biên tập
  | 'ACT-10' // Tài chính
  | 'ACT-12' // Trưởng dự án
  | 'ACT-13'; // Kiểm tra ĐL (Read-only)

export type Locale = 'vi' | 'en';

export interface RoleProfile {
  roleId: ActorRoleId;
  userId: string;
  userName: string;
  roleNameVi: string;
  roleNameEn: string;
  department: string;
  hubScope: string[]; // ['ALL'] or ['HUB-DHP'] / ['HUB-QY']
  readOnly: boolean;
  description: string;
}

export interface OnBehalfOfMeta {
  recordedBy: string;
  onBehalfOf: string;
  intakeChannel: 'email' | 'zalo' | 'phone' | 'paper_timesheet' | 'onsite_direct' | 'web_portal';
  evidenceId?: string;
}

// ---------------------------------------------------------------------------
// 1. CRM & Public Website
// ---------------------------------------------------------------------------
export interface Hub {
  hubId: string;
  code: string;
  name: string;
  region: string;
  coordinatorUserId: string;
}

export interface Customer {
  customerId: string;
  code: string;
  name: string;
  industry: string;
  hubId: string;
  taxCode: string;
  status: 'ACTIVE' | 'PAUSED' | 'INACTIVE';
  accountOwnerId: string;
}

export interface CustomerContact {
  contactId: string;
  customerId: string;
  fullName: string;
  title: string;
  email: string;
  phone: string;
  canConfirmD1: boolean;
  canConfirmDx: boolean;
  active: boolean;
}

export interface Site {
  siteId: string;
  customerId: string;
  hubId: string;
  code: string;
  name: string;
  address: string;
}

export interface Campaign {
  campaignId: string;
  customerId: string;
  name: string;
  targetHeadcount: number;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'PAUSED' | 'CLOSED';
}

export type RequisitionStatus = 'OPEN' | 'PAUSED' | 'CLOSED';

export interface Requisition {
  requisitionId: string;
  code: string;
  customerId: string;
  siteId: string;
  hubId: string;
  campaignId: string;
  jobCatalogId: string;
  title: string;
  headcount: number;
  filledCount: number;
  status: RequisitionStatus;
  activeJdVersionId: string;
  createdBy: string;
  createdAt: string;
}

export type JdLifecycleStatus =
  | 'DRAFT'
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'SUPERSEDED'
  | 'EXPIRED';

export interface JdVersion {
  jdVersionId: string;
  requisitionId: string;
  versionNumber: number;
  titleVi: string;
  titleEn: string;
  salaryRange: string;
  shiftPattern: string;
  requirements: string[];
  benefits: string[];
  internalNotes: string; // Excluded from public web
  lifecycleStatus: JdLifecycleStatus;
  createdBy: string;
  confirmedBy?: string;
  confirmedAt?: string;
  changeSummary: string;
}

export type WebPublicationStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'EXPIRED';

export interface WebPublication {
  publicationId: string;
  requisitionId: string;
  jdVersionId: string;
  slug: string;
  hubName: string;
  locationVi: string;
  locationEn: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  requirementsVi: string[];
  requirementsEn: string[];
  benefitsVi: string[];
  benefitsEn: string[];
  salaryDisplayVi: string;
  salaryDisplayEn: string;
  shiftVi: string;
  shiftEn: string;
  allowedFields: string[];
  publicationStatus: WebPublicationStatus;
  publishedBy?: string;
  approvedBy?: string;
  publishedAt?: string;
  expiresAt: string;
}

// ---------------------------------------------------------------------------
// 2. ATS & Onsite
// ---------------------------------------------------------------------------
export interface Person {
  personId: string;
  code: string; // UV-01..UV-05
  fullName: string;
  phoneMasked: string;
  phoneHash: string;
  cccdMasked: string;
  cccdHash: string;
  dobYear: number;
  hubId: string;
  sourceChannel: 'WEB_DIRECT' | 'INTERNAL_RECRUITER' | 'PARTNER_VMS';
  verified: boolean;
  mergedIntoPersonId?: string;
}

export interface ApplicationSubmission {
  submissionId: string;
  receiptId: string;
  idempotencyKey: string;
  publicationId: string;
  requisitionId: string;
  fullName: string;
  phoneMasked: string;
  consentGranted: boolean;
  consentVersion: string;
  submittedAt: string;
  status: 'RECEIVED' | 'DUPLICATE_FLAGGED' | 'LINKED';
  linkedApplicationId?: string;
}

export type ApplicationStatus =
  | 'PENDING_VERIFICATION'
  | 'RECEIVED'
  | 'SCREENING'
  | 'INTERVIEWING'
  | 'NO_SHOW'
  | 'OFFERED'
  | 'OFFER_ACCEPTED'
  | 'D1_CONFIRMED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'OFFER_EXPIRED'
  | 'MERGED';

export interface ApplicationStatusHistoryItem {
  historyId: string;
  fromStatus: ApplicationStatus | 'NEW';
  toStatus: ApplicationStatus;
  jdVersionId: string;
  changedBy: string;
  changedAt: string;
  note?: string;
}

export interface Application {
  applicationId: string;
  personId: string;
  requisitionId: string;
  jdVersionId: string;
  customerId: string;
  hubId: string;
  siteId: string;
  applicationStatus: ApplicationStatus;
  sourceChannel: 'WEB_DIRECT' | 'INTERNAL_RECRUITER' | 'PARTNER_VMS';
  partnerId?: string;
  jobFitScore?: number;
  interviewDate?: string;
  offerSalary?: number;
  createdAt: string;
  history: ApplicationStatusHistoryItem[];
}

export interface DuplicateCandidate {
  candidateId: string;
  primaryPersonId: string;
  suspectedPersonId: string;
  matchReason: string;
  confidence: number;
  status: 'OPEN' | 'MERGED' | 'DISMISSED';
  resolvedBy?: string;
}

export type D1ProposalStatus =
  | 'DRAFT'
  | 'CUSTOMER_CONFIRMED'
  | 'PENDING_CHECK'
  | 'APPROVED'
  | 'REJECTED';

export interface D1Proposal {
  proposalId: string;
  applicationId: string;
  personId: string;
  customerId: string;
  siteId: string;
  hubId: string;
  requisitionId: string;
  proposedD1Date: string; // YYYY-MM-DD
  proposalStatus: D1ProposalStatus;
  batchCode?: string;
  onBehalfOfMeta: OnBehalfOfMeta;
  checkedBy?: string;
  checkedAt?: string;
  rejectReason?: string;
}

// ---------------------------------------------------------------------------
// 3. VMS Partner Management
// ---------------------------------------------------------------------------
export interface Partner {
  partnerId: string;
  code: string; // DT-A, DT-B
  name: string;
  tier: 'STRATEGIC' | 'STANDARD';
  hubIds: string[];
  monthlyCapacity: number;
  qualityRating: number;
  status: 'ACTIVE' | 'SUSPENDED';
  d1FeeAmount: number;
  termVersion: string;
}

export interface Allocation {
  allocationId: string;
  requisitionId: string;
  partnerId: string;
  hubId: string;
  targetQuota: number;
  referredCount: number;
  status: 'OPEN' | 'CLOSED';
}

export interface Referral {
  referralId: string;
  allocationId: string;
  partnerId: string;
  personId: string;
  requisitionId: string;
  referredAt: string;
  evidenceId: string;
  attributionStatus: 'PENDING' | 'WON' | 'LOST' | 'DISPUTED';
}

export type DisputeStatus = 'OPENED' | 'PENDING_EVIDENCE' | 'DECIDED' | 'REOPENED';

export interface SourceDispute {
  disputeId: string;
  personId: string;
  requisitionId: string;
  hubId: string;
  claimPartnerIds: string[];
  referralIds: string[];
  disputeStatus: DisputeStatus;
  openedAt: string;
  slaDueDate: string; // 5-7 days (A04-4)
  assessedBy?: string; // ACT-03 Anh Hữu
  winnerPartnerId?: string;
  decisionReason?: string;
  decidedAt?: string;
  ruleVersion: string;
}

// ---------------------------------------------------------------------------
// 4. Worker Passport, Job Value Rubric, Job Fit & Quality
// ---------------------------------------------------------------------------
export type EvidenceAllowedUse =
  | 'UNCLASSIFIED'
  | 'JOB_FIT_ELIGIBLE'
  | 'SUPPORT_ONLY'
  | 'RESTRICTED';

export interface Evidence {
  evidenceId: string;
  personId?: string;
  title: string;
  category: 'SKILL_CERT' | 'D1_TIMESHEET' | 'DX_CONFIRMATION' | 'SUPPORT_COMPLAINT' | 'DISPUTE_PROOF' | 'INVOICE_DOC';
  allowedUse: EvidenceAllowedUse;
  workspaceUrl: string;
  validFrom: string;
  validTo?: string;
  verifiedBy?: string;
  status: 'SELF_DECLARED' | 'PENDING' | 'VERIFIED' | 'EXPIRED';
}

export interface PassportSkill {
  passportSkillId: string;
  skillCode: string;
  skillName: string;
  level: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';
  evidenceId?: string;
  status: 'SELF_DECLARED' | 'PENDING' | 'VERIFIED' | 'EXPIRED';
  validTo?: string;
}

export interface WorkerPassport {
  passportId: string;
  personId: string;
  version: number;
  yearsExperience: number;
  preferredShift: string;
  skills: PassportSkill[];
  updatedAt: string;
}

export interface JobRubric {
  rubricId: string;
  jobCatalogCode: string;
  jobTitle: string;
  ruleVersion: string;
  skillWeight: number;
  effortWeight: number;
  responsibilityWeight: number;
  conditionWeight: number;
  skillScore: number;
  effortScore: number;
  responsibilityScore: number;
  conditionScore: number;
  totalScore: number; // Max 100
  status: 'DRAFT' | 'SANDBOX_TESTED' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUPERSEDED';
  approvedBy?: string;
}

export interface JobFitResultItem {
  fitItemId: string;
  group: 'MANDATORY' | 'PREFERRED' | 'MISSING_EVIDENCE';
  criterion: string;
  passed: boolean;
  weight: number;
  explanation: string;
}

export interface JobFitResult {
  fitId: string;
  applicationId: string;
  personId: string;
  jdVersionId: string;
  ruleSetVersion: string;
  totalScore: number;
  recommendation: 'FIT' | 'CONDITIONAL' | 'NOT_FIT';
  whitelistedEvidenceIds: string[];
  excludedEvidenceCount: number; // SUPPORT_ONLY / RESTRICTED / EXPIRED excluded by HC-04
  items: JobFitResultItem[];
  reviewedBy?: string;
  reviewOverrideNote?: string;
  assessedAt: string;
}

export interface QualityResult {
  qualityResultId: string;
  applicationId: string;
  personId: string;
  ruleSetVersion: string;
  documentCompleteness: number;
  slaCompliance: number;
  overallGrade: 'A' | 'B' | 'C';
  assessedAt: string;
}

// ---------------------------------------------------------------------------
// 5. Employment, Dx Checkpoints, K03A/K03B & Support
// ---------------------------------------------------------------------------
export type MilestoneCode = 'D7' | 'D30' | 'D60' | 'D90';

export type MetricStatus =
  | 'NOT_MATURE'
  | 'PENDING_VERIFICATION'
  | 'DISCREPANCY'
  | 'ACHIEVED'
  | 'NOT_ACHIEVED'
  | 'NOT_APPLICABLE';

export interface Placement {
  placementId: string;
  applicationId: string;
  personId: string;
  customerId: string;
  siteId: string;
  hubId: string;
  requisitionId: string;
  cohortId: string;
  originD1Date: string; // YYYY-MM-DD
  status: 'ACTIVE' | 'LEFT_BEFORE_WARRANTY' | 'LEFT_AFTER_WARRANTY' | 'TRANSFERRED_INTERNAL';
  leftDate?: string;
  externalEmployerConfirmed?: boolean;
  externalStartDate?: string;
}

export interface CheckpointObservation {
  observationId: string;
  observerType: 'CUSTOMER' | 'WORKER';
  workingAtOriginalCustomer: boolean;
  workingAnywhere: boolean;
  hasVerifiedEvidence: boolean;
  note: string;
  onBehalfOfMeta: OnBehalfOfMeta;
  observedAt: string;
}

export interface Checkpoint {
  checkpointId: string;
  placementId: string;
  personId: string;
  customerId: string;
  hubId: string;
  cohortId: string;
  milestone: MilestoneCode;
  dueDate: string; // D1 + (x - 1)
  checkpointStatus: 'SCHEDULED' | 'DUE' | 'OBSERVED' | 'CONCLUDED' | 'OVERDUE' | 'NOT_MATURE';
  customerObservation?: CheckpointObservation;
  workerObservation?: CheckpointObservation;
  k03aStatus: MetricStatus;
  k03bStatus: MetricStatus;
  reconciliationMode: 'PENDING' | 'AUTO_CONFIRMED' | 'EXCEPTION_QUEUE' | 'PM_APPROVED';
  conclusionNote?: string;
  concludedBy?: string;
}

export type SupportCaseStatus =
  | 'NEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PENDING_FEEDBACK'
  | 'CLOSED'
  | 'REOPENED';

export interface SupportCase {
  caseId: string;
  code: string;
  personId: string;
  placementId?: string;
  hubId: string;
  category: 'ACCOMMODATION' | 'SALARY_QUERY' | 'WORKPLACE_CONFLICT' | 'WELFARE_SUPPORT';
  summary: string;
  caseStatus: SupportCaseStatus;
  evidenceId?: string; // Always SUPPORT_ONLY
  assignedTo: string;
  createdAt: string;
  servicePurchaseAmount?: number;
  servicePurchaseStatus?: 'NONE' | 'PENDING_ACT03' | 'PENDING_ACT12' | 'APPROVED';
  serviceApprovalVoucher?: string;
}

// ---------------------------------------------------------------------------
// 6. Commercial, Costs & Period Snapshots
// ---------------------------------------------------------------------------
export interface ContractAppendix {
  appendixId: string;
  customerId: string;
  code: string;
  serviceLine: string;
  startFee: number;
  bonusD30Fee: number;
  warrantyDays: number;
  effectiveFrom: string;
  effectiveTo: string;
  status: 'ACTIVE' | 'DRAFT' | 'EXPIRED';
  approvedBy: string;
}

export type ChargeDirection = 'RECEIVABLE_CUSTOMER' | 'PAYABLE_PARTNER';
export type ChargeStatus =
  | 'DRAFT'
  | 'ON_HOLD'
  | 'DOCUMENT_REVIEW'
  | 'APPROVED'
  | 'INVOICED'
  | 'PAYMENT_ORDERED'
  | 'SETTLED'
  | 'CANCELLED';

export interface Charge {
  chargeId: string;
  direction: ChargeDirection;
  counterpartyId: string; // customerId or partnerId
  counterpartyName: string;
  hubId: string;
  personId: string;
  placementId?: string;
  // A02-5: 4 columns forming anti-duplicate entitlement_key
  objectType: 'PLACEMENT' | 'REFERRAL';
  objectRefId: string;
  feeType: 'START_FEE' | 'BONUS_D30_K03A' | 'PARTNER_SOURCE_FEE';
  milestone: 'D1' | 'D30' | 'D60' | 'D90';
  entitlementKey: string;
  amount: number;
  chargeStatus: ChargeStatus;
  holdReason?: string;
  createdBy: string;
  createdAt: string;
}

export interface CostRecord {
  costId: string;
  hubId: string;
  customerId?: string;
  category: 'ONSITE_OPS' | 'WORKER_SUPPORT' | 'MARKETING' | 'PARTNER_BONUS';
  description: string;
  amount: number;
  caseId?: string;
  approvedBy: string;
  voucherCode: string;
  recordedAt: string;
}

export type SnapshotType = 'QUARTERLY_KPI' | 'CUSTOMER_BILLING';

export interface SnapshotLine {
  lineId: string;
  dimension: string; // e.g., KH-01 / Hub Đông HP
  metricCode: string;
  valueLabel: string;
  numericValue: number;
  sourceObjectType: string;
  sourceIds: string[];
}

export interface PeriodSnapshot {
  snapshotId: string;
  periodCode: string; // Q1/2027
  asOfDate: string; // 2027-03-31
  snapshotType: SnapshotType;
  snapshotStatus: 'DRAFT' | 'LOCKED';
  parentSnapshotId?: string;
  adjustmentReason?: string;
  lockedBy?: string;
  lockedAt?: string;
  hashDigest: string;
  lines: SnapshotLine[];
}

// ---------------------------------------------------------------------------
// 7. Governance, Security, Audit, PII & Integrations
// ---------------------------------------------------------------------------
export interface AuditLogEntry {
  auditId: string;
  seq: number;
  timestamp: string;
  actorUserId: string;
  actorRole: ActorRoleId;
  action: string;
  objectType: string;
  objectId: string;
  summary: string;
  prevHash: string;
  recordHash: string;
}

export interface DataRequest {
  requestId: string;
  personId: string;
  requestType: 'ACCESS' | 'RECTIFY' | 'ERASE' | 'WITHDRAW_CONSENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'OVERDUE';
  dueAt: string;
  onBehalfOfMeta: OnBehalfOfMeta;
}

export interface DataExportRequest {
  exportId: string;
  requestedBy: string;
  requestedRole: ActorRoleId;
  dataset: string;
  containsPii: boolean;
  purpose: string;
  status: 'PENDING_ACT12' | 'APPROVED' | 'REJECTED';
  approvedBy?: string;
  requestedAt: string;
}

export interface WorkspaceDocument {
  workspaceDocumentId: string;
  title: string;
  objectType: string;
  objectId: string;
  drivePath: string;
  syncStatus: 'SYNCED' | 'PERMISSION_LOST' | 'PENDING_SYNC';
  lastSyncedAt: string;
}

export interface ExceptionQueueItem {
  exceptionId: string;
  source: 'BATCH_IMPORT' | 'WORKSPACE_SYNC' | 'K03_RECONCILIATION' | 'VMS_DISPUTE';
  objectId: string;
  hubId: string;
  severity: 'HIGH' | 'MEDIUM';
  message: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
}
