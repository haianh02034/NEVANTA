export interface PassportSkill {
  passportSkillId: string;
  skillId?: string;
  skillCode: string;
  skillName: string;
  level: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';
  evidenceId?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  status: 'SELF_DECLARED' | 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'EXPIRED' | 'REJECTED';
  validTo?: string;
}

export interface WorkerPassport {
  passportId: string;
  personId: string;
  version: number;
  yearsExperience: number;
  preferredShift: string;
  passportStatus?: string;
  skills: PassportSkill[];
  updatedAt: string;
}

export interface JobRubric {
  rubricId: string;
  jobCatalogCode: string;
  occupationGroup?: string;
  jobTitle: string;
  ruleVersion: string;
  versionNo?: number;
  skillWeight: number;
  effortWeight: number;
  responsibilityWeight: number;
  conditionWeight: number;
  skillScore: number;
  effortScore: number;
  responsibilityScore: number;
  conditionScore: number;
  totalScore: number; // Max 100
  status: 'DRAFT' | 'SANDBOX_TESTED' | 'PENDING_APPROVAL' | 'ACTIVE' | 'APPROVED' | 'SUPERSEDED' | 'EXPIRED';
  ruleVersionId?: string;
  approvalId?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  approvedBy?: string;
}

export interface JobValueScore {
  jobValueId: string;
  jobId: string;
  rubricId: string;
  ruleVersionId?: string;
  versionNo: number;
  skillScore: number;
  effortScore: number;
  responsibilityScore: number;
  conditionScore: number;
  totalScore: number;
  effectiveAt: string;
}

export interface JobFitResultItem {
  fitItemId: string;
  group: 'MANDATORY' | 'PREFERRED' | 'MISSING_EVIDENCE';
  criterion: string;
  passed: boolean;
  weight: number;
  explanation: string;
}

export interface JobFitResult {
  fitId: string;
  applicationId: string;
  personId: string;
  jdVersionId: string;
  ruleSetId?: string;
  ruleSetVersion: string;
  passportId?: string;
  rubricId?: string;
  totalScore: number;
  recommendation: 'FIT' | 'CONDITIONAL' | 'NOT_FIT' | 'INSUFFICIENT_EVIDENCE';
  whitelistedEvidenceIds: string[];
  excludedEvidenceCount: number; // SUPPORT_ONLY / RESTRICTED / EXPIRED excluded by HC-04
  items: JobFitResultItem[];
  explanation?: string;
  reviewedBy?: string;
  reviewOverrideNote?: string;
  assessedAt: string;
}

export interface JobFitReview {
  reviewId: string;
  fitId: string;
  reviewerId: string;
  reviewResult: string;
  reviewReason: string;
  reviewVersion: number;
  reviewedAt: string;
}

export interface QualityResult {
  qualityResultId: string;
  applicationId: string;
  personId: string;
  qualityRuleId?: string;
  ruleVersionId?: string;
  ruleSetVersion: string;
  documentCompleteness: number;
  slaCompliance: number;
  overallGrade: 'A' | 'B' | 'C';
  assessedAt: string;
}

// ---------------------------------------------------------------------------
// 5. Employment, Dx Checkpoints, K03A/K03B & Support
// ---------------------------------------------------------------------------
