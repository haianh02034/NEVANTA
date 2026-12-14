import type {
  Hub,
  Customer,
  CustomerContact,
  Site,
  Campaign,
  Requisition,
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
  ConsentRecord,
  ApplicationSubmission,
  Application,
  ApplicationStatus,
  ApplicationStatusHistoryItem,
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
  PassportSkill,
  WorkerPassport,
  JobRubric,
  JobValueScore,
  JobFitResult,
  JobFitResultItem,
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
  SnapshotLine,
  SnapshotAdjustment,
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
  ActorRoleId,
  Locale,
} from '../types/domain';

type DbRow = Record<string, unknown>;

function str(v: unknown, fallback = ''): string {
  return v === null || v === undefined ? fallback : String(v);
}

function optStr(v: unknown): string | undefined {
  return v === null || v === undefined || v === '' ? undefined : String(v);
}

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function bool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function dateSlice(v: unknown, fallback = ''): string {
  const s = str(v, fallback);
  return s ? s.slice(0, 10) : fallback;
}

export function mapHub(r: DbRow): Hub {
  return {
    hubId: str(r.hub_id),
    code: str(r.code),
    name: str(r.name),
    region: str(r.region),
    status: optStr(r.status),
    coordinatorUserId: str(r.coordinator_user_id),
  };
}

export function mapCustomer(r: DbRow): Customer {
  return {
    customerId: str(r.customer_id),
    code: str(r.code),
    name: str(r.name),
    industry: str(r.industry),
    hubId: str(r.hub_id),
    taxCode: str(r.tax_code),
    status: (str(r.status, 'ACTIVE') as Customer['status']),
    accountOwnerId: str(r.account_owner_id, 'usr-bd-01'),
    pilotStatus: optStr(r.pilot_status),
    dataSharingScope: optStr(r.data_sharing_scope),
    primaryContact: optStr(r.primary_contact),
    verificationSource: optStr(r.verification_source),
  };
}

export function mapCustomerContact(r: DbRow): CustomerContact {
  return {
    contactId: str(r.contact_id),
    customerId: str(r.customer_id),
    siteId: optStr(r.site_id),
    fullName: str(r.full_name),
    title: str(r.role_title),
    email: str(r.email),
    phone: str(r.phone_masked),
    isPrimary: bool(r.is_primary, false),
    canConfirmD1: bool(r.can_confirm_d1, true),
    canConfirmDx: bool(r.can_confirm_dx, true),
    active: bool(r.active, true),
  };
}

export function mapSite(r: DbRow): Site {
  return {
    siteId: str(r.site_id),
    customerId: str(r.customer_id),
    hubId: str(r.hub_id),
    code: str(r.code ?? r.site_id),
    name: str(r.name),
    address: str(r.address),
    status: optStr(r.status),
  };
}

export function mapCampaign(r: DbRow): Campaign {
  return {
    campaignId: str(r.campaign_id),
    customerId: str(r.customer_id),
    hubId: optStr(r.hub_id),
    code: optStr(r.code),
    name: str(r.name),
    targetHeadcount: num(r.target_headcount, 50),
    startDate: dateSlice(r.start_date),
    endDate: dateSlice(r.end_date),
    status: str(r.status, 'ACTIVE') as Campaign['status'],
  };
}

export function mapRequisition(r: DbRow): Requisition {
  return {
    requisitionId: str(r.requisition_id),
    code: str(r.code),
    customerId: str(r.customer_id),
    siteId: str(r.site_id),
    hubId: str(r.hub_id),
    campaignId: str(r.campaign_id),
    jobCatalogId: str(r.job_catalog_id),
    title: str(r.title),
    headcount: num(r.target_headcount, 1),
    filledCount: num(r.filled_count, 0),
    status: str(r.status, 'OPEN') as Requisition['status'],
    activeJdVersionId: str(r.active_jd_version_id),
    hiringType: optStr(r.hiring_type),
    neededBy: optStr(r.needed_by),
    closedAt: optStr(r.closed_at),
    createdBy: str(r.created_by, 'usr-bd-01'),
    createdAt: dateSlice(r.created_at),
  };
}

export function mapJdVersion(r: DbRow): JdVersion {
  const reqArr = strArr(r.requirements);
  const fallbackReq = str(r.requirements_vi)
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    jdVersionId: str(r.jd_version_id),
    requisitionId: str(r.requisition_id),
    versionNumber: num(r.version_number, 1),
    titleVi: str(r.title_vi),
    titleEn: str(r.title_en),
    salaryRange: str(r.salary_range),
    shiftPattern: str(r.shift_pattern),
    requirements: reqArr.length > 0 ? reqArr : fallbackReq,
    benefits: strArr(r.benefits),
    internalNotes: str(r.internal_notes),
    lifecycleStatus: str(r.lifecycle_status, 'DRAFT') as JdVersion['lifecycleStatus'],
    createdBy: str(r.created_by),
    confirmedBy: optStr(r.confirmed_by),
    confirmedAt: optStr(r.confirmed_at),
    changeSummary: str(r.change_summary),
    sourceDocId: optStr(r.source_doc_id),
    supersededBy: optStr(r.superseded_by),
    approvalId: optStr(r.approval_id),
    effectiveAt: optStr(r.effective_at),
    effectiveTo: optStr(r.effective_to),
  };
}

export function mapJobCatalog(r: DbRow): JobCatalogItem {
  return {
    jobId: str(r.job_id),
    jobCode: str(r.job_code),
    jobName: str(r.job_name),
    occupationGroup: str(r.occupation_group),
    serviceLine: str(r.service_line),
    status: str(r.status, 'ACTIVE') as JobCatalogItem['status'],
    approvalId: optStr(r.approval_id),
  };
}

export function mapSkillsCatalog(r: DbRow): SkillsCatalogItem {
  return {
    skillId: str(r.skill_id),
    skillCode: str(r.skill_code),
    skillName: str(r.skill_name),
    skillCategory: str(r.skill_category),
    status: str(r.status, 'ACTIVE') as SkillsCatalogItem['status'],
    approvalId: optStr(r.approval_id),
  };
}

export function mapKpiTarget(r: DbRow): KpiTarget {
  return {
    targetId: str(r.target_id),
    hubId: str(r.hub_id),
    customerId: optStr(r.customer_id),
    kpiCode: str(r.kpi_code),
    targetValue: num(r.target_value, 0),
    periodCode: str(r.period_code),
    status: str(r.status, 'DRAFT') as KpiTarget['status'],
    approvalId: optStr(r.approval_id),
    createdBy: optStr(r.created_by),
    approvedBy: optStr(r.approved_by),
    effectiveAt: str(r.effective_at),
  };
}

