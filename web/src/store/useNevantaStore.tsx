import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  fetchActorContext,
  formatSupabaseError,
  roleProfileFromContext,
  signInWithPassword,
  signOut as authSignOut,
  switchUatRole,
} from '../lib/auth';
import * as M from '../lib/mappers';
import { ROLE_PROFILES } from './seedData';
import type {
  ActorContext,
  ActorRoleId,
  Locale,
  RoleProfile,
  Hub,
  Customer,
  CustomerContact,
  Site,
  Campaign,
  Requisition,
  RequisitionStatus,
  JdVersion,
  JobCatalogItem,
  SkillsCatalogItem,
  KpiTarget,
  WebPublication,
  PublicationDraft,
  WebContent,
  WebAsset,
  PublicationEvent,
  Person,
  RevealedPersonPii,
  ConsentRecord,
  ApplicationSubmission,
  Application,
  ApplicationStatus,
  InterviewAppointment,
  DuplicateCandidate,
  PersonMergeHistory,
  D1Proposal,
  Partner,
  PartnerTerm,
  PartnerCapability,
  Allocation,
  Referral,
  SourceDispute,
  AttributionDecision,
  Evidence,
  WorkerPassport,
  JobRubric,
  JobValueScore,
  JobFitResult,
  JobFitReview,
  QualityResult,
  Cohort,
  CohortMember,
  Placement,
  PlacementTransition,
  EmploymentEvent,
  Checkpoint,
  CheckpointObservation,
  CheckpointConclusion,
  TaskItem,
  MetricStatus,
  SupportCase,
  CaseEvent,
  ContractPolicy,
  ContractAppendix,
  FeeRule,
  Charge,
  ChargeDocument,
  ChargeAdjustment,
  CostRecord,
  CostAllocation,
  PeriodSnapshot,
  SnapshotAdjustment,
  SnapshotType,
  NevantaUser,
  ApprovalRecord,
  RoleAssignment,
  ScopeGrant,
  AccessPolicy,
  AuditLogEntry,
  DataRequest,
  DataExportRequest,
  RetentionPolicy,
  WorkspaceDocument,
  ExceptionQueueItem,
  IntegrationBatch,
  IntegrationBatchLine,
  EventInboxItem,
  EventOutboxItem,
  NotificationItem,
  AppSetting,
  OnBehalfOfMeta,
} from '../types/domain';

export interface ActionResult<T = unknown> {
  ok: boolean;
  message: string;
  data?: T;
  errorCode?: string;
}

const ANON_PROFILE: RoleProfile = {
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

function unwrapRpcObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

async function safeSelect(
  table: string,
  orderBy?: { column: string; ascending?: boolean }
): Promise<Record<string, unknown>[]> {
  let query = supabase.from(table).select('*');
  if (orderBy) {
    query = query.order(orderBy.column, { ascending: orderBy.ascending ?? false });
  }
  const { data, error } = await query;
  if (error) {
    // Gracefully ignore RLS denials (e.g., ACT-04 on support_cases, ACT-02 on audit_logs)
    return [];
  }
  return (data ?? []) as Record<string, unknown>[];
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
  approveSupportServicePurchase: (caseId: string, amount?: number) => Promise<ActionResult>;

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
    periodCode?: string;
    campaignId?: string;
    requisitionId?: string;
    caseId?: string;
  }) => Promise<ActionResult<{ costId: string }>>;
  allocateCosts: (
    costId: string,
    periodCode?: string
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
}

const NevantaStoreContext = createContext<NevantaStoreValue | null>(null);

