import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { canRoleReadTable } from '../lib/rbac';
import type {
  AccessPolicy,
  ActorContext,
  ActorRoleId,
  Allocation,
  Application,
  ApplicationStatus,
  ApplicationSubmission,
  AppSetting,
  ApprovalRecord,
  AttributionDecision,
  AuditLogEntry,
  Campaign,
  CaseEvent,
  Charge,
  ChargeAdjustment,
  ChargeDocument,
  Checkpoint,
  CheckpointConclusion,
  CheckpointObservation,
  Cohort,
  CohortMember,
  ConsentRecord,
  ContractAppendix,
  ContractPolicy,
  CostAllocation,
  CostRecord,
  Customer,
  CustomerContact,
  D1Proposal,
  DataExportRequest,
  DataRequest,
  DuplicateCandidate,
  EmploymentEvent,
  EventInboxItem,
  EventOutboxItem,
  Evidence,
  ExceptionQueueItem,
  FeeRule,
  Hub,
  IntegrationBatch,
  IntegrationBatchLine,
  InterviewAppointment,
  JdVersion,
  JobCatalogItem,
  JobFitResult,
  JobFitReview,
  JobRubric,
  JobValueScore,
  KpiTarget,
  Locale,
  MetricStatus,
  MilestoneCode,
  NevantaUser,
  NotificationItem,
  OnBehalfOfMeta,
  Partner,
  PartnerCapability,
  PartnerTerm,
  PeriodSnapshot,
  Person,
  PersonMergeHistory,
  Placement,
  PlacementTransition,
  PublicationDraft,
  PublicationEvent,
  QualityResult,
  Referral,
  Requisition,
  RequisitionStatus,
  RetentionPolicy,
  RevealedPersonPii,
  RoleAssignment,
  RoleProfile,
  ScopeGrant,
  Site,
  SkillsCatalogItem,
  SnapshotAdjustment,
  SnapshotLine,
  SnapshotType,
  SourceDispute,
  SupportCase,
  SupportCaseStatus,
  TaskItem,
  WebAsset,
  WebContent,
  WebPublication,
  WorkerPassport,
  WorkspaceDocument,
} from '../types/domain';

export interface ActionResult<T = unknown> {
  ok: boolean;
  message: string;
  data?: T;
  errorCode?: string;
}

export type CallRpcFn = <T = Record<string, unknown>>(
  fnName: string,
  params: Record<string, unknown>,
  successMsg: string | ((res: Record<string, unknown>) => string),
  mapData?: (res: Record<string, unknown>) => T,
  options?: { publicOnly?: boolean }
) => Promise<ActionResult<T>>;

export const ANON_PROFILE: RoleProfile = {
  profileId: 'ANON',
  roleId: 'ACT-13',
  userId: 'ANON',
  email: '',
  userName: 'Khách truy cập',
  roleNameVi: 'Khách truy cập công khai',
  roleNameEn: 'Public Visitor',
  department: 'Public Web',
  hubScope: [],
  readOnly: true,
  mfaEnabled: false,
  description: 'Khách truy cập cổng tuyển dụng công khai /careers',
};

export function unwrapRpcObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

export async function safeSelect(
  table: string,
  orderBy?: { column: string; ascending?: boolean }
): Promise<Record<string, unknown>[]> {
  let query = supabase.from(table).select('*');
  if (orderBy) {
    query = query.order(orderBy.column, { ascending: orderBy.ascending ?? false });
  }
  const { data, error } = await query;
  if (error) {
    console.error(`[NEVANTA][safeSelect] Truy vấn bảng "${table}" thất bại:`, error);
    throw new Error(`Không thể tải bảng ${table}: ${error.message}${error.code ? ` (${error.code})` : ''}`);
  }
  return (data ?? []) as Record<string, unknown>[];
}

export interface PaginatedResult<T = Record<string, unknown>> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/**
 * PLAN-PER-04 (RULE-PER-03, RULE-DB-08, RULE-DB-09):
 * Server-side paginated select with explicit column list to prevent silent
 * truncation at PostgREST `max_rows = 1000` and avoid unbounded `SELECT *`.
 */
