import type { AccessPolicy, ActorRoleId, AppSetting, ApprovalRecord, AuditLogEntry, DataExportRequest, DataRequest, EventInboxItem, EventOutboxItem, ExceptionQueueItem, IntegrationBatch, IntegrationBatchLine, NevantaUser, NotificationItem, NotificationPreferences, OnBehalfOfMeta, RetentionPolicy, RoleAssignment, ScopeGrant, WorkspaceDocument } from '../../../types/domain';
import { type DbRow, str, optStr, num, bool, strArr, obj, dateSlice } from '../../../lib/mappers/shared';

export function mapNevantaUser(r: DbRow): NevantaUser {
  return {
    userId: str(r.user_id),
    authUid: optStr(r.auth_uid),
    departmentId: optStr(r.department_id),
    positionId: optStr(r.position_id),
    username: str(r.username),
    email: str(r.email),
    fullName: str(r.full_name),
    accountType: str(r.account_type, 'HUMAN') as NevantaUser['accountType'],
    mfaEnabled: bool(r.mfa_enabled, true),
    accountStatus: str(r.account_status, 'ACTIVE') as NevantaUser['accountStatus'],
  };
}

export function mapApproval(r: DbRow): ApprovalRecord {
  return {
    approvalId: str(r.approval_id),
    objectType: str(r.object_type),
    objectId: str(r.object_id),
    objectVersion: num(r.object_version, 1),
    requestedBy: str(r.requested_by),
    approvalStatus: str(r.approval_status, 'PENDING') as ApprovalRecord['approvalStatus'],
    approvalPurpose: str(r.approval_purpose),
    requestedAt: str(r.requested_at),
    completedAt: optStr(r.completed_at),
  };
}

export function mapRoleAssignment(r: DbRow): RoleAssignment {
  return {
    roleAssignmentId: str(r.role_assignment_id),
    userId: str(r.user_id),
    roleId: str(r.role_id) as ActorRoleId,
    effectiveFrom: dateSlice(r.effective_from),
    effectiveTo: optStr(r.effective_to) ? dateSlice(r.effective_to) : undefined,
    assignmentStatus: str(r.assignment_status, 'ACTIVE') as RoleAssignment['assignmentStatus'],
    isConcurrent: bool(r.is_concurrent, false),
    justification: optStr(r.justification),
    approvalId: optStr(r.approval_id),
  };
}

export function mapScopeGrant(r: DbRow): ScopeGrant {
  return {
    scopeGrantId: str(r.scope_grant_id),
    userId: str(r.user_id),
    scopeType: str(r.scope_type, 'HUB') as ScopeGrant['scopeType'],
    scopeId: str(r.scope_id),
    purpose: str(r.purpose),
    effectiveFrom: dateSlice(r.effective_from),
    effectiveTo: optStr(r.effective_to) ? dateSlice(r.effective_to) : undefined,
    grantStatus: str(r.grant_status, 'ACTIVE') as ScopeGrant['grantStatus'],
    approvalId: optStr(r.approval_id),
  };
}

export function mapAccessPolicy(r: DbRow): AccessPolicy {
  return {
    accessPolicyId: str(r.access_policy_id),
    userId: optStr(r.user_id),
    policyCode: str(r.policy_code),
    resource: str(r.resource),
    objectId: optStr(r.object_id),
    policyExpression: str(r.policy_expression),
    policyStatus: str(r.policy_status, 'ACTIVE') as AccessPolicy['policyStatus'],
    reason: optStr(r.reason),
    approvedBy: optStr(r.approved_by),
    approvalId: optStr(r.approval_id),
    expiresAt: optStr(r.expires_at),
  };
}

export function mapAuditLog(r: DbRow): AuditLogEntry {
  return {
    auditId: str(r.log_id),
    seq: num(r.seq, 0),
    timestamp: str(r.created_at),
    actorType: optStr(r.actor_type) as AuditLogEntry['actorType'],
    actorUserId: str(r.actor_user_id),
    actorRole: str(r.actor_role),
    action: str(r.event_type),
    objectType: str(r.object_type),
    objectId: str(r.object_id),
    result: optStr(r.result) as AuditLogEntry['result'],
    summary: str(r.summary),
    maskedDiff: obj(r.masked_diff),
    payloadHash: optStr(r.payload_hash),
    ruleVersionId: optStr(r.rule_version_id),
    scopeSummary: optStr(r.scope_summary),
    prevHash: str(r.prev_hash),
    recordHash: str(r.record_hash),
  };
}

