import type { Charge, ChargeAdjustment, ChargeDocument, ContractAppendix, ContractPolicy, CostAllocation, CostRecord, FeeRule, PeriodSnapshot, SnapshotAdjustment, SnapshotLine } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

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