export function mapWebPublication(r: DbRow): WebPublication {
  return {
    publicationId: str(r.publication_id),
    requisitionId: str(r.requisition_id),
    jdVersionId: str(r.jd_version_id),
    hubId: optStr(r.hub_id),
    contentId: optStr(r.content_id),
    contentGroupId: optStr(r.content_group_id),
    slug: str(r.slug ?? r.publication_id),
    locale: (optStr(r.locale) as Locale | undefined) ?? 'vi',
    hubName: str(r.hub_name),
    locationVi: str(r.location_vi),
    locationEn: str(r.location_en),
    titleVi: str(r.title_vi),
    titleEn: str(r.title_en),
    summaryVi: str(r.summary_vi),
    summaryEn: str(r.summary_en),
    requirementsVi: strArr(r.requirements_vi),
    requirementsEn: strArr(r.requirements_en),
    benefitsVi: strArr(r.benefits_vi),
    benefitsEn: strArr(r.benefits_en),
    salaryDisplayVi: str(r.salary_display_vi),
    salaryDisplayEn: str(r.salary_display_en),
    shiftVi: str(r.shift_vi),
    shiftEn: str(r.shift_en),
    allowedFields: strArr(r.allowed_fields),
    publicationStatus: str(r.status, 'DRAFT') as WebPublication['publicationStatus'],
    publishedBy: optStr(r.published_by),
    approvedBy: optStr(r.approved_by),
    publishedAt: optStr(r.published_at),
    validFrom: optStr(r.valid_from),
    expiresAt: dateSlice(r.valid_to),
    revokedAt: optStr(r.revoked_at),
  };
}

export function mapPublicationDraft(r: DbRow): PublicationDraft {
  return {
    draftId: str(r.draft_id),
    jdVersionId: str(r.jd_version_id),
    createdBy: str(r.created_by),
    draftStatus: str(r.draft_status, 'DRAFT') as PublicationDraft['draftStatus'],
    allowedFields: strArr(r.allowed_fields),
    payload: obj(r.payload),
    submittedAt: optStr(r.submitted_at),
    createdAt: str(r.created_at),
  };
}

export function mapWebContent(r: DbRow): WebContent {
  return {
    contentId: str(r.content_id),
    draftId: optStr(r.draft_id),
    contentGroupId: str(r.content_group_id),
    locale: str(r.locale, 'vi') as Locale,
    title: str(r.title),
    body: str(r.body),
    status: str(r.status, 'DRAFT') as WebContent['status'],
    contentVersion: num(r.content_version, 1),
    createdAt: str(r.created_at),
  };
}

export function mapWebAsset(r: DbRow): WebAsset {
  return {
    assetId: str(r.asset_id),
    contentId: str(r.content_id),
    assetUrl: str(r.asset_url),
    assetType: str(r.asset_type, 'IMAGE') as WebAsset['assetType'],
    usageRights: str(r.usage_rights),
    rightsExpireAt: optStr(r.rights_expire_at),
    status: str(r.status, 'ACTIVE') as WebAsset['status'],
  };
}

export function mapPublicationEvent(r: DbRow): PublicationEvent {
  return {
    publicationEventId: str(r.publication_event_id),
    publicationId: str(r.publication_id),
    actorId: str(r.actor_id),
    eventType: str(r.event_type),
    reason: str(r.reason),
    occurredAt: str(r.occurred_at),
  };
}

export function mapPerson(r: DbRow): Person {
  const dob = optStr(r.date_of_birth);
  const dobYear = dob ? Number(dob.slice(0, 4)) || 2000 : 1900;
  return {
    personId: str(r.person_id),
    code: str(r.code),
    fullName: str(r.full_name),
    phoneMasked: str(r.phone_masked),
    phoneHash: str(r.phone_hash),
    cccdMasked: str(r.national_id_masked),
    cccdHash: str(r.national_id_hash),
    dobYear,
    dateOfBirth: dob ?? null,
    gender: (optStr(r.gender) as Person['gender']) ?? 'Nam',
    hubId: str(r.hub_id),
    sourceChannel: str(r.source_channel, 'INTERNAL_RECRUITER') as Person['sourceChannel'],
    verified: str(r.verification_status) === 'VERIFIED',
    verificationStatus: optStr(r.verification_status),
    mergedIntoPersonId: optStr(r.merged_into_person_id),
    isAnonymized: bool(r.is_anonymized, false),
  };
}

export function mapConsent(r: DbRow): ConsentRecord {
  return {
    consentId: str(r.consent_id),
    personId: optStr(r.person_id),
    consentType: str(r.consent_type),
    noticeVersion: str(r.notice_version),
    purpose: str(r.purpose),
    consentStatus: str(r.consent_status, 'GRANTED') as ConsentRecord['consentStatus'],
    grantedAt: str(r.granted_at),
    withdrawnAt: optStr(r.withdrawn_at),
  };
}

export function mapSubmission(r: DbRow): ApplicationSubmission {
  return {
    submissionId: str(r.submission_id),
    personId: optStr(r.person_id),
    receiptId: str(r.receipt_id),
    idempotencyKey: str(r.idempotency_key),
    publicationId: str(r.publication_id),
    requisitionId: str(r.requisition_id),
    jdVersionId: optStr(r.jd_version_id),
    sourceChannel: optStr(r.source_channel) as ApplicationSubmission['sourceChannel'],
    partnerId: optStr(r.partner_id),
    fullName: str(r.full_name),
    phoneMasked: str(r.phone_masked),
    consentGranted: bool(r.consent_accepted, true),
    consentVersion: str(r.consent_version),
    consentId: optStr(r.consent_id),
    correlationId: optStr(r.correlation_id),
    locale: optStr(r.locale) as Locale | undefined,
    submittedPayload: obj(r.submitted_payload),
    submittedAt: str(r.submitted_at),
    status: str(r.status, 'RECEIVED') as ApplicationSubmission['status'],
    linkedApplicationId: optStr(r.linked_application_id),
  };
}

export function mapApplication(r: DbRow): Application {
  const rawHist = Array.isArray(r.history) ? r.history : [];
  const history: ApplicationStatusHistoryItem[] = rawHist.map((h) => {
    const item = obj(h);
    return {
      historyId: str(item.historyId),
      fromStatus: str(item.fromStatus, 'NEW') as ApplicationStatus | 'NEW',
      toStatus: str(item.toStatus, 'RECEIVED') as ApplicationStatus,
      jdVersionId: str(item.jdVersionId),
      changedBy: str(item.changedBy),
      changedAt: str(item.changedAt),
      note: optStr(item.note),
    };
  });

  return {
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    requisitionId: str(r.requisition_id),
    jdVersionId: str(r.jd_version_id),
    customerId: str(r.customer_id),
    hubId: str(r.hub_id),
    siteId: str(r.site_id),
    applicationStatus: str(r.application_status ?? r.status, 'RECEIVED') as ApplicationStatus,
    sourceChannel: str(r.source_channel, 'INTERNAL_RECRUITER') as Application['sourceChannel'],
    partnerId: optStr(r.partner_id),
    jobFitScore: r.job_fit_score === null || r.job_fit_score === undefined ? undefined : num(r.job_fit_score),
    interviewDate: optStr(r.interview_date),
    offerSalary: r.offer_salary === null || r.offer_salary === undefined ? undefined : num(r.offer_salary),
    createdAt: dateSlice(r.created_at),
    history,
  };
}

export function mapInterviewAppointment(r: DbRow): InterviewAppointment {
  return {
    appointmentId: str(r.appointment_id),
    applicationId: str(r.application_id),
    jdVersionId: str(r.jd_version_id),
    rescheduledFromId: optStr(r.rescheduled_from_id),
    appointmentNo: num(r.appointment_no, 1),
    scheduledAt: str(r.scheduled_at),
    location: str(r.location, 'Nhà máy / Hub'),
    appointmentStatus: str(r.appointment_status, 'SCHEDULED') as InterviewAppointment['appointmentStatus'],
    attendanceStatus: str(r.attendance_status, 'PENDING') as InterviewAppointment['attendanceStatus'],
    attendedAt: optStr(r.attended_at),
    createdBy: str(r.created_by),
    createdAt: str(r.created_at),
  };
}

