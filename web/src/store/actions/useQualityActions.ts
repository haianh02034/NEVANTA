import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { CallRpcFn, NevantaStoreValue } from '../nevantaStoreTypes';

export function useQualityActions(callRpc: CallRpcFn) {
// -------------------------------------------------------------------------
// Subsystem 5: Worker Passport, Rubric, Job Fit & Quality
// -------------------------------------------------------------------------
const upsertPassportSkill: NevantaStoreValue['upsertPassportSkill'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_upsert_passport_skill',
      {
        p_person_id: payload.personId,
        p_skill_code: payload.skillCode,
        p_skill_name: payload.skillName,
        p_level: payload.level,
        p_evidence_id: payload.evidenceId ?? null,
        p_verify: Boolean(payload.verify),
        p_evidence_payload: payload.evidencePayload ?? null,
      },
      (res) => `Đã cập nhật kỹ năng trên Hộ chiếu ${String(res.passport_id)}.`,
      (res) => ({
        passportId: String(res.passport_id),
        passportSkillId: String(res.passport_skill_id),
        evidenceId: res.evidence_id ? String(res.evidence_id) : undefined,
      })
    ),
  [callRpc]
);

const manageRubric: NevantaStoreValue['manageRubric'] = useCallback(
  (action, payload) =>
    callRpc(
      'rpc_update_rubric',
      { p_action: action, p_payload: payload },
      `Đã thực thi ${action} trên Rubric.`,
      (res) => ({
        rubricId: res.rubric_id ? String(res.rubric_id) : undefined,
        status: res.status ? String(res.status) : undefined,
        jobValueId: res.job_value_id ? String(res.job_value_id) : undefined,
      })
    ),
  [callRpc]
);

const updateRubricWeights: NevantaStoreValue['updateRubricWeights'] = useCallback(
  (rubricId, weights) =>
    manageRubric('UPDATE_WEIGHTS', {
      rubric_id: rubricId,
      skill_weight: weights.skillWeight,
      effort_weight: weights.effortWeight,
      responsibility_weight: weights.responsibilityWeight,
      condition_weight: weights.conditionWeight,
    }),
  [manageRubric]
);

const runJobFitWhitelist: NevantaStoreValue['runJobFitWhitelist'] = useCallback(
  (applicationId, ruleSetId) =>
    callRpc(
      'rpc_run_job_fit',
      { p_application_id: applicationId, p_rule_set_id: ruleSetId ?? null },
      (res) =>
        `Đã chấm Job Fit qua View Whitelist HC-04: ${Number(res.total_score ?? 0)}đ (${String(res.recommendation)}, loại ${Number(res.excluded_count ?? 0)} chứng cứ không hợp lệ).`,
      (res) => ({ fitId: String(res.fit_id) })
    ),
  [callRpc]
);

const reviewJobFit: NevantaStoreValue['reviewJobFit'] = useCallback(
  (fitId, recommendation, note) =>
    callRpc(
      'rpc_review_job_fit',
      { p_fit_id: fitId, p_recommendation: recommendation, p_reason: note },
      `Đã lưu đánh giá lại Job Fit ${fitId} -> ${recommendation} (giữ nguyên điểm gốc).`
    ),
  [callRpc]
);

const recordQualityResult: NevantaStoreValue['recordQualityResult'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_record_quality_result',
      {
        p_application_id: payload.applicationId,
        p_quality_rule_id: payload.qualityRuleId ?? null,
        p_doc_completeness: payload.docCompleteness ?? 95,
        p_sla_compliance: payload.slaCompliance ?? 95,
        p_grade: payload.grade ?? 'A',
      },
      (res) => `Đã lưu kết quả chất lượng tuyển dụng ${String(res.quality_result_id)}.`,
      (res) => ({ qualityResultId: String(res.quality_result_id) })
    ),
  [callRpc]
);


  return {
    upsertPassportSkill,
    manageRubric,
    updateRubricWeights,
    runJobFitWhitelist,
    reviewJobFit,
    recordQualityResult,
  };
}
