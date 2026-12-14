import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { CallRpcFn, NevantaStoreValue } from '../nevantaStoreTypes';

export function useFinanceActions(callRpc: CallRpcFn) {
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


  return {
    manageFeeRule,
    createCharge,
    updateChargeStatus,
    recordCost,
    allocateCosts,
    createPeriodSnapshot,
    lockPeriodSnapshot,
    createSnapshotAdjustment,
  };
}