export function mapDuplicateCandidate(r: DbRow): DuplicateCandidate {
  return {
    candidateId: str(r.duplicate_id),
    submissionId: optStr(r.submission_id),
    primaryPersonId: str(r.primary_person_id),
    suspectedPersonId: str(r.suspected_person_id),
    matchReason: str(r.match_reason),
    confidence: num(r.confidence_pct, 0),
    status: str(r.status, 'OPEN') as DuplicateCandidate['status'],
    resolvedBy: optStr(r.resolved_by),
    resolvedAt: optStr(r.resolved_at),
  };
}

export function mapMergeHistory(r: DbRow): PersonMergeHistory {
  return {
    mergeId: str(r.merge_id),
    targetPersonId: str(r.target_person_id),
    oldPersonId: str(r.old_person_id),
    approvalId: optStr(r.approval_id),
    mergeReason: str(r.merge_reason),
    isReverted: bool(r.is_reverted, false),
    revertedByApprovalId: optStr(r.reverted_by_approval_id),
    mergedAt: str(r.merged_at),
    revertedAt: optStr(r.reverted_at),
  };
}

export function mapD1Proposal(r: DbRow): D1Proposal {
  const onBehalfOfMeta: OnBehalfOfMeta = {
    recordedBy: str(r.recorded_by),
    onBehalfOf: str(r.on_behalf_of),
    intakeChannel: str(r.intake_channel, 'onsite_direct') as OnBehalfOfMeta['intakeChannel'],
    evidenceId: optStr(r.evidence_id),
  };
  return {
    proposalId: str(r.proposal_id),
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    customerId: str(r.customer_id),
    siteId: str(r.site_id),
    hubId: str(r.hub_id),
    requisitionId: str(r.requisition_id),
    proposedD1Date: dateSlice(r.proposed_d1_date),
    proposalStatus: str(r.proposal_status, 'PENDING_CHECK') as D1Proposal['proposalStatus'],
    mode: optStr(r.mode) as D1Proposal['mode'],
    batchCode: optStr(r.batch_code),
    shift: optStr(r.shift),
    customerContactId: optStr(r.customer_contact_id),
    approvalId: optStr(r.approval_id),
    idempotencyKey: optStr(r.idempotency_key),
    onBehalfOfMeta,
    recordedAt: optStr(r.recorded_at),
    checkedBy: optStr(r.checked_by),
    checkedAt: optStr(r.checked_at),
    rejectReason: optStr(r.rejection_reason),
  };
}

export function mapPartner(r: DbRow): Partner {
  return {
    partnerId: str(r.partner_id),
    code: str(r.code),
    name: str(r.name),
    tier: str(r.tier, 'STANDARD') as Partner['tier'],
    hubIds: strArr(r.hub_ids),
    monthlyCapacity: num(r.monthly_capacity, 0),
    qualityRating: num(r.quality_rating, 4.0),
    status: str(r.status, 'ACTIVE') as Partner['status'],
    d1FeeAmount: num(r.d1_fee_amount, 500000),
    termVersion: str(r.term_version),
  };
}

export function mapPartnerTerm(r: DbRow): PartnerTerm {
  return {
    partnerTermId: str(r.partner_term_id),
    partnerId: str(r.partner_id),
    approvalId: optStr(r.approval_id),
    versionNo: num(r.version_no, 1),
    feeRate: num(r.fee_rate, 0),
    paymentTerms: str(r.payment_terms),
    effectiveFrom: str(r.effective_from),
    effectiveTo: optStr(r.effective_to),
    status: str(r.status, 'ACTIVE') as PartnerTerm['status'],
  };
}

export function mapPartnerCapability(r: DbRow): PartnerCapability {
  return {
    capabilityId: str(r.capability_id),
    partnerId: str(r.partner_id),
    evidenceId: optStr(r.evidence_id),
    industry: str(r.industry),
    occupationGroup: str(r.occupation_group),
    capacity: num(r.capacity, 0),
    qualityScore: num(r.quality_score, 4.0),
    status: str(r.status, 'ACTIVE') as PartnerCapability['status'],
  };
}

export function mapAllocation(r: DbRow): Allocation {
  return {
    allocationId: str(r.allocation_id),
    requisitionId: str(r.requisition_id),
    partnerId: str(r.partner_id),
    hubId: str(r.hub_id),
    partnerTermId: optStr(r.partner_term_id),
    allocatedBy: optStr(r.allocated_by),
    targetQuota: num(r.target_quota, 0),
    referredCount: num(r.submitted_count, 0),
    status: str(r.status, 'OPEN') as Allocation['status'],
    dueAt: optStr(r.due_at),
  };
}

export function mapReferral(r: DbRow): Referral {
  return {
    referralId: str(r.referral_id),
    allocationId: str(r.allocation_id),
    partnerId: str(r.partner_id),
    personId: str(r.person_id),
    requisitionId: str(r.requisition_id),
    jdVersionId: optStr(r.jd_version_id),
    hubId: optStr(r.hub_id),
    submissionId: optStr(r.submission_id),
    applicationId: optStr(r.application_id),
    referredAt: str(r.submitted_at),
    evidenceId: str(r.evidence_id),
    intakePoint: optStr(r.intake_point),
    attributionStatus: str(r.status, 'PENDING') as Referral['attributionStatus'],
  };
}

export function mapSourceDispute(r: DbRow): SourceDispute {
  return {
    disputeId: str(r.dispute_id),
    personId: str(r.person_id),
    requisitionId: str(r.requisition_id),
    hubId: str(r.hub_id),
    claimPartnerIds: strArr(r.claim_partner_ids),
    referralIds: strArr(r.referral_ids),
    disputeStatus: str(r.dispute_status, 'OPENED') as SourceDispute['disputeStatus'],
    openedAt: str(r.created_at),
    openedBy: optStr(r.opened_by),
    disputeReason: optStr(r.dispute_reason),
    slaDueDate: dateSlice(r.sla_due_at),
    assessedBy: optStr(r.assessed_by),
    winnerPartnerId: optStr(r.winner_partner_id),
    decisionReason: optStr(r.decision_reason),
    decidedAt: optStr(r.decided_at),
    ruleVersion: str(r.rule_version, 'VMS-ATTR-v1.0'),
  };
}

export function mapAttributionDecision(r: DbRow): AttributionDecision {
  return {
    decisionId: str(r.decision_id),
    disputeId: str(r.dispute_id),
    winningAttributionId: optStr(r.winning_attribution_id),
    winnerPartnerId: optStr(r.winner_partner_id),
    ruleVersionId: optStr(r.rule_version_id),
    approvalId: optStr(r.approval_id),
    decidedBy: str(r.decided_by),
    decisionVersion: num(r.decision_version, 1),
    decision: str(r.decision, 'ASSIGNED_PARTNER') as AttributionDecision['decision'],
    reason: str(r.reason),
    evidenceId: optStr(r.evidence_id),
    decidedAt: str(r.decided_at),
  };
}