export async function selectPage<T = Record<string, unknown>>(
  table: string,
  options: {
    columns: string;
    page?: number;
    pageSize?: number;
    orderBy?: { column: string; ascending?: boolean };
  }
): Promise<PaginatedResult<T>> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Math.floor(options.pageSize ?? 50)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from(table)
    .select(options.columns, { count: 'exact' })
    .range(from, to);

  if (options.orderBy) {
    query = query.order(options.orderBy.column, { ascending: options.orderBy.ascending ?? false });
  }

  const { data, error, count } = await query;
  if (error) {
    console.error(`[NEVANTA][selectPage] Truy vấn trang bảng "${table}" thất bại:`, error);
    throw new Error(`Không thể tải trang bảng ${table}: ${error.message}${error.code ? ` (${error.code})` : ''}`);
  }

  const rows = (data ?? []) as T[];
  const total = typeof count === 'number' ? count : rows.length;
  return {
    rows,
    total,
    page,
    pageSize,
    hasMore: from + rows.length < total,
  };
}

export async function selectForRole(
  roleId: ActorRoleId | string,
  table: string,
  orderBy?: { column: string; ascending?: boolean }
): Promise<Record<string, unknown>[]> {
  if (!canRoleReadTable(table, roleId)) {
    return [];
  }
  const pageSize = 1000;
  const maxPages = 10;
  let allRows: Record<string, unknown>[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore && page <= maxPages) {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    let query = supabase.from(table).select('*').range(from, to);
    if (orderBy) {
      query = query.order(orderBy.column, { ascending: orderBy.ascending ?? false });
    }
    const { data, error } = await query;
    if (error) {
      console.error(`[NEVANTA][selectForRole] Truy vấn bảng "${table}" thất bại ở trang ${page}:`, error);
      throw new Error(`Không thể tải bảng ${table}: ${error.message}${error.code ? ` (${error.code})` : ''}`);
    }
    const rows = (data ?? []) as Record<string, unknown>[];
    allRows = allRows.concat(rows);
    if (rows.length < pageSize) {
      hasMore = false;
    } else {
      page++;
      if (page > maxPages) {
        console.warn(`[NEVANTA][selectForRole] Bảng "${table}" vượt quá giới hạn an toàn ${maxPages * pageSize} dòng. Truncated.`);
      }
    }
  }
  return allRows;
}

export interface NevantaStoreValue {
  // Auth & Active Actor Context
  session: Session | null;
  authLoading: boolean;
  dataLoading: boolean;
  loadError: string | null;
  actorContext: ActorContext | null;
  isAuthenticated: boolean;
  currentRole: RoleProfile;
  roles: RoleProfile[];
  signIn: (email: string, password: string) => Promise<ActionResult<ActorContext | null>>;
  signOut: () => Promise<void>;
  setRole: (profileIdOrRoleId: ActorRoleId | string) => Promise<ActionResult>;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  act03Absent: boolean;
  setAct03Absent: (absent: boolean) => Promise<ActionResult>;
  i18LegalApproved: boolean;
  setI18LegalApproved: (approved: boolean) => Promise<ActionResult>;
  isHubVisible: (hubId: string) => boolean;
  refreshAll: () => Promise<void>;
  refreshPublicPublications: () => Promise<void>;

