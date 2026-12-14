export type ActorRoleId =
  | 'ACT-01' // Kinh doanh (BD / Sales)
  | 'ACT-02' // Điều phối Hub
  | 'ACT-03' // Anh Hữu — Đầu mối nghiệp vụ / Vận hành
  | 'ACT-04' // Tuyển dụng (Recruiter)
  | 'ACT-05' // Onsite
  | 'ACT-06' // Quản trị nguồn (VMS)
  | 'ACT-09' // GMD & Biên tập
  | 'ACT-10' // Tài chính
  | 'ACT-11' // Pháp chế
  | 'ACT-12' // Trưởng dự án
  | 'ACT-13' // Kiểm tra ĐL (Read-only)
  | 'ACT-14' // Quản trị IT
  | 'ACT-15' // Scheduler (Hệ thống)
  | 'ACT-16' // Hệ thống ngoài (Service)
  | 'ACT-17'; // SPD — Dữ liệu & Chỉ tiêu

export type Locale = 'vi' | 'en';

export interface RoleProfile {
  profileId: string; // Unique key for UAT switcher (e.g. 'ACT-02-DHP', 'ACT-02-QY', 'ACT-02-THP', 'ACT-01')
  roleId: ActorRoleId;
  userId: string;
  email: string;
  userName: string;
  roleNameVi: string;
  roleNameEn: string;
  department: string;
  hubScope: string[]; // ['ALL'] or ['HUB-DHP'] / ['HUB-QY'] / ['HUB-THP']
  readOnly: boolean;
  mfaEnabled?: boolean;
  description: string;
}

export interface ActorContext {
  userId: string;
  roleId: ActorRoleId | 'ANON' | 'REVOKED' | 'UNMAPPED';
  hubScope: string[];
  fullName: string;
  email: string;
  readOnly: boolean;
  mfaEnabled: boolean;
  act03Absent: boolean;
  i18LegalApproved: boolean;
}

export interface OnBehalfOfMeta {
  recordedBy: string;
  onBehalfOf: string;
  intakeChannel: 'email' | 'zalo' | 'phone' | 'paper_timesheet' | 'onsite_direct' | 'web_portal';
  evidenceId?: string;
}

// ---------------------------------------------------------------------------
// 1. CRM, Catalogs & Public Website
// ---------------------------------------------------------------------------
export interface Hub {
  hubId: string;
  code: string;
  name: string;
  region: string;
  status?: string;
  coordinatorUserId: string;
}

export interface Customer {
  customerId: string;
  code: string;
  name: string;
  industry: string;
  hubId: string;
  taxCode: string;
  status: 'ACTIVE' | 'PAUSED' | 'CLOSED' | 'INACTIVE';
  accountOwnerId: string;
  pilotStatus?: string;
  dataSharingScope?: string;
  primaryContact?: string;
  verificationSource?: string;
}

export interface CustomerContact {
  contactId: string;
  customerId: string;
  siteId?: string;
  fullName: string;
  title: string;
  email: string;
  phone: string;
  isPrimary?: boolean;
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
  status?: string;
}

export interface Campaign {
  campaignId: string;
  customerId: string;
  hubId?: string;
  code?: string;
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
  hiringType?: string;
  neededBy?: string;
  closedAt?: string;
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
  sourceDocId?: string;
  supersededBy?: string;
  approvalId?: string;
  effectiveAt?: string;
  effectiveTo?: string;
}

export interface JobCatalogItem {
  jobId: string;
  jobCode: string;
  jobName: string;
  occupationGroup: string;
  serviceLine: string;
  status: 'ACTIVE' | 'DEPRECATED';
  approvalId?: string;
}

export interface SkillsCatalogItem {
  skillId: string;
  skillCode: string;
  skillName: string;
  skillCategory: string;
  status: 'ACTIVE' | 'DEPRECATED';
  approvalId?: string;
}

