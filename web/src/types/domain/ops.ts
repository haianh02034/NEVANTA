import type { ActorRoleId, OnBehalfOfMeta } from './auth';

export type MilestoneCode = 'D7' | 'D30' | 'D60' | 'D90';

export type MetricStatus =
  | 'NOT_MATURE'
  | 'PENDING_VERIFICATION'
  | 'DISCREPANCY'
  | 'ACHIEVED'
  | 'NOT_ACHIEVED'
  | 'NOT_APPLICABLE';

export interface Cohort {
  cohortId: string;
  hubId: string;
  customerId: string;
  requisitionId?: string;
  ruleVersionId?: string;
  periodMonth: string;
  cohortName: string;
  memberCount: number;
  d1WindowStart?: string;
  d1WindowEnd?: string;
  status: string;
}

export interface CohortMember {
  cohortMemberId: string;
  cohortId: string;
  personId: string;
  originPlacementId?: string;
  originD1Date: string;
  memberStatus: 'ACTIVE' | 'TRANSFERRED_INTERNAL' | 'LEFT' | 'COMPLETED';
}

export interface Placement {
  placementId: string;
  applicationId: string;
  personId: string;
  customerId: string;
  siteId: string;
  hubId: string;
  requisitionId: string;
  cohortId: string;
  cohortMemberId?: string;
  d1ProposalId?: string;
  oldPlacementId?: string;
  originD1Date: string; // YYYY-MM-DD
  status:
    | 'ACTIVE'
    | 'ON_LEAVE'
    | 'TRANSFERRED'
    | 'TRANSFERRED_INTERNAL'
    | 'ENDED'
    | 'LEFT_BEFORE_WARRANTY'
    | 'LEFT_AFTER_WARRANTY';
  leftDate?: string;
  externalEmployerConfirmed?: boolean;
  externalStartDate?: string;
}

export interface PlacementTransition {
  transitionId: string;
  oldPlacementId: string;
  newPlacementId: string;
  transitionReason: string;
  approvalId?: string;
  transitionedAt: string;
}

export interface EmploymentEvent {
  eventId: string;
  placementId: string;
  checkpointId?: string;
  evidenceId?: string;
  eventType: 'CONFIRMED_LEAVE' | 'RESIGNED' | 'TERMINATED' | 'EXTERNAL_EMPLOYMENT' | 'INTERNAL_TRANSFER';
  eventStatus: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  effectiveAt: string;
  receivedAt: string;
  recordedBy: string;
  note?: string;
}

export interface CheckpointObservation {
  observationId: string;
  checkpointId?: string;
  personId?: string;
  observerType: 'CUSTOMER' | 'WORKER';
  workingAtOriginalCustomer: boolean;
  workingAnywhere: boolean;
  hasVerifiedEvidence: boolean;
  evidenceId?: string;
  employmentEffectiveDate?: string;
  employmentEndDate?: string;
  isSelfReportedUnverified?: boolean;
  note: string;
  onBehalfOfMeta: OnBehalfOfMeta;
  observedAt: string;
}

export interface CheckpointConclusion {
  conclusionId: string;
  checkpointId: string;
  ruleVersionId?: string;
  enteredBy: string;
  approvalId?: string;
  conclusionVersion: number;
  metricCode: 'K03A' | 'K03B';
  conclusionCode: MetricStatus;
  conclusionStatus: 'AUTO_CONFIRMED' | 'PENDING_APPROVAL' | 'APPROVED' | 'SUPERSEDED';
  conclusionReason: string;
  concludedAt: string;
}

export interface Checkpoint {
  checkpointId: string;
  placementId: string;
  personId: string;
  customerId: string;
  hubId: string;
  cohortId: string;
  cohortMemberId?: string;
  milestone: MilestoneCode;
  ageDay?: number;
  dueDate: string; // D1 + (x - 1)
  checkpointStatus:
    | 'SCHEDULED'
    | 'DUE'
    | 'OBSERVED'
    | 'CONCLUDED'
    | 'OVERDUE'
    | 'NOT_MATURE'
    | 'PENDING_VERIFICATION'
    | 'NOT_APPLICABLE';
  customerObservation?: CheckpointObservation;
  workerObservation?: CheckpointObservation;
  k03aStatus: MetricStatus;
  k03bStatus: MetricStatus;
  reconciliationMode: 'PENDING' | 'AUTO_CONFIRMED' | 'EXCEPTION_QUEUE' | 'PM_APPROVED';
  conclusionNote?: string;
  concludedBy?: string;
  conclusionVersion?: number;
}

export interface TaskItem {
  taskId: string;
  hubId: string;
  placementId?: string;
  checkpointId?: string;
  assignedTo?: string;
  taskType: string;
  taskStatus: 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'OVERDUE';
  dueAt: string;
  completedAt?: string;
}

export type SupportCaseStatus =
  | 'NEW'
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PENDING_FEEDBACK'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REOPENED';

export interface SupportCase {
  caseId: string;
  code: string;
  personId: string;
  placementId?: string;
  checkpointId?: string;
  hubId: string;
  category: 'ACCOMMODATION' | 'SALARY_QUERY' | 'WORKPLACE_CONFLICT' | 'WELFARE_SUPPORT' | string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  summary: string;
  caseStatus: SupportCaseStatus;
  evidenceId?: string; // Always SUPPORT_ONLY
  assignedTo: string;
  createdAt: string;
  resolvedAt?: string;
  closedAt?: string;
  servicePurchaseAmount?: number;
  servicePurchaseStatus?: 'NONE' | 'PENDING_ACT03' | 'PENDING_ACT12' | 'APPROVED' | 'REJECTED';
  serviceApprovalVoucher?: string;
  recordedBy?: string;
  onBehalfOf?: string;
  intakeChannel?: string;
}

export interface CaseEvent {
  caseEventId: string;
  caseId: string;
  actorId: string;
  eventType: string;
  oldStatus?: string;
  newStatus?: string;
  eventNote: string;
  occurredAt: string;
}

// ---------------------------------------------------------------------------
// 6. Commercial, Costs & Period Snapshots
// ---------------------------------------------------------------------------