  // Domain State
  hubs: Hub[];
  customers: Customer[];
  customerContacts: CustomerContact[];
  sites: Site[];
  campaigns: Campaign[];
  requisitions: Requisition[];
  jdVersions: JdVersion[];
  jobCatalog: JobCatalogItem[];
  skillsCatalog: SkillsCatalogItem[];
  kpiTargets: KpiTarget[];
  webPublications: WebPublication[];
  publicationDrafts: PublicationDraft[];
  webContents: WebContent[];
  webAssets: WebAsset[];
  publicationEvents: PublicationEvent[];
  persons: Person[];
  consents: ConsentRecord[];
  submissions: ApplicationSubmission[];
  applications: Application[];
  interviewAppointments: InterviewAppointment[];
  duplicates: DuplicateCandidate[];
  mergeHistory: PersonMergeHistory[];
  d1Proposals: D1Proposal[];
  partners: Partner[];
  partnerTerms: PartnerTerm[];
  partnerCapabilities: PartnerCapability[];
  allocations: Allocation[];
  referrals: Referral[];
  disputes: SourceDispute[];
  attributionDecisions: AttributionDecision[];
  evidences: Evidence[];
  passports: WorkerPassport[];
  rubrics: JobRubric[];
  jobValueScores: JobValueScore[];
  jobFitResults: JobFitResult[];
  jobFitReviews: JobFitReview[];
  qualityResults: QualityResult[];
  cohorts: Cohort[];
  cohortMembers: CohortMember[];
  placements: Placement[];
  placementTransitions: PlacementTransition[];
  employmentEvents: EmploymentEvent[];
  checkpoints: Checkpoint[];
  checkpointConclusions: CheckpointConclusion[];
  tasks: TaskItem[];
  supportCases: SupportCase[];
  caseEvents: CaseEvent[];
  contractPolicies: ContractPolicy[];
  appendices: ContractAppendix[];
  feeRules: FeeRule[];
  charges: Charge[];
  chargeDocuments: ChargeDocument[];
  chargeAdjustments: ChargeAdjustment[];
  costs: CostRecord[];
  costAllocations: CostAllocation[];
  snapshots: PeriodSnapshot[];
  snapshotAdjustments: SnapshotAdjustment[];
  nevantaUsers: NevantaUser[];
  approvals: ApprovalRecord[];
  roleAssignments: RoleAssignment[];
  scopeGrants: ScopeGrant[];
  accessPolicies: AccessPolicy[];
  auditLogs: AuditLogEntry[];
  dataRequests: DataRequest[];
  exportRequests: DataExportRequest[];
  retentionPolicies: RetentionPolicy[];
  workspaceDocs: WorkspaceDocument[];
  exceptions: ExceptionQueueItem[];
  integrationBatches: IntegrationBatch[];
  integrationBatchLines: IntegrationBatchLine[];
  eventInbox: EventInboxItem[];
  eventOutbox: EventOutboxItem[];
  notifications: NotificationItem[];
  myNotifications: NotificationItem[];
  unreadNotificationCount: number;
  hasCriticalUnread: boolean;
  notificationPreferences: import('../types/domain').NotificationPreferences | null;
  latestLiveNotification: NotificationItem | null;
  dismissLiveNotification: () => void;
  appSettings: AppSetting[];

  // PII Vault Actions
  ingestPersonPii: (payload: {
    personId: string;
    phone: string;
    nationalId: string;
    address?: string;
  }) => Promise<ActionResult<{ personId: string; phoneMasked: string; nationalIdMasked: string }>>;
  revealPersonPii: (personId: string, reason?: string) => Promise<ActionResult<RevealedPersonPii>>;

  // CRM, Catalogs & Web Actions
  upsertCrmEntity: (
    entityType: 'customer' | 'customer_contact' | 'site' | 'campaign' | 'requisition',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ entityType: string; entityId: string }>>;
  confirmJdVersion: (jdVersionId: string) => Promise<ActionResult>;
  createJdVersion: (payload: {
    requisitionId: string;
    titleVi: string;
    titleEn: string;
    salaryRange: string;
    shiftPattern: string;
    requirements: string[];
    benefits: string[];
    internalNotes: string;
    changeSummary: string;
    sourceDocId?: string;
  }) => Promise<ActionResult<{ jdVersionId: string; versionNumber: number }>>;
  toggleRequisitionStatus: (requisitionId: string, status: RequisitionStatus) => Promise<ActionResult>;
  createPublicationDraft: (
    jdVersionId: string,
    allowedFields: string[],
    payload?: Record<string, unknown>
  ) => Promise<ActionResult<{ draftId: string }>>;
  upsertCatalog: (
    catalogType: 'job_catalog' | 'skills_catalog' | 'departments' | 'positions' | 'classification_levels',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ itemId: string }>>;
  manageKpiTarget: (
    action: 'CREATE' | 'APPROVE',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ targetId: string; status: string }>>;
  setAppSetting: (key: string, value: Record<string, unknown>) => Promise<ActionResult>;
  manageWebPublication: (
    publicationId: string,
    action:
      | 'CREATE_STATIC_CONTENT'
      | 'CREATE_DRAFT'
      | 'SUBMIT_REVIEW'
      | 'LEGAL_APPROVE'
      | 'PUBLISH'
      | 'REVOKE'
      | 'SIMULATE_FAIL',
    payload?: Record<string, unknown>
  ) => Promise<ActionResult<{ publicationId: string; status: string }>>;
  publishWebListing: (publicationId: string) => Promise<ActionResult>;
  submitPublicApplication: (payload: {
    publicationId: string;
    fullName: string;
    phone: string;
    consentGranted: boolean;
    idempotencyKey?: string;
    turnstileToken?: string;
    locale?: Locale;
    noticeVersion?: string;
    fileMeta?: { fileName?: string; sizeBytes?: number; sampleText?: string };
  }) => Promise<ActionResult<{ receiptId: string; submissionId: string; correlationId: string; duplicate: boolean }>>;