export interface KpiTarget {
  targetId: string;
  hubId: string;
  customerId?: string;
  kpiCode: string;
  targetValue: number;
  periodCode: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'SUPERSEDED';
  approvalId?: string;
  createdBy?: string;
  approvedBy?: string;
  effectiveAt: string;
}

export type WebPublicationStatus =
  | 'DRAFT'
  | 'IN_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'EXPIRED'
  | 'PUBLISH_FAILED';

export interface WebPublication {
  publicationId: string;
  requisitionId: string;
  jdVersionId: string;
  hubId?: string;
  contentId?: string;
  contentGroupId?: string;
  slug: string;
  locale?: Locale;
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
  validFrom?: string;
  expiresAt: string;
  revokedAt?: string;
}

export interface PublicationDraft {
  draftId: string;
  jdVersionId: string;
  createdBy: string;
  draftStatus: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  allowedFields: string[];
  payload: Record<string, unknown>;
  submittedAt?: string;
  createdAt: string;
}

export interface WebContent {
  contentId: string;
  draftId?: string;
  contentGroupId: string;
  locale: Locale;
  title: string;
  body: string;
  status: WebPublicationStatus;
  contentVersion: number;
  createdAt: string;
}

export interface WebAsset {
  assetId: string;
  contentId: string;
  assetUrl: string;
  assetType: 'IMAGE' | 'BANNER' | 'VIDEO' | 'DOC';
  usageRights: string;
  rightsExpireAt?: string;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
}

export interface PublicationEvent {
  publicationEventId: string;
  publicationId: string;
  actorId: string;
  eventType: string;
  reason: string;
  occurredAt: string;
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
  dateOfBirth?: string | null;
  gender?: 'Nam' | 'Nữ' | 'Khác';
  hubId: string;
  sourceChannel: 'WEB_DIRECT' | 'INTERNAL_RECRUITER' | 'PARTNER_VMS';
  verified: boolean;
  verificationStatus?: string;
  mergedIntoPersonId?: string;
  isAnonymized?: boolean;
}

export interface RevealedPersonPii {
  personId: string;
  phone: string;
  nationalId: string;
  address?: string | null;
}

export interface ConsentRecord {
  consentId: string;
  personId?: string;
  consentType: string;
  noticeVersion: string;
  purpose: string;
  consentStatus: 'GRANTED' | 'WITHDRAWN';
  grantedAt: string;
  withdrawnAt?: string;
}

