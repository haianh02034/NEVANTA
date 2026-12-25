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

export type { ActionResult, NevantaStoreValue } from './nevantaStoreTypes';
import { ANON_PROFILE, selectForRole, unwrapRpcObject, type ActionResult, type NevantaStoreValue } from './nevantaStoreTypes';
import { AuthSessionContext, type AuthSessionValue } from './AuthSessionContext';
import { RPC_REFRESH_MODULES, refreshTables, resolveTablesForModules } from './scopedRefresh';
import { useCrmWebActions } from './actions/useCrmWebActions';
import { useAtsActions } from './actions/useAtsActions';
import { usePartnerActions } from './actions/usePartnerActions';
import { useQualityActions } from './actions/useQualityActions';
import { useEmploymentActions } from './actions/useEmploymentActions';
import { useFinanceActions } from './actions/useFinanceActions';
import { useGovernanceActions } from './actions/useGovernanceActions';
import { useNotificationActions } from './actions/useNotificationActions';

export interface SessionRequestToken {
  readonly epoch: number;
  readonly signal: AbortSignal;
  isStale: () => boolean;
}

export function createSessionRequestGuard() {
  let epoch = 0;
  let controller: AbortController | null = null;
  let activeUserId: string | null = null;

  const invalidate = () => {
    epoch += 1;
    if (controller) {
      controller.abort();
      controller = null;
    }
  };

  const beginRefresh = (): SessionRequestToken => {
    invalidate();
    const myEpoch = epoch;
    const nextController = new AbortController();
    controller = nextController;
    return {
      epoch: myEpoch,
      signal: nextController.signal,
      isStale: () => myEpoch !== epoch || nextController.signal.aborted,
    };
  };

  const captureCall = () => {
    const myEpoch = epoch;
    return {
      epoch: myEpoch,
      isStale: () => myEpoch !== epoch,
    };
  };

  const settleRefresh = (token: SessionRequestToken) => {
    if (controller && controller.signal === token.signal) {
      controller = null;
    }
  };

  return {
    invalidate,
    beginRefresh,
    captureCall,
    settleRefresh,
    getEpoch: () => epoch,
    getUserId: () => activeUserId,
    setUserId: (userId: string | null) => {
      activeUserId = userId;
    },
  };
}