  // ATS & D1 Actions
  verifyPersonAndApplication: (payload: {
    submissionId: string;
    personId?: string;
    fullName?: string;
    phone?: string;
    nationalId?: string;
    dateOfBirth?: string;
    gender?: string;
    hubId?: string;
  }) => Promise<ActionResult<{ personId: string; applicationId: string; duplicateCandidateId?: string }>>;
  advanceApplicationStatus: (
    applicationId: string,
    toStatus: ApplicationStatus,
    note?: string,
    payload?: Record<string, unknown>
  ) => Promise<ActionResult>;
  migrateApplicationJd: (
    applicationId: string,
    targetJdVersionId: string,
    reason: string
  ) => Promise<ActionResult>;
  resolveDuplicate: (
    candidateId: string,
    decision: 'MERGED' | 'DISMISSED',
    reason?: string
  ) => Promise<ActionResult<{ mergeId?: string; disputeId?: string }>>;
  revertMerge: (mergeId: string, reason: string) => Promise<ActionResult>;
  createD1Proposal: (payload: {
    applicationId: string;
    proposedD1Date: string;
    batchCode?: string;
    shift?: string;
    idempotencyKey?: string;
    onBehalfOfMeta: OnBehalfOfMeta;
  }) => Promise<ActionResult<{ proposalId: string }>>;
  decideD1Proposal: (payload: {
    proposalId: string;
    decision: 'APPROVED' | 'REJECTED';
    reason?: string;
    overrideD1Date?: string;
    idempotencyKey?: string;
  }) => Promise<ActionResult<{ placementId?: string; duplicate?: boolean }>>;
  approveD1Proposal: (
    proposalId: string,
    overrideD1Date?: string,
    idempotencyKey?: string
  ) => Promise<ActionResult>;
  rejectD1Proposal: (proposalId: string, reason: string) => Promise<ActionResult>;

  // VMS Actions
  createPartnerTerm: (payload: {
    partnerId: string;
    feeRate: number;
    effectiveFrom: string;
    effectiveTo?: string;
    paymentTerms?: string;
    partnerPayload?: Record<string, unknown>;
  }) => Promise<ActionResult<{ partnerTermId: string; partnerId: string }>>;
  createAllocation: (payload: {
    requisitionId: string;
    partnerId: string;
    targetQuota: number;
    dueAt?: string;
    partnerTermId?: string;
  }) => Promise<ActionResult<{ allocationId: string }>>;
  recordReferral: (payload: {
    allocationId: string;
    personId: string;
    evidenceId: string;
    intakePoint?: string;
  }) => Promise<ActionResult<{ referralId?: string; disputeId?: string; routedToException?: boolean }>>;
  openSourceDispute: (
    personId: string,
    requisitionId: string,
    partnerIds: string[],
    reason?: string
  ) => Promise<ActionResult<{ disputeId: string }>>;
  decideSourceDispute: (
    disputeId: string,
    winnerPartnerId: string,
    reason: string,
    action?: 'ASSESS' | 'APPROVE' | 'REOPEN',
    evidenceId?: string,
    ruleVersionId?: string
  ) => Promise<ActionResult>;
  transferAttributionToCommercial: (payload: {
    disputeId?: string;
    referralId?: string;
  }) => Promise<ActionResult<{ chargeId?: string }>>;

