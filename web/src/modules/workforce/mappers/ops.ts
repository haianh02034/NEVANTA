import type { CaseEvent, Checkpoint, CheckpointConclusion, CheckpointObservation, Cohort, CohortMember, EmploymentEvent, OnBehalfOfMeta, Placement, PlacementTransition, SupportCase, TaskItem } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

export function mapCohort(r: DbRow): Cohort {
  return {
    cohortId: str(r.cohort_id),
    hubId: str(r.hub_id),
    customerId: str(r.customer_id),
    requisitionId: optStr(r.requisition_id),
    ruleVersionId: optStr(r.rule_version_id),
    periodMonth: str(r.period_month),
    cohortName: str(r.cohort_name),
    memberCount: num(r.member_count, 0),
    d1WindowStart: optStr(r.d1_window_start),
    d1WindowEnd: optStr(r.d1_window_end),
    status: str(r.status, 'ACTIVE'),
  };
}

export function mapCohortMember(r: DbRow): CohortMember {
  return {
    cohortMemberId: str(r.cohort_member_id),
    cohortId: str(r.cohort_id),
    personId: str(r.person_id),
    originPlacementId: optStr(r.origin_placement_id),
    originD1Date: dateSlice(r.origin_d1_date),
    memberStatus: str(r.member_status, 'ACTIVE') as CohortMember['memberStatus'],
  };
}

export function mapPlacement(r: DbRow): Placement {
  return {
    placementId: str(r.placement_id),
    applicationId: str(r.application_id),
    personId: str(r.person_id),
    customerId: str(r.customer_id),
    siteId: str(r.site_id),
    hubId: str(r.hub_id),
    requisitionId: str(r.requisition_id),
    cohortId: str(r.cohort_id),
    cohortMemberId: optStr(r.cohort_member_id),
    d1ProposalId: optStr(r.d1_proposal_id),
    oldPlacementId: optStr(r.old_placement_id),
    originD1Date: dateSlice(r.d1_date),
    status: str(r.status, 'ACTIVE') as Placement['status'],
    leftDate: optStr(r.left_date) ? dateSlice(r.left_date) : undefined,
    externalEmployerConfirmed: bool(r.external_employer_confirmed, false),
    externalStartDate: optStr(r.external_start_date) ? dateSlice(r.external_start_date) : undefined,
  };
}

export function mapPlacementTransition(r: DbRow): PlacementTransition {
  return {
    transitionId: str(r.transition_id),
    oldPlacementId: str(r.old_placement_id),
    newPlacementId: str(r.new_placement_id),
    transitionReason: str(r.transition_reason),
    approvalId: optStr(r.approval_id),
    transitionedAt: str(r.transitioned_at),
  };
}

export function mapEmploymentEvent(r: DbRow): EmploymentEvent {
  return {
    eventId: str(r.event_id),
    placementId: str(r.placement_id),
    checkpointId: optStr(r.checkpoint_id),
    evidenceId: optStr(r.evidence_id),
    eventType: str(r.event_type) as EmploymentEvent['eventType'],
    eventStatus: str(r.event_status, 'CONFIRMED') as EmploymentEvent['eventStatus'],
    effectiveAt: dateSlice(r.effective_at),
    receivedAt: str(r.received_at),
    recordedBy: str(r.recorded_by),
    note: optStr(r.note),
  };
}

export function mapObservation(r: DbRow): CheckpointObservation {
  const side = str(r.side).toUpperCase();
  return {
    observationId: str(r.observation_id),
    checkpointId: optStr(r.checkpoint_id),
    personId: optStr(r.person_id),
    observerType: side === 'EMPLOYER' || side === 'CUSTOMER' ? 'CUSTOMER' : 'WORKER',
    workingAtOriginalCustomer: bool(r.working_at_original_customer, false),
    workingAnywhere: bool(r.working_anywhere, false),
    hasVerifiedEvidence: bool(r.has_verified_evidence, false),
    evidenceId: optStr(r.evidence_id),
    employmentEffectiveDate: optStr(r.employment_effective_date)
      ? dateSlice(r.employment_effective_date)
      : undefined,
    employmentEndDate: optStr(r.employment_end_date) ? dateSlice(r.employment_end_date) : undefined,
    isSelfReportedUnverified: bool(r.is_self_reported_unverified, false),
    note: str(r.note),
    onBehalfOfMeta: {
      recordedBy: str(r.recorded_by),
      onBehalfOf: str(r.on_behalf_of),
      intakeChannel: str(r.intake_channel, 'onsite_direct') as OnBehalfOfMeta['intakeChannel'],
      evidenceId: optStr(r.evidence_id),
    },
    observedAt: str(r.recorded_at),
  };
}

