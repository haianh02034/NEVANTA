import type { ActorRoleId, Locale, OnBehalfOfMeta } from './auth';

export interface NevantaUser {
  userId: string;
  authUid?: string;
  departmentId?: string;
  positionId?: string;
  username: string;
  email: string;
  fullName: string;
  accountType: 'HUMAN' | 'SERVICE' | 'SYSTEM';
  mfaEnabled: boolean;
  accountStatus: 'ACTIVE' | 'LOCKED' | 'REVOKED';
}

export interface ApprovalRecord {
  approvalId: string;
  objectType: string;
  objectId: string;
  objectVersion: number;
  requestedBy: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  approvalPurpose: string;
  requestedAt: string;
  completedAt?: string;
}

export interface RoleAssignment {
  roleAssignmentId: string;
  userId: string;
  roleId: ActorRoleId;
  effectiveFrom: string;
  effectiveTo?: string;
  assignmentStatus: 'PENDING_APPROVAL' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  isConcurrent: boolean;
  justification?: string;
  approvalId?: string;
}

export interface ScopeGrant {
  scopeGrantId: string;
  userId: string;
  scopeType: 'HUB' | 'CUSTOMER' | 'SITE' | 'CASE' | 'APPLICATION';
  scopeId: string;
  purpose: string;
  effectiveFrom: string;
  effectiveTo?: string;
  grantStatus: 'PENDING_APPROVAL' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  approvalId?: string;
}

export interface AccessPolicy {
  accessPolicyId: string;
  userId?: string;
  policyCode: string;
  resource: string;
  objectId?: string;
  policyExpression: string;
  policyStatus: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  reason?: string;
  approvedBy?: string;
  approvalId?: string;
  expiresAt?: string;
}

export interface AuditLogEntry {
  auditId: string;
  seq: number;
  timestamp: string;
  actorType?: 'HUMAN' | 'SERVICE' | 'SYSTEM';
  actorUserId: string;
  actorRole: ActorRoleId | string;
  action: string;
  objectType: string;
  objectId: string;
  result?: 'ALLOW' | 'DENY';
  summary: string;
  maskedDiff?: Record<string, unknown>;
  payloadHash?: string;
  ruleVersionId?: string;
  scopeSummary?: string;
  prevHash: string;
  recordHash: string;
}

export interface DataRequest {
  requestId: string;
  personId: string;
  requestType:
    | 'ACCESS'
    | 'CORRECTION'
    | 'RECTIFY'
    | 'DELETE'
    | 'ERASE'
    | 'ERASURE'
    | 'REVOKE_CONSENT'
    | 'WITHDRAW_CONSENT';
  status:
    | 'NEW'
    | 'OPEN'
    | 'VERIFIED'
    | 'IN_PROGRESS'
    | 'PROCESSING'
    | 'RESOLVED'
    | 'COMPLETED'
    | 'OVERDUE'
    | 'REJECTED';
  dueAt: string;
  handledBy?: string;
  evidenceId?: string;
  verificationStatus?: string;
  completedAt?: string;
  onBehalfOfMeta: OnBehalfOfMeta;
}

export interface DataExportRequest {
  exportId: string;
  requestedBy: string;
  requestedRole: ActorRoleId;
  dataset: string;
  containsPii: boolean;
  purpose: string;
  hubScope?: string[];
  rowCount?: number;
  status: 'PENDING' | 'PENDING_ACT12' | 'APPROVED' | 'REJECTED';
  approvedBy?: string;
  approvalId?: string;
  requestedAt: string;
}

export interface RetentionPolicy {
  retentionPolicyId: string;
  ruleVersionId?: string;
  dataCategory: string;
  targetTable: string;
  targetScope: string;
  retentionDays: number;
  disposalMethod: 'DELETE' | 'ANONYMIZE' | 'ARCHIVE';
  policyStatus: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDocument {
  workspaceDocumentId: string;
  title: string;
  objectType: string;
  objectId: string;
  sourceSystem?: string;
  drivePath: string;
  classification?: string;
  owner?: string;
  docVersion?: string;
  syncStatus: 'SYNCED' | 'PERMISSION_LOST' | 'PENDING_SYNC' | 'REVOKED' | 'MOVED' | 'NOT_FOUND';
  lastSyncedAt: string;
}

export interface ExceptionQueueItem {
  exceptionId: string;
  batchId?: string;
  inboxId?: string;
  ownerId?: string;
  entityType?: string;
  errorCode?: string;
  source: 'BATCH_IMPORT' | 'WORKSPACE_SYNC' | 'K03_RECONCILIATION' | 'VMS_DISPUTE' | 'EVENT_CONFLICT';
  objectId: string;
  hubId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'IGNORED';
  dueAt?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
  createdAt: string;
}

export interface IntegrationBatch {
  batchId: string;
  integrationCode: 'INT-01' | 'INT-02' | 'INT-03' | 'MIGRATION';
  batchType: string;
  batchStatus: 'RECEIVED' | 'PROCESSING' | 'COMPLETED' | 'PARTIAL_FAILED' | 'FAILED' | 'ROLLED_BACK';
  totalRecords: number;
  successRecords: number;
  failedRecords: number;
  startedAt: string;
  completedAt?: string;
}

export interface IntegrationBatchLine {
  batchLineId: string;
  batchId: string;
  lineNo: number;
  sourceRowKey: string;
  lineStatus: 'SUCCESS' | 'FAILED' | 'SKIPPED_DUPLICATE';
  errorCode?: string;
  errorMessage?: string;
  entityType?: string;
  entityId?: string;
  payload: Record<string, unknown>;
}

export interface EventInboxItem {
  inboxId: string;
  eventId: string;
  eventType: string;
  schemaVersion: number;
  sourceSystem: string;
  payload: Record<string, unknown>;
  payloadHash: string;
  retryCount: number;
  effectiveAt: string;
  receivedAt: string;
  processingStatus: 'RECEIVED' | 'PROCESSED' | 'CONFLICT' | 'FAILED';
}

export interface EventOutboxItem {
  outboxId: string;
  eventId: string;
  targetSystem: string;
  eventType: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
  payloadHash: string;
  publishStatus: 'PENDING' | 'PUBLISHED' | 'FAILED';
  retryCount: number;
  createdAt: string;
  publishedAt?: string;
}

export type NotificationSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface NotificationItem {
  notificationId: string;
  recipientId: string;
  recipientName?: string;
  recipientRole?: string;
  category: string;
  objectType: string;
  objectId: string;
  title: string;
  body: string;
  severity: NotificationSeverity;
  isEscalation: boolean;
  isRead: boolean;
  readAt?: string;
  archivedAt?: string;
  expiresAt?: string;
  hubId?: string;
  actionUrl?: string;
  actorId?: string;
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  mutedCategories: string[];
  realtimeToastEnabled: boolean;
  escalationSoundEnabled: boolean;
  updatedAt?: string;
}

export interface NotificationListQuery {
  scope?: 'MINE' | 'SYSTEM';
  status?: 'ALL' | 'UNREAD' | 'READ' | 'ARCHIVED';
  category?: string;
  severity?: NotificationSeverity | '';
  search?: string;
  limit?: number;
  cursorCreatedAt?: string;
  cursorId?: string;
}

export interface AppSetting {
  settingKey: string;
  settingValue: Record<string, unknown>;
  updatedBy?: string;
  updatedAt: string;
}
