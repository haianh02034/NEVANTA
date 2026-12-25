import type { Application, ApplicationStatus, ApplicationStatusHistoryItem, ApplicationSubmission, ConsentRecord, D1Proposal, DuplicateCandidate, Hub, InterviewAppointment, Locale, OnBehalfOfMeta, Person, PersonMergeHistory } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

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

