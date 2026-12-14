import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { CallRpcFn, NevantaStoreValue } from '../nevantaStoreTypes';

export function usePartnerActions(callRpc: CallRpcFn) {
// -------------------------------------------------------------------------
// Subsystem 4: VMS Partners
// -------------------------------------------------------------------------
const createPartnerTerm: NevantaStoreValue['createPartnerTerm'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_create_partner_term',
      {
        p_partner_id: payload.partnerId,
        p_fee_rate: payload.feeRate,
        p_effective_from: payload.effectiveFrom,
        p_effective_to: payload.effectiveTo ?? null,
        p_payment_terms: payload.paymentTerms ?? 'D1_CONFIRMED',
        p_partner_payload: payload.partnerPayload ?? null,
      },
      (res) => `Đã lưu điều khoản đối tác ${String(res.partner_term_id)}.`,
      (res) => ({
        partnerTermId: String(res.partner_term_id),
        partnerId: String(res.partner_id),
      })
    ),
  [callRpc]
);

const createAllocation: NevantaStoreValue['createAllocation'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_create_allocation',
      {
        p_requisition_id: payload.requisitionId,
        p_partner_id: payload.partnerId,
        p_target_quota: payload.targetQuota,
        p_due_at: payload.dueAt ?? null,
        p_partner_term_id: payload.partnerTermId ?? null,
      },
      (res) => `Đã phân bổ chỉ tiêu ${String(res.allocation_id)} cho đối tác ${payload.partnerId}.`,
      (res) => ({ allocationId: String(res.allocation_id) })
    ),
  [callRpc]
);

const recordReferral: NevantaStoreValue['recordReferral'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_record_referral',
      {
        p_allocation_id: payload.allocationId,
        p_person_id: payload.personId,
        p_evidence_id: payload.evidenceId,
        p_intake_point: payload.intakePoint ?? 'VMS_INTERNAL',
      },
      (res) =>
        res.routed_to_exception
          ? `Đơn đã đóng/tạm dừng — lượt giới thiệu được đẩy vào Hàng chờ ngoại lệ (${String(res.exception_id)}).`
          : `Đã ghi nhận giới thiệu ${String(res.referral_id)}${res.dispute_id ? ` (tự động mở tranh chấp ${String(res.dispute_id)})` : ''}.`,
      (res) => ({
        referralId: res.referral_id ? String(res.referral_id) : undefined,
        disputeId: res.dispute_id ? String(res.dispute_id) : undefined,
        routedToException: Boolean(res.routed_to_exception),
      })
    ),
  [callRpc]
);

const openSourceDispute: NevantaStoreValue['openSourceDispute'] = useCallback(
  (personId, requisitionId, partnerIds, reason = 'Trùng nguồn ứng viên') =>
    callRpc(
      'rpc_open_source_dispute',
      {
        p_person_id: personId,
        p_requisition_id: requisitionId,
        p_partner_ids: partnerIds,
        p_reason: reason,
      },
      (res) => `Đã mở tranh chấp ${String(res.dispute_id)} và tạm dừng phí liên quan (ON_HOLD).`,
      (res) => ({ disputeId: String(res.dispute_id) })
    ),
  [callRpc]
);

const decideSourceDispute: NevantaStoreValue['decideSourceDispute'] = useCallback(
  (disputeId, winnerPartnerId, reason, action = 'APPROVE', evidenceId, ruleVersionId) =>
    callRpc(
      'rpc_decide_source_dispute',
      {
        p_dispute_id: disputeId,
        p_action: action,
        p_winner_partner_id: winnerPartnerId || null,
        p_reason: reason,
        p_evidence_id: evidenceId ?? null,
        p_rule_version_id: ruleVersionId ?? null,
      },
      action === 'REOPEN'
        ? `Đã mở lại tranh chấp ${disputeId}.`
        : action === 'ASSESS'
          ? `Đã ghi nhận thẩm định tranh chấp ${disputeId} (${winnerPartnerId}).`
          : `Đã chốt ${winnerPartnerId} thắng quyền nguồn trên ${disputeId}.`
    ),
  [callRpc]
);

const transferAttributionToCommercial: NevantaStoreValue['transferAttributionToCommercial'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_transfer_attribution_to_commercial',
      {
        p_dispute_id: payload.disputeId ?? null,
        p_referral_id: payload.referralId ?? null,
      },
      (res) => `Đã chuyển quyền nguồn sang Thương mại -> tạo khoản phải trả ${String(res.charge_id)}.`,
      (res) => ({ chargeId: res.charge_id ? String(res.charge_id) : undefined })
    ),
  [callRpc]
);


  return {
    createPartnerTerm,
    createAllocation,
    recordReferral,
    openSourceDispute,
    decideSourceDispute,
    transferAttributionToCommercial,
  };
}
