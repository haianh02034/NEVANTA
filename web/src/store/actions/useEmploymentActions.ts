import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { CallRpcFn, NevantaStoreValue } from '../nevantaStoreTypes';

export function useEmploymentActions(callRpc: CallRpcFn) {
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

const approveSupportServicePurchase: NevantaStoreValue['approveSupportServicePurchase'] = useCallback(
  ({ caseId, incurredDate, evidenceId, amount }) =>
    callRpc(
      'rpc_approve_support_service_cost',
      { p_case_id: caseId, p_incurred_date: incurredDate, p_evidence_id: evidenceId, p_amount: amount ?? null },
      (res) => `Đã duyệt chi hỗ trợ (${String(res.voucher_code)}) vào kỳ ${String(res.period_code)}.`
    ),
  [callRpc]
);


  return {
    generateDxSchedule,
    recordEmploymentEvent,
    transferPlacement,
    recordCheckpointObservation,
    concludeCheckpointManual,
    manageSupportCase,
    approveSupportServicePurchase,
  };
}