export function mapEvidence(r: DbRow): Evidence {
  return {
    evidenceId: str(r.evidence_id),
    personId: optStr(r.person_id),
    objectRefId: optStr(r.object_ref_id),
    title: str(r.title),
    category: str(r.category, 'OTHER') as Evidence['category'],
    allowedUse: str(r.allowed_use, 'UNCLASSIFIED') as Evidence['allowedUse'],
    classification: optStr(r.classification),
    workspaceUrl: str(r.drive_url),
    workspaceDocumentId: optStr(r.workspace_document_id),
    validFrom: dateSlice(r.valid_from),
    validTo: optStr(r.valid_to) ? dateSlice(r.valid_to) : undefined,
    uploadedBy: optStr(r.uploaded_by),
    verifiedBy: optStr(r.verified_by),
    verifiedAt: optStr(r.verified_at),
    status: str(r.verification_status, 'SELF_DECLARED') as Evidence['status'],
  };
}

export function mapPassportSkill(r: DbRow): PassportSkill {
  return {
    passportSkillId: str(r.passport_skill_id),
    skillId: optStr(r.skill_id),
    skillCode: str(r.skill_code),
    skillName: str(r.skill_name),
    level: str(r.proficiency_level, 'BASIC') as PassportSkill['level'],
    evidenceId: optStr(r.evidence_id),
    verifiedBy: optStr(r.verified_by),
    verifiedAt: optStr(r.verified_at),
    status: str(r.verification_status, 'SELF_DECLARED') as PassportSkill['status'],
    validTo: optStr(r.expires_at) ? dateSlice(r.expires_at) : undefined,
  };
}

export function mapWorkerPassport(r: DbRow, skillsRows: DbRow[]): WorkerPassport {
  const passportId = str(r.passport_id);
  const matching = skillsRows.filter((s) => str(s.passport_id) === passportId).map(mapPassportSkill);
  const jsonSkills = Array.isArray(r.skills)
    ? r.skills.map((s) => {
        const it = obj(s);
        return {
          passportSkillId: str(it.passportSkillId),
          skillCode: str(it.skillCode),
          skillName: str(it.skillName),
          level: str(it.level, 'BASIC') as PassportSkill['level'],
          evidenceId: optStr(it.evidenceId),
          status: str(it.status, 'SELF_DECLARED') as PassportSkill['status'],
          validTo: optStr(it.validTo),
        };
      })
    : [];

  return {
    passportId,
    personId: str(r.person_id),
    version: num(r.passport_version, 1),
    yearsExperience: num(r.years_experience, 0),
    preferredShift: str(r.preferred_shift),
    passportStatus: optStr(r.passport_status),
    skills: matching.length > 0 ? matching : jsonSkills,
    updatedAt: str(r.updated_at),
  };
}

export function mapJobRubric(r: DbRow): JobRubric {
  return {
    rubricId: str(r.rubric_id),
    jobCatalogCode: str(r.job_catalog_code),
    occupationGroup: optStr(r.occupation_group),
    jobTitle: str(r.name),
    ruleVersion: str(r.version),
    versionNo: num(r.version_no, 1),
    skillWeight: num(r.skill_weight, 25),
    effortWeight: num(r.effort_weight, 25),
    responsibilityWeight: num(r.responsibility_weight, 25),
    conditionWeight: num(r.condition_weight, 25),
    skillScore: num(r.skill_score, 0),
    effortScore: num(r.effort_score, 0),
    responsibilityScore: num(r.responsibility_score, 0),
    conditionScore: num(r.condition_score, 0),
    totalScore: num(r.total_score, 0),
    status: str(r.status, 'DRAFT') as JobRubric['status'],
    ruleVersionId: optStr(r.rule_version_id),
    approvalId: optStr(r.approval_id),
    effectiveFrom: optStr(r.effective_from),
    effectiveTo: optStr(r.effective_to),
    approvedBy: optStr(r.approved_by),
  };
}

export function mapJobValueScore(r: DbRow): JobValueScore {
  return {
    jobValueId: str(r.job_value_id),
    jobId: str(r.job_id),
    rubricId: str(r.rubric_id),
    ruleVersionId: optStr(r.rule_version_id),
    versionNo: num(r.version_no, 1),
    skillScore: num(r.skill_score, 0),
    effortScore: num(r.effort_score, 0),
    responsibilityScore: num(r.responsibility_score, 0),
    conditionScore: num(r.condition_score, 0),
    totalScore: num(r.total_score, 0),
    effectiveAt: str(r.effective_at),
  };
}

export function mapJobFitResult(r: DbRow, itemRows: DbRow[]): JobFitResult {
  const fitId = str(r.fit_id);
  const dbItems = itemRows
    .filter((it) => str(it.fit_id) === fitId)
    .map((it): JobFitResultItem => ({
      fitItemId: str(it.fit_item_id),
      group: str(it.criterion_type, 'MANDATORY') as JobFitResultItem['group'],
      criterion: str(it.criterion_label),
      passed: bool(it.is_met, false),
      weight: num(it.score_delta, 0),
      explanation: str(it.explanation),
    }));

  const jsonItems: JobFitResultItem[] = Array.isArray(r.breakdown)
    ? r.breakdown.map((b) => {
        const it = obj(b);
        return {
          fitItemId: str(it.fitItemId),
          group: str(it.group, 'MANDATORY') as JobFitResultItem['group'],
          criterion: str(it.criterion),
          passed: bool(it.passed, false),
          weight: num(it.weight, 0),
          explanation: str(it.explanation),
        };
      })
    : [];

  return {
    fitId,
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    jdVersionId: str(r.jd_version_id),
    ruleSetId: optStr(r.rule_set_id),
    ruleSetVersion: str(r.rule_version_id ?? 'RV-JF-V1'),
    passportId: optStr(r.passport_id),
    rubricId: optStr(r.rubric_id),
    totalScore: num(r.total_score, 0),
    recommendation: str(r.fit_level, 'CONDITIONAL') as JobFitResult['recommendation'],
    whitelistedEvidenceIds: strArr(r.whitelisted_evidence_ids),
    excludedEvidenceCount: num(r.excluded_evidence_count, 0),
    items: dbItems.length > 0 ? dbItems : jsonItems,
    explanation: optStr(r.explanation),
    reviewedBy: optStr(r.reviewed_by),
    reviewOverrideNote: optStr(r.review_override_note),
    assessedAt: str(r.evaluated_at),
  };
}

export function mapJobFitReview(r: DbRow): JobFitReview {
  return {
    reviewId: str(r.review_id),
    fitId: str(r.fit_id),
    reviewerId: str(r.reviewer_id),
    reviewResult: str(r.review_result),
    reviewReason: str(r.review_reason),
    reviewVersion: num(r.review_version, 1),
    reviewedAt: str(r.reviewed_at),
  };
}

export function mapQualityResult(r: DbRow): QualityResult {
  return {
    qualityResultId: str(r.quality_result_id),
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    qualityRuleId: optStr(r.quality_rule_id),
    ruleVersionId: optStr(r.rule_version_id),
    ruleSetVersion: str(r.rule_set_version, 'QUAL-v1.0'),
    documentCompleteness: num(r.document_completeness, 100),
    slaCompliance: num(r.sla_compliance, 100),
    overallGrade: str(r.overall_grade, 'A') as QualityResult['overallGrade'],
    assessedAt: str(r.assessed_at),
  };
}

