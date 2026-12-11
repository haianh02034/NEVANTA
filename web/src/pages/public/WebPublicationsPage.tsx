import React, { useState, useMemo } from 'react';
import { Globe, Send, CheckCircle2, ShieldAlert, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
import {
  Card,
  CardHeader,
  CardBody,
  DataTable,
  L3StatusPill,
  UnderlineTabs,
  VerticalStepper,
  Callout,
  Button,
  LockedButton,
  ReadOnlyField,
  ToastBanner,
  type ToastMessage,
  type StepItem,
} from '../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const PUBLIC_FIELD_LABELS: Record<string, string> = {
  title: 'Tiêu đề',
  title_vi: 'Tiêu đề tiếng Việt',
  title_en: 'Tiêu đề tiếng Anh',
  location: 'Địa điểm',
  location_vi: 'Địa điểm',
  location_en: 'Địa điểm tiếng Anh',
  salary: 'Mức lương',
  salary_display: 'Mức lương',
  salary_range: 'Mức lương',
  salaryRange: 'Mức lương',
  summary: 'Mô tả công việc',
  requirements: 'Yêu cầu công việc',
  benefits: 'Quyền lợi',
  shift: 'Ca làm việc',
  shiftPattern: 'Ca làm việc',
  hub_name: 'Khu vực làm việc',
  hubName: 'Khu vực làm việc',
};

const REQ_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Đang mở',
  PAUSED: 'Tạm dừng',
  CLOSED: 'Đã đóng',
};

const formatAllowedField = (field: string): string => PUBLIC_FIELD_LABELS[field] ?? field;