  // Passport, Rubric, Job Fit & Quality Actions
  upsertPassportSkill: (payload: {
    personId: string;
    skillCode: string;
    skillName: string;
    level: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';
    evidenceId?: string;
    verify?: boolean;
    evidencePayload?: Record<string, unknown>;
  }) => Promise<ActionResult<{ passportId: string; passportSkillId: string; evidenceId?: string }>>;
  manageRubric: (
    action: 'CREATE' | 'UPDATE_WEIGHTS' | 'SANDBOX_TEST' | 'APPROVE' | 'SCORE_JOB',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ rubricId?: string; status?: string; jobValueId?: string }>>;
  updateRubricWeights: (
    rubricId: string,
    weights: {
      skillWeight: number;
      effortWeight: number;
      responsibilityWeight: number;
      conditionWeight: number;
    }
  ) => Promise<ActionResult>;
  runJobFitWhitelist: (applicationId: string, ruleSetId?: string) => Promise<ActionResult<{ fitId: string }>>;
  reviewJobFit: (
    fitId: string,
    recommendation: 'FIT' | 'CONDITIONAL' | 'NOT_FIT',
    note: string
  ) => Promise<ActionResult>;
  recordQualityResult: (payload: {
    applicationId: string;
    qualityRuleId?: string;
    docCompleteness?: number;
    slaCompliance?: number;
    grade?: 'A' | 'B' | 'C';
  }) => Promise<ActionResult<{ qualityResultId: string }>>;

  // Employment Dx, K03A/K03B & Support Actions
  generateDxSchedule: (placementId: string) => Promise<ActionResult<{ checkpointIds: string[] }>>;
  recordEmploymentEvent: (payload: {
    placementId: string;
    eventType: EmploymentEvent['eventType'];
    effectiveDate: string;
    evidenceId?: string;
    note?: string;
  }) => Promise<ActionResult<{ eventId: string; adjustmentId?: string }>>;
  transferPlacement: (payload: {
    oldPlacementId: string;
    newSiteId: string;
    newRequisitionId?: string;
    reason?: string;
  }) => Promise<ActionResult<{ newPlacementId: string; sameCustomer: boolean; k03aPreserved: boolean }>>;
  recordCheckpointObservation: (
    checkpointId: string,
    observation: Omit<CheckpointObservation, 'observationId' | 'observedAt'>
  ) => Promise<ActionResult>;
  concludeCheckpointManual: (
    checkpointId: string,
    k03aStatus: MetricStatus,
    k03bStatus: MetricStatus,
    note: string,
    isCorrection?: boolean
  ) => Promise<ActionResult>;
  manageSupportCase: (
    action: 'CREATE' | 'ASSIGN' | 'COMMENT' | 'CLOSE' | 'REOPEN',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ caseId: string; status: string }>>;
  approveSupportServicePurchase: (payload: {
    caseId: string;
    incurredDate: string;
    evidenceId: string;
    amount?: number;
  }) => Promise<ActionResult>;

