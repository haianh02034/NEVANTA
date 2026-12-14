import type { ActorRoleId } from './auth';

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