export function mapCohort(r: DbRow): Cohort {
  return {
    cohortId: str(r.cohort_id),
    hubId: str(r.hub_id),
    customerId: str(r.customer_id),
    requisitionId: optStr(r.requisition_id),
    ruleVersionId: optStr(r.rule_version_id),
    periodMonth: str(r.period_month),
    cohortName: str(r.cohort_name),
    memberCount: num(r.member_count, 0),
    d1WindowStart: optStr(r.d1_window_start),
    d1WindowEnd: optStr(r.d1_window_end),
    status: str(r.status, 'ACTIVE'),
  };
}

export function mapCohortMember(r: DbRow): CohortMember {
  return {
    cohortMemberId: str(r.cohort_member_id),
    cohortId: str(r.cohort_id),
    personId: str(r.person_id),
    originPlacementId: optStr(r.origin_placement_id),
    originD1Date: dateSlice(r.origin_d1_date),
    memberStatus: str(r.member_status, 'ACTIVE') as CohortMember['memberStatus'],
  };
}

export function mapPlacement(r: DbRow): Placement {
  return {
    placementId: str(r.placement_id),
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    customerId: str(r.customer_id),
    siteId: str(r.site_id),
    hubId: str(r.hub_id),
    requisitionId: str(r.requisition_id),
    cohortId: str(r.cohort_id),
    cohortMemberId: optStr(r.cohort_member_id),
    d1ProposalId: optStr(r.d1_proposal_id),
    oldPlacementId: optStr(r.old_placement_id),
    originD1Date: dateSlice(r.d1_date),
    status: str(r.status, 'ACTIVE') as Placement['status'],
    leftDate: optStr(r.left_date) ? dateSlice(r.left_date) : undefined,
    externalEmployerConfirmed: bool(r.external_employer_confirmed, false),
    externalStartDate: optStr(r.external_start_date) ? dateSlice(r.external_start_date) : undefined,
  };
}

export function mapPlacementTransition(r: DbRow): PlacementTransition {
  return {
    transitionId: str(r.transition_id),
    oldPlacementId: str(r.old_placement_id),
    newPlacementId: str(r.new_placement_id),
    transitionReason: str(r.transition_reason),
    approvalId: optStr(r.approval_id),
    transitionedAt: str(r.transitioned_at),
  };
}

export function mapEmploymentEvent(r: DbRow): EmploymentEvent {
  return {
    eventId: str(r.event_id),
    placementId: str(r.placement_id),
    checkpointId: optStr(r.checkpoint_id),
    evidenceId: optStr(r.evidence_id),
    eventType: str(r.event_type) as EmploymentEvent['eventType'],
    eventStatus: str(r.event_status, 'CONFIRMED') as EmploymentEvent['eventStatus'],
    effectiveAt: dateSlice(r.effective_at),
    receivedAt: str(r.received_at),
    recordedBy: str(r.recorded_by),
    note: optStr(r.note),
  };
}

export function mapObservation(r: DbRow): CheckpointObservation {
  const side = str(r.side).toUpperCase();
  return {
    observationId: str(r.observation_id),
    checkpointId: optStr(r.checkpoint_id),
    personId: optStr(r.person_id),
    observerType: side === 'EMPLOYER' || side === 'CUSTOMER' ? 'CUSTOMER' : 'WORKER',
    workingAtOriginalCustomer: bool(r.working_at_original_customer, false),
    workingAnywhere: bool(r.working_anywhere, false),
    hasVerifiedEvidence: bool(r.has_verified_evidence, false),
    evidenceId: optStr(r.evidence_id),
    employmentEffectiveDate: optStr(r.employment_effective_date)
      ? dateSlice(r.employment_effective_date)
      : undefined,
    employmentEndDate: optStr(r.employment_end_date) ? dateSlice(r.employment_end_date) : undefined,
    isSelfReportedUnverified: bool(r.is_self_reported_unverified, false),
    note: str(r.note),
    onBehalfOfMeta: {
      recordedBy: str(r.recorded_by),
      onBehalfOf: str(r.on_behalf_of),
      intakeChannel: str(r.intake_channel, 'onsite_direct') as OnBehalfOfMeta['intakeChannel'],
      evidenceId: optStr(r.evidence_id),
    },
    observedAt: str(r.recorded_at),
  };
}

export function mapCheckpoint(r: DbRow, obsRows: DbRow[]): Checkpoint {
  const cpId = str(r.checkpoint_id);
  const matchingObs = obsRows.filter((o) => str(o.checkpoint_id) === cpId).map(mapObservation);
  const customerObservation = matchingObs
    .filter((o) => o.observerType === 'CUSTOMER')
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0];
  const workerObservation = matchingObs
    .filter((o) => o.observerType === 'WORKER')
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0];

  return {
    checkpointId: cpId,
    placementId: str(r.placement_id),
    personId: str(r.person_id),
    customerId: str(r.customer_id),
    hubId: str(r.hub_id),
    cohortId: str(r.cohort_id),
    cohortMemberId: optStr(r.cohort_member_id),
    milestone: str(r.milestone, 'D30') as Checkpoint['milestone'],
    ageDay: r.age_day === null || r.age_day === undefined ? undefined : num(r.age_day),
    dueDate: dateSlice(r.due_date),
    checkpointStatus: str(r.checkpoint_status, 'SCHEDULED') as Checkpoint['checkpointStatus'],
    customerObservation,
    workerObservation,
    k03aStatus: str(r.k03a_status, 'NOT_MATURE') as Checkpoint['k03aStatus'],
    k03bStatus: str(r.k03b_status, 'NOT_MATURE') as Checkpoint['k03bStatus'],
    reconciliationMode: str(r.reconciliation_mode, 'PENDING') as Checkpoint['reconciliationMode'],
    conclusionNote: optStr(r.conclusion_note),
    concludedBy: optStr(r.concluded_by),
    conclusionVersion:
      r.conclusion_version === null || r.conclusion_version === undefined
        ? undefined
        : num(r.conclusion_version),
  };
}

export function mapCheckpointConclusion(r: DbRow): CheckpointConclusion {
  return {
    conclusionId: str(r.conclusion_id),
    checkpointId: str(r.checkpoint_id),
    ruleVersionId: optStr(r.rule_version_id),
    enteredBy: str(r.entered_by),
    approvalId: optStr(r.approval_id),
    conclusionVersion: num(r.conclusion_version, 1),
    metricCode: str(r.metric_code, 'K03A') as CheckpointConclusion['metricCode'],
    conclusionCode: str(r.conclusion_code, 'NOT_MATURE') as CheckpointConclusion['conclusionCode'],
    conclusionStatus: str(r.conclusion_status, 'AUTO_CONFIRMED') as CheckpointConclusion['conclusionStatus'],
    conclusionReason: str(r.conclusion_reason),
    concludedAt: str(r.concluded_at),
  };
}

export function mapTask(r: DbRow): TaskItem {
  return {
    taskId: str(r.task_id),
    hubId: str(r.hub_id),
    placementId: optStr(r.placement_id),
    checkpointId: optStr(r.checkpoint_id),
    assignedTo: optStr(r.assigned_to),
    taskType: str(r.task_type),
    taskStatus: str(r.task_status, 'OPEN') as TaskItem['taskStatus'],
    dueAt: str(r.due_at),
    completedAt: optStr(r.completed_at),
  };
}

