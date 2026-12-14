import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { CallRpcFn, NevantaStoreValue } from '../nevantaStoreTypes';
import type { DataRequest, IntegrationBatch } from '../../types/domain';

export function useGovernanceActions(callRpc: CallRpcFn) {
// -------------------------------------------------------------------------
// Subsystem 8: Governance, Security & Integrations
// -------------------------------------------------------------------------
const manageRoleAssignment: NevantaStoreValue['manageRoleAssignment'] = useCallback(
  (action, payload) =>
    callRpc(
      'rpc_manage_role_assignment',
      { p_action: action, p_payload: payload },
      `Đã thực thi ${action} phân quyền RBAC.`,
      (res) => ({
        approvalId: res.approval_id ? String(res.approval_id) : undefined,
        roleAssignmentId: res.role_assignment_id ? String(res.role_assignment_id) : undefined,
        scopeGrantId: res.scope_grant_id ? String(res.scope_grant_id) : undefined,
      })
    ),
  [callRpc]
);

const manageAccessException: NevantaStoreValue['manageAccessException'] = useCallback(
  (action, payload) =>
    callRpc(
      'rpc_create_access_exception',
      { p_action: action, p_payload: payload },
      (res) => `Đã cập nhật ngoại lệ SEC-07 ${String(res.access_policy_id)} -> ${String(res.policy_status)}.`,
      (res) => ({
        accessPolicyId: String(res.access_policy_id),
        policyStatus: String(res.policy_status),
      })
    ),
  [callRpc]
);

const manageExportRequest: NevantaStoreValue['manageExportRequest'] = useCallback(
  (action, payload) =>
    callRpc(
      'rpc_request_and_decide_export',
      { p_action: action, p_payload: payload },
      (res) => `Đã thực thi ${action} xuất dữ liệu (${String(res.export_id)} -> ${String(res.status)}).`,
      (res) => ({
        exportId: String(res.export_id),
        status: String(res.status),
        rows: Array.isArray(res.rows) ? res.rows : undefined,
      })
    ),
  [callRpc]
);

const approveExportRequest = useCallback(
  (exportId: string, approve: boolean) =>
    manageExportRequest(approve ? 'APPROVE' : 'REJECT', { export_id: exportId }),
  [manageExportRequest]
);

const processDataRequest: NevantaStoreValue['processDataRequest'] = useCallback(
  (action, payload) =>
    callRpc(
      'rpc_process_data_request',
      { p_action: action, p_payload: payload },
      (res) => `Đã xử lý yêu cầu I18 ${String(res.request_id)} -> ${String(res.status)}.`,
      (res) => ({
        requestId: String(res.request_id),
        status: String(res.status),
        affectedStores: Array.isArray(res.affected_stores) ? res.affected_stores.map(String) : undefined,
      })
    ),
  [callRpc]
);

const updateDataRequestStatus = useCallback(
  (requestId: string, status: DataRequest['status']) => {
    const action =
      status === 'RESOLVED' || status === 'COMPLETED'
        ? 'EXECUTE'
        : status === 'IN_PROGRESS' || status === 'VERIFIED'
          ? 'VERIFY'
          : 'WITHDRAW_CONSENT';
    return processDataRequest(action, { request_id: requestId });
  },
  [processDataRequest]
);

const syncWorkspaceDoc: NevantaStoreValue['syncWorkspaceDoc'] = useCallback(
  (docId, newSyncStatus = 'SYNCED') =>
    callRpc(
      'rpc_sync_workspace_doc',
      { p_doc_id: docId, p_new_sync_status: newSyncStatus },
      (res) => `Đã đồng bộ Workspace ${docId} -> ${String(res.sync_status)}.`,
      (res) => ({
        docId: String(res.doc_id),
        syncStatus: String(res.sync_status),
        exceptionId: res.exception_id ? String(res.exception_id) : undefined,
      })
    ),
  [callRpc]
);

const ingestBatch: NevantaStoreValue['ingestBatch'] = useCallback(
  (batchId, integrationCode, rows) =>
    callRpc(
      'rpc_ingest_batch',
      { p_batch_id: batchId, p_integration_code: integrationCode, p_rows: rows },
      (res) =>
        `Lô ${batchId}: ${Number(res.success_records ?? 0)}/${Number(res.total_records ?? 0)} thành công, ${Number(res.failed_records ?? 0)} lỗi.`,
      (res) => ({
        batchId: String(res.batch_id),
        integrationCode,
        batchType: 'IMPORT',
        batchStatus: String(res.batch_status) as IntegrationBatch['batchStatus'],
        totalRecords: Number(res.total_records ?? 0),
        successRecords: Number(res.success_records ?? 0),
        failedRecords: Number(res.failed_records ?? 0),
        startedAt: new Date().toISOString(),
      })
    ),
  [callRpc]
);

const ingestEvent: NevantaStoreValue['ingestEvent'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_ingest_event',
      {
        p_source_system: payload.sourceSystem,
        p_event_id: payload.eventId,
        p_event_type: payload.eventType,
        p_payload: payload.payload,
        p_payload_hash: payload.payloadHash,
      },
      (res) =>
        res.replayed
          ? `Sự kiện ${payload.eventId} trùng khóa idempotency — bỏ qua an toàn.`
          : `Sự kiện ${payload.eventId} -> ${String(res.processing_status)}.`,
      (res) => ({
        inboxId: String(res.inbox_id),
        processingStatus: String(res.processing_status),
        replayed: Boolean(res.replayed),
        exceptionId: res.exception_id ? String(res.exception_id) : undefined,
      })
    ),
  [callRpc]
);

const runSchedulerScan: NevantaStoreValue['runSchedulerScan'] = useCallback(
  (asOfDate) =>
    callRpc(
      'rpc_run_scheduler_scan',
      asOfDate ? { p_as_of_date: asOfDate } : {},
      (res) =>
        `Đã quét hạn SLA: ${Number(res.expired_evidences ?? 0)} chứng cứ hết hạn, ${Number(res.overdue_notifications ?? 0)} thông báo quá hạn.`,
      (res) => ({
        expiredEvidences: Number(res.expired_evidences ?? 0),
        expiredAssets: Number(res.expired_assets ?? 0),
        overdueNotifications: Number(res.overdue_notifications ?? 0),
      })
    ),
  [callRpc]
);

const resolveException = useCallback(
  (exceptionId: string, resolutionNote = 'Đã xử lý') =>
    callRpc(
      'rpc_resolve_exception',
      { p_exception_id: exceptionId, p_resolution_note: resolutionNote },
      `Đã đóng ngoại lệ ${exceptionId}.`
    ),
  [callRpc]
);

const verifyMigrationGate: NevantaStoreValue['verifyMigrationGate'] = useCallback(
  (action, payload = {}) =>
    callRpc(
      'rpc_verify_migration_gate',
      { p_action: action, p_payload: payload },
      (res) => `Cổng chuyển dữ liệu ${action}: ${res.gate_passed ? 'ĐẠT' : 'ĐÃ GHI NHẬN'}.`,
      (res) => ({
        gatePassed: Boolean(res.gate_passed),
        backupId: res.backup_id ? String(res.backup_id) : undefined,
        batchId: res.batch_id ? String(res.batch_id) : undefined,
      })
    ),
  [callRpc]
);


  return {
    manageRoleAssignment,
    manageAccessException,
    manageExportRequest,
    approveExportRequest,
    processDataRequest,
    updateDataRequestStatus,
    syncWorkspaceDoc,
    ingestBatch,
    ingestEvent,
    runSchedulerScan,
    resolveException,
    verifyMigrationGate,
  };
}
