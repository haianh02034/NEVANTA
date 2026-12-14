import React from 'react';

export type PillTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

const TONE_CLASSES: Record<PillTone, { wrapper: string; dot: string }> = {
  success: {
    wrapper: 'bg-[#E8F7EE] text-[#15803D] border-[#BBF7D0]',
    dot: 'bg-[#15803D]',
  },
  info: {
    wrapper: 'bg-[#EBF3FF] text-[#1D4ED8] border-[#BFDBFE]',
    dot: 'bg-[#1D4ED8]',
  },
  warning: {
    wrapper: 'bg-[#FEF6E4] text-[#A16207] border-[#F4D58D]',
    dot: 'bg-[#A16207]',
  },
  danger: {
    wrapper: 'bg-[#FEECEE] text-[#C92A3E] border-[#FECDD3]',
    dot: 'bg-[#C92A3E]',
  },
  neutral: {
    wrapper: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
    dot: 'bg-[#64748B]',
  },
};

export interface StatusPillProps {
  label: string;
  tone?: PillTone;
  className?: string;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  label,
  tone = 'neutral',
  className = '',
}) => {
  const styles = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles.wrapper} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} />
      {label}
    </span>
  );
};

const L3_STATUS_MAP: Record<string, { label: string; tone: PillTone }> = {
  // General & Lifecycle
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  INACTIVE: { label: 'Ngừng hoạt động', tone: 'neutral' },
  DEPRECATED: { label: 'Ngừng sử dụng', tone: 'neutral' },
  OPEN: { label: 'Đang mở', tone: 'info' },
  PAUSED: { label: 'Tạm dừng', tone: 'warning' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'success' },
  PENDING_CONFIRMATION: { label: 'Chờ duyệt', tone: 'warning' },
  PENDING_APPROVAL: { label: 'Chờ phê duyệt', tone: 'warning' },
  SUPERSEDED: { label: 'Đã thay thế', tone: 'neutral' },
  EXPIRED: { label: 'Hết hiệu lực', tone: 'danger' },

  // Web Publication
  IN_REVIEW: { label: 'Chờ rà soát', tone: 'warning' },
  APPROVED: { label: 'Đã phê duyệt', tone: 'success' },
  PUBLISHED: { label: 'Đang công khai', tone: 'info' },
  REVOKED: { label: 'Đã thu hồi', tone: 'danger' },
  PUBLISH_FAILED: { label: 'Lỗi xuất bản', tone: 'danger' },

  // ATS & D1
  PENDING: { label: 'Đang chờ', tone: 'warning' },
  PENDING_VERIFICATION: { label: 'Chờ xác minh', tone: 'warning' },
  RECEIVED: { label: 'Đã tiếp nhận', tone: 'info' },
  SCREENING: { label: 'Đang sàng lọc', tone: 'info' },
  INTERVIEWING: { label: 'Phỏng vấn', tone: 'info' },
  NO_SHOW: { label: 'Vắng mặt', tone: 'danger' },
  OFFERED: { label: 'Đã gửi Offer', tone: 'info' },
  OFFER_ACCEPTED: { label: 'Nhận Offer', tone: 'success' },
  D1_CONFIRMED: { label: 'Đã đi làm', tone: 'success' },
  REJECTED: { label: 'Từ chối', tone: 'danger' },
  WITHDRAWN: { label: 'Ứng viên rút', tone: 'neutral' },
  OFFER_EXPIRED: { label: 'Quá hạn Offer', tone: 'danger' },
  MERGED: { label: 'Đã gộp hồ sơ', tone: 'neutral' },
  DISMISSED: { label: 'Đã bác bỏ trùng', tone: 'neutral' },
  LINKED: { label: 'Đã liên kết ATS', tone: 'success' },
  DUPLICATE_FLAGGED: { label: 'Nghi ngờ trùng', tone: 'warning' },
  PENDING_CHECK: { label: 'Chờ kiểm tra', tone: 'warning' },
  CUSTOMER_CONFIRMED: { label: 'Khách đã xác nhận', tone: 'info' },

  // VMS & Disputes
  OPENED: { label: 'Đang mở tranh chấp', tone: 'danger' },
  PENDING_EVIDENCE: { label: 'Chờ bằng chứng', tone: 'warning' },
  DECIDED: { label: 'Đã phân xử', tone: 'success' },
  REOPENED: { label: 'Mở lại', tone: 'warning' },
  WON: { label: 'Thắng quyền nguồn', tone: 'success' },
  LOST: { label: 'Không hưởng phí', tone: 'neutral' },
  DISPUTED: { label: 'Đang tranh chấp', tone: 'danger' },
  SUSPENDED: { label: 'Tạm đình chỉ', tone: 'danger' },

  // Employment, Placements & Checkpoints (Official L3 Vocabulary)
  LEFT_BEFORE_WARRANTY: { label: 'Nghỉ trong bảo hành', tone: 'danger' },
  LEFT_AFTER_WARRANTY: { label: 'Nghỉ sau bảo hành', tone: 'warning' },
  TRANSFERRED_INTERNAL: { label: 'Chuyển xưởng nội bộ', tone: 'info' },
  TRANSFERRED: { label: 'Đã chuyển xưởng', tone: 'info' },
  ON_LEAVE: { label: 'Nghỉ phép xác nhận', tone: 'warning' },
  ENDED: { label: 'Đã kết thúc', tone: 'neutral' },
  NOT_MATURE: { label: 'Chưa đủ ngày', tone: 'neutral' },
  DISCREPANCY: { label: 'Hai phía bất đồng', tone: 'warning' },
  ACHIEVED: { label: 'Xác nhận đạt', tone: 'success' },
  NOT_ACHIEVED: { label: 'Xác nhận không đạt', tone: 'danger' },
  NOT_APPLICABLE: { label: 'Không áp dụng', tone: 'neutral' },
  SCHEDULED: { label: 'Đã lên lịch', tone: 'neutral' },
  DUE: { label: 'Đến hạn', tone: 'warning' },
  OBSERVED: { label: 'Đã ghi quan sát', tone: 'info' },
  CONCLUDED: { label: 'Đã chốt kết luận', tone: 'success' },
  OVERDUE: { label: 'Quá hạn', tone: 'danger' },
  AUTO_CONFIRMED: { label: 'Tự động khớp', tone: 'success' },
  EXCEPTION_QUEUE: { label: 'Hàng chờ ngoại lệ', tone: 'warning' },
  PM_APPROVED: { label: 'Đã duyệt ngoại lệ', tone: 'info' },

  // Job Fit & Evidence
  FIT: { label: 'Phù hợp', tone: 'success' },
  CONDITIONAL: { label: 'Phù hợp có điều kiện', tone: 'warning' },
  NOT_FIT: { label: 'Chưa phù hợp', tone: 'danger' },
  INSUFFICIENT_EVIDENCE: { label: 'Thiếu bằng chứng', tone: 'warning' },
  SANDBOX_TESTED: { label: 'Đã thử nghiệm Sandbox', tone: 'info' },
  JOB_FIT_ELIGIBLE: { label: 'Dùng đánh giá phù hợp', tone: 'success' },
  SUPPORT_ONLY: { label: 'Chỉ dùng hỗ trợ', tone: 'danger' },
  RESTRICTED: { label: 'Hồ sơ hạn chế', tone: 'danger' },
  UNCLASSIFIED: { label: 'Chưa phân loại', tone: 'neutral' },
  VERIFIED: { label: 'Đã xác minh', tone: 'success' },
  SELF_DECLARED: { label: 'Tự khai', tone: 'warning' },
  UNVERIFIED: { label: 'Chưa xác minh', tone: 'warning' },

  // Commercial & Snapshots
  ON_HOLD: { label: 'Đang tạm giữ', tone: 'warning' },
  DOCUMENT_REVIEW: { label: 'Kiểm tra chứng từ', tone: 'info' },
  INVOICED: { label: 'Đã xuất hóa đơn', tone: 'success' },
  PAYMENT_ORDERED: { label: 'Đã lập lệnh chi', tone: 'info' },
  SETTLED: { label: 'Đã thanh toán', tone: 'success' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  PENDING_LOCK: { label: 'Chờ khóa kỳ', tone: 'warning' },
  LOCKED: { label: 'Đã chốt sổ', tone: 'info' },

  // Support, Integrations & Governance
  NEW: { label: 'Mới tiếp nhận', tone: 'info' },
  ASSIGNED: { label: 'Đã phân công', tone: 'info' },
  IN_PROGRESS: { label: 'Đang xử lý', tone: 'info' },
  PROCESSING: { label: 'Đang xử lý', tone: 'info' },
  PENDING_FEEDBACK: { label: 'Chờ phản hồi', tone: 'warning' },
  SYNCED: { label: 'Đã đồng bộ', tone: 'success' },
  PERMISSION_LOST: { label: 'Mất quyền tệp', tone: 'danger' },
  PENDING_SYNC: { label: 'Chờ đồng bộ', tone: 'warning' },
  MOVED: { label: 'Đã di chuyển', tone: 'warning' },
  NOT_FOUND: { label: 'Không tìm thấy', tone: 'danger' },
  RESOLVED: { label: 'Đã xử lý', tone: 'success' },
  COMPLETED: { label: 'Hoàn tất', tone: 'success' },
  PARTIAL_FAILED: { label: 'Lỗi một phần', tone: 'warning' },
  FAILED: { label: 'Thất bại', tone: 'danger' },
  ROLLED_BACK: { label: 'Đã quay lui', tone: 'warning' },
  CONFLICT: { label: 'Xung đột dữ liệu', tone: 'danger' },
  PROCESSED: { label: 'Đã xử lý sự kiện', tone: 'success' },
  IGNORED: { label: 'Đã bỏ qua', tone: 'neutral' },
  SUCCESS: { label: 'Thành công', tone: 'success' },
  SKIPPED_DUPLICATE: { label: 'Bỏ qua trùng', tone: 'neutral' },
  ALLOW: { label: 'Hợp lệ (ALLOW)', tone: 'success' },
  DENY: { label: 'Bị chặn (DENY)', tone: 'danger' },
  NONE: { label: 'Không phát sinh', tone: 'neutral' },
  PENDING_ACT03: { label: 'Chờ Anh Hữu duyệt', tone: 'warning' },
  PENDING_ACT12: { label: 'Chờ Trưởng dự án duyệt', tone: 'warning' },
};

export const L3StatusPill: React.FC<{ status: string; className?: string }> = ({
  status,
  className,
}) => {
  const mapped = L3_STATUS_MAP[status] ?? { label: status, tone: 'neutral' as PillTone };
  return <StatusPill label={mapped.label} tone={mapped.tone} className={className} />;
};