export function mapSupportCase(r: DbRow): SupportCase {
  const amt = num(r.service_purchase_amount ?? r.service_cost_vnd, 0);
  return {
    caseId: str(r.case_id),
    code: str(r.code ?? r.case_id),
    personId: str(r.person_id),
    placementId: optStr(r.placement_id),
    checkpointId: optStr(r.checkpoint_id),
    hubId: str(r.hub_id),
    category: str(r.category),
    priority: optStr(r.priority) as SupportCase['priority'],
    severity: optStr(r.severity) as SupportCase['severity'],
    summary: str(r.summary),
    caseStatus: str(r.status, 'NEW') as SupportCase['caseStatus'],
    evidenceId: optStr(r.evidence_id),
    assignedTo: str(r.assigned_to),
    createdAt: str(r.created_at),
    resolvedAt: optStr(r.resolved_at),
    closedAt: optStr(r.closed_at),
    servicePurchaseAmount: amt > 0 ? amt : undefined,
    servicePurchaseStatus: (optStr(r.service_purchase_status) as SupportCase['servicePurchaseStatus']) ?? 'NONE',
    serviceApprovalVoucher: optStr(r.service_approval_voucher),
    recordedBy: optStr(r.recorded_by),
    onBehalfOf: optStr(r.on_behalf_of),
    intakeChannel: optStr(r.intake_channel),
  };
}

export function mapCaseEvent(r: DbRow): CaseEvent {
  return {
    caseEventId: str(r.case_event_id),
    caseId: str(r.case_id),
    actorId: str(r.actor_id),
    eventType: str(r.event_type),
    oldStatus: optStr(r.old_status),
    newStatus: optStr(r.new_status),
    eventNote: str(r.event_note),
    occurredAt: str(r.occurred_at),
  };
}

export function mapContractPolicy(r: DbRow): ContractPolicy {
  return {
    policyId: str(r.policy_id),
    customerId: str(r.customer_id),
    serviceLine: str(r.service_line),
    policyType: str(r.policy_type, 'STANDARD_RPO'),
    versionNo: num(r.version_no, 1),
    startFeeVnd: num(r.start_fee_vnd, 0),
    bonusD30Vnd: num(r.bonus_d30_vnd, 0),
    warrantyDays: num(r.warranty_days, 15),
    effectiveFrom: dateSlice(r.effective_from),
    effectiveTo: dateSlice(r.effective_to),
    approvedBy: str(r.approved_by),
    status: str(r.status, 'ACTIVE') as ContractPolicy['status'],
  };
}

export function mapContractAppendix(r: DbRow): ContractAppendix {
  return {
    appendixId: str(r.appendix_id),
    customerId: str(r.customer_id),
    policyVersionId: optStr(r.policy_version_id),
    code: str(r.code),
    serviceLine: str(r.service_line),
    feeModel: optStr(r.fee_model),
    startFee: num(r.start_fee, 0),
    bonusD30Fee: num(r.bonus_d30_fee, 0),
    warrantyDays: num(r.warranty_days, 15),
    effectiveFrom: dateSlice(r.effective_from),
    effectiveTo: dateSlice(r.effective_to),
    status: str(r.status, 'ACTIVE') as ContractAppendix['status'],
    approvedBy: str(r.approved_by),
    approvalId: optStr(r.approval_id),
  };
}

export function mapFeeRule(r: DbRow): FeeRule {
  return {
    feeRuleId: str(r.fee_rule_id),
    appendixId: str(r.appendix_id),
    ruleVersionId: optStr(r.rule_version_id),
    approvalId: optStr(r.approval_id),
    feeType: str(r.fee_type),
    triggerMilestone: str(r.trigger_milestone, 'START') as FeeRule['triggerMilestone'],
    eligibleMetric: str(r.eligible_metric, 'START') as FeeRule['eligibleMetric'],
    feeValue: num(r.fee_value, 0),
    calculationBasis: str(r.calculation_basis, 'FIXED_AMOUNT'),
    stackingMode: str(r.stacking_mode, 'ADDITIVE') as FeeRule['stackingMode'],
    warrantyDays: num(r.warranty_days, 15),
    ruleVersion: num(r.rule_version, 1),
    status: str(r.status, 'ACTIVE') as FeeRule['status'],
    effectiveFrom: str(r.effective_from),
    effectiveTo: optStr(r.effective_to),
  };
}

export function mapCharge(r: DbRow): Charge {
  return {
    chargeId: str(r.charge_id),
    direction: str(r.direction, 'RECEIVABLE_CUSTOMER') as Charge['direction'],
    counterpartyId: str(r.counterparty_id),
    counterpartyName: str(r.counterparty_name),
    hubId: str(r.hub_id),
    personId: str(r.person_id),
    placementId: optStr(r.placement_id),
    customerId: optStr(r.customer_id),
    partnerId: optStr(r.partner_id),
    objectType: str(r.object_type, 'PLACEMENT') as Charge['objectType'],
    objectRefId: str(r.object_ref_id),
    feeType: str(r.fee_type, 'START_FEE') as Charge['feeType'],
    milestone: str(r.milestone, 'D1') as Charge['milestone'],
    entitlementKey: str(r.entitlement_key),
    amount: num(r.amount, 0),
    chargeStatus: str(r.charge_status, 'DRAFT') as Charge['chargeStatus'],
    holdReason: optStr(r.hold_reason),
    supersededByChargeId: optStr(r.superseded_by_charge_id),
    feeRuleId: optStr(r.fee_rule_id),
    partnerTermId: optStr(r.partner_term_id),
    approvalId: optStr(r.approval_id),
    createdBy: str(r.created_by),
    createdAt: str(r.created_at),
  };
}

export function mapChargeDocument(r: DbRow): ChargeDocument {
  return {
    documentId: str(r.document_id),
    chargeId: str(r.charge_id),
    documentType: str(r.document_type, 'INVOICE') as ChargeDocument['documentType'],
    documentNumber: str(r.document_number),
    documentAmount: num(r.document_amount, 0),
    documentStatus: str(r.document_status, 'ISSUED') as ChargeDocument['documentStatus'],
    issuedAt: str(r.issued_at),
  };
}

export function mapChargeAdjustment(r: DbRow): ChargeAdjustment {
  return {
    adjustmentId: str(r.adjustment_id),
    chargeId: str(r.charge_id),
    approvalId: optStr(r.approval_id),
    adjustmentType: str(r.adjustment_type),
    adjustmentAmount: num(r.adjustment_amount, 0),
    reason: str(r.reason),
    status: str(r.status, 'PENDING') as ChargeAdjustment['status'],
    adjustedAt: str(r.adjusted_at),
  };
}

export function mapCostRecord(r: DbRow): CostRecord {
  return {
    costId: str(r.cost_id),
    hubId: str(r.hub_id),
    customerId: optStr(r.customer_id),
    partnerId: optStr(r.partner_id),
    category: str(r.category),
    description: str(r.description),
    amount: num(r.amount, 0),
    borneBy: str(r.borne_by, 'NEVANTA') as CostRecord['borneBy'],
    evidenceId: optStr(r.evidence_id),
    campaignId: optStr(r.campaign_id),
    requisitionId: optStr(r.requisition_id),
    caseId: optStr(r.case_id),
    periodCode: optStr(r.period_code),
    approvedBy: str(r.approved_by),
    approvalId: optStr(r.approval_id),
    voucherCode: str(r.voucher_code),
    recordedAt: dateSlice(r.incurred_date ?? r.created_at),
  };
}