export const NevantaStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actorContext, setActorContext] = useState<ActorContext | null>(null);
  const [locale, setLocale] = useState<Locale>('vi');

  // Domain State
  const [hubs, setHubs] = useState<Hub[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerContacts, setCustomerContacts] = useState<CustomerContact[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [jdVersions, setJdVersions] = useState<JdVersion[]>([]);
  const [jobCatalog, setJobCatalog] = useState<JobCatalogItem[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<SkillsCatalogItem[]>([]);
  const [kpiTargets, setKpiTargets] = useState<KpiTarget[]>([]);
  const [webPublications, setWebPublications] = useState<WebPublication[]>([]);
  const [publicationDrafts, setPublicationDrafts] = useState<PublicationDraft[]>([]);
  const [webContents, setWebContents] = useState<WebContent[]>([]);
  const [webAssets, setWebAssets] = useState<WebAsset[]>([]);
  const [publicationEvents, setPublicationEvents] = useState<PublicationEvent[]>([]);
  const [persons, setPersons] = useState<Person[]>([]);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [submissions, setSubmissions] = useState<ApplicationSubmission[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviewAppointments, setInterviewAppointments] = useState<InterviewAppointment[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [mergeHistory, setMergeHistory] = useState<PersonMergeHistory[]>([]);
  const [d1Proposals, setD1Proposals] = useState<D1Proposal[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [partnerTerms, setPartnerTerms] = useState<PartnerTerm[]>([]);
  const [partnerCapabilities, setPartnerCapabilities] = useState<PartnerCapability[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [disputes, setDisputes] = useState<SourceDispute[]>([]);
  const [attributionDecisions, setAttributionDecisions] = useState<AttributionDecision[]>([]);
  const [evidences, setEvidences] = useState<Evidence[]>([]);
  const [passports, setPassports] = useState<WorkerPassport[]>([]);
  const [rubrics, setRubrics] = useState<JobRubric[]>([]);
  const [jobValueScores, setJobValueScores] = useState<JobValueScore[]>([]);
  const [jobFitResults, setJobFitResults] = useState<JobFitResult[]>([]);
  const [jobFitReviews, setJobFitReviews] = useState<JobFitReview[]>([]);
  const [qualityResults, setQualityResults] = useState<QualityResult[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [cohortMembers, setCohortMembers] = useState<CohortMember[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [placementTransitions, setPlacementTransitions] = useState<PlacementTransition[]>([]);
  const [employmentEvents, setEmploymentEvents] = useState<EmploymentEvent[]>([]);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [checkpointConclusions, setCheckpointConclusions] = useState<CheckpointConclusion[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [supportCases, setSupportCases] = useState<SupportCase[]>([]);
  const [caseEvents, setCaseEvents] = useState<CaseEvent[]>([]);
  const [contractPolicies, setContractPolicies] = useState<ContractPolicy[]>([]);
  const [appendices, setAppendices] = useState<ContractAppendix[]>([]);
  const [feeRules, setFeeRules] = useState<FeeRule[]>([]);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [chargeDocuments, setChargeDocuments] = useState<ChargeDocument[]>([]);
  const [chargeAdjustments, setChargeAdjustments] = useState<ChargeAdjustment[]>([]);
  const [costs, setCosts] = useState<CostRecord[]>([]);
  const [costAllocations, setCostAllocations] = useState<CostAllocation[]>([]);
  const [snapshots, setSnapshots] = useState<PeriodSnapshot[]>([]);
  const [snapshotAdjustments, setSnapshotAdjustments] = useState<SnapshotAdjustment[]>([]);
  const [nevantaUsers, setNevantaUsers] = useState<NevantaUser[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<RoleAssignment[]>([]);
  const [scopeGrants, setScopeGrants] = useState<ScopeGrant[]>([]);
  const [accessPolicies, setAccessPolicies] = useState<AccessPolicy[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [dataRequests, setDataRequests] = useState<DataRequest[]>([]);
  const [exportRequests, setExportRequests] = useState<DataExportRequest[]>([]);
  const [retentionPolicies, setRetentionPolicies] = useState<RetentionPolicy[]>([]);
  const [workspaceDocs, setWorkspaceDocs] = useState<WorkspaceDocument[]>([]);
  const [exceptions, setExceptions] = useState<ExceptionQueueItem[]>([]);
  const [integrationBatches, setIntegrationBatches] = useState<IntegrationBatch[]>([]);
  const [integrationBatchLines, setIntegrationBatchLines] = useState<IntegrationBatchLine[]>([]);
  const [eventInbox, setEventInbox] = useState<EventInboxItem[]>([]);
  const [eventOutbox, setEventOutbox] = useState<EventOutboxItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [appSettings, setAppSettings] = useState<AppSetting[]>([]);

  const clearInternalState = useCallback(() => {
    setCustomers([]);
    setCustomerContacts([]);
    setSites([]);
    setCampaigns([]);
    setRequisitions([]);
    setJdVersions([]);
    setJobCatalog([]);
    setSkillsCatalog([]);
    setKpiTargets([]);
    setPublicationDrafts([]);
    setWebAssets([]);
    setPublicationEvents([]);
    setPersons([]);
    setConsents([]);
    setSubmissions([]);
    setApplications([]);
    setInterviewAppointments([]);
    setDuplicates([]);
    setMergeHistory([]);
    setD1Proposals([]);
    setPartners([]);
    setPartnerTerms([]);
    setPartnerCapabilities([]);
    setAllocations([]);
    setReferrals([]);
    setDisputes([]);
    setAttributionDecisions([]);
    setEvidences([]);
    setPassports([]);
    setRubrics([]);
    setJobValueScores([]);
    setJobFitResults([]);
    setJobFitReviews([]);
    setQualityResults([]);
    setCohorts([]);
    setCohortMembers([]);
    setPlacements([]);
    setPlacementTransitions([]);
    setEmploymentEvents([]);
    setCheckpoints([]);
    setCheckpointConclusions([]);
    setTasks([]);
    setSupportCases([]);
    setCaseEvents([]);
    setContractPolicies([]);
    setAppendices([]);
    setFeeRules([]);
    setCharges([]);
    setChargeDocuments([]);
    setChargeAdjustments([]);
    setCosts([]);
    setCostAllocations([]);
    setSnapshots([]);
    setSnapshotAdjustments([]);
    setNevantaUsers([]);
    setApprovals([]);
    setRoleAssignments([]);
    setScopeGrants([]);
    setAccessPolicies([]);
    setAuditLogs([]);
    setDataRequests([]);
    setExportRequests([]);
    setRetentionPolicies([]);
    setWorkspaceDocs([]);
    setExceptions([]);
    setIntegrationBatches([]);
    setIntegrationBatchLines([]);
    setEventInbox([]);
    setEventOutbox([]);
    setNotifications([]);
    setAppSettings([]);
  }, []);

  // Public-only fetch (safe for anon on /careers — NEVER queries internal tables)
  const refreshPublicPublications = useCallback(async () => {
    setDataLoading(true);
    setLoadError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [hubRes, pubRes, contentRes] = await Promise.all([
        supabase.from('hubs').select('*').order('hub_id', { ascending: true }),
        supabase
          .from('web_publications')
          .select('*')
          .eq('status', 'PUBLISHED')
          .gte('valid_to', today)
          .order('published_at', { ascending: false }),
        supabase
          .from('web_contents')
          .select('*')
          .eq('status', 'PUBLISHED')
          .order('created_at', { ascending: false }),
      ]);

      if (!hubRes.error && hubRes.data) setHubs(hubRes.data.map(M.mapHub));
      if (!pubRes.error && pubRes.data) setWebPublications(pubRes.data.map(M.mapWebPublication));
      if (!contentRes.error && contentRes.data) setWebContents(contentRes.data.map(M.mapWebContent));
    } catch (err) {
      setLoadError(formatSupabaseError(err, 'Không thể tải danh sách tin tuyển dụng công khai.'));
    } finally {
      setDataLoading(false);
    }
  }, []);

  // Full authenticated fetch
  const refreshAll = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const activeSession = sessionData.session;
    setSession(activeSession);

    if (!activeSession) {
      setActorContext(null);
      clearInternalState();
      await refreshPublicPublications();
      return;
    }

    setDataLoading(true);
    setLoadError(null);
    try {
      const ctx = await fetchActorContext();
      setActorContext(ctx);

      if (!ctx || ctx.roleId === 'REVOKED' || ctx.roleId === 'UNMAPPED') {
        clearInternalState();
        await refreshPublicPublications();
        return;
      }

      const [
        hubsR,
        customersR,
        contactsR,
        sitesR,
        campaignsR,
        reqsR,
        jdsR,
        jobCatR,
        skillsCatR,
        kpiR,
        webPubsR,
        pubDraftsR,
        webContentsR,
        webAssetsR,
        pubEventsR,
        personsR,
        consentsR,
        submissionsR,
        appsR,
        interviewApptsR,
        dupsR,
        mergesR,
        d1R,
        partnersR,
        pTermsR,
        pCapsR,
        allocsR,
        refsR,
        disputesR,
        attrDecsR,
        evidencesR,
        passportsR,
        pSkillsR,
        rubricsR,
        jvsR,
        jfResultsR,
        jfItemsR,
        jfReviewsR,
        qualR,
        cohortsR,
        cohortMemR,
        placementsR,
        plcTransR,
        empEventsR,
        checkpointsR,
        cpObsR,
        cpConcR,
        tasksR,
        casesR,
        caseEventsR,
        policiesR,
        appendicesR,
        feeRulesR,
        chargesR,
        chgDocsR,
        chgAdjsR,
        costsR,
        costAllocsR,
        snapsR,
        snapLinesR,
        snapAdjsR,
        usersR,
        approvalsR,
        roleAsgnR,
        scopeGrR,
        accessPolR,
        auditsR,
        dataReqsR,
        expReqsR,
        retentionPoliciesR,
        wsDocsR,
        excsR,
        batchesR,
        batchLinesR,
        inboxR,
        outboxR,
        notifsR,
        settingsR,
      ] = await Promise.all([
        safeSelect('hubs', { column: 'hub_id', ascending: true }),
        safeSelect('customers', { column: 'customer_id', ascending: true }),
        safeSelect('customer_contacts', { column: 'contact_id', ascending: true }),
        safeSelect('sites', { column: 'site_id', ascending: true }),
        safeSelect('campaigns', { column: 'campaign_id', ascending: true }),
        safeSelect('requisitions', { column: 'created_at', ascending: false }),
        safeSelect('jd_versions', { column: 'created_at', ascending: false }),
        safeSelect('job_catalog', { column: 'job_id', ascending: true }),
        safeSelect('skills_catalog', { column: 'skill_id', ascending: true }),
        safeSelect('kpi_targets', { column: 'created_at', ascending: false }),
        safeSelect('web_publications', { column: 'created_at', ascending: false }),
        safeSelect('publication_drafts', { column: 'created_at', ascending: false }),
        safeSelect('web_contents', { column: 'created_at', ascending: false }),
        safeSelect('web_assets', { column: 'created_at', ascending: false }),
        safeSelect('publication_events', { column: 'occurred_at', ascending: false }),
        safeSelect('persons', { column: 'created_at', ascending: false }),
        safeSelect('consents', { column: 'created_at', ascending: false }),
        safeSelect('application_submissions', { column: 'submitted_at', ascending: false }),
        safeSelect('applications', { column: 'created_at', ascending: false }),
        safeSelect('interview_appointments', { column: 'created_at', ascending: false }),
        safeSelect('duplicate_candidates', { column: 'created_at', ascending: false }),
        safeSelect('person_merge_history', { column: 'merged_at', ascending: false }),
        safeSelect('d1_proposals', { column: 'recorded_at', ascending: false }),
        safeSelect('partners', { column: 'partner_id', ascending: true }),
        safeSelect('partner_terms', { column: 'effective_from', ascending: false }),
        safeSelect('partner_capabilities', { column: 'capability_id', ascending: true }),
        safeSelect('allocations', { column: 'created_at', ascending: false }),
        safeSelect('referrals', { column: 'submitted_at', ascending: false }),
        safeSelect('source_disputes', { column: 'created_at', ascending: false }),
        safeSelect('attribution_decisions', { column: 'decided_at', ascending: false }),
        safeSelect('evidences', { column: 'created_at', ascending: false }),
        safeSelect('worker_passports', { column: 'updated_at', ascending: false }),
        safeSelect('passport_skills', { column: 'created_at', ascending: false }),
        safeSelect('job_rubrics', { column: 'created_at', ascending: false }),
        safeSelect('job_value_scores', { column: 'effective_at', ascending: false }),
        safeSelect('job_fit_results', { column: 'evaluated_at', ascending: false }),
        safeSelect('job_fit_result_items', { column: 'created_at', ascending: true }),
        safeSelect('job_fit_reviews', { column: 'reviewed_at', ascending: false }),
        safeSelect('quality_results', { column: 'assessed_at', ascending: false }),
        safeSelect('cohorts', { column: 'created_at', ascending: false }),
        safeSelect('cohort_members', { column: 'created_at', ascending: false }),
        safeSelect('placements', { column: 'created_at', ascending: false }),
        safeSelect('placement_transitions', { column: 'transitioned_at', ascending: false }),
        safeSelect('employment_events', { column: 'effective_at', ascending: false }),
        safeSelect('checkpoints', { column: 'due_date', ascending: true }),
        safeSelect('checkpoint_observations', { column: 'recorded_at', ascending: false }),
        safeSelect('checkpoint_conclusions', { column: 'concluded_at', ascending: false }),
        safeSelect('tasks', { column: 'due_at', ascending: true }),
        safeSelect('support_cases', { column: 'created_at', ascending: false }),
        safeSelect('case_events', { column: 'occurred_at', ascending: false }),
        safeSelect('contract_policies', { column: 'effective_from', ascending: false }),
        safeSelect('contract_appendices', { column: 'effective_from', ascending: false }),
        safeSelect('fee_rules', { column: 'effective_from', ascending: false }),
        safeSelect('charges', { column: 'created_at', ascending: false }),
        safeSelect('charge_documents', { column: 'issued_at', ascending: false }),
        safeSelect('charge_adjustments', { column: 'adjusted_at', ascending: false }),
        safeSelect('cost_records', { column: 'created_at', ascending: false }),
        safeSelect('cost_allocations', { column: 'created_at', ascending: false }),
        safeSelect('period_snapshots', { column: 'created_at', ascending: false }),
        safeSelect('snapshot_lines', { column: 'created_at', ascending: true }),
        safeSelect('snapshot_adjustments', { column: 'created_at', ascending: false }),
        safeSelect('nevanta_users', { column: 'user_id', ascending: true }),
        safeSelect('approvals', { column: 'requested_at', ascending: false }),
        safeSelect('role_assignments', { column: 'created_at', ascending: false }),
        safeSelect('scope_grants', { column: 'created_at', ascending: false }),
        safeSelect('access_policies', { column: 'created_at', ascending: false }),
        safeSelect('audit_logs', { column: 'seq', ascending: false }),
        safeSelect('data_requests', { column: 'created_at', ascending: false }),
        safeSelect('data_export_requests', { column: 'created_at', ascending: false }),
        safeSelect('retention_policies', { column: 'retention_policy_id', ascending: true }),
        safeSelect('workspace_documents', { column: 'last_synced_at', ascending: false }),
        safeSelect('exception_queue', { column: 'created_at', ascending: false }),
        safeSelect('integration_batches', { column: 'started_at', ascending: false }),
        safeSelect('integration_batch_lines', { column: 'line_no', ascending: true }),
        safeSelect('event_inbox', { column: 'received_at', ascending: false }),
        safeSelect('event_outbox', { column: 'created_at', ascending: false }),
        safeSelect('notifications', { column: 'created_at', ascending: false }),
        safeSelect('app_settings', { column: 'setting_key', ascending: true }),
      ]);

      setHubs(hubsR.map(M.mapHub));
      setCustomers(customersR.map(M.mapCustomer));
      setCustomerContacts(contactsR.map(M.mapCustomerContact));
      setSites(sitesR.map(M.mapSite));
      setCampaigns(campaignsR.map(M.mapCampaign));
      setRequisitions(reqsR.map(M.mapRequisition));
      setJdVersions(jdsR.map(M.mapJdVersion));
      setJobCatalog(jobCatR.map(M.mapJobCatalog));
      setSkillsCatalog(skillsCatR.map(M.mapSkillsCatalog));
      setKpiTargets(kpiR.map(M.mapKpiTarget));
      setWebPublications(webPubsR.map(M.mapWebPublication));
      setPublicationDrafts(pubDraftsR.map(M.mapPublicationDraft));
      setWebContents(webContentsR.map(M.mapWebContent));
      setWebAssets(webAssetsR.map(M.mapWebAsset));
      setPublicationEvents(pubEventsR.map(M.mapPublicationEvent));
      setPersons(personsR.map(M.mapPerson));
      setConsents(consentsR.map(M.mapConsent));
      setSubmissions(submissionsR.map(M.mapSubmission));
      setApplications(appsR.map(M.mapApplication));
      setInterviewAppointments(interviewApptsR.map(M.mapInterviewAppointment));
      setDuplicates(dupsR.map(M.mapDuplicateCandidate));
      setMergeHistory(mergesR.map(M.mapMergeHistory));
      setD1Proposals(d1R.map(M.mapD1Proposal));
      setPartners(partnersR.map(M.mapPartner));
      setPartnerTerms(pTermsR.map(M.mapPartnerTerm));
      setPartnerCapabilities(pCapsR.map(M.mapPartnerCapability));
      setAllocations(allocsR.map(M.mapAllocation));
      setReferrals(refsR.map(M.mapReferral));
      setDisputes(disputesR.map(M.mapSourceDispute));
      setAttributionDecisions(attrDecsR.map(M.mapAttributionDecision));
      setEvidences(evidencesR.map(M.mapEvidence));
      setPassports(passportsR.map((r) => M.mapWorkerPassport(r, pSkillsR)));
      setRubrics(rubricsR.map(M.mapJobRubric));
      setJobValueScores(jvsR.map(M.mapJobValueScore));
      setJobFitResults(jfResultsR.map((r) => M.mapJobFitResult(r, jfItemsR)));
      setJobFitReviews(jfReviewsR.map(M.mapJobFitReview));
      setQualityResults(qualR.map(M.mapQualityResult));
      setCohorts(cohortsR.map(M.mapCohort));
      setCohortMembers(cohortMemR.map(M.mapCohortMember));
      setPlacements(placementsR.map(M.mapPlacement));
      setPlacementTransitions(plcTransR.map(M.mapPlacementTransition));
      setEmploymentEvents(empEventsR.map(M.mapEmploymentEvent));
      setCheckpoints(checkpointsR.map((r) => M.mapCheckpoint(r, cpObsR)));
      setCheckpointConclusions(cpConcR.map(M.mapCheckpointConclusion));
      setTasks(tasksR.map(M.mapTask));
      setSupportCases(casesR.map(M.mapSupportCase));
      setCaseEvents(caseEventsR.map(M.mapCaseEvent));
      setContractPolicies(policiesR.map(M.mapContractPolicy));
      setAppendices(appendicesR.map(M.mapContractAppendix));
      setFeeRules(feeRulesR.map(M.mapFeeRule));
      setCharges(chargesR.map(M.mapCharge));
      setChargeDocuments(chgDocsR.map(M.mapChargeDocument));
      setChargeAdjustments(chgAdjsR.map(M.mapChargeAdjustment));
      setCosts(costsR.map(M.mapCostRecord));
      setCostAllocations(costAllocsR.map(M.mapCostAllocation));
      setSnapshots(snapsR.map((r) => M.mapPeriodSnapshot(r, snapLinesR)));
      setSnapshotAdjustments(snapAdjsR.map(M.mapSnapshotAdjustment));
      setNevantaUsers(usersR.map(M.mapNevantaUser));
      setApprovals(approvalsR.map(M.mapApproval));
      setRoleAssignments(roleAsgnR.map(M.mapRoleAssignment));
      setScopeGrants(scopeGrR.map(M.mapScopeGrant));
      setAccessPolicies(accessPolR.map(M.mapAccessPolicy));
      setAuditLogs(auditsR.map(M.mapAuditLog));
      setDataRequests(dataReqsR.map(M.mapDataRequest));
      setExportRequests(expReqsR.map(M.mapExportRequest));
      setRetentionPolicies(retentionPoliciesR.map(M.mapRetentionPolicy));
      setWorkspaceDocs(wsDocsR.map(M.mapWorkspaceDoc));
      setExceptions(excsR.map(M.mapException));
      setIntegrationBatches(batchesR.map(M.mapIntegrationBatch));
      setIntegrationBatchLines(batchLinesR.map(M.mapIntegrationBatchLine));
      setEventInbox(inboxR.map(M.mapEventInbox));
      setEventOutbox(outboxR.map(M.mapEventOutbox));
      setNotifications(notifsR.map(M.mapNotification));
      setAppSettings(settingsR.map(M.mapAppSetting));
    } catch (err) {
      setLoadError(formatSupabaseError(err, 'Không thể đồng bộ dữ liệu từ Supabase Cloud.'));
    } finally {
      setDataLoading(false);
    }
  }, [clearInternalState, refreshPublicPublications]);

  // Keep latest refreshAll ref for auth listener
  const refreshAllRef = useRef(refreshAll);
  refreshAllRef.current = refreshAll;

  useEffect(() => {
    let mounted = true;
    (async () => {
      await refreshAllRef.current();
      if (mounted) setAuthLoading(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      void refreshAllRef.current();
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const isAuthenticated = Boolean(
    session &&
      actorContext &&
      actorContext.roleId !== 'ANON' &&
      actorContext.roleId !== 'REVOKED' &&
      actorContext.roleId !== 'UNMAPPED'
  );

  const currentRole: RoleProfile = useMemo(
    () => (actorContext ? roleProfileFromContext(actorContext) : ANON_PROFILE),
    [actorContext]
  );

  const act03Absent = actorContext?.act03Absent ?? false;
  const i18LegalApproved = actorContext?.i18LegalApproved ?? false;

  const isHubVisible = useCallback(
    (hubId: string) => {
      if (!actorContext || actorContext.hubScope.length === 0) return false;
      return actorContext.hubScope.includes('ALL') || actorContext.hubScope.includes(hubId);
    },
    [actorContext]
  );

  // Generic RPC invoker with error normalization + automatic reload
  const callRpc = useCallback(
    async <T = Record<string, unknown>>(
      fnName: string,
      params: Record<string, unknown>,
      successMsg: string | ((res: Record<string, unknown>) => string),
      mapData?: (res: Record<string, unknown>) => T,
      options?: { publicOnly?: boolean }
    ): Promise<ActionResult<T>> => {
      try {
        const { data, error } = await supabase.rpc(fnName, params);
        if (error) {
          return { ok: false, message: formatSupabaseError(error) };
        }
        const res = unwrapRpcObject(data);
        if (res.ok === false) {
          return {
            ok: false,
            message: String(res.message || 'Thao tác bị từ chối bởi quy tắc hệ thống.'),
            errorCode: res.error_code ? String(res.error_code) : undefined,
          };
        }
        if (options?.publicOnly) {
          await refreshPublicPublications();
        } else {
          await refreshAll();
        }
        return {
          ok: true,
          message: typeof successMsg === 'function' ? successMsg(res) : successMsg,
          data: mapData ? mapData(res) : (res as unknown as T),
        };
      } catch (err) {
        return { ok: false, message: formatSupabaseError(err) };
      }
    },
    [refreshAll, refreshPublicPublications]
  );

  // -------------------------------------------------------------------------
  // Auth & Role Actions
  // -------------------------------------------------------------------------
  const signIn = useCallback(
    async (email: string, password: string): Promise<ActionResult<ActorContext | null>> => {
      const res = await signInWithPassword(email, password);
      if (res.ok) {
        await refreshAll();
      }
      return { ok: res.ok, message: res.message, data: res.actorContext ?? null };
    },
    [refreshAll]
  );

  const handleSignOut = useCallback(async () => {
    await authSignOut();
    setActorContext(null);
    clearInternalState();
    await refreshPublicPublications();
  }, [clearInternalState, refreshPublicPublications]);

  const setRole = useCallback(
    async (profileIdOrRoleId: ActorRoleId | string): Promise<ActionResult> => {
      const res = await switchUatRole(profileIdOrRoleId);
      if (res.ok) {
        await refreshAll();
      }
      return { ok: res.ok, message: res.message, data: res.actorContext };
    },
    [refreshAll]
  );

  const setAppSetting = useCallback(
    (key: string, value: Record<string, unknown>) =>
      callRpc('rpc_set_app_setting', { p_key: key, p_value: value }, `Đã cập nhật tham số ${key}.`),
    [callRpc]
  );

  const setAct03Absent = useCallback(
    (absent: boolean) =>
      setAppSetting('act03_absent', { enabled: absent }),
    [setAppSetting]
  );

  const setI18LegalApproved = useCallback(
    (approved: boolean) =>
      setAppSetting('i18_legal_approved', { approved }),
    [setAppSetting]
  );

  // -------------------------------------------------------------------------
  // PII Vault
  // -------------------------------------------------------------------------
  const ingestPersonPii: NevantaStoreValue['ingestPersonPii'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_ingest_person_pii',
        {
          p_person_id: payload.personId,
          p_phone: payload.phone,
          p_national_id: payload.nationalId,
          p_address: payload.address ?? null,
        },
        `Đã mã hóa và lưu PII vào Vault cho ${payload.personId}.`,
        (res) => ({
          personId: String(res.person_id ?? payload.personId),
          phoneMasked: String(res.phone_masked ?? ''),
          nationalIdMasked: String(res.national_id_masked ?? ''),
        })
      ),
    [callRpc]
  );

  const revealPersonPii: NevantaStoreValue['revealPersonPii'] = useCallback(
    async (personId, reason = 'OPERATIONAL_VERIFICATION') => {
      try {
        const { data, error } = await supabase.rpc('rpc_reveal_person_pii', {
          p_person_id: personId,
          p_reason: reason,
        });
        if (error) return { ok: false, message: formatSupabaseError(error) };
        const res = unwrapRpcObject(data);
        if (res.ok === false) {
          return {
            ok: false,
            message: String(res.message || 'Không thể giải mã PII Vault.'),
            errorCode: res.error_code ? String(res.error_code) : undefined,
          };
        }
        return {
          ok: true,
          message: `Đã giải mã PII cho ${personId} (đã ghi Audit Log).`,
          data: {
            personId: String(res.person_id ?? personId),
            phone: String(res.phone ?? ''),
            nationalId: String(res.national_id ?? ''),
            address: res.address ? String(res.address) : null,
          },
        };
      } catch (err) {
        return { ok: false, message: formatSupabaseError(err) };
      }
    },
    []
  );

  // -------------------------------------------------------------------------
  // Subsystem 1 & 2: CRM, Catalogs & Web
  // -------------------------------------------------------------------------
  const upsertCrmEntity: NevantaStoreValue['upsertCrmEntity'] = useCallback(
    (entityType, payload) =>
      callRpc(
        'rpc_upsert_crm_entity',
        { p_entity_type: entityType, p_payload: payload },
        (res) => `Đã lưu ${entityType} (${String(res.entity_id ?? '')}).`,
        (res) => ({
          entityType: String(res.entity_type ?? entityType),
          entityId: String(res.entity_id ?? ''),
        })
      ),
    [callRpc]
  );

  const createJdVersion: NevantaStoreValue['createJdVersion'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_create_jd_version',
        {
          p_requisition_id: payload.requisitionId,
          p_title_vi: payload.titleVi,
          p_title_en: payload.titleEn,
          p_salary_range: payload.salaryRange,
          p_shift_pattern: payload.shiftPattern,
          p_requirements: payload.requirements,
          p_benefits: payload.benefits,
          p_internal_notes: payload.internalNotes,
          p_change_summary: payload.changeSummary,
          p_source_doc_id: payload.sourceDocId ?? null,
        },
        (res) => `Đã tạo ${String(res.jd_version_id)} (Chờ xác nhận ACT-03).`,
        (res) => ({
          jdVersionId: String(res.jd_version_id),
          versionNumber: Number(res.version_number ?? 1),
        })
      ),
    [callRpc]
  );

  const confirmJdVersion = useCallback(
    (jdVersionId: string) =>
      callRpc(
        'rpc_confirm_jd_version',
        { p_jd_version_id: jdVersionId },
        `Đã xác nhận ${jdVersionId} thành công.`
      ),
    [callRpc]
  );

  const toggleRequisitionStatus = useCallback(
    (requisitionId: string, status: RequisitionStatus) =>
      callRpc(
        'rpc_toggle_requisition_status',
        { p_requisition_id: requisitionId, p_status: status },
        (res) =>
          `Đã cập nhật ${requisitionId} -> ${status} (thu hồi ${Number(res.revoked_publications ?? 0)} tin web, đóng ${Number(res.closed_allocations ?? 0)} phân đơn VMS).`
      ),
    [callRpc]
  );

  const createPublicationDraft: NevantaStoreValue['createPublicationDraft'] = useCallback(
    (jdVersionId, allowedFields, payload = {}) =>
      callRpc(
        'rpc_create_publication_draft',
        {
          p_jd_version_id: jdVersionId,
          p_allowed_fields: allowedFields,
          p_payload: payload,
        },
        (res) => `Đã tạo bản nháp công bố ${String(res.draft_id)}.`,
        (res) => ({ draftId: String(res.draft_id) })
      ),
    [callRpc]
  );

  const upsertCatalog: NevantaStoreValue['upsertCatalog'] = useCallback(
    (catalogType, payload) =>
      callRpc(
        'rpc_upsert_catalog',
        { p_catalog_type: catalogType, p_payload: payload },
        (res) => `Đã cập nhật danh mục ${catalogType} (${String(res.item_id)}).`,
        (res) => ({ itemId: String(res.item_id) })
      ),
    [callRpc]
  );

  const manageKpiTarget: NevantaStoreValue['manageKpiTarget'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_approve_kpi_target',
        { p_action: action, p_payload: payload },
        (res) =>
          action === 'APPROVE'
            ? `Đã phê duyệt chỉ tiêu KPI ${String(res.target_id)}.`
            : `Đã tạo dự thảo chỉ tiêu KPI ${String(res.target_id)} (DRAFT).`,
        (res) => ({
          targetId: String(res.target_id),
          status: String(res.status),
        })
      ),
    [callRpc]
  );

  const manageWebPublication: NevantaStoreValue['manageWebPublication'] = useCallback(
    (publicationId, action, payload = {}) =>
      callRpc(
        'rpc_publish_web_listing',
        { p_publication_id: publicationId, p_action: action, p_payload: payload },
        (res) => `Thực thi ${action} thành công (${String(res.publication_id)} -> ${String(res.status)}).`,
        (res) => ({
          publicationId: String(res.publication_id),
          status: String(res.status),
        })
      ),
    [callRpc]
  );

  const publishWebListing = useCallback(
    (publicationId: string) => {
      const action =
        currentRole.roleId === 'ACT-12'
          ? 'PUBLISH'
          : currentRole.roleId === 'ACT-11'
            ? 'LEGAL_APPROVE'
            : 'SUBMIT_REVIEW';
      return manageWebPublication(publicationId, action);
    },
    [currentRole.roleId, manageWebPublication]
  );

  const submitPublicApplication: NevantaStoreValue['submitPublicApplication'] = useCallback(
    async (payload) => {
      if (!payload.consentGranted) {
        return {
          ok: false,
          message: 'Bắt buộc chấp thuận chính sách dữ liệu cá nhân (I18) trước khi nộp hồ sơ.',
        };
      }
      // Client-side file safety guard (also enforced server-side in RPC)
      const fileName = payload.fileMeta?.fileName ?? '';
      const sizeBytes = payload.fileMeta?.sizeBytes ?? 0;
      const sampleText = payload.fileMeta?.sampleText ?? '';
      if (fileName) {
        const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
        if (!['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'].includes(ext)) {
          return { ok: false, message: 'Định dạng tệp CV không được hỗ trợ.' };
        }
        if (sizeBytes > 5 * 1024 * 1024) {
          return { ok: false, message: 'Dung lượng tệp vượt quá giới hạn 5MB.' };
        }
        if (
          sampleText.toUpperCase().includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE') ||
          fileName.toLowerCase().includes('eicar')
        ) {
          return {
            ok: false,
            message: 'Tệp đính kèm chứa chữ ký mã độc (EICAR) — từ chối tiếp nhận.',
          };
        }
      }

      const idemKey =
        payload.idempotencyKey?.trim() ||
        `idem-${payload.publicationId}-${payload.phone.replace(/\D/g, '').slice(-6)}`;

      return callRpc(
        'rpc_submit_public_application',
        {
          p_publication_id: payload.publicationId,
          p_full_name: payload.fullName,
          p_phone: payload.phone,
          p_consent_accepted: payload.consentGranted,
          p_idempotency_key: idemKey,
          p_locale: payload.locale ?? locale,
          p_notice_version: payload.noticeVersion ?? 'I18-v1.0',
          p_file_meta: payload.fileMeta ?? {},
        },
        (res) =>
          res.duplicate
            ? `Yêu cầu trùng khóa idempotency (${idemKey}) — trả lại mã biên nhận cũ ${String(res.receipt_id)}.`
            : `Nộp hồ sơ thành công! Mã biên nhận: ${String(res.receipt_id)}`,
        (res) => ({
          receiptId: String(res.receipt_id),
          submissionId: String(res.submission_id),
          correlationId: String(res.correlation_id ?? ''),
          duplicate: Boolean(res.duplicate),
        }),
        { publicOnly: !isAuthenticated }
      );
    },
    [callRpc, isAuthenticated, locale]
  );

  // -------------------------------------------------------------------------
  // Subsystem 3: ATS & Onsite D1
  // -------------------------------------------------------------------------
  const verifyPersonAndApplication: NevantaStoreValue['verifyPersonAndApplication'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_verify_person_and_application',
        {
          p_submission_id: payload.submissionId,
          p_person_id: payload.personId ?? null,
          p_full_name: payload.fullName ?? null,
          p_phone: payload.phone ?? null,
          p_national_id: payload.nationalId ?? null,
          p_date_of_birth: payload.dateOfBirth ?? null,
          p_gender: payload.gender ?? 'Nam',
          p_hub_id: payload.hubId ?? null,
        },
        (res) => `Đã xác minh & liên kết hồ sơ ${String(res.application_id)} (${String(res.verification_status)}).`,
        (res) => ({
          personId: String(res.person_id),
          applicationId: String(res.application_id),
          duplicateCandidateId: res.duplicate_candidate_id ? String(res.duplicate_candidate_id) : undefined,
        })
      ),
    [callRpc]
  );

  const advanceApplicationStatus: NevantaStoreValue['advanceApplicationStatus'] = useCallback(
    (applicationId, toStatus, note = '', payload = {}) =>
      callRpc(
        'rpc_advance_application',
        {
          p_application_id: applicationId,
          p_to_status: toStatus,
          p_note: note,
          p_payload: payload,
        },
        `Đã chuyển hồ sơ ${applicationId} sang ${toStatus}.`
      ),
    [callRpc]
  );

  const migrateApplicationJd: NevantaStoreValue['migrateApplicationJd'] = useCallback(
    (applicationId, targetJdVersionId, reason) =>
      callRpc(
        'rpc_migrate_application_jd',
        {
          p_application_id: applicationId,
          p_to_jd_version_id: targetJdVersionId,
          p_reason: reason,
        },
        `Đã chuyển ${applicationId} sang ${targetJdVersionId} và giữ nguyên lịch sử JD cũ.`
      ),
    [callRpc]
  );

  const resolveDuplicate: NevantaStoreValue['resolveDuplicate'] = useCallback(
    (candidateId, decision, reason = '') =>
      callRpc(
        'rpc_resolve_duplicate',
        { p_candidate_id: candidateId, p_decision: decision, p_reason: reason },
        `Đã cập nhật trạng thái trùng ${candidateId} -> ${decision}.`,
        (res) => ({
          mergeId: res.merge_id ? String(res.merge_id) : undefined,
          disputeId: res.dispute_id ? String(res.dispute_id) : undefined,
        })
      ),
    [callRpc]
  );

  const revertMerge: NevantaStoreValue['revertMerge'] = useCallback(
    (mergeId, reason) =>
      callRpc(
        'rpc_revert_merge',
        { p_merge_id: mergeId, p_reason: reason },
        `Đã tách hoàn tác lịch sử gộp ${mergeId}.`
      ),
    [callRpc]
  );

  const createD1Proposal: NevantaStoreValue['createD1Proposal'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_create_d1_proposal',
        {
          p_application_id: payload.applicationId,
          p_proposed_d1_date: payload.proposedD1Date,
          p_on_behalf_of: payload.onBehalfOfMeta.onBehalfOf,
          p_intake_channel: payload.onBehalfOfMeta.intakeChannel,
          p_evidence_id: payload.onBehalfOfMeta.evidenceId ?? null,
          p_batch_code: payload.batchCode ?? null,
          p_shift: payload.shift ?? 'Ca ngày',
          p_idempotency_key: payload.idempotencyKey ?? null,
        },
        (res) => `Đã lập đề nghị D1 ${String(res.proposal_id)} chờ Điều phối Hub kiểm tra chéo.`,
        (res) => ({ proposalId: String(res.proposal_id) })
      ),
    [callRpc]
  );

  const decideD1Proposal: NevantaStoreValue['decideD1Proposal'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_decide_d1_proposal',
        {
          p_proposal_id: payload.proposalId,
          p_decision: payload.decision,
          p_reason: payload.reason ?? '',
          p_override_d1_date: payload.overrideD1Date ?? null,
          p_idempotency_key: payload.idempotencyKey ?? null,
        },
        (res) =>
          payload.decision === 'APPROVED'
            ? `Đã duyệt D1 ${payload.proposalId} (Maker-Checker) & tạo placement ${String(res.placement_id ?? '')}.`
            : `Đã từ chối đề nghị D1 ${payload.proposalId}.`,
        (res) => ({
          placementId: res.placement_id ? String(res.placement_id) : undefined,
          duplicate: Boolean(res.duplicate),
        })
      ),
    [callRpc]
  );

  const approveD1Proposal = useCallback(
    (proposalId: string, overrideD1Date?: string, idempotencyKey?: string) =>
      decideD1Proposal({ proposalId, decision: 'APPROVED', overrideD1Date, idempotencyKey }),
    [decideD1Proposal]
  );

  const rejectD1Proposal = useCallback(
    (proposalId: string, reason: string) =>
      decideD1Proposal({ proposalId, decision: 'REJECTED', reason }),
    [decideD1Proposal]
  );

  // -------------------------------------------------------------------------
  // Subsystem 4: VMS Partners
  // -------------------------------------------------------------------------
  const createPartnerTerm: NevantaStoreValue['createPartnerTerm'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_create_partner_term',
        {
          p_partner_id: payload.partnerId,
          p_fee_rate: payload.feeRate,
          p_effective_from: payload.effectiveFrom,
          p_effective_to: payload.effectiveTo ?? null,
          p_payment_terms: payload.paymentTerms ?? 'D1_CONFIRMED',
          p_partner_payload: payload.partnerPayload ?? null,
        },
        (res) => `Đã lưu điều khoản đối tác ${String(res.partner_term_id)}.`,
        (res) => ({
          partnerTermId: String(res.partner_term_id),
          partnerId: String(res.partner_id),
        })
      ),
    [callRpc]
  );

  const createAllocation: NevantaStoreValue['createAllocation'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_create_allocation',
        {
          p_requisition_id: payload.requisitionId,
          p_partner_id: payload.partnerId,
          p_target_quota: payload.targetQuota,
          p_due_at: payload.dueAt ?? null,
          p_partner_term_id: payload.partnerTermId ?? null,
        },
        (res) => `Đã phân bổ chỉ tiêu ${String(res.allocation_id)} cho đối tác ${payload.partnerId}.`,
        (res) => ({ allocationId: String(res.allocation_id) })
      ),
    [callRpc]
  );

  const recordReferral: NevantaStoreValue['recordReferral'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_record_referral',
        {
          p_allocation_id: payload.allocationId,
          p_person_id: payload.personId,
          p_evidence_id: payload.evidenceId,
          p_intake_point: payload.intakePoint ?? 'VMS_INTERNAL',
        },
        (res) =>
          res.routed_to_exception
            ? `Đơn đã đóng/tạm dừng — lượt giới thiệu được đẩy vào Hàng chờ ngoại lệ (${String(res.exception_id)}).`
            : `Đã ghi nhận giới thiệu ${String(res.referral_id)}${res.dispute_id ? ` (tự động mở tranh chấp ${String(res.dispute_id)})` : ''}.`,
        (res) => ({
          referralId: res.referral_id ? String(res.referral_id) : undefined,
          disputeId: res.dispute_id ? String(res.dispute_id) : undefined,
          routedToException: Boolean(res.routed_to_exception),
        })
      ),
    [callRpc]
  );

  const openSourceDispute: NevantaStoreValue['openSourceDispute'] = useCallback(
    (personId, requisitionId, partnerIds, reason = 'Trùng nguồn ứng viên') =>
      callRpc(
        'rpc_open_source_dispute',
        {
          p_person_id: personId,
          p_requisition_id: requisitionId,
          p_partner_ids: partnerIds,
          p_reason: reason,
        },
        (res) => `Đã mở tranh chấp ${String(res.dispute_id)} và tạm dừng phí liên quan (ON_HOLD).`,
        (res) => ({ disputeId: String(res.dispute_id) })
      ),
    [callRpc]
  );

  const decideSourceDispute: NevantaStoreValue['decideSourceDispute'] = useCallback(
    (disputeId, winnerPartnerId, reason, action = 'APPROVE', evidenceId, ruleVersionId) =>
      callRpc(
        'rpc_decide_source_dispute',
        {
          p_dispute_id: disputeId,
          p_action: action,
          p_winner_partner_id: winnerPartnerId || null,
          p_reason: reason,
          p_evidence_id: evidenceId ?? null,
          p_rule_version_id: ruleVersionId ?? null,
        },
        action === 'REOPEN'
          ? `Đã mở lại tranh chấp ${disputeId}.`
          : action === 'ASSESS'
            ? `Đã ghi nhận thẩm định tranh chấp ${disputeId} (${winnerPartnerId}).`
            : `Đã chốt ${winnerPartnerId} thắng quyền nguồn trên ${disputeId}.`
      ),
    [callRpc]
  );

  const transferAttributionToCommercial: NevantaStoreValue['transferAttributionToCommercial'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_transfer_attribution_to_commercial',
        {
          p_dispute_id: payload.disputeId ?? null,
          p_referral_id: payload.referralId ?? null,
        },
        (res) => `Đã chuyển quyền nguồn sang Thương mại -> tạo khoản phải trả ${String(res.charge_id)}.`,
        (res) => ({ chargeId: res.charge_id ? String(res.charge_id) : undefined })
      ),
    [callRpc]
  );

  // -------------------------------------------------------------------------
  // Subsystem 5: Worker Passport, Rubric, Job Fit & Quality
  // -------------------------------------------------------------------------
  const upsertPassportSkill: NevantaStoreValue['upsertPassportSkill'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_upsert_passport_skill',
        {
          p_person_id: payload.personId,
          p_skill_code: payload.skillCode,
          p_skill_name: payload.skillName,
          p_level: payload.level,
          p_evidence_id: payload.evidenceId ?? null,
          p_verify: Boolean(payload.verify),
          p_evidence_payload: payload.evidencePayload ?? null,
        },
        (res) => `Đã cập nhật kỹ năng trên Hộ chiếu ${String(res.passport_id)}.`,
        (res) => ({
          passportId: String(res.passport_id),
          passportSkillId: String(res.passport_skill_id),
          evidenceId: res.evidence_id ? String(res.evidence_id) : undefined,
        })
      ),
    [callRpc]
  );

  const manageRubric: NevantaStoreValue['manageRubric'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_update_rubric',
        { p_action: action, p_payload: payload },
        `Đã thực thi ${action} trên Rubric.`,
        (res) => ({
          rubricId: res.rubric_id ? String(res.rubric_id) : undefined,
          status: res.status ? String(res.status) : undefined,
          jobValueId: res.job_value_id ? String(res.job_value_id) : undefined,
        })
      ),
    [callRpc]
  );

  const updateRubricWeights: NevantaStoreValue['updateRubricWeights'] = useCallback(
    (rubricId, weights) =>
      manageRubric('UPDATE_WEIGHTS', {
        rubric_id: rubricId,
        skill_weight: weights.skillWeight,
        effort_weight: weights.effortWeight,
        responsibility_weight: weights.responsibilityWeight,
        condition_weight: weights.conditionWeight,
      }),
    [manageRubric]
  );

  const runJobFitWhitelist: NevantaStoreValue['runJobFitWhitelist'] = useCallback(
    (applicationId, ruleSetId) =>
      callRpc(
        'rpc_run_job_fit',
        { p_application_id: applicationId, p_rule_set_id: ruleSetId ?? null },
        (res) =>
          `Đã chấm Job Fit qua View Whitelist HC-04: ${Number(res.total_score ?? 0)}đ (${String(res.recommendation)}, loại ${Number(res.excluded_count ?? 0)} chứng cứ không hợp lệ).`,
        (res) => ({ fitId: String(res.fit_id) })
      ),
    [callRpc]
  );

  const reviewJobFit: NevantaStoreValue['reviewJobFit'] = useCallback(
    (fitId, recommendation, note) =>
      callRpc(
        'rpc_review_job_fit',
        { p_fit_id: fitId, p_recommendation: recommendation, p_reason: note },
        `Đã lưu đánh giá lại Job Fit ${fitId} -> ${recommendation} (giữ nguyên điểm gốc).`
      ),
    [callRpc]
  );

  const recordQualityResult: NevantaStoreValue['recordQualityResult'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_record_quality_result',
        {
          p_application_id: payload.applicationId,
          p_quality_rule_id: payload.qualityRuleId ?? null,
          p_doc_completeness: payload.docCompleteness ?? 95,
          p_sla_compliance: payload.slaCompliance ?? 95,
          p_grade: payload.grade ?? 'A',
        },
        (res) => `Đã lưu kết quả chất lượng tuyển dụng ${String(res.quality_result_id)}.`,
        (res) => ({ qualityResultId: String(res.quality_result_id) })
      ),
    [callRpc]
  );

  // -------------------------------------------------------------------------
  // Subsystem 6: Employment Dx / K03 / Support
  // -------------------------------------------------------------------------
  const generateDxSchedule: NevantaStoreValue['generateDxSchedule'] = useCallback(
    (placementId) =>
      callRpc(
        'rpc_generate_dx_schedule',
        { p_placement_id: placementId },
        `Đã sinh lịch mốc D7/D30/D60/D90 cho ${placementId}.`,
        (res) => ({
          checkpointIds: Array.isArray(res.checkpoint_ids) ? res.checkpoint_ids.map(String) : [],
        })
      ),
    [callRpc]
  );

  const recordEmploymentEvent: NevantaStoreValue['recordEmploymentEvent'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_record_employment_event',
        {
          p_placement_id: payload.placementId,
          p_event_type: payload.eventType,
          p_effective_date: payload.effectiveDate,
          p_evidence_id: payload.evidenceId ?? null,
          p_note: payload.note ?? '',
        },
        (res) =>
          res.adjustment_id
            ? `Đã ghi nhận ${payload.eventType} và tự động sinh hoàn phí bảo hành (${String(res.adjustment_id)}).`
            : `Đã ghi nhận sự kiện việc làm ${payload.eventType}.`,
        (res) => ({
          eventId: String(res.event_id),
          adjustmentId: res.adjustment_id ? String(res.adjustment_id) : undefined,
        })
      ),
    [callRpc]
  );

  const transferPlacement: NevantaStoreValue['transferPlacement'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_transfer_placement',
        {
          p_old_placement_id: payload.oldPlacementId,
          p_new_site_id: payload.newSiteId,
          p_new_requisition_id: payload.newRequisitionId ?? null,
          p_reason: payload.reason ?? 'Chuyển xưởng nội bộ',
        },
        (res) =>
          res.same_customer
            ? `Đã chuyển xưởng cùng khách hàng -> ${String(res.new_placement_id)} (bảo toàn K03A & D1 gốc theo A05-3).`
            : `Đã chuyển sang khách hàng khác -> ${String(res.new_placement_id)} (không giữ K03A khách cũ).`,
        (res) => ({
          newPlacementId: String(res.new_placement_id),
          sameCustomer: Boolean(res.same_customer),
          k03aPreserved: Boolean(res.k03a_preserved),
        })
      ),
    [callRpc]
  );

  const recordCheckpointObservation: NevantaStoreValue['recordCheckpointObservation'] = useCallback(
    (checkpointId, observation) =>
      callRpc(
        'rpc_record_checkpoint_observation',
        {
          p_checkpoint_id: checkpointId,
          p_observer_type: observation.observerType,
          p_working_at_original_customer: observation.workingAtOriginalCustomer,
          p_working_anywhere: observation.workingAnywhere,
          p_has_verified_evidence: observation.hasVerifiedEvidence,
          p_on_behalf_of: observation.onBehalfOfMeta.onBehalfOf,
          p_intake_channel: observation.onBehalfOfMeta.intakeChannel,
          p_note: observation.note,
          p_evidence_id: observation.evidenceId ?? observation.onBehalfOfMeta.evidenceId ?? null,
          p_effective_date: observation.employmentEffectiveDate ?? null,
          p_end_date: observation.employmentEndDate ?? null,
        },
        (res) => `Đã ghi nhận quan sát ${observation.observerType} -> ${String(res.reconciliation_mode)}.`
      ),
    [callRpc]
  );

  const concludeCheckpointManual: NevantaStoreValue['concludeCheckpointManual'] = useCallback(
    (checkpointId, k03aStatus, k03bStatus, note, isCorrection = false) =>
      callRpc(
        'rpc_conclude_checkpoint_manual',
        {
          p_checkpoint_id: checkpointId,
          p_k03a_status: k03aStatus,
          p_k03b_status: k03bStatus,
          p_note: note,
          p_is_correction: isCorrection,
        },
        `Đã chốt kết luận K03A=${k03aStatus}, K03B=${k03bStatus} cho ${checkpointId}.`
      ),
    [callRpc]
  );

  const manageSupportCase: NevantaStoreValue['manageSupportCase'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_manage_support_case',
        { p_action: action, p_payload: payload },
        (res) => `Đã cập nhật vụ việc hỗ trợ ${String(res.case_id)} (${String(res.status)}).`,
        (res) => ({
          caseId: String(res.case_id),
          status: String(res.status),
        })
      ),
    [callRpc]
  );

  const approveSupportServicePurchase = useCallback(
    (caseId: string, amount?: number) =>
      callRpc(
        'rpc_approve_support_service_cost',
        { p_case_id: caseId, p_amount: amount ?? null },
        (res) => `Đã duyệt chi hỗ trợ (${String(res.voucher_code)}) và hạch toán vào NEVANTA.`
      ),
    [callRpc]
  );

  // -------------------------------------------------------------------------
  // Subsystem 7: Commercial, Costs & Snapshots
  // -------------------------------------------------------------------------
  const manageFeeRule: NevantaStoreValue['manageFeeRule'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_create_fee_rule',
        { p_action: action, p_payload: payload },
        `Đã thực thi ${action} quy tắc hợp đồng / phí.`,
        (res) => ({
          policyId: res.policy_id ? String(res.policy_id) : undefined,
          appendixId: res.appendix_id ? String(res.appendix_id) : undefined,
          feeRuleId: res.fee_rule_id ? String(res.fee_rule_id) : undefined,
        })
      ),
    [callRpc]
  );

  const createCharge: NevantaStoreValue['createCharge'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_create_charge',
        {
          p_direction: payload.direction,
          p_counterparty_id: payload.counterpartyId,
          p_counterparty_name: payload.counterpartyName,
          p_hub_id: payload.hubId,
          p_person_id: payload.personId,
          p_placement_id: payload.placementId ?? null,
          p_object_type: payload.objectType,
          p_object_ref_id: payload.objectRefId,
          p_fee_type: payload.feeType,
          p_milestone: payload.milestone,
          p_amount: payload.amount,
          p_fee_rule_id: payload.feeRuleId ?? null,
          p_partner_term_id: payload.partnerTermId ?? null,
        },
        (res) => `Đã tạo đề nghị phí ${String(res.charge_id)} (${String(res.entitlement_key)}).`,
        (res) => ({
          chargeId: String(res.charge_id),
          entitlementKey: String(res.entitlement_key),
        })
      ),
    [callRpc]
  );

  const updateChargeStatus: NevantaStoreValue['updateChargeStatus'] = useCallback(
    (chargeId, status, docNumber) =>
      callRpc(
        'rpc_update_charge_status',
        { p_charge_id: chargeId, p_status: status, p_doc_number: docNumber ?? null },
        `Đã chuyển ${chargeId} sang ${status}.`
      ),
    [callRpc]
  );

  const recordCost: NevantaStoreValue['recordCost'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_record_cost',
        {
          p_hub_id: payload.hubId,
          p_customer_id: payload.customerId ?? null,
          p_category: payload.category,
          p_description: payload.description,
          p_amount: payload.amount,
          p_borne_by: payload.borneBy,
          p_evidence_id: payload.evidenceId,
          p_period_code: payload.periodCode ?? 'Q1/2027',
          p_campaign_id: payload.campaignId ?? null,
          p_requisition_id: payload.requisitionId ?? null,
          p_case_id: payload.caseId ?? null,
        },
        (res) => `Đã ghi nhận chi phí ${String(res.cost_id)}.`,
        (res) => ({ costId: String(res.cost_id) })
      ),
    [callRpc]
  );

  const allocateCosts: NevantaStoreValue['allocateCosts'] = useCallback(
    (costId, periodCode = 'Q1/2027') =>
      callRpc(
        'rpc_allocate_costs',
        { p_cost_id: costId, p_period_code: periodCode },
        (res) =>
          `Đã phân bổ chi phí ${costId} (START=${Number(res.start_denominator ?? 1)}, RETENTION=${Number(res.retention_denominator ?? 1)}).`,
        (res) => ({
          allocationIds: Array.isArray(res.allocation_ids) ? res.allocation_ids.map(String) : [],
          startDenominator: Number(res.start_denominator ?? 1),
          retentionDenominator: Number(res.retention_denominator ?? 1),
        })
      ),
    [callRpc]
  );

  const createPeriodSnapshot: NevantaStoreValue['createPeriodSnapshot'] = useCallback(
    (periodCode, asOfDate, snapshotType, customerId) =>
      callRpc(
        'rpc_create_period_snapshot',
        {
          p_period_code: periodCode,
          p_as_of_date: asOfDate,
          p_snapshot_type: snapshotType,
          p_customer_id: customerId ?? null,
        },
        (res) => `Đã tạo bản chốt nháp ${String(res.snapshot_id)} (${snapshotType}).`,
        (res) => ({ snapshotId: String(res.snapshot_id) })
      ),
    [callRpc]
  );

  const lockPeriodSnapshot = useCallback(
    (snapshotId: string) =>
      callRpc(
        'rpc_lock_period_snapshot',
        { p_snapshot_id: snapshotId },
        (res) => `Đã khóa bất biến ${snapshotId} (LOCKED) và phát sự kiện INT-04 (${String(res.outbox_event_id ?? '')}).`
      ),
    [callRpc]
  );

  const createSnapshotAdjustment: NevantaStoreValue['createSnapshotAdjustment'] = useCallback(
    (parentSnapshotId, reason, metricCode, newValueLabel, newNumericValue) =>
      callRpc(
        'rpc_create_snapshot_adjustment',
        {
          p_parent_snapshot_id: parentSnapshotId,
          p_reason: reason,
          p_metric_code: metricCode,
          p_new_value_label: newValueLabel,
          p_new_numeric_value: newNumericValue,
        },
        (res) =>
          `Đã tạo bản điều chỉnh ${String(res.snapshot_id)} trỏ parent_snapshot_id=${parentSnapshotId}.`,
        (res) => ({ snapshotId: String(res.snapshot_id) })
      ),
    [callRpc]
  );

  // -------------------------------------------------------------------------
  // Subsystem 8: Governance, Security & Integrations
  // -------------------------------------------------------------------------
  const manageRoleAssignment: NevantaStoreValue['manageRoleAssignment'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_manage_role_assignment',
        { p_action: action, p_payload: payload },
        `Đã thực thi ${action} phân quyền RBAC.`,
        (res) => ({
          approvalId: res.approval_id ? String(res.approval_id) : undefined,
          roleAssignmentId: res.role_assignment_id ? String(res.role_assignment_id) : undefined,
          scopeGrantId: res.scope_grant_id ? String(res.scope_grant_id) : undefined,
        })
      ),
    [callRpc]
  );

  const manageAccessException: NevantaStoreValue['manageAccessException'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_create_access_exception',
        { p_action: action, p_payload: payload },
        (res) => `Đã cập nhật ngoại lệ SEC-07 ${String(res.access_policy_id)} -> ${String(res.policy_status)}.`,
        (res) => ({
          accessPolicyId: String(res.access_policy_id),
          policyStatus: String(res.policy_status),
        })
      ),
    [callRpc]
  );

  const manageExportRequest: NevantaStoreValue['manageExportRequest'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_request_and_decide_export',
        { p_action: action, p_payload: payload },
        (res) => `Đã thực thi ${action} xuất dữ liệu (${String(res.export_id)} -> ${String(res.status)}).`,
        (res) => ({
          exportId: String(res.export_id),
          status: String(res.status),
          rows: Array.isArray(res.rows) ? res.rows : undefined,
        })
      ),
    [callRpc]
  );

  const approveExportRequest = useCallback(
    (exportId: string, approve: boolean) =>
      manageExportRequest(approve ? 'APPROVE' : 'REJECT', { export_id: exportId }),
    [manageExportRequest]
  );

  const processDataRequest: NevantaStoreValue['processDataRequest'] = useCallback(
    (action, payload) =>
      callRpc(
        'rpc_process_data_request',
        { p_action: action, p_payload: payload },
        (res) => `Đã xử lý yêu cầu I18 ${String(res.request_id)} -> ${String(res.status)}.`,
        (res) => ({
          requestId: String(res.request_id),
          status: String(res.status),
          affectedStores: Array.isArray(res.affected_stores) ? res.affected_stores.map(String) : undefined,
        })
      ),
    [callRpc]
  );

  const updateDataRequestStatus = useCallback(
    (requestId: string, status: DataRequest['status']) => {
      const action =
        status === 'RESOLVED' || status === 'COMPLETED'
          ? 'EXECUTE'
          : status === 'IN_PROGRESS' || status === 'VERIFIED'
            ? 'VERIFY'
            : 'WITHDRAW_CONSENT';
      return processDataRequest(action, { request_id: requestId });
    },
    [processDataRequest]
  );

  const syncWorkspaceDoc: NevantaStoreValue['syncWorkspaceDoc'] = useCallback(
    (docId, newSyncStatus = 'SYNCED') =>
      callRpc(
        'rpc_sync_workspace_doc',
        { p_doc_id: docId, p_new_sync_status: newSyncStatus },
        (res) => `Đã đồng bộ Workspace ${docId} -> ${String(res.sync_status)}.`,
        (res) => ({
          docId: String(res.doc_id),
          syncStatus: String(res.sync_status),
          exceptionId: res.exception_id ? String(res.exception_id) : undefined,
        })
      ),
    [callRpc]
  );

  const ingestBatch: NevantaStoreValue['ingestBatch'] = useCallback(
    (batchId, integrationCode, rows) =>
      callRpc(
        'rpc_ingest_batch',
        { p_batch_id: batchId, p_integration_code: integrationCode, p_rows: rows },
        (res) =>
          `Lô ${batchId}: ${Number(res.success_records ?? 0)}/${Number(res.total_records ?? 0)} thành công, ${Number(res.failed_records ?? 0)} lỗi.`,
        (res) => ({
          batchId: String(res.batch_id),
          integrationCode,
          batchType: 'IMPORT',
          batchStatus: String(res.batch_status) as IntegrationBatch['batchStatus'],
          totalRecords: Number(res.total_records ?? 0),
          successRecords: Number(res.success_records ?? 0),
          failedRecords: Number(res.failed_records ?? 0),
          startedAt: new Date().toISOString(),
        })
      ),
    [callRpc]
  );

  const ingestEvent: NevantaStoreValue['ingestEvent'] = useCallback(
    (payload) =>
      callRpc(
        'rpc_ingest_event',
        {
          p_source_system: payload.sourceSystem,
          p_event_id: payload.eventId,
          p_event_type: payload.eventType,
          p_payload: payload.payload,
          p_payload_hash: payload.payloadHash,
        },
        (res) =>
          res.replayed
            ? `Sự kiện ${payload.eventId} trùng khóa idempotency — bỏ qua an toàn.`
            : `Sự kiện ${payload.eventId} -> ${String(res.processing_status)}.`,
        (res) => ({
          inboxId: String(res.inbox_id),
          processingStatus: String(res.processing_status),
          replayed: Boolean(res.replayed),
          exceptionId: res.exception_id ? String(res.exception_id) : undefined,
        })
      ),
    [callRpc]
  );

  const runSchedulerScan: NevantaStoreValue['runSchedulerScan'] = useCallback(
    (asOfDate) =>
      callRpc(
        'rpc_run_scheduler_scan',
        asOfDate ? { p_as_of_date: asOfDate } : {},
        (res) =>
          `Đã quét hạn SLA: ${Number(res.expired_evidences ?? 0)} chứng cứ hết hạn, ${Number(res.overdue_notifications ?? 0)} thông báo quá hạn.`,
        (res) => ({
          expiredEvidences: Number(res.expired_evidences ?? 0),
          expiredAssets: Number(res.expired_assets ?? 0),
          overdueNotifications: Number(res.overdue_notifications ?? 0),
        })
      ),
    [callRpc]
  );

  const resolveException = useCallback(
    (exceptionId: string, resolutionNote = 'Đã xử lý') =>
      callRpc(
        'rpc_resolve_exception',
        { p_exception_id: exceptionId, p_resolution_note: resolutionNote },
        `Đã đóng ngoại lệ ${exceptionId}.`
      ),
    [callRpc]
  );

  const verifyMigrationGate: NevantaStoreValue['verifyMigrationGate'] = useCallback(
    (action, payload = {}) =>
      callRpc(
        'rpc_verify_migration_gate',
        { p_action: action, p_payload: payload },
        (res) => `Cổng chuyển dữ liệu ${action}: ${res.gate_passed ? 'ĐẠT' : 'ĐÃ GHI NHẬN'}.`,
        (res) => ({
          gatePassed: Boolean(res.gate_passed),
          backupId: res.backup_id ? String(res.backup_id) : undefined,
          batchId: res.batch_id ? String(res.batch_id) : undefined,
        })
      ),
    [callRpc]
  );

  const value: NevantaStoreValue = useMemo(
    () => ({
      session,
      authLoading,
      dataLoading,
      loadError,
      actorContext,
      isAuthenticated,
      currentRole,
      roles: ROLE_PROFILES,
      signIn,
      signOut: handleSignOut,
      setRole,
      locale,
      setLocale,
      act03Absent,
      setAct03Absent,
      i18LegalApproved,
      setI18LegalApproved,
      isHubVisible,
      refreshAll,
      refreshPublicPublications,
      hubs,
      customers,
      customerContacts,
      sites,
      campaigns,
      requisitions,
      jdVersions,
      jobCatalog,
      skillsCatalog,
      kpiTargets,
      webPublications,
      publicationDrafts,
      webContents,
      webAssets,
      publicationEvents,
      persons,
      consents,
      submissions,
      applications,
      interviewAppointments,
      duplicates,
      mergeHistory,
      d1Proposals,
      partners,
      partnerTerms,
      partnerCapabilities,
      allocations,
      referrals,
      disputes,
      attributionDecisions,
      evidences,
      passports,
      rubrics,
      jobValueScores,
      jobFitResults,
      jobFitReviews,
      qualityResults,
      cohorts,
      cohortMembers,
      placements,
      placementTransitions,
      employmentEvents,
      checkpoints,
      checkpointConclusions,
      tasks,
      supportCases,
      caseEvents,
      contractPolicies,
      appendices,
      feeRules,
      charges,
      chargeDocuments,
      chargeAdjustments,
      costs,
      costAllocations,
      snapshots,
      snapshotAdjustments,
      nevantaUsers,
      approvals,
      roleAssignments,
      scopeGrants,
      accessPolicies,
      auditLogs,
      dataRequests,
      exportRequests,
      retentionPolicies,
      workspaceDocs,
      exceptions,
      integrationBatches,
      integrationBatchLines,
      eventInbox,
      eventOutbox,
      notifications,
      appSettings,
      ingestPersonPii,
      revealPersonPii,
      upsertCrmEntity,
      confirmJdVersion,
      createJdVersion,
      toggleRequisitionStatus,
      createPublicationDraft,
      upsertCatalog,
      manageKpiTarget,
      setAppSetting,
      manageWebPublication,
      publishWebListing,
      submitPublicApplication,
      verifyPersonAndApplication,
      advanceApplicationStatus,
      migrateApplicationJd,
      resolveDuplicate,
      revertMerge,
      createD1Proposal,
      decideD1Proposal,
      approveD1Proposal,
      rejectD1Proposal,
      createPartnerTerm,
      createAllocation,
      recordReferral,
      openSourceDispute,
      decideSourceDispute,
      transferAttributionToCommercial,
      upsertPassportSkill,
      manageRubric,
      updateRubricWeights,
      runJobFitWhitelist,
      reviewJobFit,
      recordQualityResult,
      generateDxSchedule,
      recordEmploymentEvent,
      transferPlacement,
      recordCheckpointObservation,
      concludeCheckpointManual,
      manageSupportCase,
      approveSupportServicePurchase,
      manageFeeRule,
      createCharge,
      updateChargeStatus,
      recordCost,
      allocateCosts,
      createPeriodSnapshot,
      lockPeriodSnapshot,
      createSnapshotAdjustment,
      manageRoleAssignment,
      manageAccessException,
      manageExportRequest,
      approveExportRequest,
      processDataRequest,
      updateDataRequestStatus,
      syncWorkspaceDoc,
      ingestBatch,
      ingestEvent,
      runSchedulerScan,
      resolveException,
      verifyMigrationGate,
    }),
    [
      session,
      authLoading,
      dataLoading,
      loadError,
      actorContext,
      isAuthenticated,
      currentRole,
      signIn,
      handleSignOut,
      setRole,
      locale,
      act03Absent,
      setAct03Absent,
      i18LegalApproved,
      setI18LegalApproved,
      isHubVisible,
      refreshAll,
      refreshPublicPublications,
      hubs,
      customers,
      customerContacts,
      sites,
      campaigns,
      requisitions,
      jdVersions,
      jobCatalog,
      skillsCatalog,
      kpiTargets,
      webPublications,
      publicationDrafts,
      webContents,
      webAssets,
      publicationEvents,
      persons,
      consents,
      submissions,
      applications,
      interviewAppointments,
      duplicates,
      mergeHistory,
      d1Proposals,
      partners,
      partnerTerms,
      partnerCapabilities,
      allocations,
      referrals,
      disputes,
      attributionDecisions,
      evidences,
      passports,
      rubrics,
      jobValueScores,
      jobFitResults,
      jobFitReviews,
      qualityResults,
      cohorts,
      cohortMembers,
      placements,
      placementTransitions,
      employmentEvents,
      checkpoints,
      checkpointConclusions,
      tasks,
      supportCases,
      caseEvents,
      contractPolicies,
      appendices,
      feeRules,
      charges,
      chargeDocuments,
      chargeAdjustments,
      costs,
      costAllocations,
      snapshots,
      snapshotAdjustments,
      nevantaUsers,
      approvals,
      roleAssignments,
      scopeGrants,
      accessPolicies,
      auditLogs,
      dataRequests,
      exportRequests,
      retentionPolicies,
      workspaceDocs,
      exceptions,
      integrationBatches,
      integrationBatchLines,
      eventInbox,
      eventOutbox,
      notifications,
      appSettings,
      ingestPersonPii,
      revealPersonPii,
      upsertCrmEntity,
      confirmJdVersion,
      createJdVersion,
      toggleRequisitionStatus,
      createPublicationDraft,
      upsertCatalog,
      manageKpiTarget,
      setAppSetting,
      manageWebPublication,
      publishWebListing,
      submitPublicApplication,
      verifyPersonAndApplication,
      advanceApplicationStatus,
      migrateApplicationJd,
      resolveDuplicate,
      revertMerge,
      createD1Proposal,
      decideD1Proposal,
      approveD1Proposal,
      rejectD1Proposal,
      createPartnerTerm,
      createAllocation,
      recordReferral,
      openSourceDispute,
      decideSourceDispute,
      transferAttributionToCommercial,
      upsertPassportSkill,
      manageRubric,
      updateRubricWeights,
      runJobFitWhitelist,
      reviewJobFit,
      recordQualityResult,
      generateDxSchedule,
      recordEmploymentEvent,
      transferPlacement,
      recordCheckpointObservation,
      concludeCheckpointManual,
      manageSupportCase,
      approveSupportServicePurchase,
      manageFeeRule,
      createCharge,
      updateChargeStatus,
      recordCost,
      allocateCosts,
      createPeriodSnapshot,
      lockPeriodSnapshot,
      createSnapshotAdjustment,
      manageRoleAssignment,
      manageAccessException,
      manageExportRequest,
      approveExportRequest,
      processDataRequest,
      updateDataRequestStatus,
      syncWorkspaceDoc,
      ingestBatch,
      ingestEvent,
      runSchedulerScan,
      resolveException,
      verifyMigrationGate,
    ]
  );

  return <NevantaStoreContext.Provider value={value}>{children}</NevantaStoreContext.Provider>;
};

export function useNevantaStore(): NevantaStoreValue {
  const ctx = useContext(NevantaStoreContext);
  if (!ctx) throw new Error('useNevantaStore must be used inside NevantaStoreProvider');
  return ctx;
}
