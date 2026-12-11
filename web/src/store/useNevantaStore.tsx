import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import type {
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
  WebPublication,
  Person,
  ApplicationSubmission,
  Application,
  ApplicationStatus,
  DuplicateCandidate,
  D1Proposal,
  Partner,
  Allocation,
  Referral,
  SourceDispute,
  Evidence,
  WorkerPassport,
  JobRubric,
  JobFitResult,
  QualityResult,
  Placement,
  Checkpoint,
  CheckpointObservation,
  MetricStatus,
  SupportCase,
  ContractAppendix,
  Charge,
  CostRecord,
  PeriodSnapshot,
  AuditLogEntry,
  DataRequest,
  DataExportRequest,
  WorkspaceDocument,
  ExceptionQueueItem,
  OnBehalfOfMeta,
} from '../types/domain';
import {
  ROLE_PROFILES,
  INITIAL_HUBS,
  INITIAL_CUSTOMERS,
  INITIAL_CUSTOMER_CONTACTS,
  INITIAL_SITES,
  INITIAL_CAMPAIGNS,
  INITIAL_REQUISITIONS,
  INITIAL_JD_VERSIONS,
  INITIAL_WEB_PUBLICATIONS,
  INITIAL_PERSONS,
  INITIAL_SUBMISSIONS,
  INITIAL_APPLICATIONS,
  INITIAL_DUPLICATES,
  INITIAL_D1_PROPOSALS,
  INITIAL_PARTNERS,
  INITIAL_ALLOCATIONS,
  INITIAL_REFERRALS,
  INITIAL_DISPUTES,
  INITIAL_EVIDENCES,
  INITIAL_PASSPORTS,
  INITIAL_RUBRICS,
  INITIAL_JOB_FIT_RESULTS,
  INITIAL_QUALITY_RESULTS,
  INITIAL_PLACEMENTS,
  INITIAL_CHECKPOINTS,
  INITIAL_SUPPORT_CASES,
  INITIAL_APPENDICES,
  INITIAL_CHARGES,
  INITIAL_COSTS,
  INITIAL_SNAPSHOTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_DATA_REQUESTS,
  INITIAL_EXPORT_REQUESTS,
  INITIAL_WORKSPACE_DOCS,
  INITIAL_EXCEPTIONS,
} from './seedData';

export interface ActionResult<T = unknown> {
  ok: boolean;
  message: string;
  data?: T;
}

const TERMINAL_BLOCKED_FROM_D1: ApplicationStatus[] = [
  'REJECTED',
  'WITHDRAWN',
  'OFFER_EXPIRED',
  'NO_SHOW',
  'MERGED',
];

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function simpleHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export interface NevantaStoreValue {
  // Active Role & Locale
  currentRole: RoleProfile;
  roles: RoleProfile[];
  setRole: (roleId: ActorRoleId) => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  act03Absent: boolean;
  setAct03Absent: (absent: boolean) => void;
  isHubVisible: (hubId: string) => boolean;

  // Domain State
  hubs: Hub[];
  customers: Customer[];
  customerContacts: CustomerContact[];
  sites: Site[];
  campaigns: Campaign[];
  requisitions: Requisition[];
  jdVersions: JdVersion[];
  webPublications: WebPublication[];
  persons: Person[];
  submissions: ApplicationSubmission[];
  applications: Application[];
  duplicates: DuplicateCandidate[];
  d1Proposals: D1Proposal[];
  partners: Partner[];
  allocations: Allocation[];
  referrals: Referral[];
  disputes: SourceDispute[];
  evidences: Evidence[];
  passports: WorkerPassport[];
  rubrics: JobRubric[];
  jobFitResults: JobFitResult[];
  qualityResults: QualityResult[];
  placements: Placement[];
  checkpoints: Checkpoint[];
  supportCases: SupportCase[];
  appendices: ContractAppendix[];
  charges: Charge[];
  costs: CostRecord[];
  snapshots: PeriodSnapshot[];
  auditLogs: AuditLogEntry[];
  dataRequests: DataRequest[];
  exportRequests: DataExportRequest[];
  workspaceDocs: WorkspaceDocument[];
  exceptions: ExceptionQueueItem[];

  // CRM & Web Actions
  confirmJdVersion: (jdVersionId: string) => ActionResult;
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
  }) => ActionResult<JdVersion>;
  toggleRequisitionStatus: (requisitionId: string, status: RequisitionStatus) => ActionResult;
  publishWebListing: (publicationId: string) => ActionResult;
  submitPublicApplication: (payload: {
    publicationId: string;
    fullName: string;
    phone: string;
    consentGranted: boolean;
    idempotencyKey?: string;
  }) => ActionResult<{ receiptId: string; duplicate: boolean }>;

  // ATS & D1 Actions
  advanceApplicationStatus: (applicationId: string, toStatus: ApplicationStatus, note?: string) => ActionResult;
  migrateApplicationJd: (applicationId: string, targetJdVersionId: string, reason: string) => ActionResult;
  resolveDuplicate: (candidateId: string, decision: 'MERGED' | 'DISMISSED') => ActionResult;
  createD1Proposal: (payload: {
    applicationId: string;
    proposedD1Date: string;
    batchCode?: string;
    onBehalfOfMeta: OnBehalfOfMeta;
  }) => ActionResult<D1Proposal>;
  approveD1Proposal: (proposalId: string) => ActionResult;
  rejectD1Proposal: (proposalId: string, reason: string) => ActionResult;

  // VMS Actions
  openSourceDispute: (personId: string, requisitionId: string, partnerIds: string[]) => ActionResult;
  decideSourceDispute: (disputeId: string, winnerPartnerId: string, reason: string) => ActionResult;

  // Passport, Rubric & Job Fit Actions
  runJobFitWhitelist: (applicationId: string) => ActionResult<JobFitResult>;
  reviewJobFit: (fitId: string, recommendation: 'FIT' | 'CONDITIONAL' | 'NOT_FIT', note: string) => ActionResult;
  updateRubricWeights: (
    rubricId: string,
    weights: { skillWeight: number; effortWeight: number; responsibilityWeight: number; conditionWeight: number }
  ) => ActionResult;

  // Employment Dx, K03A/K03B & Support Actions
  recordCheckpointObservation: (
    checkpointId: string,
    observation: Omit<CheckpointObservation, 'observationId' | 'observedAt'>
  ) => ActionResult;
  concludeCheckpointManual: (
    checkpointId: string,
    k03aStatus: MetricStatus,
    k03bStatus: MetricStatus,
    note: string
  ) => ActionResult;
  approveSupportServicePurchase: (caseId: string) => ActionResult;

  // Commercial & Snapshot Actions
  createCharge: (payload: {
    direction: 'RECEIVABLE_CUSTOMER' | 'PAYABLE_PARTNER';
    counterpartyId: string;
    counterpartyName: string;
    hubId: string;
    personId: string;
    placementId?: string;
    objectType: 'PLACEMENT' | 'REFERRAL';
    objectRefId: string;
    feeType: 'START_FEE' | 'BONUS_D30_K03A' | 'PARTNER_SOURCE_FEE';
    milestone: 'D1' | 'D30' | 'D60' | 'D90';
    amount: number;
  }) => ActionResult<Charge>;
  updateChargeStatus: (chargeId: string, status: Charge['chargeStatus']) => ActionResult;
  createPeriodSnapshot: (periodCode: string, asOfDate: string, snapshotType: 'QUARTERLY_KPI' | 'CUSTOMER_BILLING') => ActionResult<PeriodSnapshot>;
  lockPeriodSnapshot: (snapshotId: string) => ActionResult;
  createSnapshotAdjustment: (
    parentSnapshotId: string,
    reason: string,
    metricCode: string,
    newValueLabel: string,
    newNumericValue: number
  ) => ActionResult<PeriodSnapshot>;

  // Governance Actions
  approveExportRequest: (exportId: string, approve: boolean) => ActionResult;
  resolveException: (exceptionId: string) => ActionResult;
  updateDataRequestStatus: (requestId: string, status: DataRequest['status']) => ActionResult;
}