export function mapCostAllocation(r: DbRow): CostAllocation {
  return {
    costAllocationId: str(r.cost_allocation_id),
    costId: str(r.cost_id),
    costRuleId: str(r.cost_rule_id),
    customerId: optStr(r.customer_id),
    hubId: optStr(r.hub_id),
    campaignId: optStr(r.campaign_id),
    placementId: optStr(r.placement_id),
    allocatedAmount: num(r.allocated_amount, 0),
    denominatorType: str(r.denominator_type, 'START') as CostAllocation['denominatorType'],
    denominatorValue: num(r.denominator_value, 1),
    periodCode: str(r.period_code),
    createdAt: str(r.created_at),
  };
}

export function mapSnapshotLine(r: DbRow): SnapshotLine {
  return {
    lineId: str(r.line_id),
    dimension: str(r.dimension),
    metricCode: str(r.metric_code),
    valueLabel: str(r.value_label),
    numericValue: num(r.numeric_value, 0),
    sourceObjectType: str(r.source_object_type, 'CHECKPOINT'),
    sourceIds: strArr(r.source_ids),
    numerator: r.numerator === null || r.numerator === undefined ? undefined : num(r.numerator),
    denominator: r.denominator === null || r.denominator === undefined ? undefined : num(r.denominator),
    notMatureCount: r.not_mature_count === null || r.not_mature_count === undefined ? undefined : num(r.not_mature_count),
    achievedCount: r.achieved_count === null || r.achieved_count === undefined ? undefined : num(r.achieved_count),
    notAchievedCount: r.not_achieved_count === null || r.not_achieved_count === undefined ? undefined : num(r.not_achieved_count),
    unverifiedCount: r.unverified_count === null || r.unverified_count === undefined ? undefined : num(r.unverified_count),
    hubId: optStr(r.hub_id),
    customerId: optStr(r.customer_id),
  };
}

export function mapPeriodSnapshot(r: DbRow, lineRows: DbRow[]): PeriodSnapshot {
  const snapId = str(r.snapshot_id);
  const lines = lineRows.filter((l) => str(l.snapshot_id) === snapId).map(mapSnapshotLine);
  return {
    snapshotId: snapId,
    periodCode: str(r.period_code),
    asOfDate: dateSlice(r.as_of_date),
    snapshotType: str(r.snapshot_type, 'QUARTERLY_KPI') as PeriodSnapshot['snapshotType'],
    snapshotStatus: str(r.status, 'DRAFT') as PeriodSnapshot['snapshotStatus'],
    customerId: optStr(r.customer_id),
    requestedBy: optStr(r.requested_by),
    parentSnapshotId: optStr(r.parent_snapshot_id),
    adjustmentReason: optStr(r.adjustment_reason),
    ruleVersionId: optStr(r.rule_version_id),
    approvalId: optStr(r.approval_id),
    lockedBy: optStr(r.locked_by),
    lockedAt: optStr(r.locked_at),
    hashDigest: str(r.checksum),
    lines,
  };
}

export function mapSnapshotAdjustment(r: DbRow): SnapshotAdjustment {
  return {
    snapshotAdjustmentId: str(r.snapshot_adjustment_id),
    snapshotId: str(r.snapshot_id),
    snapshotLineId: optStr(r.snapshot_line_id),
    approvalId: optStr(r.approval_id),
    adjustmentAmount: num(r.adjustment_amount, 0),
    adjustmentReason: str(r.adjustment_reason),
    createdAt: str(r.created_at),
  };
}

export function mapNevantaUser(r: DbRow): NevantaUser {
  return {
    userId: str(r.user_id),
    authUid: optStr(r.auth_uid),
    departmentId: optStr(r.department_id),
    positionId: optStr(r.position_id),
    username: str(r.username),
    email: str(r.email),
    fullName: str(r.full_name),
    accountType: str(r.account_type, 'HUMAN') as NevantaUser['accountType'],
    mfaEnabled: bool(r.mfa_enabled, true),
    accountStatus: str(r.account_status, 'ACTIVE') as NevantaUser['accountStatus'],
  };
}

export function mapApproval(r: DbRow): ApprovalRecord {
  return {
    approvalId: str(r.approval_id),
    objectType: str(r.object_type),
    objectId: str(r.object_id),
    objectVersion: num(r.object_version, 1),
    requestedBy: str(r.requested_by),
    approvalStatus: str(r.approval_status, 'PENDING') as ApprovalRecord['approvalStatus'],
    approvalPurpose: str(r.approval_purpose),
    requestedAt: str(r.requested_at),
    completedAt: optStr(r.completed_at),
  };
}

export function mapRoleAssignment(r: DbRow): RoleAssignment {
  return {
    roleAssignmentId: str(r.role_assignment_id),
    userId: str(r.user_id),
    roleId: str(r.role_id) as ActorRoleId,
    effectiveFrom: dateSlice(r.effective_from),
    effectiveTo: optStr(r.effective_to) ? dateSlice(r.effective_to) : undefined,
    assignmentStatus: str(r.assignment_status, 'ACTIVE') as RoleAssignment['assignmentStatus'],
    isConcurrent: bool(r.is_concurrent, false),
    justification: optStr(r.justification),
    approvalId: optStr(r.approval_id),
  };
}

export function mapScopeGrant(r: DbRow): ScopeGrant {
  return {
    scopeGrantId: str(r.scope_grant_id),
    userId: str(r.user_id),
    scopeType: str(r.scope_type, 'HUB') as ScopeGrant['scopeType'],
    scopeId: str(r.scope_id),
    purpose: str(r.purpose),
    effectiveFrom: dateSlice(r.effective_from),
    effectiveTo: optStr(r.effective_to) ? dateSlice(r.effective_to) : undefined,
    grantStatus: str(r.grant_status, 'ACTIVE') as ScopeGrant['grantStatus'],
    approvalId: optStr(r.approval_id),
  };
}

export function mapAccessPolicy(r: DbRow): AccessPolicy {
  return {
    accessPolicyId: str(r.access_policy_id),
    userId: optStr(r.user_id),
    policyCode: str(r.policy_code),
    resource: str(r.resource),
    objectId: optStr(r.object_id),
    policyExpression: str(r.policy_expression),
    policyStatus: str(r.policy_status, 'ACTIVE') as AccessPolicy['policyStatus'],
    reason: optStr(r.reason),
    approvedBy: optStr(r.approved_by),
    approvalId: optStr(r.approval_id),
    expiresAt: optStr(r.expires_at),
  };
}

export function mapAuditLog(r: DbRow): AuditLogEntry {
  return {
    auditId: str(r.log_id),
    seq: num(r.seq, 0),
    timestamp: str(r.created_at),
    actorType: optStr(r.actor_type) as AuditLogEntry['actorType'],
    actorUserId: str(r.actor_user_id),
    actorRole: str(r.actor_role),
    action: str(r.event_type),
    objectType: str(r.object_type),
    objectId: str(r.object_id),
    result: optStr(r.result) as AuditLogEntry['result'],
    summary: str(r.summary),
    maskedDiff: obj(r.masked_diff),
    payloadHash: optStr(r.payload_hash),
    ruleVersionId: optStr(r.rule_version_id),
    scopeSummary: optStr(r.scope_summary),
    prevHash: str(r.prev_hash),
    recordHash: str(r.record_hash),
  };
}