  // Commercial, Costs & Snapshot Actions
  manageFeeRule: (
    action: 'CREATE_POLICY' | 'CREATE_APPENDIX' | 'CREATE_FEE_RULE' | 'APPROVE',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ policyId?: string; appendixId?: string; feeRuleId?: string }>>;
  createCharge: (payload: {
    direction: 'RECEIVABLE_CUSTOMER' | 'PAYABLE_PARTNER';
    counterpartyId: string;
    counterpartyName: string;
    hubId: string;
    personId: string;
    placementId?: string;
    objectType: 'PLACEMENT' | 'PERSON_REFERRAL' | 'REFERRAL';
    objectRefId: string;
    feeType: Charge['feeType'];
    milestone: 'D1' | 'D30' | 'D60' | 'D90';
    amount: number;
    feeRuleId?: string;
    partnerTermId?: string;
  }) => Promise<ActionResult<{ chargeId: string; entitlementKey: string }>>;
  updateChargeStatus: (
    chargeId: string,
    status: Charge['chargeStatus'],
    docNumber?: string
  ) => Promise<ActionResult>;
  recordCost: (payload: {
    hubId: string;
    customerId?: string;
    category: string;
    description: string;
    amount: number;
    borneBy: 'NEVANTA' | 'CUSTOMER';
    evidenceId: string;
    periodCode: string;
    campaignId?: string;
    requisitionId?: string;
    caseId?: string;
  }) => Promise<ActionResult<{ costId: string }>>;
  allocateCosts: (
    costId: string,
    periodCode: string
  ) => Promise<ActionResult<{ allocationIds: string[]; startDenominator: number; retentionDenominator: number }>>;
  createPeriodSnapshot: (
    periodCode: string,
    asOfDate: string,
    snapshotType: SnapshotType,
    customerId?: string
  ) => Promise<ActionResult<{ snapshotId: string }>>;
  lockPeriodSnapshot: (snapshotId: string) => Promise<ActionResult>;
  createSnapshotAdjustment: (
    parentSnapshotId: string,
    reason: string,
    metricCode: string,
    newValueLabel: string,
    newNumericValue: number
  ) => Promise<ActionResult<{ snapshotId: string }>>;

  // Governance, Security & Integration Actions
  manageRoleAssignment: (
    action: 'REQUEST' | 'APPROVE' | 'EXECUTE' | 'REVOKE' | 'EXPIRE_SCAN',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ approvalId?: string; roleAssignmentId?: string; scopeGrantId?: string }>>;
  manageAccessException: (
    action: 'CREATE' | 'EXPIRE',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ accessPolicyId: string; policyStatus: string }>>;
  manageExportRequest: (
    action: 'REQUEST' | 'APPROVE' | 'REJECT' | 'RUN_EXPORT',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ exportId: string; status: string; rows?: unknown[] }>>;
  approveExportRequest: (exportId: string, approve: boolean) => Promise<ActionResult>;
  processDataRequest: (
    action: 'CREATE' | 'VERIFY' | 'EXECUTE' | 'WITHDRAW_CONSENT',
    payload: Record<string, unknown>
  ) => Promise<ActionResult<{ requestId: string; status: string; affectedStores?: string[] }>>;
  updateDataRequestStatus: (
    requestId: string,
    status: DataRequest['status']
  ) => Promise<ActionResult>;
  syncWorkspaceDoc: (
    docId: string,
    newSyncStatus?: WorkspaceDocument['syncStatus']
  ) => Promise<ActionResult<{ docId: string; syncStatus: string; exceptionId?: string }>>;
  ingestBatch: (
    batchId: string,
    integrationCode: IntegrationBatch['integrationCode'],
    rows: Record<string, unknown>[]
  ) => Promise<ActionResult<IntegrationBatch>>;
  ingestEvent: (payload: {
    sourceSystem: string;
    eventId: string;
    eventType: string;
    payload: Record<string, unknown>;
    payloadHash: string;
  }) => Promise<ActionResult<{ inboxId: string; processingStatus: string; replayed: boolean; exceptionId?: string }>>;
  runSchedulerScan: (
    asOfDate?: string
  ) => Promise<ActionResult<{ expiredEvidences: number; expiredAssets: number; overdueNotifications: number }>>;
  resolveException: (exceptionId: string, resolutionNote?: string) => Promise<ActionResult>;
  verifyMigrationGate: (
    action: 'CHECK' | 'RUN_TRIAL' | 'EXECUTE' | 'ROLLBACK',
    payload?: Record<string, unknown>
  ) => Promise<ActionResult<{ gatePassed: boolean; backupId?: string; batchId?: string }>>;

  // Production Notifications Actions
  markNotificationRead: (notificationId: string, isRead?: boolean) => Promise<ActionResult>;
  markAllNotificationsRead: (category?: string) => Promise<ActionResult>;
  archiveNotification: (notificationId: string) => Promise<ActionResult>;
  listNotifications: (
    query?: import('../types/domain').NotificationListQuery
  ) => Promise<ActionResult<NotificationItem[]>>;
  updateNotificationPreferences: (
    patch: Partial<Omit<import('../types/domain').NotificationPreferences, 'userId'>>
  ) => Promise<ActionResult>;
}