export const WebPublicationsPage: React.FC = () => {
  const {
    currentRole,
    webPublications,
    requisitions,
    jdVersions,
    publishWebListing,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'drafts' | 'published'>('drafts');
  const [selectedId, setSelectedId] = useState<string>(webPublications[0]?.publicationId ?? '');
  const [legalReviewed, setLegalReviewed] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const filtered = useMemo(() => {
    if (activeTab === 'drafts') {
      return webPublications.filter((p) =>
        ['DRAFT', 'IN_REVIEW', 'APPROVED'].includes(p.publicationStatus)
      );
    }
    return webPublications.filter((p) =>
      ['PUBLISHED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'].includes(p.publicationStatus)
    );
  }, [webPublications, activeTab]);

  const selected =
    filtered.find((p) => p.publicationId === selectedId) ??
    webPublications.find((p) => p.publicationId === selectedId) ??
    filtered[0] ??
    webPublications[0] ??
    null;

  const linkedReq = selected
    ? requisitions.find((r) => r.requisitionId === selected.requisitionId)
    : undefined;
  const linkedJd = selected
    ? jdVersions.find((j) => j.jdVersionId === selected.jdVersionId)
    : undefined;

  const canPublishRole = currentRole.roleId === 'ACT-09' || currentRole.roleId === 'ACT-12';
  const isAct12 = currentRole.roleId === 'ACT-12';

  const handlePublish = () => {
    if (!selected) return;
    const res = publishWebListing(selected.publicationId);
    setToast({ ok: res.ok, text: res.message });
  };

  const stepperSteps: StepItem[] = useMemo(() => {
    if (!selected) return [];
    const st = selected.publicationStatus;
    return [
      {
        id: 'draft',
        title: '1. Tạo bản nháp từ mô tả công việc',
        subtitle: linkedJd
          ? `Nguồn: ${linkedJd.titleVi} · Chỉ lấy thông tin hiển thị công khai`
          : 'Chỉ lấy thông tin hiển thị công khai',
        state: 'done',
      },
      {
        id: 'review',
        title: '2. Biên tập song ngữ & Rà soát Pháp chế',
        subtitle: legalReviewed[selected.publicationId]
          ? 'Pháp chế đã xác nhận nội dung công khai'
          : 'Bộ phận truyền thông biên tập Tiếng Việt & Tiếng Anh',
        state:
          st === 'DRAFT'
            ? 'current'
            : st === 'IN_REVIEW'
            ? 'current'
            : 'done',
      },
      {
        id: 'approved',
        title: '3. Phê duyệt xuất bản',
        subtitle: selected.approvedBy
          ? `Đã duyệt bởi ${resolveUserName(selected.approvedBy)}`
          : 'Chờ Trưởng dự án phê duyệt',
        state:
          st === 'PUBLISHED' || st === 'APPROVED'
            ? 'done'
            : st === 'IN_REVIEW'
            ? 'pending'
            : 'locked',
      },
      {
        id: 'published',
        title: '4. Đăng công khai trên Website',
        subtitle:
          st === 'PUBLISHED'
            ? `Hiệu lực đến ${formatDateVn(selected.expiresAt)}`
            : st === 'REVOKED'
            ? 'Đã tự động gỡ tin khi đơn tuyển tạm dừng hoặc đóng'
            : 'Chưa đăng lên trang tuyển dụng công khai',
        timestamp: selected.publishedAt ? formatDateVn(selected.publishedAt) : undefined,
        state: st === 'PUBLISHED' ? 'done' : st === 'REVOKED' ? 'locked' : 'pending',
      },
    ];
  }, [selected, legalReviewed, linkedJd]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đăng tin tuyển dụng"
        subtitle="Biên tập và đăng tin Tiếng Việt & Tiếng Anh tách biệt hoàn toàn khỏi ghi chú nội bộ."
        badge={{ label: 'Tiếng Việt & Tiếng Anh', tone: 'info' }}
        actions={
          <Link to="/careers">
            <Button variant="secondary" icon={<ExternalLink className="w-3.5 h-3.5" />}>
              Xem trang tuyển dụng
            </Button>
          </Link>
        }
      />

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'drafts' | 'published')}
            tabs={[
              {
                id: 'drafts',
                label: 'Nháp & Chờ duyệt',
                count: webPublications.filter((p) =>
                  ['DRAFT', 'IN_REVIEW', 'APPROVED'].includes(p.publicationStatus)
                ).length,
              },
              {
                id: 'published',
                label: 'Đang đăng & Đã gỡ',
                count: webPublications.filter((p) =>
                  ['PUBLISHED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'].includes(p.publicationStatus)
                ).length,
              },
            ]}
          />
        </div>
        <CardBody className="p-0">
          <DataTable
            data={filtered}
            rowKey={(r) => r.publicationId}
            selectedKey={selected?.publicationId}
            onSelectRow={(r) => setSelectedId(r.publicationId)}
            sourceFooter="Danh sách tin tuyển dụng công khai trên website"
            columns={[
              {
                key: 'title',
                header: 'Vị trí tuyển dụng',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">{r.titleVi}</p>
                    <p className="text-xs text-[#64748B]">{r.titleEn}</p>
                  </div>
                ),
              },
              {
                key: 'hub',
                header: 'Khu vực & Lương',
                render: (r) => (
                  <div>
                    <p className="text-[#0F172A]">{r.hubName}</p>
                    <p className="text-xs text-[#1D5CE5] font-medium tabular-nums">
                      {r.salaryDisplayVi}
                    </p>
                  </div>
                ),
              },
              {
                key: 'expires',
                header: 'Hạn hiển thị',
                render: (r) => <span className="tabular-nums text-[#475569]">{formatDateVn(r.expiresAt)}</span>,
              },
              {
                key: 'status',
                header: 'Trạng thái',
                render: (r) => <L3StatusPill status={r.publicationStatus} />,
              },
            ]}
          />
        </CardBody>
      </Card>

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7-col: Bilingual Preview & Isolation Check */}
          <Card className="lg:col-span-7 min-w-0">
            <CardHeader
              title={`Nội dung song ngữ — ${selected.titleVi}`}
              subtitle={`Khu vực: ${selected.hubName} · /careers/${selected.slug}`}
              right={<L3StatusPill status={selected.publicationStatus} />}
            />
            <CardBody className="space-y-4">
              <Callout tone="info" title="Thông tin hiển thị công khai">
                Chỉ các mục cho phép ({selected.allowedFields.map(formatAllowedField).join(', ')}) được hiển thị trên website. Ghi chú nội bộ ({linkedJd?.internalNotes ? 'đang ẩn' : 'không có'}) tuyệt đối không hiển thị công khai.
              </Callout>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-[#E4EAF2] p-3.5 bg-[#F8FAFC] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D5CE5]">
                    <Globe className="w-3.5 h-3.5" />
                    PHIÊN BẢN TIẾNG VIỆT
                  </div>
                  <ReadOnlyField label="Tiêu đề" value={selected.titleVi} />
                  <ReadOnlyField label="Địa điểm" value={selected.locationVi} />
                  <ReadOnlyField label="Mức lương" value={selected.salaryDisplayVi} />
                  <ReadOnlyField label="Tóm tắt" value={selected.summaryVi} />
                </div>

                <div className="rounded-lg border border-[#E4EAF2] p-3.5 bg-[#F8FAFC] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D5CE5]">
                    <Globe className="w-3.5 h-3.5" />
                    PHIÊN BẢN TIẾNG ANH
                  </div>
                  <ReadOnlyField label="Tiêu đề (Tiếng Anh)" value={selected.titleEn} />
                  <ReadOnlyField label="Địa điểm (Tiếng Anh)" value={selected.locationEn} />
                  <ReadOnlyField label="Mức lương (Tiếng Anh)" value={selected.salaryDisplayEn} />
                  <ReadOnlyField label="Tóm tắt (Tiếng Anh)" value={selected.summaryEn} />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-lg bg-white border border-[#E4EAF2] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={currentRole.readOnly}
                  checked={!!legalReviewed[selected.publicationId]}
                  onChange={(e) =>
                    setLegalReviewed((prev) => ({
                      ...prev,
                      [selected.publicationId]: e.target.checked,
                    }))
                  }
                  className="rounded border-[#CBD5E1] text-[#1D5CE5]"
                />
                <span className="text-xs text-[#334155]">
                  <strong>Xác nhận rà soát Pháp chế:</strong> Nội dung không vi phạm quy định
                  quảng cáo lao động và không lộ thông tin bảo mật khách hàng.
                </span>
              </label>

              {currentRole.readOnly ? (
                <LockedButton
                  label="Thao tác đăng tin bị khóa"
                  reason="Tài khoản hiện tại chỉ có quyền xem."
                />
              ) : !canPublishRole ? (
                <LockedButton
                  label="Gửi duyệt / Đăng tin lên Website"
                  reason="Vai trò hiện tại không có quyền đăng tin. Cần Bộ phận truyền thông hoặc Trưởng dự án thực hiện."
                />
              ) : selected.publicationStatus === 'PUBLISHED' ? (
                <Callout tone="success" title="Tin đang hiển thị trên Website">
                  Ứng viên có thể xem trực tiếp trên trang tuyển dụng mà không cần đăng nhập. Khi đơn
                  tuyển tạm dừng hoặc đóng, hệ thống sẽ tự động gỡ tin.
                </Callout>
              ) : (
                <Button
                  variant="primary"
                  className="w-full"
                  icon={isAct12 ? <CheckCircle2 className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                  onClick={handlePublish}
                >
                  {isAct12
                    ? 'Phê duyệt & Đăng tin công khai'
                    : 'Gửi Trưởng dự án phê duyệt'}
                </Button>
              )}
            </CardBody>
          </Card>

          {/* Right 5-col: Stepper & Fallback Policy */}
          <Card className="lg:col-span-5 min-w-0">
            <CardHeader
              title="Tiến trình đăng tin"
              subtitle="Các bước kiểm duyệt trước khi hiển thị công khai"
            />
            <CardBody className="space-y-4">
              <VerticalStepper steps={stepperSteps} />

              <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                <ReadOnlyField label="Hạn hiển thị công khai" value={formatDateVn(selected.expiresAt)} mono />
                <ReadOnlyField
                  label="Đơn tuyển dụng gốc"
                  value={
                    linkedReq
                      ? `${linkedReq.title} (${REQ_STATUS_LABELS[linkedReq.status] ?? linkedReq.status})`
                      : selected.requisitionId
                  }
                />
              </div>

              <Callout tone="warning" title="Bảo vệ hiển thị khi có sự cố">
                <div className="flex items-start gap-1.5 text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Nếu việc cập nhật lên website gặp sự cố, bản tin hợp lệ trước đó vẫn được giữ
                    nguyên trên trang tuyển dụng và hệ thống sẽ ghi nhận để xử lý ngay.
                  </span>
                </div>
              </Callout>
            </CardBody>
          </Card>
        </div>
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default WebPublicationsPage;
