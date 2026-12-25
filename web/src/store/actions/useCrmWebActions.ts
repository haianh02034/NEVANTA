import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { CallRpcFn, NevantaStoreValue } from '../nevantaStoreTypes';
import type { Locale, RequisitionStatus, RoleProfile } from '../../types/domain';

export interface CrmWebActionDeps {
  callRpc: CallRpcFn;
  currentRole: RoleProfile;
  locale: Locale;
  isAuthenticated: boolean;
}

export function useCrmWebActions({ callRpc, currentRole, locale }: CrmWebActionDeps) {
// -------------------------------------------------------------------------
// Subsystem 1 & 2: CRM, Catalogs & Web
// -------------------------------------------------------------------------
const upsertCrmEntity: NevantaStoreValue['upsertCrmEntity'] = useCallback(
  (entityType, payload) =>
    callRpc(
      'rpc_upsert_crm_entity',
      { p_entity_type: entityType, p_payload: payload },
      (res) => `Đã lưu ${entityType} (${String(res.entity_id ?? '')}).`,
      (res) => ({
        entityType: String(res.entity_type ?? entityType),
        entityId: String(res.entity_id ?? ''),
      })
    ),
  [callRpc]
);

const createJdVersion: NevantaStoreValue['createJdVersion'] = useCallback(
  (payload) =>
    callRpc(
      'rpc_create_jd_version',
      {
        p_requisition_id: payload.requisitionId,
        p_title_vi: payload.titleVi,
        p_title_en: payload.titleEn,
        p_salary_range: payload.salaryRange,
        p_shift_pattern: payload.shiftPattern,
        p_requirements: payload.requirements,
        p_benefits: payload.benefits,
        p_internal_notes: payload.internalNotes,
        p_change_summary: payload.changeSummary,
        p_source_doc_id: payload.sourceDocId ?? null,
      },
      (res) => `Đã tạo ${String(res.jd_version_id)} (Chờ xác nhận ACT-03).`,
      (res) => ({
        jdVersionId: String(res.jd_version_id),
        versionNumber: Number(res.version_number ?? 1),
      })
    ),
  [callRpc]
);

const confirmJdVersion = useCallback(
  (jdVersionId: string) =>
    callRpc(
      'rpc_confirm_jd_version',
      { p_jd_version_id: jdVersionId },
      `Đã xác nhận ${jdVersionId} thành công.`
    ),
  [callRpc]
);

const toggleRequisitionStatus = useCallback(
  (requisitionId: string, status: RequisitionStatus) =>
    callRpc(
      'rpc_toggle_requisition_status',
      { p_requisition_id: requisitionId, p_status: status },
      (res) =>
        `Đã cập nhật ${requisitionId} -> ${status} (thu hồi ${Number(res.revoked_publications ?? 0)} tin web, đóng ${Number(res.closed_allocations ?? 0)} phân đơn VMS).`
    ),
  [callRpc]
);

const createPublicationDraft: NevantaStoreValue['createPublicationDraft'] = useCallback(
  (jdVersionId, allowedFields, payload = {}) =>
    callRpc(
      'rpc_create_publication_draft',
      {
        p_jd_version_id: jdVersionId,
        p_allowed_fields: allowedFields,
        p_payload: payload,
      },
      (res) => `Đã tạo bản nháp công bố ${String(res.draft_id)}.`,
      (res) => ({ draftId: String(res.draft_id) })
    ),
  [callRpc]
);

const upsertCatalog: NevantaStoreValue['upsertCatalog'] = useCallback(
  (catalogType, payload) =>
    callRpc(
      'rpc_upsert_catalog',
      { p_catalog_type: catalogType, p_payload: payload },
      (res) => `Đã cập nhật danh mục ${catalogType} (${String(res.item_id)}).`,
      (res) => ({ itemId: String(res.item_id) })
    ),
  [callRpc]
);

const manageKpiTarget: NevantaStoreValue['manageKpiTarget'] = useCallback(
  (action, payload) =>
    callRpc(
      'rpc_approve_kpi_target',
      { p_action: action, p_payload: payload },
      (res) =>
        action === 'APPROVE'
          ? `Đã phê duyệt chỉ tiêu KPI ${String(res.target_id)}.`
          : `Đã tạo dự thảo chỉ tiêu KPI ${String(res.target_id)} (DRAFT).`,
      (res) => ({
        targetId: String(res.target_id),
        status: String(res.status),
      })
    ),
  [callRpc]
);

const manageWebPublication: NevantaStoreValue['manageWebPublication'] = useCallback(
  (publicationId, action, payload = {}) =>
    callRpc(
      'rpc_publish_web_listing',
      { p_publication_id: publicationId, p_action: action, p_payload: payload },
      (res) => `Thực thi ${action} thành công (${String(res.publication_id)} -> ${String(res.status)}).`,
      (res) => ({
        publicationId: String(res.publication_id),
        status: String(res.status),
      })
    ),
  [callRpc]
);

const publishWebListing = useCallback(
  (publicationId: string) => {
    const action =
      currentRole.roleId === 'ACT-12'
        ? 'PUBLISH'
        : currentRole.roleId === 'ACT-11'
          ? 'LEGAL_APPROVE'
          : 'SUBMIT_REVIEW';
    return manageWebPublication(publicationId, action);
  },
  [currentRole.roleId, manageWebPublication]
);

const submitPublicApplication: NevantaStoreValue['submitPublicApplication'] = useCallback(
  async (payload) => {
    if (!payload.consentGranted) {
      return {
        ok: false,
        message: 'Bắt buộc chấp thuận chính sách dữ liệu cá nhân (I18) trước khi nộp hồ sơ.',
      };
    }
    // Client-side file safety guard (also enforced server-side in RPC)
    const fileName = payload.fileMeta?.fileName ?? '';
    const sizeBytes = payload.fileMeta?.sizeBytes ?? 0;
    const sampleText = payload.fileMeta?.sampleText ?? '';
    if (fileName) {
      const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
      if (!['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'].includes(ext)) {
        return { ok: false, message: 'Định dạng tệp CV không được hỗ trợ.' };
      }
      if (sizeBytes > 5 * 1024 * 1024) {
        return { ok: false, message: 'Dung lượng tệp vượt quá giới hạn 5MB.' };
      }
      if (
        sampleText.toUpperCase().includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE') ||
        fileName.toLowerCase().includes('eicar')
      ) {
        return {
          ok: false,
          message: 'Tệp đính kèm chứa chữ ký mã độc (EICAR) — từ chối tiếp nhận.',
        };
      }
    }

    const idemKey =
      payload.idempotencyKey?.trim() ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `idem-${crypto.randomUUID()}`
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

    // Migration 0017 / WEB-03 / SEC-04: Direct anon/authenticated calls to
    // `rpc_submit_public_application` are revoked. Route through the Edge Function
    // which verifies Turnstile server-side before invoking the service_role RPC.
    const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '');
    const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
    if (!supabaseUrl || !supabaseAnonKey) {
      return {
        ok: false,
        message: 'Cổng tiếp nhận hồ sơ chưa được cấu hình (thiếu endpoint Supabase).',
      };
    }

    try {
      const resp = await fetch(`${supabaseUrl}/functions/v1/submit-public-application`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify({
          publicationId: payload.publicationId,
          fullName: payload.fullName,
          phone: payload.phone,
          consentGranted: payload.consentGranted,
          idempotencyKey: idemKey,
          turnstileToken: payload.turnstileToken || undefined,
          locale: payload.locale ?? locale,
          noticeVersion: payload.noticeVersion ?? 'I18-v1.0',
          fileMeta: payload.fileMeta ?? {},
        }),
      });

      const res = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        receipt_id?: string;
        submission_id?: string;
        correlation_id?: string;
        duplicate?: boolean;
        message?: string;
      } | null;

      if (!resp.ok || !res?.ok || !res.receipt_id || !res.submission_id) {
        return {
          ok: false,
          message: res?.message ?? 'Không thể nộp hồ sơ qua cổng tiếp nhận. Vui lòng thử lại sau.',
        };
      }

      return {
        ok: true,
        message: res.duplicate
          ? `Yêu cầu trùng khóa idempotency (${idemKey}) — trả lại mã biên nhận cũ ${String(res.receipt_id)}.`
          : `Nộp hồ sơ thành công! Mã biên nhận: ${String(res.receipt_id)}`,
        data: {
          receiptId: String(res.receipt_id),
          submissionId: String(res.submission_id),
          correlationId: String(res.correlation_id ?? ''),
          duplicate: Boolean(res.duplicate),
        },
      };
    } catch {
      return {
        ok: false,
        message: 'Lỗi kết nối tới cổng tiếp nhận hồ sơ. Vui lòng thử lại sau.',
      };
    }
  },
  [locale]
);


  return {
    upsertCrmEntity,
    createJdVersion,
    confirmJdVersion,
    toggleRequisitionStatus,
    createPublicationDraft,
    upsertCatalog,
    manageKpiTarget,
    manageWebPublication,
    publishWebListing,
    submitPublicApplication,
  };
}