export function mapDataRequest(r: DbRow): DataRequest {
  return {
    requestId: str(r.request_id),
    personId: str(r.person_id),
    requestType: str(r.request_type, 'ACCESS') as DataRequest['requestType'],
    status: str(r.status, 'OPEN') as DataRequest['status'],
    dueAt: str(r.due_at),
    handledBy: optStr(r.handled_by),
    evidenceId: optStr(r.evidence_id),
    verificationStatus: optStr(r.verification_status),
    completedAt: optStr(r.completed_at),
    onBehalfOfMeta: {
      recordedBy: str(r.recorded_by),
      onBehalfOf: str(r.on_behalf_of),
      intakeChannel: str(r.intake_channel, 'zalo') as OnBehalfOfMeta['intakeChannel'],
      evidenceId: optStr(r.evidence_id),
    },
  };
}

export function mapExportRequest(r: DbRow): DataExportRequest {
  return {
    exportId: str(r.export_id),
    requestedBy: str(r.requested_by),
    requestedRole: str(r.requested_role, 'ACT-10') as ActorRoleId,
    dataset: str(r.dataset),
    containsPii: bool(r.contains_pii, false),
    purpose: str(r.purpose),
    hubScope: strArr(r.hub_scope),
    rowCount: r.row_count === null || r.row_count === undefined ? undefined : num(r.row_count),
    status: str(r.status, 'PENDING') as DataExportRequest['status'],
    approvedBy: optStr(r.approved_by),
    approvalId: optStr(r.approval_id),
    requestedAt: str(r.created_at),
  };
}

export function mapRetentionPolicy(r: DbRow): RetentionPolicy {
  return {
    retentionPolicyId: str(r.retention_policy_id),
    ruleVersionId: optStr(r.rule_version_id),
    dataCategory: str(r.data_category),
    targetTable: str(r.target_table),
    targetScope: str(r.target_scope, 'ALL'),
    retentionDays: num(r.retention_days, 365),
    disposalMethod: str(r.disposal_method, 'ANONYMIZE') as RetentionPolicy['disposalMethod'],
    policyStatus: str(r.policy_status, 'ACTIVE') as RetentionPolicy['policyStatus'],
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  };
}

export function mapWorkspaceDoc(r: DbRow): WorkspaceDocument {
  return {
    workspaceDocumentId: str(r.doc_id),
    title: str(r.title),
    objectType: str(r.object_type, 'EVIDENCE'),
    objectId: str(r.object_ref_id),
    sourceSystem: optStr(r.source_system),
    drivePath: str(r.drive_path),
    classification: optStr(r.classification),
    owner: optStr(r.owner),
    docVersion: optStr(r.doc_version),
    syncStatus: str(r.sync_status, 'SYNCED') as WorkspaceDocument['syncStatus'],
    lastSyncedAt: str(r.last_synced_at),
  };
}

export function mapException(r: DbRow): ExceptionQueueItem {
  return {
    exceptionId: str(r.exception_id),
    batchId: optStr(r.batch_id),
    inboxId: optStr(r.inbox_id),
    ownerId: optStr(r.owner_id),
    entityType: optStr(r.entity_type),
    errorCode: optStr(r.error_code),
    source: str(r.source, 'K03_RECONCILIATION') as ExceptionQueueItem['source'],
    objectId: str(r.object_id),
    hubId: str(r.hub_id),
    severity: str(r.severity, 'MEDIUM') as ExceptionQueueItem['severity'],
    message: str(r.message),
    status: str(r.status, 'OPEN') as ExceptionQueueItem['status'],
    dueAt: optStr(r.due_at),
    resolvedAt: optStr(r.resolved_at),
    resolvedBy: optStr(r.resolved_by),
    resolutionNote: optStr(r.resolution_note),
    createdAt: str(r.created_at),
  };
}

export function mapIntegrationBatch(r: DbRow): IntegrationBatch {
  return {
    batchId: str(r.batch_id),
    integrationCode: str(r.integration_code, 'INT-03') as IntegrationBatch['integrationCode'],
    batchType: str(r.batch_type),
    batchStatus: str(r.batch_status, 'RECEIVED') as IntegrationBatch['batchStatus'],
    totalRecords: num(r.total_records, 0),
    successRecords: num(r.success_records, 0),
    failedRecords: num(r.failed_records, 0),
    startedAt: str(r.started_at),
    completedAt: optStr(r.completed_at),
  };
}

export function mapIntegrationBatchLine(r: DbRow): IntegrationBatchLine {
  return {
    batchLineId: str(r.batch_line_id),
    batchId: str(r.batch_id),
    lineNo: num(r.line_no, 1),
    sourceRowKey: str(r.source_row_key),
    lineStatus: str(r.line_status, 'SUCCESS') as IntegrationBatchLine['lineStatus'],
    errorCode: optStr(r.error_code),
    errorMessage: optStr(r.error_message),
    entityType: optStr(r.entity_type),
    entityId: optStr(r.entity_id),
    payload: obj(r.payload),
  };
}

export function mapEventInbox(r: DbRow): EventInboxItem {
  return {
    inboxId: str(r.inbox_id),
    eventId: str(r.event_id),
    eventType: str(r.event_type),
    schemaVersion: num(r.schema_version, 1),
    sourceSystem: str(r.source_system),
    payload: obj(r.payload),
    payloadHash: str(r.payload_hash),
    retryCount: num(r.retry_count, 0),
    effectiveAt: str(r.effective_at),
    receivedAt: str(r.received_at),
    processingStatus: str(r.processing_status, 'RECEIVED') as EventInboxItem['processingStatus'],
  };
}

export function mapEventOutbox(r: DbRow): EventOutboxItem {
  return {
    outboxId: str(r.outbox_id),
    eventId: str(r.event_id),
    targetSystem: str(r.target_system),
    eventType: str(r.event_type),
    schemaVersion: num(r.schema_version, 1),
    payload: obj(r.payload),
    payloadHash: str(r.payload_hash),
    publishStatus: str(r.publish_status, 'PENDING') as EventOutboxItem['publishStatus'],
    retryCount: num(r.retry_count, 0),
    createdAt: str(r.created_at),
    publishedAt: optStr(r.published_at),
  };
}

export function mapNotification(r: DbRow): NotificationItem {
  return {
    notificationId: str(r.notification_id),
    recipientId: str(r.recipient_id),
    recipientRole: optStr(r.recipient_role),
    category: str(r.category),
    objectType: str(r.object_type),
    objectId: str(r.object_id),
    title: str(r.title),
    body: str(r.body),
    isEscalation: bool(r.is_escalation, false),
    isRead: bool(r.is_read, false),
    createdAt: str(r.created_at),
  };
}

export function mapAppSetting(r: DbRow): AppSetting {
  return {
    settingKey: str(r.setting_key),
    settingValue: obj(r.setting_value),
    updatedBy: optStr(r.updated_by),
    updatedAt: str(r.updated_at),
  };
}
