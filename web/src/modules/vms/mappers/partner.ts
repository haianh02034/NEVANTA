import type { Allocation, AttributionDecision, Evidence, Partner, PartnerCapability, PartnerTerm, Referral, SourceDispute } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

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

