import type { JobFitResult, JobFitResultItem, JobFitReview, JobRubric, JobValueScore, PassportSkill, QualityResult, WorkerPassport } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

export function mapPassportSkill(r: DbRow): PassportSkill {
  return {
    passportSkillId: str(r.passport_skill_id),
    skillId: optStr(r.skill_id),
    skillCode: str(r.skill_code),
    skillName: str(r.skill_name),
    level: str(r.proficiency_level, 'BASIC') as PassportSkill['level'],
    evidenceId: optStr(r.evidence_id),
    verifiedBy: optStr(r.verified_by),
    verifiedAt: optStr(r.verified_at),
    status: str(r.verification_status, 'SELF_DECLARED') as PassportSkill['status'],
    validTo: optStr(r.expires_at) ? dateSlice(r.expires_at) : undefined,
  };
}

export function mapWorkerPassport(r: DbRow, skillsRows: DbRow[]): WorkerPassport {
  const passportId = str(r.passport_id);
  const matching = skillsRows.filter((s) => str(s.passport_id) === passportId).map(mapPassportSkill);
  const jsonSkills = Array.isArray(r.skills)
    ? r.skills.map((s) => {
        const it = obj(s);
        return {
          passportSkillId: str(it.passportSkillId),
          skillCode: str(it.skillCode),
          skillName: str(it.skillName),
          level: str(it.level, 'BASIC') as PassportSkill['level'],
          evidenceId: optStr(it.evidenceId),
          status: str(it.status, 'SELF_DECLARED') as PassportSkill['status'],
          validTo: optStr(it.validTo),
        };
      })
    : [];

  return {
    passportId,
    personId: str(r.person_id),
    version: num(r.passport_version, 1),
    yearsExperience: num(r.years_experience, 0),
    preferredShift: str(r.preferred_shift),
    passportStatus: optStr(r.passport_status),
    skills: matching.length > 0 ? matching : jsonSkills,
    updatedAt: str(r.updated_at),
  };
}

export function mapJobRubric(r: DbRow): JobRubric {
  return {
    rubricId: str(r.rubric_id),
    jobCatalogCode: str(r.job_catalog_code),
    occupationGroup: optStr(r.occupation_group),
    jobTitle: str(r.name),
    ruleVersion: str(r.version),
    versionNo: num(r.version_no, 1),
    skillWeight: num(r.skill_weight, 25),
    effortWeight: num(r.effort_weight, 25),
    responsibilityWeight: num(r.responsibility_weight, 25),
    conditionWeight: num(r.condition_weight, 25),
    skillScore: num(r.skill_score, 0),
    effortScore: num(r.effort_score, 0),
    responsibilityScore: num(r.responsibility_score, 0),
    conditionScore: num(r.condition_score, 0),
    totalScore: num(r.total_score, 0),
    status: str(r.status, 'DRAFT') as JobRubric['status'],
    ruleVersionId: optStr(r.rule_version_id),
    approvalId: optStr(r.approval_id),
    effectiveFrom: optStr(r.effective_from),
    effectiveTo: optStr(r.effective_to),
    approvedBy: optStr(r.approved_by),
  };
}

export function mapJobValueScore(r: DbRow): JobValueScore {
  return {
    jobValueId: str(r.job_value_id),
    jobId: str(r.job_id),
    rubricId: str(r.rubric_id),
    ruleVersionId: optStr(r.rule_version_id),
    versionNo: num(r.version_no, 1),
    skillScore: num(r.skill_score, 0),
    effortScore: num(r.effort_score, 0),
    responsibilityScore: num(r.responsibility_score, 0),
    conditionScore: num(r.condition_score, 0),
    totalScore: num(r.total_score, 0),
    effectiveAt: str(r.effective_at),
  };
}

export function mapJobFitResult(r: DbRow, itemRows: DbRow[]): JobFitResult {
  const fitId = str(r.fit_id);
  const dbItems = itemRows
    .filter((it) => str(it.fit_id) === fitId)
    .map((it): JobFitResultItem => ({
      fitItemId: str(it.fit_item_id),
      group: str(it.criterion_type, 'MANDATORY') as JobFitResultItem['group'],
      criterion: str(it.criterion_label),
      passed: bool(it.is_met, false),
      weight: num(it.score_delta, 0),
      explanation: str(it.explanation),
    }));

  const jsonItems: JobFitResultItem[] = Array.isArray(r.breakdown)
    ? r.breakdown.map((b) => {
        const it = obj(b);
        return {
          fitItemId: str(it.fitItemId),
          group: str(it.group, 'MANDATORY') as JobFitResultItem['group'],
          criterion: str(it.criterion),
          passed: bool(it.passed, false),
          weight: num(it.weight, 0),
          explanation: str(it.explanation),
        };
      })
    : [];

  return {
    fitId,
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    jdVersionId: str(r.jd_version_id),
    ruleSetId: optStr(r.rule_set_id),
    ruleSetVersion: str(r.rule_version_id ?? 'RV-JF-V1'),
    passportId: optStr(r.passport_id),
    rubricId: optStr(r.rubric_id),
    totalScore: num(r.total_score, 0),
    recommendation: str(r.fit_level, 'CONDITIONAL') as JobFitResult['recommendation'],
    whitelistedEvidenceIds: strArr(r.whitelisted_evidence_ids),
    excludedEvidenceCount: num(r.excluded_evidence_count, 0),
    items: dbItems.length > 0 ? dbItems : jsonItems,
    explanation: optStr(r.explanation),
    reviewedBy: optStr(r.reviewed_by),
    reviewOverrideNote: optStr(r.review_override_note),
    assessedAt: str(r.evaluated_at),
  };
}

export function mapJobFitReview(r: DbRow): JobFitReview {
  return {
    reviewId: str(r.review_id),
    fitId: str(r.fit_id),
    reviewerId: str(r.reviewer_id),
    reviewResult: str(r.review_result),
    reviewReason: str(r.review_reason),
    reviewVersion: num(r.review_version, 1),
    reviewedAt: str(r.reviewed_at),
  };
}

export function mapQualityResult(r: DbRow): QualityResult {
  return {
    qualityResultId: str(r.quality_result_id),
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    qualityRuleId: optStr(r.quality_rule_id),
    ruleVersionId: optStr(r.rule_version_id),
    ruleSetVersion: str(r.rule_set_version, 'QUAL-v1.0'),
    documentCompleteness: num(r.document_completeness, 100),
    slaCompliance: num(r.sla_compliance, 100),
    overallGrade: str(r.overall_grade, 'A') as QualityResult['overallGrade'],
    assessedAt: str(r.assessed_at),
  };
}