export interface ApplicationSubmission {
  submissionId: string;
  personId?: string;
  receiptId: string;
  idempotencyKey: string;
  publicationId: string;
  requisitionId: string;
  jdVersionId?: string;
  sourceChannel?: 'WEB_DIRECT' | 'INTERNAL_RECRUITER' | 'PARTNER_VMS';
  partnerId?: string;
  fullName: string;
  phoneMasked: string;
  consentGranted: boolean;
  consentVersion: string;
  consentId?: string;
  correlationId?: string;
  locale?: Locale;
  submittedPayload?: Record<string, unknown>;
  submittedAt: string;
  status: 'RECEIVED' | 'DUPLICATE_FLAGGED' | 'LINKED' | 'REJECTED';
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

export interface InterviewAppointment {
  appointmentId: string;
  applicationId: string;
  jdVersionId: string;
  rescheduledFromId?: string;
  appointmentNo: number;
  scheduledAt: string;
  location: string;
  appointmentStatus: 'SCHEDULED' | 'RESCHEDULED' | 'COMPLETED' | 'CANCELLED';
  attendanceStatus: 'PENDING' | 'ATTENDED' | 'NO_SHOW';
  attendedAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface DuplicateCandidate {
  candidateId: string;
  submissionId?: string;
  primaryPersonId: string;
  suspectedPersonId: string;
  matchReason: string;
  confidence: number;
  status: 'OPEN' | 'MERGED' | 'DISMISSED';
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface PersonMergeHistory {
  mergeId: string;
  targetPersonId: string;
  oldPersonId: string;
  approvalId?: string;
  mergeReason: string;
  isReverted: boolean;
  revertedByApprovalId?: string;
  mergedAt: string;
  revertedAt?: string;
}

export type D1ProposalStatus =
  | 'DRAFT'
  | 'CUSTOMER_CONFIRMED'
  | 'PENDING_CHECK'
  | 'APPROVED'
  | 'CONFIRMED'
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
  mode?: 'SINGLE' | 'BATCH';
  batchCode?: string;
  shift?: string;
  customerContactId?: string;
  approvalId?: string;
  idempotencyKey?: string;
  onBehalfOfMeta: OnBehalfOfMeta;
  recordedAt?: string;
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
  status: 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'INACTIVE';
  d1FeeAmount: number;
  termVersion: string;
}

export interface PartnerTerm {
  partnerTermId: string;
  partnerId: string;
  approvalId?: string;
  versionNo: number;
  feeRate: number;
  paymentTerms: string;
  effectiveFrom: string;
  effectiveTo?: string;
  status: 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'CANCELLED' | 'EXPIRED';
}

export interface PartnerCapability {
  capabilityId: string;
  partnerId: string;
  evidenceId?: string;
  industry: string;
  occupationGroup: string;
  capacity: number;
  qualityScore: number;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Allocation {
  allocationId: string;
  requisitionId: string;
  partnerId: string;
  hubId: string;
  partnerTermId?: string;
  allocatedBy?: string;
  targetQuota: number;
  referredCount: number;
  status: 'OPEN' | 'ACTIVE' | 'PAUSED' | 'CLOSED';
  dueAt?: string;
}

export interface Referral {
  referralId: string;
  allocationId: string;
  partnerId: string;
  personId: string;
  requisitionId: string;
  jdVersionId?: string;
  hubId?: string;
  submissionId?: string;
  applicationId?: string;
  referredAt: string;
  evidenceId: string;
  intakePoint?: string;
  attributionStatus: 'PENDING' | 'ACTIVE' | 'WON' | 'LOST' | 'DISPUTED';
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
  openedBy?: string;
  disputeReason?: string;
  slaDueDate: string; // 5-7 days (A04-4)
  assessedBy?: string; // ACT-03 Anh Hữu
  winnerPartnerId?: string;
  decisionReason?: string;
  decidedAt?: string;
  ruleVersion: string;
}

export interface AttributionDecision {
  decisionId: string;
  disputeId: string;
  winningAttributionId?: string;
  winnerPartnerId?: string;
  ruleVersionId?: string;
  approvalId?: string;
  decidedBy: string;
  decisionVersion: number;
  decision: 'ASSIGNED_PARTNER' | 'NO_PARTNER' | 'SPLIT_PROHIBITED';
  reason: string;
  evidenceId?: string;
  decidedAt: string;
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
  objectRefId?: string;
  title: string;
  category:
    | 'SKILL_CERT'
    | 'D1_TIMESHEET'
    | 'DX_CONFIRMATION'
    | 'SUPPORT_COMPLAINT'
    | 'DISPUTE_PROOF'
    | 'INVOICE_DOC'
    | 'D1_PROOF'
    | 'ID_CARD'
    | 'CV'
    | 'EMPLOYMENT_CONTRACT'
    | 'OTHER';
  allowedUse: EvidenceAllowedUse;
  classification?: string;
  workspaceUrl: string;
  workspaceDocumentId?: string;
  validFrom: string;
  validTo?: string;
  uploadedBy?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  status: 'SELF_DECLARED' | 'PENDING' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'EXPIRED' | 'REVOKED';
}

export interface PassportSkill {
  passportSkillId: string;
  skillId?: string;
  skillCode: string;
  skillName: string;
  level: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';
  evidenceId?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  status: 'SELF_DECLARED' | 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'EXPIRED' | 'REJECTED';
  validTo?: string;
}

export interface WorkerPassport {
  passportId: string;
  personId: string;
  version: number;
  yearsExperience: number;
  preferredShift: string;
  passportStatus?: string;
  skills: PassportSkill[];
  updatedAt: string;
}

export interface JobRubric {
  rubricId: string;
  jobCatalogCode: string;
  occupationGroup?: string;
  jobTitle: string;
  ruleVersion: string;
  versionNo?: number;
  skillWeight: number;
  effortWeight: number;
  responsibilityWeight: number;
  conditionWeight: number;
  skillScore: number;
  effortScore: number;
  responsibilityScore: number;
  conditionScore: number;
  totalScore: number; // Max 100
  status: 'DRAFT' | 'SANDBOX_TESTED' | 'PENDING_APPROVAL' | 'ACTIVE' | 'APPROVED' | 'SUPERSEDED' | 'EXPIRED';
  ruleVersionId?: string;
  approvalId?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  approvedBy?: string;
}

export interface JobValueScore {
  jobValueId: string;
  jobId: string;
  rubricId: string;
  ruleVersionId?: string;
  versionNo: number;
  skillScore: number;
  effortScore: number;
  responsibilityScore: number;
  conditionScore: number;
  totalScore: number;
  effectiveAt: string;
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
  ruleSetId?: string;
  ruleSetVersion: string;
  passportId?: string;
  rubricId?: string;
  totalScore: number;
  recommendation: 'FIT' | 'CONDITIONAL' | 'NOT_FIT' | 'INSUFFICIENT_EVIDENCE';
  whitelistedEvidenceIds: string[];
  excludedEvidenceCount: number; // SUPPORT_ONLY / RESTRICTED / EXPIRED excluded by HC-04
  items: JobFitResultItem[];
  explanation?: string;
  reviewedBy?: string;
  reviewOverrideNote?: string;
  assessedAt: string;
}

export interface JobFitReview {
  reviewId: string;
  fitId: string;
  reviewerId: string;
  reviewResult: string;
  reviewReason: string;
  reviewVersion: number;
  reviewedAt: string;
}

export interface QualityResult {
  qualityResultId: string;
  applicationId: string;
  personId: string;
  qualityRuleId?: string;
  ruleVersionId?: string;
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

export interface Cohort {
  cohortId: string;
  hubId: string;
  customerId: string;
  requisitionId?: string;
  ruleVersionId?: string;
  periodMonth: string;
  cohortName: string;
  memberCount: number;
  d1WindowStart?: string;
  d1WindowEnd?: string;
  status: string;
}

export interface CohortMember {
  cohortMemberId: string;
  cohortId: string;
  personId: string;
  originPlacementId?: string;
  originD1Date: string;
  memberStatus: 'ACTIVE' | 'TRANSFERRED_INTERNAL' | 'LEFT' | 'COMPLETED';
}

export interface Placement {
  placementId: string;
  applicationId: string;
  personId: string;
  customerId: string;
  siteId: string;
  hubId: string;
  requisitionId: string;
  cohortId: string;
  cohortMemberId?: string;
  d1ProposalId?: string;
  oldPlacementId?: string;
  originD1Date: string; // YYYY-MM-DD
  status:
    | 'ACTIVE'
    | 'ON_LEAVE'
    | 'TRANSFERRED'
    | 'TRANSFERRED_INTERNAL'
    | 'ENDED'
    | 'LEFT_BEFORE_WARRANTY'
    | 'LEFT_AFTER_WARRANTY';
  leftDate?: string;
  externalEmployerConfirmed?: boolean;
  externalStartDate?: string;
}

export interface PlacementTransition {
  transitionId: string;
  oldPlacementId: string;
  newPlacementId: string;
  transitionReason: string;
  approvalId?: string;
  transitionedAt: string;
}

export interface EmploymentEvent {
  eventId: string;
  placementId: string;
  checkpointId?: string;
  evidenceId?: string;
  eventType: 'CONFIRMED_LEAVE' | 'RESIGNED' | 'TERMINATED' | 'EXTERNAL_EMPLOYMENT' | 'INTERNAL_TRANSFER';
  eventStatus: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  effectiveAt: string;
  receivedAt: string;
  recordedBy: string;
  note?: string;
}

export interface CheckpointObservation {
  observationId: string;
  checkpointId?: string;
  personId?: string;
  observerType: 'CUSTOMER' | 'WORKER';
  workingAtOriginalCustomer: boolean;
  workingAnywhere: boolean;
  hasVerifiedEvidence: boolean;
  evidenceId?: string;
  employmentEffectiveDate?: string;
  employmentEndDate?: string;
  isSelfReportedUnverified?: boolean;
  note: string;
  onBehalfOfMeta: OnBehalfOfMeta;
  observedAt: string;
}

export interface CheckpointConclusion {
  conclusionId: string;
  checkpointId: string;
  ruleVersionId?: string;
  enteredBy: string;
  approvalId?: string;
  conclusionVersion: number;
  metricCode: 'K03A' | 'K03B';
  conclusionCode: MetricStatus;
  conclusionStatus: 'AUTO_CONFIRMED' | 'PENDING_APPROVAL' | 'APPROVED' | 'SUPERSEDED';
  conclusionReason: string;
  concludedAt: string;
}

export interface Checkpoint {
  checkpointId: string;
  placementId: string;
  personId: string;
  customerId: string;
  hubId: string;
  cohortId: string;
  cohortMemberId?: string;
  milestone: MilestoneCode;
  ageDay?: number;
  dueDate: string; // D1 + (x - 1)
  checkpointStatus:
    | 'SCHEDULED'
    | 'DUE'
    | 'OBSERVED'
    | 'CONCLUDED'
    | 'OVERDUE'
    | 'NOT_MATURE'
    | 'PENDING_VERIFICATION'
    | 'NOT_APPLICABLE';
  customerObservation?: CheckpointObservation;
  workerObservation?: CheckpointObservation;
  k03aStatus: MetricStatus;
  k03bStatus: MetricStatus;
  reconciliationMode: 'PENDING' | 'AUTO_CONFIRMED' | 'EXCEPTION_QUEUE' | 'PM_APPROVED';
  conclusionNote?: string;
  concludedBy?: string;
  conclusionVersion?: number;
}

export interface TaskItem {
  taskId: string;
  hubId: string;
  placementId?: string;
  checkpointId?: string;
  assignedTo?: string;
  taskType: string;
  taskStatus: 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'OVERDUE';
  dueAt: string;
  completedAt?: string;
}

export type SupportCaseStatus =
  | 'NEW'
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PENDING_FEEDBACK'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REOPENED';

export interface SupportCase {
  caseId: string;
  code: string;
  personId: string;
  placementId?: string;
  checkpointId?: string;
  hubId: string;
  category: 'ACCOMMODATION' | 'SALARY_QUERY' | 'WORKPLACE_CONFLICT' | 'WELFARE_SUPPORT' | string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  summary: string;
  caseStatus: SupportCaseStatus;
  evidenceId?: string; // Always SUPPORT_ONLY
  assignedTo: string;
  createdAt: string;
  resolvedAt?: string;
  closedAt?: string;
  servicePurchaseAmount?: number;
  servicePurchaseStatus?: 'NONE' | 'PENDING_ACT03' | 'PENDING_ACT12' | 'APPROVED' | 'REJECTED';
  serviceApprovalVoucher?: string;
  recordedBy?: string;
  onBehalfOf?: string;
  intakeChannel?: string;
}

export interface CaseEvent {
  caseEventId: string;
  caseId: string;
  actorId: string;
  eventType: string;
  oldStatus?: string;
  newStatus?: string;
  eventNote: string;
  occurredAt: string;
}

// ---------------------------------------------------------------------------
// 6. Commercial, Costs & Period Snapshots
// ---------------------------------------------------------------------------
export interface ContractPolicy {
  policyId: string;
  customerId: string;
  serviceLine: string;
  policyType: string;
  versionNo: number;
  startFeeVnd: number;
  bonusD30Vnd: number;
  warrantyDays: number;
  effectiveFrom: string;
  effectiveTo: string;
  approvedBy: string;
  status: 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'EXPIRED';
}

export interface ContractAppendix {
  appendixId: string;
  customerId: string;
  policyVersionId?: string;
  code: string;
  serviceLine: string;
  feeModel?: string;
  startFee: number;
  bonusD30Fee: number;
  warrantyDays: number;
  effectiveFrom: string;
  effectiveTo: string;
  status: 'ACTIVE' | 'DRAFT' | 'SUPERSEDED' | 'EXPIRED';
  approvedBy: string;
  approvalId?: string;
}

export interface FeeRule {
  feeRuleId: string;
  appendixId: string;
  ruleVersionId?: string;
  approvalId?: string;
  feeType: string;
  triggerMilestone: 'START' | 'D1' | 'D30' | 'D60' | 'D90';
  eligibleMetric: 'START' | 'K03A';
  feeValue: number;
  calculationBasis: string;
  stackingMode: 'ADDITIVE' | 'REPLACE';
  warrantyDays: number;
  ruleVersion: number;
  status: 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'EXPIRED';
  effectiveFrom: string;
  effectiveTo?: string;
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
  customerId?: string;
  partnerId?: string;
  // A02-5: 4 columns forming anti-duplicate entitlement_key
  objectType: 'PLACEMENT' | 'PERSON_REFERRAL' | 'REFERRAL';
  objectRefId: string;
  feeType:
    | 'START_FEE'
    | 'BONUS_D30_K03A'
    | 'BONUS_D60_K03A'
    | 'BONUS_D90_K03A'
    | 'PARTNER_SOURCE_FEE'
    | 'START'
    | 'BONUS_D30'
    | 'BONUS_D60'
    | 'BONUS_D90'
    | 'SOURCE_FEE';
  milestone: 'D1' | 'D30' | 'D60' | 'D90';
  entitlementKey: string;
  amount: number;
  chargeStatus: ChargeStatus;
  holdReason?: string;
  supersededByChargeId?: string;
  feeRuleId?: string;
  partnerTermId?: string;
  approvalId?: string;
  createdBy: string;
  createdAt: string;
}

export interface ChargeDocument {
  documentId: string;
  chargeId: string;
  documentType: 'INVOICE' | 'PAYMENT_ORDER' | 'ACCEPTANCE_MINUTES';
  documentNumber: string;
  documentAmount: number;
  documentStatus: 'DRAFT' | 'ISSUED' | 'VERIFIED' | 'CANCELLED';
  issuedAt: string;
}

export interface ChargeAdjustment {
  adjustmentId: string;
  chargeId: string;
  approvalId?: string;
  adjustmentType: string;
  adjustmentAmount: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adjustedAt: string;
}

export interface CostRecord {
  costId: string;
  hubId: string;
  customerId?: string;
  partnerId?: string;
  category: 'ONSITE_OPS' | 'WORKER_SUPPORT' | 'MARKETING' | 'PARTNER_BONUS' | string;
  description: string;
  amount: number;
  borneBy: 'NEVANTA' | 'CUSTOMER';
  evidenceId?: string;
  campaignId?: string;
  requisitionId?: string;
  caseId?: string;
  periodCode?: string;
  approvedBy: string;
  approvalId?: string;
  voucherCode: string;
  recordedAt: string;
}

export interface CostAllocation {
  costAllocationId: string;
  costId: string;
  costRuleId: string;
  customerId?: string;
  hubId?: string;
  campaignId?: string;
  placementId?: string;
  allocatedAmount: number;
  denominatorType: 'START' | 'RETENTION';
  denominatorValue: number;
  periodCode: string;
  createdAt: string;
}

export type SnapshotType = 'QUARTERLY_KPI' | 'CUSTOMER_BILLING' | 'COMMERCIAL';

export interface SnapshotLine {
  lineId: string;
  dimension: string; // e.g., KH-01 / Hub Đông HP
  metricCode: string;
  valueLabel: string;
  numericValue: number;
  sourceObjectType: string;
  sourceIds: string[];
  numerator?: number;
  denominator?: number;
  notMatureCount?: number;
  achievedCount?: number;
  notAchievedCount?: number;
  unverifiedCount?: number;
  hubId?: string;
  customerId?: string;
}

export interface PeriodSnapshot {
  snapshotId: string;
  periodCode: string; // Q1/2027
  asOfDate: string; // 2027-03-31
  snapshotType: SnapshotType;
  snapshotStatus: 'DRAFT' | 'PENDING_LOCK' | 'LOCKED' | 'SUPERSEDED';
  customerId?: string;
  requestedBy?: string;
  parentSnapshotId?: string;
  adjustmentReason?: string;
  ruleVersionId?: string;
  approvalId?: string;
  lockedBy?: string;
  lockedAt?: string;
  hashDigest: string;
  lines: SnapshotLine[];
}

export interface SnapshotAdjustment {
  snapshotAdjustmentId: string;
  snapshotId: string;
  snapshotLineId?: string;
  approvalId?: string;
  adjustmentAmount: number;
  adjustmentReason: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// 7. Governance, Security, Audit, PII & Integrations
// ---------------------------------------------------------------------------
export interface NevantaUser {
  userId: string;
  authUid?: string;
  departmentId?: string;
  positionId?: string;
  username: string;
  email: string;
  fullName: string;
  accountType: 'HUMAN' | 'SERVICE' | 'SYSTEM';
  mfaEnabled: boolean;
  accountStatus: 'ACTIVE' | 'LOCKED' | 'REVOKED';
}

export interface ApprovalRecord {
  approvalId: string;
  objectType: string;
  objectId: string;
  objectVersion: number;
  requestedBy: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  approvalPurpose: string;
  requestedAt: string;
  completedAt?: string;
}

export interface RoleAssignment {
  roleAssignmentId: string;
  userId: string;
  roleId: ActorRoleId;
  effectiveFrom: string;
  effectiveTo?: string;
  assignmentStatus: 'PENDING_APPROVAL' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  isConcurrent: boolean;
  justification?: string;
  approvalId?: string;
}

export interface ScopeGrant {
  scopeGrantId: string;
  userId: string;
  scopeType: 'HUB' | 'CUSTOMER' | 'SITE' | 'CASE' | 'APPLICATION';
  scopeId: string;
  purpose: string;
  effectiveFrom: string;
  effectiveTo?: string;
  grantStatus: 'PENDING_APPROVAL' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  approvalId?: string;
}

export interface AccessPolicy {
  accessPolicyId: string;
  userId?: string;
  policyCode: string;
  resource: string;
  objectId?: string;
  policyExpression: string;
  policyStatus: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  reason?: string;
  approvedBy?: string;
  approvalId?: string;
  expiresAt?: string;
}

export interface AuditLogEntry {
  auditId: string;
  seq: number;
  timestamp: string;
  actorType?: 'HUMAN' | 'SERVICE' | 'SYSTEM';
  actorUserId: string;
  actorRole: ActorRoleId | string;
  action: string;
  objectType: string;
  objectId: string;
  result?: 'ALLOW' | 'DENY';
  summary: string;
  maskedDiff?: Record<string, unknown>;
  payloadHash?: string;
  ruleVersionId?: string;
  scopeSummary?: string;
  prevHash: string;
  recordHash: string;
}

export interface DataRequest {
  requestId: string;
  personId: string;
  requestType:
    | 'ACCESS'
    | 'CORRECTION'
    | 'RECTIFY'
    | 'DELETE'
    | 'ERASE'
    | 'ERASURE'
    | 'REVOKE_CONSENT'
    | 'WITHDRAW_CONSENT';
  status:
    | 'NEW'
    | 'OPEN'
    | 'VERIFIED'
    | 'IN_PROGRESS'
    | 'PROCESSING'
    | 'RESOLVED'
    | 'COMPLETED'
    | 'OVERDUE'
    | 'REJECTED';
  dueAt: string;
  handledBy?: string;
  evidenceId?: string;
  verificationStatus?: string;
  completedAt?: string;
  onBehalfOfMeta: OnBehalfOfMeta;
}

export interface DataExportRequest {
  exportId: string;
  requestedBy: string;
  requestedRole: ActorRoleId;
  dataset: string;
  containsPii: boolean;
  purpose: string;
  hubScope?: string[];
  rowCount?: number;
  status: 'PENDING' | 'PENDING_ACT12' | 'APPROVED' | 'REJECTED';
  approvedBy?: string;
  approvalId?: string;
  requestedAt: string;
}

export interface RetentionPolicy {
  retentionPolicyId: string;
  ruleVersionId?: string;
  dataCategory: string;
  targetTable: string;
  targetScope: string;
  retentionDays: number;
  disposalMethod: 'DELETE' | 'ANONYMIZE' | 'ARCHIVE';
  policyStatus: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDocument {
  workspaceDocumentId: string;
  title: string;
  objectType: string;
  objectId: string;
  sourceSystem?: string;
  drivePath: string;
  classification?: string;
  owner?: string;
  docVersion?: string;
  syncStatus: 'SYNCED' | 'PERMISSION_LOST' | 'PENDING_SYNC' | 'REVOKED' | 'MOVED' | 'NOT_FOUND';
  lastSyncedAt: string;
}

export interface ExceptionQueueItem {
  exceptionId: string;
  batchId?: string;
  inboxId?: string;
  ownerId?: string;
  entityType?: string;
  errorCode?: string;
  source: 'BATCH_IMPORT' | 'WORKSPACE_SYNC' | 'K03_RECONCILIATION' | 'VMS_DISPUTE' | 'EVENT_CONFLICT';
  objectId: string;
  hubId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'IGNORED';
  dueAt?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
  createdAt: string;
}

export interface IntegrationBatch {
  batchId: string;
  integrationCode: 'INT-01' | 'INT-02' | 'INT-03' | 'MIGRATION';
  batchType: string;
  batchStatus: 'RECEIVED' | 'PROCESSING' | 'COMPLETED' | 'PARTIAL_FAILED' | 'FAILED' | 'ROLLED_BACK';
  totalRecords: number;
  successRecords: number;
  failedRecords: number;
  startedAt: string;
  completedAt?: string;
}

export interface IntegrationBatchLine {
  batchLineId: string;
  batchId: string;
  lineNo: number;
  sourceRowKey: string;
  lineStatus: 'SUCCESS' | 'FAILED' | 'SKIPPED_DUPLICATE';
  errorCode?: string;
  errorMessage?: string;
  entityType?: string;
  entityId?: string;
  payload: Record<string, unknown>;
}

export interface EventInboxItem {
  inboxId: string;
  eventId: string;
  eventType: string;
  schemaVersion: number;
  sourceSystem: string;
  payload: Record<string, unknown>;
  payloadHash: string;
  retryCount: number;
  effectiveAt: string;
  receivedAt: string;
  processingStatus: 'RECEIVED' | 'PROCESSED' | 'CONFLICT' | 'FAILED';
}

export interface EventOutboxItem {
  outboxId: string;
  eventId: string;
  targetSystem: string;
  eventType: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
  payloadHash: string;
  publishStatus: 'PENDING' | 'PUBLISHED' | 'FAILED';
  retryCount: number;
  createdAt: string;
  publishedAt?: string;
}

export interface NotificationItem {
  notificationId: string;
  recipientId: string;
  recipientRole?: string;
  category: string;
  objectType: string;
  objectId: string;
  title: string;
  body: string;
  isEscalation: boolean;
  isRead: boolean;
  createdAt: string;
}

export interface AppSetting {
  settingKey: string;
  settingValue: Record<string, unknown>;
  updatedBy?: string;
  updatedAt: string;
}