export function mapCheckpoint(r: DbRow, obsRows: DbRow[]): Checkpoint {
  const cpId = str(r.checkpoint_id);
  const matchingObs = obsRows.filter((o) => str(o.checkpoint_id) === cpId).map(mapObservation);
  const customerObservation = matchingObs
    .filter((o) => o.observerType === 'CUSTOMER')
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0];
  const workerObservation = matchingObs
    .filter((o) => o.observerType === 'WORKER')
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0];

  return {
    checkpointId: cpId,
    placementId: str(r.placement_id),
    personId: str(r.person_id),
    customerId: str(r.customer_id),
    hubId: str(r.hub_id),
    cohortId: str(r.cohort_id),
    cohortMemberId: optStr(r.cohort_member_id),
    milestone: str(r.milestone, 'D30') as Checkpoint['milestone'],
    ageDay: r.age_day === null || r.age_day === undefined ? undefined : num(r.age_day),
    dueDate: dateSlice(r.due_date),
    checkpointStatus: str(r.checkpoint_status, 'SCHEDULED') as Checkpoint['checkpointStatus'],
    customerObservation,
    workerObservation,
    k03aStatus: str(r.k03a_status, 'NOT_MATURE') as Checkpoint['k03aStatus'],
    k03bStatus: str(r.k03b_status, 'NOT_MATURE') as Checkpoint['k03bStatus'],
    reconciliationMode: str(r.reconciliation_mode, 'PENDING') as Checkpoint['reconciliationMode'],
    conclusionNote: optStr(r.conclusion_note),
    concludedBy: optStr(r.concluded_by),
    conclusionVersion:
      r.conclusion_version === null || r.conclusion_version === undefined
        ? undefined
        : num(r.conclusion_version),
  };
}

export function mapCheckpointConclusion(r: DbRow): CheckpointConclusion {
  return {
    conclusionId: str(r.conclusion_id),
    checkpointId: str(r.checkpoint_id),
    ruleVersionId: optStr(r.rule_version_id),
    enteredBy: str(r.entered_by),
    approvalId: optStr(r.approval_id),
    conclusionVersion: num(r.conclusion_version, 1),
    metricCode: str(r.metric_code, 'K03A') as CheckpointConclusion['metricCode'],
    conclusionCode: str(r.conclusion_code, 'NOT_MATURE') as CheckpointConclusion['conclusionCode'],
    conclusionStatus: str(r.conclusion_status, 'AUTO_CONFIRMED') as CheckpointConclusion['conclusionStatus'],
    conclusionReason: str(r.conclusion_reason),
    concludedAt: str(r.concluded_at),
  };
}

export function mapTask(r: DbRow): TaskItem {
  return {
    taskId: str(r.task_id),
    hubId: str(r.hub_id),
    placementId: optStr(r.placement_id),
    checkpointId: optStr(r.checkpoint_id),
    assignedTo: optStr(r.assigned_to),
    taskType: str(r.task_type),
    taskStatus: str(r.task_status, 'OPEN') as TaskItem['taskStatus'],
    dueAt: str(r.due_at),
    completedAt: optStr(r.completed_at),
  };
}

export function mapSupportCase(r: DbRow): SupportCase {
  const amt = num(r.service_purchase_amount ?? r.service_cost_vnd, 0);
  return {
    caseId: str(r.case_id),
    code: str(r.code ?? r.case_id),
    personId: str(r.person_id),
    placementId: optStr(r.placement_id),
    checkpointId: optStr(r.checkpoint_id),
    hubId: str(r.hub_id),
    category: str(r.category),
    priority: optStr(r.priority) as SupportCase['priority'],
    severity: optStr(r.severity) as SupportCase['severity'],
    summary: str(r.summary),
    caseStatus: str(r.status, 'NEW') as SupportCase['caseStatus'],
    evidenceId: optStr(r.evidence_id),
    assignedTo: str(r.assigned_to),
    createdAt: str(r.created_at),
    resolvedAt: optStr(r.resolved_at),
    closedAt: optStr(r.closed_at),
    servicePurchaseAmount: amt > 0 ? amt : undefined,
    servicePurchaseStatus: (optStr(r.service_purchase_status) as SupportCase['servicePurchaseStatus']) ?? 'NONE',
    serviceApprovalVoucher: optStr(r.service_approval_voucher),
    recordedBy: optStr(r.recorded_by),
    onBehalfOf: optStr(r.on_behalf_of),
    intakeChannel: optStr(r.intake_channel),
  };
}

export function mapCaseEvent(r: DbRow): CaseEvent {
  return {
    caseEventId: str(r.case_event_id),
    caseId: str(r.case_id),
    actorId: str(r.actor_id),
    eventType: str(r.event_type),
    oldStatus: optStr(r.old_status),
    newStatus: optStr(r.new_status),
    eventNote: str(r.event_note),
    occurredAt: str(r.occurred_at),
  };
}