const NevantaStoreContext = createContext<NevantaStoreValue | null>(null);

export const NevantaStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [roleId, setRoleId] = useState<ActorRoleId>('ACT-03');
  const [locale, setLocale] = useState<Locale>('vi');
  const [act03Absent, setAct03Absent] = useState<boolean>(false);

  const [hubs] = useState<Hub[]>(INITIAL_HUBS);
  const [customers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [customerContacts] = useState<CustomerContact[]>(INITIAL_CUSTOMER_CONTACTS);
  const [sites] = useState<Site[]>(INITIAL_SITES);
  const [campaigns] = useState<Campaign[]>(INITIAL_CAMPAIGNS);
  const [requisitions, setRequisitions] = useState<Requisition[]>(INITIAL_REQUISITIONS);
  const [jdVersions, setJdVersions] = useState<JdVersion[]>(INITIAL_JD_VERSIONS);
  const [webPublications, setWebPublications] = useState<WebPublication[]>(INITIAL_WEB_PUBLICATIONS);
  const [persons, setPersons] = useState<Person[]>(INITIAL_PERSONS);
  const [submissions, setSubmissions] = useState<ApplicationSubmission[]>(INITIAL_SUBMISSIONS);
  const [applications, setApplications] = useState<Application[]>(INITIAL_APPLICATIONS);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>(INITIAL_DUPLICATES);
  const [d1Proposals, setD1Proposals] = useState<D1Proposal[]>(INITIAL_D1_PROPOSALS);
  const [partners] = useState<Partner[]>(INITIAL_PARTNERS);
  const [allocations, setAllocations] = useState<Allocation[]>(INITIAL_ALLOCATIONS);
  const [referrals, setReferrals] = useState<Referral[]>(INITIAL_REFERRALS);
  const [disputes, setDisputes] = useState<SourceDispute[]>(INITIAL_DISPUTES);
  const [evidences] = useState<Evidence[]>(INITIAL_EVIDENCES);
  const [passports] = useState<WorkerPassport[]>(INITIAL_PASSPORTS);
  const [rubrics, setRubrics] = useState<JobRubric[]>(INITIAL_RUBRICS);
  const [jobFitResults, setJobFitResults] = useState<JobFitResult[]>(INITIAL_JOB_FIT_RESULTS);
  const [qualityResults] = useState<QualityResult[]>(INITIAL_QUALITY_RESULTS);
  const [placements, setPlacements] = useState<Placement[]>(INITIAL_PLACEMENTS);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>(INITIAL_CHECKPOINTS);
  const [supportCases, setSupportCases] = useState<SupportCase[]>(INITIAL_SUPPORT_CASES);
  const [appendices] = useState<ContractAppendix[]>(INITIAL_APPENDICES);
  const [charges, setCharges] = useState<Charge[]>(INITIAL_CHARGES);
  const [costs, setCosts] = useState<CostRecord[]>(INITIAL_COSTS);
  const [snapshots, setSnapshots] = useState<PeriodSnapshot[]>(INITIAL_SNAPSHOTS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [dataRequests, setDataRequests] = useState<DataRequest[]>(INITIAL_DATA_REQUESTS);
  const [exportRequests, setExportRequests] = useState<DataExportRequest[]>(INITIAL_EXPORT_REQUESTS);
  const [workspaceDocs] = useState<WorkspaceDocument[]>(INITIAL_WORKSPACE_DOCS);
  const [exceptions, setExceptions] = useState<ExceptionQueueItem[]>(INITIAL_EXCEPTIONS);

  const currentRole = useMemo(
    () => ROLE_PROFILES.find((r) => r.roleId === roleId) ?? ROLE_PROFILES[0],
    [roleId]
  );

  const isHubVisible = useCallback(
    (hubId: string) => currentRole.hubScope.includes('ALL') || currentRole.hubScope.includes(hubId),
    [currentRole]
  );

  const appendAudit = useCallback(
    (action: string, objectType: string, objectId: string, summary: string, actorOverride?: { userId: string; role: ActorRoleId }) => {
      setAuditLogs((prev) => {
        const last = prev[prev.length - 1];
        const seq = (last?.seq ?? 0) + 1;
        const prevHash = last?.recordHash ?? 'GENESIS_00000000';
        const timestamp = new Date().toISOString();
        const actorUserId = actorOverride?.userId ?? currentRole.userId;
        const actorRole = actorOverride?.role ?? currentRole.roleId;
        const recordHash = `h${seq}:${simpleHash(`${prevHash}|${action}|${objectId}|${timestamp}`)}`;
        return [
          ...prev,
          {
            auditId: `AUD-${String(seq).padStart(3, '0')}`,
            seq,
            timestamp,
            actorUserId,
            actorRole,
            action,
            objectType,
            objectId,
            summary,
            prevHash,
            recordHash,
          },
        ];
      });
    },
    [currentRole]
  );

  const guardWritable = useCallback((): ActionResult | null => {
    if (currentRole.readOnly) {
      return {
        ok: false,
        message: 'Tài khoản Kiểm tra Độc lập (ACT-13) chỉ có quyền đọc (Read-only) theo D10/Q12.',
      };
    }
    return null;
  }, [currentRole]);

  // -------------------------------------------------------------------------
  // CRM & Web
  // -------------------------------------------------------------------------
  const confirmJdVersion = useCallback(
    (jdVersionId: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;

      const jd = jdVersions.find((j) => j.jdVersionId === jdVersionId);
      if (!jd) return { ok: false, message: 'Không tìm thấy phiên bản JD.' };

      // A01-3 & A01-4: Anh Hữu (ACT-03) confirms directly; if ACT-03 absent, PM (ACT-12) approves
      const isAct03 = currentRole.roleId === 'ACT-03';
      const isAct12Delegated = currentRole.roleId === 'ACT-12' && act03Absent;
      if (!isAct03 && !isAct12Delegated) {
        return {
          ok: false,
          message: act03Absent
            ? 'Anh Hữu (ACT-03) đang vắng mặt: theo A01-4 chỉ Trưởng dự án (ACT-12) được duyệt thay.'
            : 'Theo A01-3, chỉ Anh Hữu — Đầu mối VH (ACT-03) được xác nhận JD trực tiếp (hoặc bật chế độ vắng mặt để ACT-12 duyệt thay).',
        };
      }
      if (jd.createdBy === currentRole.userId) {
        return { ok: false, message: 'Vi phạm Maker-Checker: Người tạo JD không thể tự xác nhận.' };
      }

      const now = new Date().toISOString();
      setJdVersions((prev) =>
        prev.map((item) => {
          if (item.jdVersionId === jdVersionId) {
            return {
              ...item,
              lifecycleStatus: 'CONFIRMED',
              confirmedBy: currentRole.userId,
              confirmedAt: now,
            };
          }
          if (item.requisitionId === jd.requisitionId && item.lifecycleStatus === 'CONFIRMED') {
            return { ...item, lifecycleStatus: 'SUPERSEDED' };
          }
          return item;
        })
      );
      setRequisitions((prev) =>
        prev.map((req) =>
          req.requisitionId === jd.requisitionId ? { ...req, activeJdVersionId: jdVersionId } : req
        )
      );
      appendAudit(
        isAct03 ? 'JD_CONFIRMED_DIRECT' : 'JD_CONFIRMED_DELEGATED_PM',
        'JD_VERSION',
        jdVersionId,
        `${currentRole.userName} (${currentRole.roleId}) xác nhận JD v${jd.versionNumber} cho ${jd.requisitionId}.`
      );
      return { ok: true, message: `Đã xác nhận ${jdVersionId} thành công (${isAct03 ? 'A01-3 trực tiếp' : 'A01-4 duyệt thay'}).` };
    },
    [guardWritable, jdVersions, currentRole, act03Absent, appendAudit]
  );

  const createJdVersion: NevantaStoreValue['createJdVersion'] = useCallback(
    (payload) => {
      const blocked = guardWritable();
      if (blocked) return blocked as ActionResult<JdVersion>;
      const existing = jdVersions.filter((j) => j.requisitionId === payload.requisitionId);
      const nextVer = existing.reduce((max, j) => Math.max(max, j.versionNumber), 0) + 1;
      const newJd: JdVersion = {
        jdVersionId: `JDV-${payload.requisitionId.replace('REQ-', '')}-V${nextVer}`,
        requisitionId: payload.requisitionId,
        versionNumber: nextVer,
        titleVi: payload.titleVi,
        titleEn: payload.titleEn,
        salaryRange: payload.salaryRange,
        shiftPattern: payload.shiftPattern,
        requirements: payload.requirements,
        benefits: payload.benefits,
        internalNotes: payload.internalNotes,
        lifecycleStatus: 'PENDING_CONFIRMATION',
        createdBy: currentRole.userId,
        changeSummary: payload.changeSummary,
      };
      setJdVersions((prev) => [newJd, ...prev]);
      appendAudit('JD_VERSION_CREATED', 'JD_VERSION', newJd.jdVersionId, `Tạo JD v${nextVer} trình Anh Hữu (ACT-03) xác nhận.`);
      return { ok: true, message: `Đã tạo ${newJd.jdVersionId} (Chờ xác nhận ACT-03).`, data: newJd };
    },
    [guardWritable, jdVersions, currentRole, appendAudit]
  );

  const toggleRequisitionStatus = useCallback(
    (requisitionId: string, status: RequisitionStatus): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      setRequisitions((prev) =>
        prev.map((r) => (r.requisitionId === requisitionId ? { ...r, status } : r))
      );
      if (status === 'PAUSED' || status === 'CLOSED') {
        setWebPublications((prev) =>
          prev.map((p) =>
            p.requisitionId === requisitionId && p.publicationStatus === 'PUBLISHED'
              ? { ...p, publicationStatus: 'REVOKED' }
              : p
          )
        );
        setAllocations((prev) =>
          prev.map((a) => (a.requisitionId === requisitionId ? { ...a, status: 'CLOSED' } : a))
        );
      }
      appendAudit(
        'REQUISITION_STATUS_CHANGED',
        'REQUISITION',
        requisitionId,
        `Đổi trạng thái đơn tuyển ${requisitionId} -> ${status} (tự động đồng bộ Web & VMS).`
      );
      return { ok: true, message: `Đã cập nhật ${requisitionId} sang ${status}.` };
    },
    [guardWritable, appendAudit]
  );

  const publishWebListing = useCallback(
    (publicationId: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      if (currentRole.roleId !== 'ACT-12' && currentRole.roleId !== 'ACT-09') {
        return { ok: false, message: 'Chỉ GMD (ACT-09) hoặc Trưởng dự án (ACT-12) được thao tác xuất bản Web.' };
      }
      setWebPublications((prev) =>
        prev.map((p) =>
          p.publicationId === publicationId
            ? {
                ...p,
                publicationStatus: currentRole.roleId === 'ACT-12' ? 'PUBLISHED' : 'IN_REVIEW',
                approvedBy: currentRole.roleId === 'ACT-12' ? currentRole.userId : p.approvedBy,
                publishedAt: currentRole.roleId === 'ACT-12' ? new Date().toISOString() : p.publishedAt,
              }
            : p
        )
      );
      appendAudit('WEB_PUBLICATION_UPDATED', 'WEB_PUBLICATION', publicationId, `Cập nhật xuất bản ${publicationId}.`);
      return {
        ok: true,
        message:
          currentRole.roleId === 'ACT-12'
            ? `Đã duyệt & xuất bản ${publicationId} lên Website Việt–Anh.`
            : `Đã gửi ${publicationId} sang trạng thái IN_REVIEW chờ ACT-12 duyệt.`,
      };
    },
    [guardWritable, currentRole, appendAudit]
  );

  const submitPublicApplication: NevantaStoreValue['submitPublicApplication'] = useCallback(
    (payload) => {
      if (!payload.consentGranted) {
        return { ok: false, message: 'Bắt buộc chấp thuận chính sách dữ liệu cá nhân (I18) trước khi nộp hồ sơ.' };
      }
      const pub = webPublications.find((p) => p.publicationId === payload.publicationId);
      if (!pub || pub.publicationStatus !== 'PUBLISHED') {
        return { ok: false, message: 'Tin tuyển dụng không còn mở tiếp nhận hồ sơ.' };
      }
      const req = requisitions.find((r) => r.requisitionId === pub.requisitionId);
      const idemKey =
        payload.idempotencyKey?.trim() ||
        `idem-${payload.publicationId}-${payload.phone.replace(/\D/g, '').slice(-6)}`;
      const existing = submissions.find((s) => s.idempotencyKey === idemKey);
      if (existing) {
        return {
          ok: true,
          message: `Yêu cầu trùng khóa idempotency (${idemKey}) — trả lại mã biên nhận cũ ${existing.receiptId}.`,
          data: { receiptId: existing.receiptId, duplicate: true },
        };
      }

      const nextNum = submissions.length + 1;
      const receiptId = `NVT-20270401-${String(8840 + nextNum)}`;
      const maskedPhone =
        payload.phone.length >= 7
          ? `${payload.phone.slice(0, 4)}***${payload.phone.slice(-3)}`
          : '0900***000';
      const personId = `PER-WEB-${nextNum}`;
      const appId = `APP-WEB-${nextNum}`;

      const newSub: ApplicationSubmission = {
        submissionId: `SUB-${String(nextNum).padStart(3, '0')}`,
        receiptId,
        idempotencyKey: idemKey,
        publicationId: pub.publicationId,
        requisitionId: pub.requisitionId,
        fullName: payload.fullName.trim(),
        phoneMasked: maskedPhone,
        consentGranted: true,
        consentVersion: 'I18-v1.0',
        submittedAt: new Date().toISOString(),
        status: 'RECEIVED',
        linkedApplicationId: appId,
      };
      const newPerson: Person = {
        personId,
        code: `UV-0${persons.length + 1}`,
        fullName: payload.fullName.trim(),
        phoneMasked: maskedPhone,
        phoneHash: `sha256:${simpleHash(payload.phone)}`,
        cccdMasked: 'Chờ xác minh',
        cccdHash: '',
        dobYear: 2000,
        hubId: req?.hubId ?? 'HUB-DHP',
        sourceChannel: 'WEB_DIRECT',
        verified: false,
      };
      const newApp: Application = {
        applicationId: appId,
        personId,
        requisitionId: pub.requisitionId,
        jdVersionId: pub.jdVersionId,
        customerId: req?.customerId ?? 'KH-01',
        hubId: req?.hubId ?? 'HUB-DHP',
        siteId: req?.siteId ?? 'SITE-01',
        applicationStatus: 'PENDING_VERIFICATION',
        sourceChannel: 'WEB_DIRECT',
        createdAt: new Date().toISOString().slice(0, 10),
        history: [
          {
            historyId: `H-${appId}-1`,
            fromStatus: 'NEW',
            toStatus: 'PENDING_VERIFICATION',
            jdVersionId: pub.jdVersionId,
            changedBy: 'PUBLIC_WEB_PORTAL',
            changedAt: new Date().toISOString().slice(0, 10),
            note: `Nộp trực tuyến qua Website (Biên nhận ${receiptId}, I18 Consent đã ghi).`,
          },
        ],
      };

      setSubmissions((prev) => [newSub, ...prev]);
      setPersons((prev) => [newPerson, ...prev]);
      setApplications((prev) => [newApp, ...prev]);
      appendAudit(
        'WEB_APPLICATION_SUBMITTED',
        'APPLICATION_SUBMISSION',
        newSub.submissionId,
        `Tiếp nhận hồ sơ Website ${receiptId} (I18 consent, idempotency=${idemKey}).`,
        { userId: 'PUBLIC_WEB', role: 'ACT-09' }
      );
      return { ok: true, message: `Nộp hồ sơ thành công! Mã biên nhận: ${receiptId}`, data: { receiptId, duplicate: false } };
    },
    [webPublications, requisitions, submissions, persons.length, appendAudit]
  );

  // -------------------------------------------------------------------------
  // ATS & D1 Maker-Checker
  // -------------------------------------------------------------------------
  const advanceApplicationStatus = useCallback(
    (applicationId: string, toStatus: ApplicationStatus, note?: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const app = applications.find((a) => a.applicationId === applicationId);
      if (!app) return { ok: false, message: 'Không tìm thấy hồ sơ ứng tuyển.' };

      if (toStatus === 'D1_CONFIRMED' && TERMINAL_BLOCKED_FROM_D1.includes(app.applicationStatus)) {
        return {
          ok: false,
          message: `Ràng buộc chặn: Trạng thái ${app.applicationStatus} tuyệt đối không thể chuyển thẳng sang D1_CONFIRMED.`,
        };
      }

      setApplications((prev) =>
        prev.map((item) =>
          item.applicationId === applicationId
            ? {
                ...item,
                applicationStatus: toStatus,
                history: [
                  ...item.history,
                  {
                    historyId: `H-${applicationId}-${item.history.length + 1}`,
                    fromStatus: item.applicationStatus,
                    toStatus,
                    jdVersionId: item.jdVersionId,
                    changedBy: currentRole.userId,
                    changedAt: new Date().toISOString().slice(0, 10),
                    note,
                  },
                ],
              }
            : item
        )
      );
      appendAudit('APPLICATION_STATUS_UPDATED', 'APPLICATION', applicationId, `${app.applicationStatus} -> ${toStatus}.`);
      return { ok: true, message: `Đã chuyển ${applicationId} sang ${toStatus}.` };
    },
    [guardWritable, applications, currentRole, appendAudit]
  );

  const migrateApplicationJd = useCallback(
    (applicationId: string, targetJdVersionId: string, reason: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const app = applications.find((a) => a.applicationId === applicationId);
      if (!app) return { ok: false, message: 'Không tìm thấy hồ sơ ứng tuyển.' };
      const targetJd = jdVersions.find((j) => j.jdVersionId === targetJdVersionId && j.lifecycleStatus === 'CONFIRMED');
      if (!targetJd) return { ok: false, message: 'Phiên bản JD đích chưa được xác nhận (CONFIRMED).' };

      setApplications((prev) =>
        prev.map((item) =>
          item.applicationId === applicationId
            ? {
                ...item,
                jdVersionId: targetJdVersionId,
                history: [
                  ...item.history,
                  {
                    historyId: `H-MIG-${item.history.length + 1}`,
                    fromStatus: item.applicationStatus,
                    toStatus: item.applicationStatus,
                    jdVersionId: targetJdVersionId,
                    changedBy: currentRole.userId,
                    changedAt: new Date().toISOString().slice(0, 10),
                    note: `Chuyển JD ${item.jdVersionId} -> ${targetJdVersionId} (UC-08): ${reason}. Giữ nguyên lịch sử bước cũ.`,
                  },
                ],
              }
            : item
        )
      );
      appendAudit('APPLICATION_JD_MIGRATED', 'APPLICATION', applicationId, `Chuyển ${applicationId} sang ${targetJdVersionId}.`);
      return { ok: true, message: `Đã chuyển ${applicationId} sang ${targetJdVersionId} và giữ nguyên lịch sử JD cũ.` };
    },
    [guardWritable, applications, jdVersions, currentRole, appendAudit]
  );

  const resolveDuplicate = useCallback(
    (candidateId: string, decision: 'MERGED' | 'DISMISSED'): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      if (currentRole.roleId !== 'ACT-12' && currentRole.roleId !== 'ACT-03') {
        return { ok: false, message: 'Chỉ Trưởng dự án (ACT-12) hoặc Đầu mối VH (ACT-03) được duyệt gộp/tách hồ sơ trùng.' };
      }
      setDuplicates((prev) =>
        prev.map((d) => (d.candidateId === candidateId ? { ...d, status: decision, resolvedBy: currentRole.userId } : d))
      );
      appendAudit('DUPLICATE_RESOLVED', 'DUPLICATE_CANDIDATE', candidateId, `Xử lý nghi ngờ trùng ${candidateId}: ${decision}.`);
      return { ok: true, message: `Đã cập nhật trạng thái trùng ${candidateId} -> ${decision}.` };
    },
    [guardWritable, currentRole, appendAudit]
  );

  const createD1Proposal: NevantaStoreValue['createD1Proposal'] = useCallback(
    (payload) => {
      const blocked = guardWritable();
      if (blocked) return blocked as ActionResult<D1Proposal>;
      const app = applications.find((a) => a.applicationId === payload.applicationId);
      if (!app) return { ok: false, message: 'Không tìm thấy hồ sơ ứng tuyển.' };
      if (TERMINAL_BLOCKED_FROM_D1.includes(app.applicationStatus)) {
        return { ok: false, message: `Hồ sơ đang ở trạng thái ${app.applicationStatus}, không được lập đề nghị D1.` };
      }
      if (!payload.onBehalfOfMeta.onBehalfOf || !payload.onBehalfOfMeta.intakeChannel) {
        return { ok: false, message: 'Bắt buộc ghi đủ thông tin nhập hộ on_behalf_of (4 trường truy vết).' };
      }
      const newProp: D1Proposal = {
        proposalId: `D1P-${String(d1Proposals.length + 10)}`,
        applicationId: app.applicationId,
        personId: app.personId,
        customerId: app.customerId,
        siteId: app.siteId,
        hubId: app.hubId,
        requisitionId: app.requisitionId,
        proposedD1Date: payload.proposedD1Date,
        proposalStatus: 'PENDING_CHECK',
        batchCode: payload.batchCode,
        onBehalfOfMeta: {
          ...payload.onBehalfOfMeta,
          recordedBy: currentRole.userId,
        },
      };
      setD1Proposals((prev) => [newProp, ...prev]);
      appendAudit('D1_PROPOSAL_CREATED', 'D1_PROPOSAL', newProp.proposalId, `Lập đề nghị D1 cho ${app.personId} ngày ${payload.proposedD1Date}.`);
      return { ok: true, message: `Đã lập đề nghị D1 ${newProp.proposalId} chờ Điều phối Hub kiểm tra chéo.`, data: newProp };
    },
    [guardWritable, applications, d1Proposals.length, currentRole, appendAudit]
  );

  const approveD1Proposal = useCallback(
    (proposalId: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const prop = d1Proposals.find((p) => p.proposalId === proposalId);
      if (!prop) return { ok: false, message: 'Không tìm thấy đề nghị D1.' };

      // Maker-Checker (A01-5): recordedBy !== checkedBy
      if (prop.onBehalfOfMeta.recordedBy === currentRole.userId) {
        return {
          ok: false,
          message: 'Vi phạm Maker-Checker (A01-5): Người lập đề nghị D1 (Onsite) không được tự duyệt! Hãy đổi sang Điều phối Hub (ACT-02) hoặc Trưởng dự án (ACT-12).',
        };
      }
      if (currentRole.roleId !== 'ACT-02' && currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Chỉ Điều phối Hub (ACT-02) hoặc Trưởng dự án (ACT-12) được duyệt D1.' };
      }

      const now = new Date().toISOString();
      setD1Proposals((prev) =>
        prev.map((p) =>
          p.proposalId === proposalId
            ? { ...p, proposalStatus: 'APPROVED', checkedBy: currentRole.userId, checkedAt: now }
            : p
        )
      );
      setApplications((prev) =>
        prev.map((a) =>
          a.applicationId === prop.applicationId ? { ...a, applicationStatus: 'D1_CONFIRMED' } : a
        )
      );

      // Auto-create placement + D30 checkpoint if not already present (Dx = D1 + (x - 1))
      const existsPlacement = placements.some((pl) => pl.applicationId === prop.applicationId);
      if (!existsPlacement) {
        const placementId = `PLC-${placements.length + 10}`;
        const cohortId = `COH-${prop.hubId.replace('HUB-', '')}-${prop.proposedD1Date.slice(0, 7).replace('-', '')}`;
        setPlacements((prev) => [
          ...prev,
          {
            placementId,
            applicationId: prop.applicationId,
            personId: prop.personId,
            customerId: prop.customerId,
            siteId: prop.siteId,
            hubId: prop.hubId,
            requisitionId: prop.requisitionId,
            cohortId,
            originD1Date: prop.proposedD1Date,
            status: 'ACTIVE',
          },
        ]);
        const d30Due = addDays(prop.proposedD1Date, 29); // D1 + (30 - 1)
        setCheckpoints((prev) => [
          ...prev,
          {
            checkpointId: `CP-${placementId}-D30`,
            placementId,
            personId: prop.personId,
            customerId: prop.customerId,
            hubId: prop.hubId,
            cohortId,
            milestone: 'D30',
            dueDate: d30Due,
            checkpointStatus: 'SCHEDULED',
            k03aStatus: 'NOT_MATURE',
            k03bStatus: 'NOT_MATURE',
            reconciliationMode: 'PENDING',
          },
        ]);
      }

      appendAudit(
        'D1_MAKER_CHECKER_APPROVED',
        'D1_PROPOSAL',
        proposalId,
        `Duyệt D1 ${proposalId} (${prop.onBehalfOfMeta.recordedBy} != ${currentRole.userId}) & sinh lịch mốc Dx.`
      );
      return { ok: true, message: `Đã duyệt D1 ${proposalId} (Maker-Checker hợp lệ) và tự động sinh lịch mốc Dx.` };
    },
    [guardWritable, d1Proposals, currentRole, placements, appendAudit]
  );

  const rejectD1Proposal = useCallback(
    (proposalId: string, reason: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      setD1Proposals((prev) =>
        prev.map((p) =>
          p.proposalId === proposalId
            ? { ...p, proposalStatus: 'REJECTED', rejectReason: reason, checkedBy: currentRole.userId }
            : p
        )
      );
      appendAudit('D1_PROPOSAL_REJECTED', 'D1_PROPOSAL', proposalId, `Từ chối đề nghị D1 ${proposalId}: ${reason}`);
      return { ok: true, message: `Đã từ chối đề nghị D1 ${proposalId}.` };
    },
    [guardWritable, currentRole, appendAudit]
  );

  // -------------------------------------------------------------------------
  // VMS Disputes
  // -------------------------------------------------------------------------
  const openSourceDispute = useCallback(
    (personId: string, requisitionId: string, partnerIds: string[]): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const req = requisitions.find((r) => r.requisitionId === requisitionId);
      const newDisp: SourceDispute = {
        disputeId: `DSP-${String(disputes.length + 1).padStart(2, '0')}`,
        personId,
        requisitionId,
        hubId: req?.hubId ?? 'HUB-QY',
        claimPartnerIds: partnerIds,
        referralIds: referrals.filter((r) => r.personId === personId).map((r) => r.referralId),
        disputeStatus: 'OPENED',
        openedAt: new Date().toISOString().slice(0, 10),
        slaDueDate: addDays(new Date().toISOString().slice(0, 10), 7),
        ruleVersion: 'VMS-ATTR-v1.0',
      };
      setDisputes((prev) => [newDisp, ...prev]);
      // Put related partner charges ON_HOLD
      setCharges((prev) =>
        prev.map((c) =>
          c.personId === personId && c.direction === 'PAYABLE_PARTNER'
            ? { ...c, chargeStatus: 'ON_HOLD', holdReason: `Tạm dừng do tranh chấp nguồn ${newDisp.disputeId}` }
            : c
        )
      );
      appendAudit('VMS_DISPUTE_OPENED', 'SOURCE_DISPUTE', newDisp.disputeId, `Mở tranh chấp nguồn ${newDisp.disputeId} & chuyển phí sang ON_HOLD.`);
      return { ok: true, message: `Đã mở tranh chấp ${newDisp.disputeId} (SLA 7 ngày) và tạm dừng các khoản phí liên quan (ON_HOLD).` };
    },
    [guardWritable, requisitions, disputes.length, referrals, appendAudit]
  );

  const decideSourceDispute = useCallback(
    (disputeId: string, winnerPartnerId: string, reason: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      if (currentRole.roleId !== 'ACT-03' && currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Theo A04-4, chỉ Anh Hữu (ACT-03) thẩm định hoặc Trưởng dự án (ACT-12) được chốt tranh chấp nguồn.' };
      }
      const disp = disputes.find((d) => d.disputeId === disputeId);
      if (!disp) return { ok: false, message: 'Không tìm thấy vụ tranh chấp.' };

      setDisputes((prev) =>
        prev.map((d) =>
          d.disputeId === disputeId
            ? {
                ...d,
                disputeStatus: 'DECIDED',
                assessedBy: currentRole.userId,
                winnerPartnerId,
                decisionReason: reason,
                decidedAt: new Date().toISOString().slice(0, 10),
              }
            : d
        )
      );
      setReferrals((prev) =>
        prev.map((r) =>
          r.personId === disp.personId && r.requisitionId === disp.requisitionId
            ? { ...r, attributionStatus: r.partnerId === winnerPartnerId ? 'WON' : 'LOST' }
            : r
        )
      );
      appendAudit('VMS_DISPUTE_DECIDED', 'SOURCE_DISPUTE', disputeId, `Chốt ${winnerPartnerId} thắng tranh chấp ${disputeId}.`);
      return { ok: true, message: `Đã chốt ${winnerPartnerId} thắng tranh chấp ${disputeId}.` };
    },
    [guardWritable, currentRole, disputes, appendAudit]
  );

  // -------------------------------------------------------------------------
  // Passport, Rubric & Job Fit Whitelist (HC-04)
  // -------------------------------------------------------------------------
  const runJobFitWhitelist = useCallback(
    (applicationId: string): ActionResult<JobFitResult> => {
      const blocked = guardWritable();
      if (blocked) return blocked as ActionResult<JobFitResult>;
      const app = applications.find((a) => a.applicationId === applicationId);
      if (!app) return { ok: false, message: 'Không tìm thấy hồ sơ ứng tuyển.' };

      const personEvidences = evidences.filter((e) => e.personId === app.personId);
      const whitelisted = personEvidences.filter(
        (e) => e.allowedUse === 'JOB_FIT_ELIGIBLE' && e.status !== 'EXPIRED'
      );
      const excluded = personEvidences.filter(
        (e) => e.allowedUse !== 'JOB_FIT_ELIGIBLE' || e.status === 'EXPIRED'
      );

      const score = Math.min(100, 65 + whitelisted.length * 25);
      const result: JobFitResult = {
        fitId: `FIT-${Date.now().toString().slice(-4)}`,
        applicationId: app.applicationId,
        personId: app.personId,
        jdVersionId: app.jdVersionId,
        ruleSetVersion: 'JF-WHITELIST-v1.1',
        totalScore: score,
        recommendation: score >= 80 ? 'FIT' : score >= 65 ? 'CONDITIONAL' : 'NOT_FIT',
        whitelistedEvidenceIds: whitelisted.map((e) => e.evidenceId),
        excludedEvidenceCount: excluded.length,
        assessedAt: new Date().toISOString().slice(0, 10),
        items: [
          {
            fitItemId: `FI-${Date.now()}-1`,
            group: 'MANDATORY',
            criterion: 'Điều kiện làm việc theo ca & độ tuổi chuẩn',
            passed: true,
            weight: 40,
            explanation: 'Đáp ứng điều kiện bắt buộc trên Hộ chiếu Lao động.',
          },
          {
            fitItemId: `FI-${Date.now()}-2`,
            group: 'PREFERRED',
            criterion: `Bằng chứng kỹ năng hợp lệ (${whitelisted.length} tệp JOB_FIT_ELIGIBLE)`,
            passed: whitelisted.length > 0,
            weight: 40,
            explanation:
              whitelisted.length > 0
                ? `Đã đọc ${whitelisted.map((w) => w.evidenceId).join(', ')}.`
                : 'Chưa có chứng chỉ kỹ năng còn hiệu lực.',
          },
          {
            fitItemId: `FI-${Date.now()}-3`,
            group: 'MISSING_EVIDENCE',
            criterion: `Cách ly dữ liệu nhạy cảm / hết hạn (HC-04)`,
            passed: true,
            weight: 20,
            explanation: `View Whitelist đã tự động loại ${excluded.length} bằng chứng thuộc nhóm SUPPORT_ONLY/RESTRICTED/EXPIRED.`,
          },
        ],
      };

      setJobFitResults((prev) => [result, ...prev]);
      appendAudit(
        'JOB_FIT_WHITELIST_RUN',
        'JOB_FIT_RESULT',
        result.fitId,
        `Chấm Job Fit ${applicationId} = ${score}đ (Whitelist: ${whitelisted.length}, Loại trừ HC-04: ${excluded.length}).`
      );
      return { ok: true, message: `Đã chấm Job Fit (${score}đ). Đã loại ${excluded.length} chứng cứ không thuộc Whitelist HC-04.`, data: result };
    },
    [guardWritable, applications, evidences, appendAudit]
  );

  const reviewJobFit = useCallback(
    (fitId: string, recommendation: 'FIT' | 'CONDITIONAL' | 'NOT_FIT', note: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      if (currentRole.roleId !== 'ACT-03' && currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Chỉ Đầu mối VH (ACT-03) hoặc Trưởng dự án (ACT-12) được xét lại kết quả Job Fit.' };
      }
      setJobFitResults((prev) =>
        prev.map((f) =>
          f.fitId === fitId
            ? { ...f, recommendation, reviewedBy: currentRole.userId, reviewOverrideNote: note }
            : f
        )
      );
      appendAudit('JOB_FIT_REVIEWED', 'JOB_FIT_RESULT', fitId, `Xét lại Job Fit ${fitId} -> ${recommendation}: ${note}`);
      return { ok: true, message: `Đã ghi nhận xét lại Job Fit ${fitId} -> ${recommendation}.` };
    },
    [guardWritable, currentRole, appendAudit]
  );

  const updateRubricWeights: NevantaStoreValue['updateRubricWeights'] = useCallback(
    (rubricId, weights) => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const sum = weights.skillWeight + weights.effortWeight + weights.responsibilityWeight + weights.conditionWeight;
      if (sum !== 100) {
        return { ok: false, message: `Tổng trọng số 4 yếu tố Rubric phải bằng đúng 100 điểm (hiện tại: ${sum}).` };
      }
      setRubrics((prev) =>
        prev.map((r) => (r.rubricId === rubricId ? { ...r, ...weights } : r))
      );
      appendAudit('JOB_RUBRIC_UPDATED', 'JOB_RUBRIC', rubricId, `Cập nhật trọng số 4 yếu tố Rubric ${rubricId} (tổng = 100).`);
      return { ok: true, message: `Đã cập nhật trọng số Rubric ${rubricId} (Tổng = 100 điểm).` };
    },
    [guardWritable, appendAudit]
  );

  // -------------------------------------------------------------------------
  // Employment K03A/K03B & Support (A05-4 & A08-1)
  // -------------------------------------------------------------------------
  const recordCheckpointObservation: NevantaStoreValue['recordCheckpointObservation'] = useCallback(
    (checkpointId, obsInput) => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const cp = checkpoints.find((c) => c.checkpointId === checkpointId);
      if (!cp) return { ok: false, message: 'Không tìm thấy mốc Dx.' };

      const obs: CheckpointObservation = {
        ...obsInput,
        observationId: `OBS-${Date.now().toString().slice(-4)}`,
        observedAt: new Date().toISOString(),
      };
      const customerObs = obs.observerType === 'CUSTOMER' ? obs : cp.customerObservation;
      const workerObs = obs.observerType === 'WORKER' ? obs : cp.workerObservation;

      let k03aStatus: MetricStatus = cp.k03aStatus;
      let k03bStatus: MetricStatus = cp.k03bStatus;
      let reconciliationMode: Checkpoint['reconciliationMode'] = 'PENDING';
      let checkpointStatus: Checkpoint['checkpointStatus'] = 'OBSERVED';
      let conclusionNote = 'Đang chờ đủ phản hồi 2 phía.';

      if (customerObs && workerObs) {
        const bothMatchAtCustomer =
          customerObs.workingAtOriginalCustomer &&
          workerObs.workingAtOriginalCustomer &&
          customerObs.hasVerifiedEvidence;
        const bothSayNotWorkingAnywhere =
          !customerObs.workingAtOriginalCustomer && !workerObs.workingAnywhere;

        if (bothMatchAtCustomer) {
          k03aStatus = 'ACHIEVED';
          k03bStatus = 'ACHIEVED';
          reconciliationMode = 'AUTO_CONFIRMED';
          checkpointStatus = 'CONCLUDED';
          conclusionNote = 'Hai phía khớp hoàn toàn -> Hệ thống tự xác nhận theo A05-4.';
        } else if (bothSayNotWorkingAnywhere) {
          k03aStatus = 'NOT_ACHIEVED';
          k03bStatus = 'NOT_ACHIEVED';
          reconciliationMode = 'AUTO_CONFIRMED';
          checkpointStatus = 'CONCLUDED';
          conclusionNote = 'Hai phía khớp không còn làm việc -> Tự động chốt Không đạt.';
        } else {
          // Discrepancy, external job, or missing evidence -> Exception Queue (A05-4)
          k03aStatus =
            customerObs.workingAtOriginalCustomer === workerObs.workingAtOriginalCustomer
              ? customerObs.workingAtOriginalCustomer
                ? 'ACHIEVED'
                : 'NOT_ACHIEVED'
              : 'DISCREPANCY';
          k03bStatus = workerObs.workingAnywhere
            ? workerObs.hasVerifiedEvidence
              ? 'ACHIEVED'
              : 'PENDING_VERIFICATION'
            : 'NOT_ACHIEVED';
          reconciliationMode = 'EXCEPTION_QUEUE';
          checkpointStatus = 'OBSERVED';
          conclusionNote = !workerObs.hasVerifiedEvidence
            ? 'Tự khai chưa đủ bằng chứng (I17) -> Đẩy hàng chờ ngoại lệ ACT-03/ACT-12.'
            : 'Sai lệch hoặc có việc làm ngoài -> Đẩy hàng chờ ngoại lệ ACT-03/ACT-12 thẩm định.';
        }
      }

      setCheckpoints((prev) =>
        prev.map((c) =>
          c.checkpointId === checkpointId
            ? {
                ...c,
                customerObservation: customerObs,
                workerObservation: workerObs,
                k03aStatus,
                k03bStatus,
                reconciliationMode,
                checkpointStatus,
                conclusionNote,
                concludedBy: reconciliationMode === 'AUTO_CONFIRMED' ? 'SYSTEM_AUTO' : undefined,
              }
            : c
        )
      );

      appendAudit(
        'DX_OBSERVATION_RECORDED',
        'CHECKPOINT',
        checkpointId,
        `Ghi nhận quan sát ${obs.observerType} cho ${checkpointId} -> ${reconciliationMode} (K03A=${k03aStatus}, K03B=${k03bStatus}).`
      );
      return { ok: true, message: `Đã ghi nhận quan sát (${reconciliationMode}). ${conclusionNote}` };
    },
    [guardWritable, checkpoints, appendAudit]
  );

  const concludeCheckpointManual = useCallback(
    (checkpointId: string, k03aStatus: MetricStatus, k03bStatus: MetricStatus, note: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      if (currentRole.roleId !== 'ACT-03' && currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Chỉ Anh Hữu (ACT-03) hoặc Trưởng dự án (ACT-12) được chốt ngoại lệ K03A/K03B.' };
      }
      setCheckpoints((prev) =>
        prev.map((c) =>
          c.checkpointId === checkpointId
            ? {
                ...c,
                k03aStatus,
                k03bStatus,
                checkpointStatus: 'CONCLUDED',
                reconciliationMode: 'PM_APPROVED',
                conclusionNote: note,
                concludedBy: currentRole.userId,
              }
            : c
        )
      );
      appendAudit('DX_EXCEPTION_CONCLUDED', 'CHECKPOINT', checkpointId, `Chốt ngoại lệ ${checkpointId}: K03A=${k03aStatus}, K03B=${k03bStatus}.`);
      return { ok: true, message: `Đã chốt kết luận K03A=${k03aStatus}, K03B=${k03bStatus} cho ${checkpointId}.` };
    },
    [guardWritable, currentRole, appendAudit]
  );

  const approveSupportServicePurchase = useCallback(
    (caseId: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const sc = supportCases.find((c) => c.caseId === caseId);
      if (!sc || !sc.servicePurchaseAmount) return { ok: false, message: 'Không tìm thấy đề nghị chi hỗ trợ.' };

      const overLimit = sc.servicePurchaseAmount > 5000000;
      if (overLimit && currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Khoản chi vượt hạn mức 5.000.000 đ — theo A08-1 bắt buộc Trưởng dự án (ACT-12) duyệt.' };
      }
      if (!overLimit && currentRole.roleId !== 'ACT-03' && currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Theo A08-1, Anh Hữu (ACT-03) tự duyệt khoản chi trong hạn mức kèm phiếu báo cáo.' };
      }

      const voucherCode = `PBC-${currentRole.roleId}-${Date.now().toString().slice(-4)}`;
      setSupportCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? { ...c, servicePurchaseStatus: 'APPROVED', serviceApprovalVoucher: voucherCode }
            : c
        )
      );
      setCosts((prev) => [
        {
          costId: `COST-${prev.length + 10}`,
          hubId: sc.hubId,
          category: 'WORKER_SUPPORT',
          description: `Chi dịch vụ hỗ trợ vụ việc ${sc.code}: ${sc.summary}`,
          amount: sc.servicePurchaseAmount!,
          caseId: sc.caseId,
          approvedBy: currentRole.userId,
          voucherCode,
          recordedAt: new Date().toISOString().slice(0, 10),
        },
        ...prev,
      ]);
      appendAudit('SUPPORT_COST_APPROVED', 'SUPPORT_CASE', caseId, `Duyệt chi hỗ trợ ${sc.servicePurchaseAmount.toLocaleString('vi-VN')} đ (Phiếu ${voucherCode}).`);
      return { ok: true, message: `Đã duyệt chi hỗ trợ kèm phiếu báo cáo ${voucherCode} và hạch toán vào Chi phí.` };
    },
    [guardWritable, supportCases, currentRole, appendAudit]
  );

  // -------------------------------------------------------------------------
  // Commercial entitlement_key (A02-5) & Immutable LOCKED Snapshots (A04-5)
  // -------------------------------------------------------------------------
  const createCharge: NevantaStoreValue['createCharge'] = useCallback(
    (payload) => {
      const blocked = guardWritable();
      if (blocked) return blocked as ActionResult<Charge>;

      const entitlementKey = `${payload.objectType}:${payload.objectRefId}:${payload.feeType}:${payload.milestone}`;
      const duplicate = charges.find(
        (c) => c.entitlementKey === entitlementKey && c.chargeStatus !== 'CANCELLED'
      );
      if (duplicate) {
        return {
          ok: false,
          message: `Chặn trùng phí (A02-5): Khóa entitlement_key "${entitlementKey}" đã tồn tại trên khoản ${duplicate.chargeId} (${duplicate.counterpartyName}).`,
        };
      }

      const newCharge: Charge = {
        ...payload,
        chargeId: `CHG-${String(charges.length + 10).padStart(2, '0')}`,
        entitlementKey,
        chargeStatus: 'DRAFT',
        createdBy: currentRole.userId,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setCharges((prev) => [newCharge, ...prev]);
      appendAudit('CHARGE_CREATED', 'CHARGE', newCharge.chargeId, `Tạo đề nghị phí ${newCharge.chargeId} (${entitlementKey}) = ${payload.amount.toLocaleString('vi-VN')} đ.`);
      return { ok: true, message: `Đã tạo khoản phí ${newCharge.chargeId} với entitlement_key hợp lệ.`, data: newCharge };
    },
    [guardWritable, charges, currentRole, appendAudit]
  );

  const updateChargeStatus = useCallback(
    (chargeId: string, status: Charge['chargeStatus']): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      const ch = charges.find((c) => c.chargeId === chargeId);
      if (!ch) return { ok: false, message: 'Không tìm thấy khoản phí.' };
      if (status === 'INVOICED' && ch.direction !== 'RECEIVABLE_CUSTOMER') {
        return { ok: false, message: 'Ràng buộc ERD-06: Trạng thái INVOICED chỉ áp dụng cho RECEIVABLE_CUSTOMER.' };
      }
      if (status === 'PAYMENT_ORDERED' && ch.direction !== 'PAYABLE_PARTNER') {
        return { ok: false, message: 'Ràng buộc ERD-06: Trạng thái PAYMENT_ORDERED chỉ áp dụng cho PAYABLE_PARTNER.' };
      }
      setCharges((prev) => prev.map((c) => (c.chargeId === chargeId ? { ...c, chargeStatus: status } : c)));
      appendAudit('CHARGE_STATUS_UPDATED', 'CHARGE', chargeId, `Đổi trạng thái ${chargeId} -> ${status}.`);
      return { ok: true, message: `Đã chuyển ${chargeId} sang ${status}.` };
    },
    [guardWritable, charges, appendAudit]
  );

  const createPeriodSnapshot: NevantaStoreValue['createPeriodSnapshot'] = useCallback(
    (periodCode, asOfDate, snapshotType) => {
      const blocked = guardWritable();
      if (blocked) return blocked as ActionResult<PeriodSnapshot>;
      const id = `SNAP-${snapshotType === 'QUARTERLY_KPI' ? 'KPI' : 'BIL'}-${Date.now().toString().slice(-4)}`;
      const newSnap: PeriodSnapshot = {
        snapshotId: id,
        periodCode,
        asOfDate,
        snapshotType,
        snapshotStatus: 'DRAFT',
        hashDigest: `sha256:${simpleHash(`${id}|${periodCode}|${asOfDate}`)}`,
        lines:
          snapshotType === 'QUARTERLY_KPI'
            ? [
                {
                  lineId: `SL-${Date.now()}-1`,
                  dimension: 'KH-01 / Hub Đông HP',
                  metricCode: 'K03A_D30',
                  valueLabel: `${checkpoints.filter((c) => c.customerId === 'KH-01' && c.k03aStatus === 'ACHIEVED').length} / 3 đạt K03A`,
                  numericValue: 33.3,
                  sourceObjectType: 'CHECKPOINT',
                  sourceIds: ['CP-01-D30', 'CP-04-D30', 'CP-05-D30'],
                },
              ]
            : [
                {
                  lineId: `SL-${Date.now()}-2`,
                  dimension: 'Tổng Phải thu KH-01',
                  metricCode: 'RECEIVABLE_KH01',
                  valueLabel: `${charges
                    .filter((c) => c.counterpartyId === 'KH-01' && c.chargeStatus !== 'CANCELLED')
                    .reduce((s, c) => s + c.amount, 0)
                    .toLocaleString('vi-VN')} VNĐ`,
                  numericValue: charges
                    .filter((c) => c.counterpartyId === 'KH-01' && c.chargeStatus !== 'CANCELLED')
                    .reduce((s, c) => s + c.amount, 0),
                  sourceObjectType: 'CHARGE',
                  sourceIds: charges.filter((c) => c.counterpartyId === 'KH-01').map((c) => c.chargeId),
                },
              ],
      };
      setSnapshots((prev) => [newSnap, ...prev]);
      appendAudit('PERIOD_SNAPSHOT_DRAFTED', 'PERIOD_SNAPSHOT', id, `Lập nháp bản chốt ${snapshotType} kỳ ${periodCode}.`);
      return { ok: true, message: `Đã lập bản chốt nháp ${id}.`, data: newSnap };
    },
    [guardWritable, checkpoints, charges, appendAudit]
  );

  const lockPeriodSnapshot = useCallback(
    (snapshotId: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      if (currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Theo D10 & UC-22, chỉ Trưởng dự án (ACT-12) có quyền khóa kỳ LOCKED.' };
      }
      const snap = snapshots.find((s) => s.snapshotId === snapshotId);
      if (!snap) return { ok: false, message: 'Không tìm thấy bản chốt kỳ.' };
      if (snap.snapshotStatus === 'LOCKED') {
        return { ok: false, message: 'Bản chốt đã ở trạng thái LOCKED bất biến.' };
      }
      setSnapshots((prev) =>
        prev.map((s) =>
          s.snapshotId === snapshotId
            ? {
                ...s,
                snapshotStatus: 'LOCKED',
                lockedBy: currentRole.userId,
                lockedAt: new Date().toISOString(),
              }
            : s
        )
      );
      appendAudit('PERIOD_SNAPSHOT_LOCKED', 'PERIOD_SNAPSHOT', snapshotId, `Khóa kỳ LOCKED bất biến cho ${snapshotId}.`);
      return { ok: true, message: `Đã khóa kỳ ${snapshotId} (LOCKED bất biến).` };
    },
    [guardWritable, currentRole, snapshots, appendAudit]
  );

  const createSnapshotAdjustment: NevantaStoreValue['createSnapshotAdjustment'] = useCallback(
    (parentSnapshotId, reason, metricCode, newValueLabel, newNumericValue) => {
      const blocked = guardWritable();
      if (blocked) return blocked as ActionResult<PeriodSnapshot>;
      if (currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Điều chỉnh sau khóa kỳ bắt buộc Trưởng dự án (ACT-12) phê duyệt.' };
      }
      const parent = snapshots.find((s) => s.snapshotId === parentSnapshotId);
      if (!parent || parent.snapshotStatus !== 'LOCKED') {
        return { ok: false, message: 'Chỉ tạo bản điều chỉnh từ một bản chốt gốc đã LOCKED.' };
      }
      const adjId = `${parent.snapshotId}-ADJ-${snapshots.filter((s) => s.parentSnapshotId === parentSnapshotId).length + 1}`;
      const newSnap: PeriodSnapshot = {
        ...parent,
        snapshotId: adjId,
        parentSnapshotId: parent.snapshotId,
        adjustmentReason: reason,
        snapshotStatus: 'LOCKED',
        lockedBy: currentRole.userId,
        lockedAt: new Date().toISOString(),
        hashDigest: `sha256:${simpleHash(`${adjId}|${parent.hashDigest}|${reason}`)}`,
        lines: parent.lines.map((l) =>
          l.metricCode === metricCode
            ? { ...l, valueLabel: newValueLabel, numericValue: newNumericValue }
            : l
        ),
      };
      setSnapshots((prev) => [newSnap, ...prev]);
      appendAudit(
        'PERIOD_SNAPSHOT_ADJUSTED',
        'PERIOD_SNAPSHOT',
        adjId,
        `Tạo bản chốt điều chỉnh ${adjId} trỏ parent_snapshot_id=${parent.snapshotId}: ${reason}`
      );
      return {
        ok: true,
        message: `Đã tạo bản chốt điều chỉnh ${adjId} trỏ về ${parent.snapshotId} (bản gốc giữ nguyên bất biến).`,
        data: newSnap,
      };
    },
    [guardWritable, currentRole, snapshots, appendAudit]
  );

  // -------------------------------------------------------------------------
  // Governance Actions
  // -------------------------------------------------------------------------
  const approveExportRequest = useCallback(
    (exportId: string, approve: boolean): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      if (currentRole.roleId !== 'ACT-12') {
        return { ok: false, message: 'Theo A02-3 / UC-37, xuất dữ liệu chứa PII bắt buộc Trưởng dự án (ACT-12) phê duyệt.' };
      }
      setExportRequests((prev) =>
        prev.map((e) =>
          e.exportId === exportId
            ? { ...e, status: approve ? 'APPROVED' : 'REJECTED', approvedBy: currentRole.userId }
            : e
        )
      );
      appendAudit('DATA_EXPORT_DECIDED', 'DATA_EXPORT', exportId, `${approve ? 'Duyệt' : 'Từ chối'} yêu cầu xuất dữ liệu ${exportId}.`);
      return { ok: true, message: `Đã ${approve ? 'phê duyệt' : 'từ chối'} yêu cầu xuất dữ liệu ${exportId}.` };
    },
    [guardWritable, currentRole, appendAudit]
  );

  const resolveException = useCallback(
    (exceptionId: string): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      setExceptions((prev) =>
        prev.map((e) => (e.exceptionId === exceptionId ? { ...e, status: 'RESOLVED' } : e))
      );
      appendAudit('EXCEPTION_RESOLVED', 'EXCEPTION_QUEUE', exceptionId, `Đánh dấu xử lý xong ngoại lệ ${exceptionId}.`);
      return { ok: true, message: `Đã xử lý ngoại lệ ${exceptionId}.` };
    },
    [guardWritable, appendAudit]
  );

  const updateDataRequestStatus = useCallback(
    (requestId: string, status: DataRequest['status']): ActionResult => {
      const blocked = guardWritable();
      if (blocked) return blocked;
      setDataRequests((prev) =>
        prev.map((r) => (r.requestId === requestId ? { ...r, status } : r))
      );
      appendAudit('DATA_REQUEST_UPDATED', 'DATA_REQUEST', requestId, `Cập nhật yêu cầu I18 ${requestId} -> ${status}.`);
      return { ok: true, message: `Đã cập nhật yêu cầu I18 ${requestId} -> ${status}.` };
    },
    [guardWritable, appendAudit]
  );

  const value: NevantaStoreValue = {
    currentRole,
    roles: ROLE_PROFILES,
    setRole: setRoleId,
    locale,
    setLocale,
    act03Absent,
    setAct03Absent,
    isHubVisible,
    hubs,
    customers,
    customerContacts,
    sites,
    campaigns,
    requisitions,
    jdVersions,
    webPublications,
    persons,
    submissions,
    applications,
    duplicates,
    d1Proposals,
    partners,
    allocations,
    referrals,
    disputes,
    evidences,
    passports,
    rubrics,
    jobFitResults,
    qualityResults,
    placements,
    checkpoints,
    supportCases,
    appendices,
    charges,
    costs,
    snapshots,
    auditLogs,
    dataRequests,
    exportRequests,
    workspaceDocs,
    exceptions,
    confirmJdVersion,
    createJdVersion,
    toggleRequisitionStatus,
    publishWebListing,
    submitPublicApplication,
    advanceApplicationStatus,
    migrateApplicationJd,
    resolveDuplicate,
    createD1Proposal,
    approveD1Proposal,
    rejectD1Proposal,
    openSourceDispute,
    decideSourceDispute,
    runJobFitWhitelist,
    reviewJobFit,
    updateRubricWeights,
    recordCheckpointObservation,
    concludeCheckpointManual,
    approveSupportServicePurchase,
    createCharge,
    updateChargeStatus,
    createPeriodSnapshot,
    lockPeriodSnapshot,
    createSnapshotAdjustment,
    approveExportRequest,
    resolveException,
    updateDataRequestStatus,
  };

  return <NevantaStoreContext.Provider value={value}>{children}</NevantaStoreContext.Provider>;
};

export function useNevantaStore(): NevantaStoreValue {
  const ctx = useContext(NevantaStoreContext);
  if (!ctx) throw new Error('useNevantaStore must be used inside NevantaStoreProvider');
  return ctx;
}