export function mapDataRequest(r: DbRow): DataRequest {
  return {
    requestId: str(r.request_id),
    personId: str(r.person_id),
    requestType: str(r.request_type, 'ACCESS') as DataRequest['requestType'],
    status: str(r.status, 'OPEN') as DataRequest['status'],
    dueAt: str(r.due_at),
    handledBy: optStr(r.handled_by),
    evidenceId: optStr(r.evidence_id),
    verificationStatus: optStr(r.verification_status),
    completedAt: optStr(r.completed_at),
    onBehalfOfMeta: {
      recordedBy: str(r.recorded_by),
      onBehalfOf: str(r.on_behalf_of),
      intakeChannel: str(r.intake_channel, 'zalo') as OnBehalfOfMeta['intakeChannel'],
      evidenceId: optStr(r.evidence_id),
    },
  };
}

export function mapExportRequest(r: DbRow): DataExportRequest {
  return {
    exportId: str(r.export_id),
    requestedBy: str(r.requested_by),
    requestedRole: str(r.requested_role, 'ACT-10') as ActorRoleId,
    dataset: str(r.dataset),
    containsPii: bool(r.contains_pii, false),
    purpose: str(r.purpose),
    hubScope: strArr(r.hub_scope),
    rowCount: r.row_count === null || r.row_count === undefined ? undefined : num(r.row_count),
    status: str(r.status, 'PENDING') as DataExportRequest['status'],
    approvedBy: optStr(r.approved_by),
    approvalId: optStr(r.approval_id),
    requestedAt: str(r.created_at),
  };
}

export function mapRetentionPolicy(r: DbRow): RetentionPolicy {
  return {
    retentionPolicyId: str(r.retention_policy_id),
    ruleVersionId: optStr(r.rule_version_id),
    dataCategory: str(r.data_category),
    targetTable: str(r.target_table),
    targetScope: str(r.target_scope, 'ALL'),
    retentionDays: num(r.retention_days, 365),
    disposalMethod: str(r.disposal_method, 'ANONYMIZE') as RetentionPolicy['disposalMethod'],
    policyStatus: str(r.policy_status, 'ACTIVE') as RetentionPolicy['policyStatus'],
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  };
}

export function mapWorkspaceDoc(r: DbRow): WorkspaceDocument {
  return {
    workspaceDocumentId: str(r.doc_id),
    title: str(r.title),
    objectType: str(r.object_type, 'EVIDENCE'),
    objectId: str(r.object_ref_id),
    sourceSystem: optStr(r.source_system),
    drivePath: str(r.drive_path),
    classification: optStr(r.classification),
    owner: optStr(r.owner),
    docVersion: optStr(r.doc_version),
    syncStatus: str(r.sync_status, 'SYNCED') as WorkspaceDocument['syncStatus'],
    lastSyncedAt: str(r.last_synced_at),
  };
}

export function mapException(r: DbRow): ExceptionQueueItem {
  return {
    exceptionId: str(r.exception_id),
    batchId: optStr(r.batch_id),
    inboxId: optStr(r.inbox_id),
    ownerId: optStr(r.owner_id),
    entityType: optStr(r.entity_type),
    errorCode: optStr(r.error_code),
    source: str(r.source, 'K03_RECONCILIATION') as ExceptionQueueItem['source'],
    objectId: str(r.object_id),
    hubId: str(r.hub_id),
    severity: str(r.severity, 'MEDIUM') as ExceptionQueueItem['severity'],
    message: str(r.message),
    status: str(r.status, 'OPEN') as ExceptionQueueItem['status'],
    dueAt: optStr(r.due_at),
    resolvedAt: optStr(r.resolved_at),
    resolvedBy: optStr(r.resolved_by),
    resolutionNote: optStr(r.resolution_note),
    createdAt: str(r.created_at),
  };
}