const TABLE_ORDER_BY: Readonly<Record<string, { column: string; ascending?: boolean }>> = {
  hubs: { column: 'hub_id', ascending: true },
  customers: { column: 'customer_id', ascending: true },
  customer_contacts: { column: 'contact_id', ascending: true },
  sites: { column: 'site_id', ascending: true },
  campaigns: { column: 'campaign_id', ascending: true },
  requisitions: { column: 'created_at', ascending: false },
  jd_versions: { column: 'created_at', ascending: false },
  job_catalog: { column: 'job_id', ascending: true },
  skills_catalog: { column: 'skill_id', ascending: true },
  kpi_targets: { column: 'created_at', ascending: false },
  web_publications: { column: 'created_at', ascending: false },
  publication_drafts: { column: 'created_at', ascending: false },
  web_contents: { column: 'created_at', ascending: false },
  web_assets: { column: 'created_at', ascending: false },
  publication_events: { column: 'occurred_at', ascending: false },
  persons: { column: 'created_at', ascending: false },
  consents: { column: 'created_at', ascending: false },
  application_submissions: { column: 'submitted_at', ascending: false },
  applications: { column: 'created_at', ascending: false },
  interview_appointments: { column: 'created_at', ascending: false },
  duplicate_candidates: { column: 'created_at', ascending: false },
  person_merge_history: { column: 'merged_at', ascending: false },
  d1_proposals: { column: 'recorded_at', ascending: false },
  partners: { column: 'partner_id', ascending: true },
  partner_terms: { column: 'effective_from', ascending: false },
  partner_capabilities: { column: 'capability_id', ascending: true },
  allocations: { column: 'created_at', ascending: false },
  referrals: { column: 'submitted_at', ascending: false },
  source_disputes: { column: 'created_at', ascending: false },
  attribution_decisions: { column: 'decided_at', ascending: false },
  evidences: { column: 'created_at', ascending: false },
  worker_passports: { column: 'updated_at', ascending: false },
  passport_skills: { column: 'created_at', ascending: false },
  job_rubrics: { column: 'created_at', ascending: false },
  job_value_scores: { column: 'effective_at', ascending: false },
  job_fit_results: { column: 'evaluated_at', ascending: false },
  job_fit_result_items: { column: 'created_at', ascending: true },
  job_fit_reviews: { column: 'reviewed_at', ascending: false },
  quality_results: { column: 'assessed_at', ascending: false },
  cohorts: { column: 'created_at', ascending: false },
  cohort_members: { column: 'created_at', ascending: false },
  placements: { column: 'created_at', ascending: false },
  placement_transitions: { column: 'transitioned_at', ascending: false },
  employment_events: { column: 'effective_at', ascending: false },
  checkpoints: { column: 'due_date', ascending: true },
  checkpoint_observations: { column: 'recorded_at', ascending: false },
  checkpoint_conclusions: { column: 'concluded_at', ascending: false },
  tasks: { column: 'due_at', ascending: true },
  support_cases: { column: 'created_at', ascending: false },
  case_events: { column: 'occurred_at', ascending: false },
  contract_policies: { column: 'effective_from', ascending: false },
  contract_appendices: { column: 'effective_from', ascending: false },
  fee_rules: { column: 'effective_from', ascending: false },
  charges: { column: 'created_at', ascending: false },
  charge_documents: { column: 'issued_at', ascending: false },
  charge_adjustments: { column: 'adjusted_at', ascending: false },
  cost_records: { column: 'created_at', ascending: false },
  cost_allocations: { column: 'created_at', ascending: false },
  period_snapshots: { column: 'created_at', ascending: false },
  snapshot_lines: { column: 'created_at', ascending: true },
  snapshot_adjustments: { column: 'created_at', ascending: false },
  nevanta_users: { column: 'user_id', ascending: true },
  approvals: { column: 'requested_at', ascending: false },
  role_assignments: { column: 'created_at', ascending: false },
  scope_grants: { column: 'created_at', ascending: false },
  access_policies: { column: 'created_at', ascending: false },
  audit_logs: { column: 'seq', ascending: false },
  data_requests: { column: 'created_at', ascending: false },
  data_export_requests: { column: 'created_at', ascending: false },
  retention_policies: { column: 'retention_policy_id', ascending: true },
  workspace_documents: { column: 'last_synced_at', ascending: false },
  exception_queue: { column: 'created_at', ascending: false },
  integration_batches: { column: 'started_at', ascending: false },
  integration_batch_lines: { column: 'line_no', ascending: true },
  event_inbox: { column: 'received_at', ascending: false },
  event_outbox: { column: 'created_at', ascending: false },
  notifications: { column: 'created_at', ascending: false },
  app_settings: { column: 'setting_key', ascending: true },
};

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
  const [notificationPreferences, setNotificationPreferences] =
    useState<import('../types/domain').NotificationPreferences | null>(null);
  const [latestLiveNotification, setLatestLiveNotification] = useState<NotificationItem | null>(
    null
  );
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

  // Session changes invalidate both authenticated and public requests.
  const sessionGuardRef = useRef(createSessionRequestGuard());
  const publicRefreshRef = useRef(0);

  const invalidateInFlightRequests = useCallback(() => {
    sessionGuardRef.current.invalidate();
  }, []);

  // Public-only fetch (safe for anon on /careers — NEVER queries internal tables)
  const refreshPublicPublications = useCallback(async () => {
    const sessionEpoch = sessionGuardRef.current.getEpoch();
    const request = ++publicRefreshRef.current;
    const isCurrent = () =>
      sessionEpoch === sessionGuardRef.current.getEpoch() && request === publicRefreshRef.current;
    setDataLoading(true);
    setLoadError(null);
    try {
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
      const [hubRes, pubRes, contentRes] = await Promise.all([
        supabase
          .from('hubs')
          .select('hub_id, code, name, region, address, status')
          .order('hub_id', { ascending: true }),
        supabase
          .from('web_publications')
          .select(
            'publication_id, content_group_id, slug, locale, hub_id, hub_name, location_vi, location_en, title_vi, title_en, summary_vi, summary_en, requirements_vi, requirements_en, benefits_vi, benefits_en, salary_display_vi, salary_display_en, shift_vi, shift_en, status, published_at, valid_from, valid_to'
          )
          .eq('status', 'PUBLISHED')
          .lte('valid_from', today)
          .gte('valid_to', today)
          .order('published_at', { ascending: false }),
        supabase
          .from('web_contents')
          .select('content_id, content_group_id, locale, title, body, status, content_version, created_at')
          .eq('status', 'PUBLISHED')
          .order('created_at', { ascending: false }),
      ]);

      if (!isCurrent()) return;
      if (hubRes.error) throw hubRes.error;
      if (pubRes.error) throw pubRes.error;
      if (contentRes.error) throw contentRes.error;
      if (hubRes.data) setHubs(hubRes.data.map(M.mapHub));
      if (pubRes.data) setWebPublications(pubRes.data.map(M.mapWebPublication));
      if (contentRes.data) setWebContents(contentRes.data.map(M.mapWebContent));
    } catch (err) {
      if (isCurrent()) {
        setLoadError(formatSupabaseError(err, 'Không thể tải danh sách tin tuyển dụng công khai.'));
      }
    } finally {
      if (isCurrent()) setDataLoading(false);
    }
  }, []);

  // Full authenticated fetch
  const refreshAll = useCallback(async () => {
    const token = sessionGuardRef.current.beginRefresh();
    const isStale = token.isStale;

    const { data: sessionData } = await supabase.auth.getSession();
    if (isStale()) return;
    const activeSession = sessionData.session;
    sessionGuardRef.current.setUserId(activeSession?.user?.id ?? null);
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
      if (isStale()) return;
      setActorContext(ctx);

      if (!ctx || ctx.roleId === 'REVOKED' || ctx.roleId === 'UNMAPPED') {
        clearInternalState();
        await refreshPublicPublications();
        return;
      }

      const load = (table: string, orderBy?: { column: string; ascending?: boolean }) =>
        selectForRole(ctx.roleId, table, orderBy);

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
        load('hubs', { column: 'hub_id', ascending: true }),
        load('customers', { column: 'customer_id', ascending: true }),
        load('customer_contacts', { column: 'contact_id', ascending: true }),
        load('sites', { column: 'site_id', ascending: true }),
        load('campaigns', { column: 'campaign_id', ascending: true }),
        load('requisitions', { column: 'created_at', ascending: false }),
        load('jd_versions', { column: 'created_at', ascending: false }),
        load('job_catalog', { column: 'job_id', ascending: true }),
        load('skills_catalog', { column: 'skill_id', ascending: true }),
        load('kpi_targets', { column: 'created_at', ascending: false }),
        load('web_publications', { column: 'created_at', ascending: false }),
        load('publication_drafts', { column: 'created_at', ascending: false }),
        load('web_contents', { column: 'created_at', ascending: false }),
        load('web_assets', { column: 'created_at', ascending: false }),
        load('publication_events', { column: 'occurred_at', ascending: false }),
        load('persons', { column: 'created_at', ascending: false }),
        load('consents', { column: 'created_at', ascending: false }),
        load('application_submissions', { column: 'submitted_at', ascending: false }),
        load('applications', { column: 'created_at', ascending: false }),
        load('interview_appointments', { column: 'created_at', ascending: false }),
        load('duplicate_candidates', { column: 'created_at', ascending: false }),
        load('person_merge_history', { column: 'merged_at', ascending: false }),
        load('d1_proposals', { column: 'recorded_at', ascending: false }),
        load('partners', { column: 'partner_id', ascending: true }),
        load('partner_terms', { column: 'effective_from', ascending: false }),
        load('partner_capabilities', { column: 'capability_id', ascending: true }),
        load('allocations', { column: 'created_at', ascending: false }),
        load('referrals', { column: 'submitted_at', ascending: false }),
        load('source_disputes', { column: 'created_at', ascending: false }),
        load('attribution_decisions', { column: 'decided_at', ascending: false }),
        load('evidences', { column: 'created_at', ascending: false }),
        load('worker_passports', { column: 'updated_at', ascending: false }),
        load('passport_skills', { column: 'created_at', ascending: false }),
        load('job_rubrics', { column: 'created_at', ascending: false }),
        load('job_value_scores', { column: 'effective_at', ascending: false }),
        load('job_fit_results', { column: 'evaluated_at', ascending: false }),
        load('job_fit_result_items', { column: 'created_at', ascending: true }),
        load('job_fit_reviews', { column: 'reviewed_at', ascending: false }),
        load('quality_results', { column: 'assessed_at', ascending: false }),
        load('cohorts', { column: 'created_at', ascending: false }),
        load('cohort_members', { column: 'created_at', ascending: false }),
        load('placements', { column: 'created_at', ascending: false }),
        load('placement_transitions', { column: 'transitioned_at', ascending: false }),
        load('employment_events', { column: 'effective_at', ascending: false }),
        load('checkpoints', { column: 'due_date', ascending: true }),
        load('checkpoint_observations', { column: 'recorded_at', ascending: false }),
        load('checkpoint_conclusions', { column: 'concluded_at', ascending: false }),
        load('tasks', { column: 'due_at', ascending: true }),
        load('support_cases', { column: 'created_at', ascending: false }),
        load('case_events', { column: 'occurred_at', ascending: false }),
        load('contract_policies', { column: 'effective_from', ascending: false }),
        load('contract_appendices', { column: 'effective_from', ascending: false }),
        load('fee_rules', { column: 'effective_from', ascending: false }),
        load('charges', { column: 'created_at', ascending: false }),
        load('charge_documents', { column: 'issued_at', ascending: false }),
        load('charge_adjustments', { column: 'adjusted_at', ascending: false }),
        load('cost_records', { column: 'created_at', ascending: false }),
        load('cost_allocations', { column: 'created_at', ascending: false }),
        load('period_snapshots', { column: 'created_at', ascending: false }),
        load('snapshot_lines', { column: 'created_at', ascending: true }),
        load('snapshot_adjustments', { column: 'created_at', ascending: false }),
        load('nevanta_users', { column: 'user_id', ascending: true }),
        load('approvals', { column: 'requested_at', ascending: false }),
        load('role_assignments', { column: 'created_at', ascending: false }),
        load('scope_grants', { column: 'created_at', ascending: false }),
        load('access_policies', { column: 'created_at', ascending: false }),
        load('audit_logs', { column: 'seq', ascending: false }),
        load('data_requests', { column: 'created_at', ascending: false }),
        load('data_export_requests', { column: 'created_at', ascending: false }),
        load('retention_policies', { column: 'retention_policy_id', ascending: true }),
        load('workspace_documents', { column: 'last_synced_at', ascending: false }),
        load('exception_queue', { column: 'created_at', ascending: false }),
        load('integration_batches', { column: 'started_at', ascending: false }),
        load('integration_batch_lines', { column: 'line_no', ascending: true }),
        load('event_inbox', { column: 'received_at', ascending: false }),
        load('event_outbox', { column: 'created_at', ascending: false }),
        load('notifications', { column: 'created_at', ascending: false }),
        load('app_settings', { column: 'setting_key', ascending: true }),
      ]);

      if (isStale()) return;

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
      if (isStale()) return;
      const formattedErr = formatSupabaseError(err, 'Không thể đồng bộ dữ liệu từ Supabase Cloud.');
      console.error('[NEVANTA][refreshAll] Sync failure detected:', err);
      setLoadError(formattedErr);
    } finally {
      if (!isStale()) {
        setDataLoading(false);
      }
      sessionGuardRef.current.settleRefresh(token);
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

    const { data: sub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      const nextUserId = nextSession?.user?.id ?? null;
      const sessionChanged = event === 'SIGNED_OUT' || nextUserId !== sessionGuardRef.current.getUserId();
      if (sessionChanged) {
        invalidateInFlightRequests();
        sessionGuardRef.current.setUserId(nextUserId);
        if (event === 'SIGNED_OUT' || !nextSession) {
          setActorContext(null);
          clearInternalState();
        }
      }
      setSession(nextSession);
      void refreshAllRef.current();
    });

    return () => {
      mounted = false;
      invalidateInFlightRequests();
      sub.subscription.unsubscribe();
    };
  }, [clearInternalState, invalidateInFlightRequests]);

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

  // Scoped module refresh (T1 / GAP-04): reloads only tables belonging to the given modules
  // (including required parent-child pairs) instead of all 78 tables.
  const applyScopedTables = useCallback(
    (dataMap: Record<string, Record<string, unknown>[]>) => {
      const has = (t: string) => Object.prototype.hasOwnProperty.call(dataMap, t);
      if (has('hubs')) setHubs(dataMap.hubs.map(M.mapHub));
      if (has('customers')) setCustomers(dataMap.customers.map(M.mapCustomer));
      if (has('customer_contacts')) setCustomerContacts(dataMap.customer_contacts.map(M.mapCustomerContact));
      if (has('sites')) setSites(dataMap.sites.map(M.mapSite));
      if (has('campaigns')) setCampaigns(dataMap.campaigns.map(M.mapCampaign));
      if (has('requisitions')) setRequisitions(dataMap.requisitions.map(M.mapRequisition));
      if (has('jd_versions')) setJdVersions(dataMap.jd_versions.map(M.mapJdVersion));
      if (has('job_catalog')) setJobCatalog(dataMap.job_catalog.map(M.mapJobCatalog));
      if (has('skills_catalog')) setSkillsCatalog(dataMap.skills_catalog.map(M.mapSkillsCatalog));
      if (has('kpi_targets')) setKpiTargets(dataMap.kpi_targets.map(M.mapKpiTarget));
      if (has('web_publications')) setWebPublications(dataMap.web_publications.map(M.mapWebPublication));
      if (has('publication_drafts')) setPublicationDrafts(dataMap.publication_drafts.map(M.mapPublicationDraft));
      if (has('web_contents')) setWebContents(dataMap.web_contents.map(M.mapWebContent));
      if (has('web_assets')) setWebAssets(dataMap.web_assets.map(M.mapWebAsset));
      if (has('publication_events')) setPublicationEvents(dataMap.publication_events.map(M.mapPublicationEvent));
      if (has('persons')) setPersons(dataMap.persons.map(M.mapPerson));
      if (has('consents')) setConsents(dataMap.consents.map(M.mapConsent));
      if (has('application_submissions')) setSubmissions(dataMap.application_submissions.map(M.mapSubmission));
      if (has('applications')) setApplications(dataMap.applications.map(M.mapApplication));
      if (has('interview_appointments')) setInterviewAppointments(dataMap.interview_appointments.map(M.mapInterviewAppointment));
      if (has('duplicate_candidates')) setDuplicates(dataMap.duplicate_candidates.map(M.mapDuplicateCandidate));
      if (has('person_merge_history')) setMergeHistory(dataMap.person_merge_history.map(M.mapMergeHistory));
      if (has('d1_proposals')) setD1Proposals(dataMap.d1_proposals.map(M.mapD1Proposal));
      if (has('partners')) setPartners(dataMap.partners.map(M.mapPartner));
      if (has('partner_terms')) setPartnerTerms(dataMap.partner_terms.map(M.mapPartnerTerm));
      if (has('partner_capabilities')) setPartnerCapabilities(dataMap.partner_capabilities.map(M.mapPartnerCapability));
      if (has('allocations')) setAllocations(dataMap.allocations.map(M.mapAllocation));
      if (has('referrals')) setReferrals(dataMap.referrals.map(M.mapReferral));
      if (has('source_disputes')) setDisputes(dataMap.source_disputes.map(M.mapSourceDispute));
      if (has('attribution_decisions')) setAttributionDecisions(dataMap.attribution_decisions.map(M.mapAttributionDecision));
      if (has('evidences')) setEvidences(dataMap.evidences.map(M.mapEvidence));
      if (has('worker_passports')) {
        const skills = dataMap.passport_skills ?? [];
        setPassports(dataMap.worker_passports.map((r) => M.mapWorkerPassport(r, skills)));
      }
      if (has('job_rubrics')) setRubrics(dataMap.job_rubrics.map(M.mapJobRubric));
      if (has('job_value_scores')) setJobValueScores(dataMap.job_value_scores.map(M.mapJobValueScore));
      if (has('job_fit_results')) {
        const items = dataMap.job_fit_result_items ?? [];
        setJobFitResults(dataMap.job_fit_results.map((r) => M.mapJobFitResult(r, items)));
      }
      if (has('job_fit_reviews')) setJobFitReviews(dataMap.job_fit_reviews.map(M.mapJobFitReview));
      if (has('quality_results')) setQualityResults(dataMap.quality_results.map(M.mapQualityResult));
      if (has('cohorts')) setCohorts(dataMap.cohorts.map(M.mapCohort));
      if (has('cohort_members')) setCohortMembers(dataMap.cohort_members.map(M.mapCohortMember));
      if (has('placements')) setPlacements(dataMap.placements.map(M.mapPlacement));
      if (has('placement_transitions')) setPlacementTransitions(dataMap.placement_transitions.map(M.mapPlacementTransition));
      if (has('employment_events')) setEmploymentEvents(dataMap.employment_events.map(M.mapEmploymentEvent));
      if (has('checkpoints')) {
        const obs = dataMap.checkpoint_observations ?? [];
        setCheckpoints(dataMap.checkpoints.map((r) => M.mapCheckpoint(r, obs)));
      }
      if (has('checkpoint_conclusions')) setCheckpointConclusions(dataMap.checkpoint_conclusions.map(M.mapCheckpointConclusion));
      if (has('tasks')) setTasks(dataMap.tasks.map(M.mapTask));
      if (has('support_cases')) setSupportCases(dataMap.support_cases.map(M.mapSupportCase));
      if (has('case_events')) setCaseEvents(dataMap.case_events.map(M.mapCaseEvent));
      if (has('contract_policies')) setContractPolicies(dataMap.contract_policies.map(M.mapContractPolicy));
      if (has('contract_appendices')) setAppendices(dataMap.contract_appendices.map(M.mapContractAppendix));
      if (has('fee_rules')) setFeeRules(dataMap.fee_rules.map(M.mapFeeRule));
      if (has('charges')) setCharges(dataMap.charges.map(M.mapCharge));
      if (has('charge_documents')) setChargeDocuments(dataMap.charge_documents.map(M.mapChargeDocument));
      if (has('charge_adjustments')) setChargeAdjustments(dataMap.charge_adjustments.map(M.mapChargeAdjustment));
      if (has('cost_records')) setCosts(dataMap.cost_records.map(M.mapCostRecord));
      if (has('cost_allocations')) setCostAllocations(dataMap.cost_allocations.map(M.mapCostAllocation));
      if (has('period_snapshots')) {
        const lines = dataMap.snapshot_lines ?? [];
        setSnapshots(dataMap.period_snapshots.map((r) => M.mapPeriodSnapshot(r, lines)));
      }
      if (has('snapshot_adjustments')) setSnapshotAdjustments(dataMap.snapshot_adjustments.map(M.mapSnapshotAdjustment));
      if (has('nevanta_users')) setNevantaUsers(dataMap.nevanta_users.map(M.mapNevantaUser));
      if (has('approvals')) setApprovals(dataMap.approvals.map(M.mapApproval));
      if (has('role_assignments')) setRoleAssignments(dataMap.role_assignments.map(M.mapRoleAssignment));
      if (has('scope_grants')) setScopeGrants(dataMap.scope_grants.map(M.mapScopeGrant));
      if (has('access_policies')) setAccessPolicies(dataMap.access_policies.map(M.mapAccessPolicy));
      if (has('audit_logs')) setAuditLogs(dataMap.audit_logs.map(M.mapAuditLog));
      if (has('data_requests')) setDataRequests(dataMap.data_requests.map(M.mapDataRequest));
      if (has('data_export_requests')) setExportRequests(dataMap.data_export_requests.map(M.mapExportRequest));
      if (has('retention_policies')) setRetentionPolicies(dataMap.retention_policies.map(M.mapRetentionPolicy));
      if (has('workspace_documents')) setWorkspaceDocs(dataMap.workspace_documents.map(M.mapWorkspaceDoc));
      if (has('exception_queue')) setExceptions(dataMap.exception_queue.map(M.mapException));
      if (has('integration_batches')) setIntegrationBatches(dataMap.integration_batches.map(M.mapIntegrationBatch));
      if (has('integration_batch_lines')) setIntegrationBatchLines(dataMap.integration_batch_lines.map(M.mapIntegrationBatchLine));
      if (has('event_inbox')) setEventInbox(dataMap.event_inbox.map(M.mapEventInbox));
      if (has('event_outbox')) setEventOutbox(dataMap.event_outbox.map(M.mapEventOutbox));
      if (has('notifications')) setNotifications(dataMap.notifications.map(M.mapNotification));
      if (has('app_settings')) setAppSettings(dataMap.app_settings.map(M.mapAppSetting));
    },
    []
  );

  const refreshModules = useCallback(
    async (moduleIds: readonly string[]) => {
      if (!actorContext || actorContext.roleId === 'REVOKED' || actorContext.roleId === 'UNMAPPED') {
        await refreshAll();
        return;
      }
      const callToken = sessionGuardRef.current.captureCall();
      const tables = resolveTablesForModules(moduleIds);
      const dataMap = await refreshTables(
        tables,
        actorContext.roleId,
        (roleId, table) => selectForRole(roleId, table, TABLE_ORDER_BY[table]),
        moduleIds.join(',')
      );
      if (callToken.isStale()) return;
      applyScopedTables(dataMap);
    },
    [actorContext, applyScopedTables, refreshAll]
  );

  // Generic RPC invoker with error normalization + scoped module refresh (T1 / GAP-04)
  const callRpc = useCallback(
    async <T = Record<string, unknown>>(
      fnName: string,
      params: Record<string, unknown>,
      successMsg: string | ((res: Record<string, unknown>) => string),
      mapData?: (res: Record<string, unknown>) => T,
      options?: { publicOnly?: boolean }
    ): Promise<ActionResult<T>> => {
      const callToken = sessionGuardRef.current.captureCall();
      try {
        const { data, error } = await supabase.rpc(fnName, params);
        if (callToken.isStale()) {
          return {
            ok: false,
            message: 'Phiên làm việc đã thay đổi. Vui lòng thử lại.',
            errorCode: 'SESSION_CHANGED',
          };
        }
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
        const scopedModules = RPC_REFRESH_MODULES[fnName];
        if (options?.publicOnly) {
          await refreshPublicPublications();
        } else if (scopedModules && scopedModules.length > 0) {
          await refreshModules(scopedModules);
        } else {
          // Global fallback only for cross-cutting RPCs like `rpc_set_app_setting`
          // (updates actorContext flags `act03_absent`, `i18_legal_approved`).
          await refreshAll();
        }
        if (callToken.isStale()) {
          return {
            ok: false,
            message: 'Phiên làm việc đã thay đổi. Vui lòng thử lại.',
            errorCode: 'SESSION_CHANGED',
          };
        }
        return {
          ok: true,
          message: typeof successMsg === 'function' ? successMsg(res) : successMsg,
          data: mapData ? mapData(res) : (res as unknown as T),
        };
      } catch (err) {
        if (callToken.isStale()) {
          return {
            ok: false,
            message: 'Phiên làm việc đã thay đổi. Vui lòng thử lại.',
            errorCode: 'SESSION_CHANGED',
          };
        }
        return { ok: false, message: formatSupabaseError(err) };
      }
    },
    [refreshAll, refreshModules, refreshPublicPublications]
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
    invalidateInFlightRequests();
    sessionGuardRef.current.setUserId(null);
    await authSignOut();
    setActorContext(null);
    clearInternalState();
    await refreshPublicPublications();
  }, [clearInternalState, invalidateInFlightRequests, refreshPublicPublications]);

  const setRole = useCallback(
    async (profileIdOrRoleId: ActorRoleId | string): Promise<ActionResult> => {
      invalidateInFlightRequests();
      const res = await switchUatRole(profileIdOrRoleId);
      if (res.ok) {
        await refreshAll();
      }
      return { ok: res.ok, message: res.message, data: res.actorContext };
    },
    [invalidateInFlightRequests, refreshAll]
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

  const crmWebActions = useCrmWebActions({ callRpc, currentRole, locale, isAuthenticated });
  const atsActions = useAtsActions(callRpc);
  const partnerActions = usePartnerActions(callRpc);
  const qualityActions = useQualityActions(callRpc);
  const employmentActions = useEmploymentActions(callRpc);
  const financeActions = useFinanceActions(callRpc);
  const governanceActions = useGovernanceActions(callRpc);
  const notificationActions = useNotificationActions({
    userId: currentRole.userId,
    notifications,
    setNotifications,
    notificationPreferences,
    setNotificationPreferences,
  });

  const dismissLiveNotification = useCallback(() => setLatestLiveNotification(null), []);

  const myNotifications = useMemo(
    () => notifications.filter((n) => n.recipientId === currentRole.userId && !n.archivedAt),
    [notifications, currentRole.userId]
  );

  const unreadNotificationCount = useMemo(
    () => myNotifications.filter((n) => !n.isRead).length,
    [myNotifications]
  );

  const hasCriticalUnread = useMemo(
    () => myNotifications.some((n) => !n.isRead && (n.severity === 'CRITICAL' || n.isEscalation)),
    [myNotifications]
  );

  // Load personal notification preferences
  useEffect(() => {
    if (!isAuthenticated || !currentRole.userId) {
      setNotificationPreferences(null);
      return;
    }
    let active = true;
    void supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', currentRole.userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        if (data) {
          setNotificationPreferences(M.mapNotificationPreferences(data as Record<string, unknown>));
        } else {
          setNotificationPreferences({
            userId: currentRole.userId,
            mutedCategories: [],
            realtimeToastEnabled: true,
            escalationSoundEnabled: false,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, currentRole.userId]);

  // Supabase Realtime channel for instant multi-tab notifications sync
  useEffect(() => {
    if (!isAuthenticated || !currentRole.userId) return;
    const channel = supabase
      .channel(`ntf:${currentRole.userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${currentRole.userId}`,
        },
        (payload) => {
          const item = M.mapNotification(payload.new as Record<string, unknown>);
          setNotifications((prev) => {
            if (prev.some((n) => n.notificationId === item.notificationId)) return prev;
            return [item, ...prev];
          });
          const muted = notificationPreferences?.mutedCategories ?? [];
          const toastOn = notificationPreferences?.realtimeToastEnabled ?? true;
          const isCritical = item.severity === 'CRITICAL' || item.isEscalation;
          if ((toastOn && !muted.includes(item.category)) || isCritical) {
            setLatestLiveNotification(item);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${currentRole.userId}`,
        },
        (payload) => {
          const updated = M.mapNotification(payload.new as Record<string, unknown>);
          setNotifications((prev) =>
            prev.map((n) => (n.notificationId === updated.notificationId ? updated : n))
          );
        }
      )
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void supabase
          .from('notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50)
          .then(({ data }) => {
            if (data) {
              setNotifications((data as Record<string, unknown>[]).map(M.mapNotification));
            }
          });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void supabase.removeChannel(channel);
    };
  }, [
    isAuthenticated,
    currentRole.userId,
    notificationPreferences?.mutedCategories,
    notificationPreferences?.realtimeToastEnabled,
  ]);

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
      myNotifications,
      unreadNotificationCount,
      hasCriticalUnread,
      notificationPreferences,
      latestLiveNotification,
      dismissLiveNotification,
      appSettings,
      ingestPersonPii,
      ...crmWebActions,
      ...atsActions,
      ...partnerActions,
      ...qualityActions,
      ...employmentActions,
      ...financeActions,
      ...governanceActions,
      ...notificationActions,
      revealPersonPii,
      setAppSetting,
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
      myNotifications,
      unreadNotificationCount,
      hasCriticalUnread,
      notificationPreferences,
      latestLiveNotification,
      dismissLiveNotification,
      appSettings,
      ingestPersonPii,
      crmWebActions,
      atsActions,
      partnerActions,
      qualityActions,
      employmentActions,
      financeActions,
      governanceActions,
      notificationActions,
      revealPersonPii,
      setAppSetting,
    ]
  );

  const authSessionValue: AuthSessionValue = useMemo(
    () => ({
      session,
      authLoading,
      actorContext,
      isAuthenticated,
      currentRole,
      isHubVisible,
      signIn,
      signOut: handleSignOut,
      setRole,
    }),
    [session, authLoading, actorContext, isAuthenticated, currentRole, isHubVisible, signIn, handleSignOut, setRole]
  );

  return (
    <AuthSessionContext.Provider value={authSessionValue}>
      <NevantaStoreContext.Provider value={value}>{children}</NevantaStoreContext.Provider>
    </AuthSessionContext.Provider>
  );
};

export function useNevantaStore(): NevantaStoreValue {
  const ctx = useContext(NevantaStoreContext);
  if (!ctx) throw new Error('useNevantaStore must be used inside NevantaStoreProvider');
  return ctx;
}
