import type { MilestoneCode } from './ops';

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
