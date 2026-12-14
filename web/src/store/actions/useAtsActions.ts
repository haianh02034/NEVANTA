import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { CallRpcFn, NevantaStoreValue } from '../nevantaStoreTypes';

export function useAtsActions(callRpc: CallRpcFn) {
// -------------------------------------------------------------------------
// Subsystem 3: ATS & Onsite D1
// -------------------------------------------------------------------------
const verifyPersonAndApplication: NevantaStoreValue['verifyPersonAndApplication'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_verify_person_and_application',
      {
        p_submission_id: payload.submissionId,
        p_person_id: payload.personId ?? null,
        p_full_name: payload.fullName ?? null,
        p_phone: payload.phone ?? null,
        p_national_id: payload.nationalId ?? null,
        p_date_of_birth: payload.dateOfBirth ?? null,
        p_gender: payload.gender ?? 'Nam',
        p_hub_id: payload.hubId ?? null,
      },
      (res) => `Đã xác minh & liên kết hồ sơ ${String(res.application_id)} (${String(res.verification_status)}).`,
      (res) => ({
        personId: String(res.person_id),
        applicationId: String(res.application_id),
        duplicateCandidateId: res.duplicate_candidate_id ? String(res.duplicate_candidate_id) : undefined,
      })
    ),
  [callRpc]
);

const advanceApplicationStatus: NevantaStoreValue['advanceApplicationStatus'] = useCallback(
  (applicationId, toStatus, note = '', payload = {}) =>
    callRpc(
      'rpc_advance_application',
      {
        p_application_id: applicationId,
        p_to_status: toStatus,
        p_note: note,
        p_payload: payload,
      },
      `Đã chuyển hồ sơ ${applicationId} sang ${toStatus}.`
    ),
  [callRpc]
);

const migrateApplicationJd: NevantaStoreValue['migrateApplicationJd'] = useCallback(
  (applicationId, targetJdVersionId, reason) =>
    callRpc(
      'rpc_migrate_application_jd',
      {
        p_application_id: applicationId,
        p_to_jd_version_id: targetJdVersionId,
        p_reason: reason,
      },
      `Đã chuyển ${applicationId} sang ${targetJdVersionId} và giữ nguyên lịch sử JD cũ.`
    ),
  [callRpc]
);

const resolveDuplicate: NevantaStoreValue['resolveDuplicate'] = useCallback(
  (candidateId, decision, reason = '') =>
    callRpc(
      'rpc_resolve_duplicate',
      { p_candidate_id: candidateId, p_decision: decision, p_reason: reason },
      `Đã cập nhật trạng thái trùng ${candidateId} -> ${decision}.`,
      (res) => ({
        mergeId: res.merge_id ? String(res.merge_id) : undefined,
        disputeId: res.dispute_id ? String(res.dispute_id) : undefined,
      })
    ),
  [callRpc]
);

const revertMerge: NevantaStoreValue['revertMerge'] = useCallback(
  (mergeId, reason) =>
    callRpc(
      'rpc_revert_merge',
      { p_merge_id: mergeId, p_reason: reason },
      `Đã tách hoàn tác lịch sử gộp ${mergeId}.`
    ),
  [callRpc]
);

const createD1Proposal: NevantaStoreValue['createD1Proposal'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_create_d1_proposal',
      {
        p_application_id: payload.applicationId,
        p_proposed_d1_date: payload.proposedD1Date,
        p_on_behalf_of: payload.onBehalfOfMeta.onBehalfOf,
        p_intake_channel: payload.onBehalfOfMeta.intakeChannel,
        p_evidence_id: payload.onBehalfOfMeta.evidenceId ?? null,
        p_batch_code: payload.batchCode ?? null,
        p_shift: payload.shift ?? 'Ca ngày',
        p_idempotency_key: payload.idempotencyKey ?? null,
      },
      (res) => `Đã lập đề nghị D1 ${String(res.proposal_id)} chờ Điều phối Hub kiểm tra chéo.`,
      (res) => ({ proposalId: String(res.proposal_id) })
    ),
  [callRpc]
);

const decideD1Proposal: NevantaStoreValue['decideD1Proposal'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_decide_d1_proposal',
      {
        p_proposal_id: payload.proposalId,
        p_decision: payload.decision,
        p_reason: payload.reason ?? '',
        p_override_d1_date: payload.overrideD1Date ?? null,
        p_idempotency_key: payload.idempotencyKey ?? null,
      },
      (res) =>
        payload.decision === 'APPROVED'
          ? `Đã duyệt D1 ${payload.proposalId} (Maker-Checker) & tạo placement ${String(res.placement_id ?? '')}.`
          : `Đã từ chối đề nghị D1 ${payload.proposalId}.`,
      (res) => ({
        placementId: res.placement_id ? String(res.placement_id) : undefined,
        duplicate: Boolean(res.duplicate),
      })
    ),
  [callRpc]
);

const approveD1Proposal = useCallback(
  (proposalId: string, overrideD1Date?: string, idempotencyKey?: string) =>
    decideD1Proposal({ proposalId, decision: 'APPROVED', overrideD1Date, idempotencyKey }),
  [decideD1Proposal]
);

const rejectD1Proposal = useCallback(
  (proposalId: string, reason: string) =>
    decideD1Proposal({ proposalId, decision: 'REJECTED', reason }),
  [decideD1Proposal]
);


  return {
    verifyPersonAndApplication,
    advanceApplicationStatus,
    migrateApplicationJd,
    resolveDuplicate,
    revertMerge,
    createD1Proposal,
    decideD1Proposal,
    approveD1Proposal,
    rejectD1Proposal,
  };
}