export function mapIntegrationBatch(r: DbRow): IntegrationBatch {
  return {
    batchId: str(r.batch_id),
    integrationCode: str(r.integration_code, 'INT-03') as IntegrationBatch['integrationCode'],
    batchType: str(r.batch_type),
    batchStatus: str(r.batch_status, 'RECEIVED') as IntegrationBatch['batchStatus'],
    totalRecords: num(r.total_records, 0),
    successRecords: num(r.success_records, 0),
    failedRecords: num(r.failed_records, 0),
    startedAt: str(r.started_at),
    completedAt: optStr(r.completed_at),
  };
}

export function mapIntegrationBatchLine(r: DbRow): IntegrationBatchLine {
  return {
    batchLineId: str(r.batch_line_id),
    batchId: str(r.batch_id),
    lineNo: num(r.line_no, 1),
    sourceRowKey: str(r.source_row_key),
    lineStatus: str(r.line_status, 'SUCCESS') as IntegrationBatchLine['lineStatus'],
    errorCode: optStr(r.error_code),
    errorMessage: optStr(r.error_message),
    entityType: optStr(r.entity_type),
    entityId: optStr(r.entity_id),
    payload: obj(r.payload),
  };
}

export function mapEventInbox(r: DbRow): EventInboxItem {
  return {
    inboxId: str(r.inbox_id),
    eventId: str(r.event_id),
    eventType: str(r.event_type),
    schemaVersion: num(r.schema_version, 1),
    sourceSystem: str(r.source_system),
    payload: obj(r.payload),
    payloadHash: str(r.payload_hash),
    retryCount: num(r.retry_count, 0),
    effectiveAt: str(r.effective_at),
    receivedAt: str(r.received_at),
    processingStatus: str(r.processing_status, 'RECEIVED') as EventInboxItem['processingStatus'],
  };
}

export function mapEventOutbox(r: DbRow): EventOutboxItem {
  return {
    outboxId: str(r.outbox_id),
    eventId: str(r.event_id),
    targetSystem: str(r.target_system),
    eventType: str(r.event_type),
    schemaVersion: num(r.schema_version, 1),
    payload: obj(r.payload),
    payloadHash: str(r.payload_hash),
    publishStatus: str(r.publish_status, 'PENDING') as EventOutboxItem['publishStatus'],
    retryCount: num(r.retry_count, 0),
    createdAt: str(r.created_at),
    publishedAt: optStr(r.published_at),
  };
}

export function mapNotification(r: DbRow): NotificationItem {
  const sev = str(r.severity, 'INFO');
  return {
    notificationId: str(r.notification_id),
    recipientId: str(r.recipient_id),
    recipientName: optStr(r.recipient_name),
    recipientRole: optStr(r.recipient_role),
    category: str(r.category),
    objectType: str(r.object_type),
    objectId: str(r.object_id),
    title: str(r.title),
    body: str(r.body),
    severity: (sev === 'WARNING' || sev === 'CRITICAL' ? sev : 'INFO') as NotificationItem['severity'],
    isEscalation: bool(r.is_escalation, false),
    isRead: bool(r.is_read, false),
    readAt: optStr(r.read_at),
    archivedAt: optStr(r.archived_at),
    expiresAt: optStr(r.expires_at),
    hubId: optStr(r.hub_id),
    actionUrl: optStr(r.action_url),
    actorId: optStr(r.actor_id),
    dedupeKey: optStr(r.dedupe_key),
    metadata: obj(r.metadata),
    createdAt: str(r.created_at),
  };
}

export function mapNotificationPreferences(r: DbRow): NotificationPreferences {
  return {
    userId: str(r.user_id),
    mutedCategories: strArr(r.muted_categories),
    realtimeToastEnabled: bool(r.realtime_toast_enabled, true),
    escalationSoundEnabled: bool(r.escalation_sound_enabled, false),
    updatedAt: optStr(r.updated_at),
  };
}

export function mapAppSetting(r: DbRow): AppSetting {
  return {
    settingKey: str(r.setting_key),
    settingValue: obj(r.setting_value),
    updatedBy: optStr(r.updated_by),
    updatedAt: str(r.updated_at),
  };
}
