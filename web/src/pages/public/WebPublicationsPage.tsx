import React, { useState, useMemo } from 'react';
import {
  Globe,
  Send,
  CheckCircle2,
  ShieldAlert,
  ExternalLink,
  Plus,
  Ban,
  AlertOctagon,
  FileText,
  Scale,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
import type { WebContent } from '../../types/domain';
import {
  Card,
  CardHeader,
  CardBody,
  DataTable,
  L3StatusPill,
  StatusPill,
  UnderlineTabs,
  VerticalStepper,
  Callout,
  Button,
  LockedButton,
  Modal,
  TextInput,
  SelectInput,
  TextareaInput,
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
    webContents,
    publicationEvents,
    requisitions,
    jdVersions,
    hubs,
    manageWebPublication,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'drafts' | 'published' | 'static'>('drafts');
  const [selectedId, setSelectedId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Create Bilingual Job Draft Modal (ACT-09 / ACT-12)
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [draftJdId, setDraftJdId] = useState('');
  const [draftGroupId, setDraftGroupId] = useState('');
  const [draftSlug, setDraftSlug] = useState('');
  const [draftLocationVi, setDraftLocationVi] = useState('KCN VSIP Hải Phòng');
  const [draftLocationEn, setDraftLocationEn] = useState('VSIP Hai Phong IP');
  const [draftSummaryVi, setDraftSummaryVi] = useState(
    'Tuyển dụng công nhân vận hành dây chuyền điện tử, thu nhập ổn định, đóng BHXH đầy đủ.'
  );
  const [draftSummaryEn, setDraftSummaryEn] = useState(
    'Hiring electronics line operators with stable income and full social insurance.'
  );
  const [draftValidTo, setDraftValidTo] = useState('2027-09-30');

  // Create Static Bilingual Web Content Modal (draft_id = NULL)
  const [staticModalOpen, setStaticModalOpen] = useState(false);
  const [staticGroupId, setStaticGroupId] = useState('CG-ABOUT-NEVANTA');
  const [staticLocale, setStaticLocale] = useState<'vi' | 'en'>('vi');
  const [staticTitle, setStaticTitle] = useState('Về NEVANTA — Tuyển dụng & Đồng hành Tại chỗ');
  const [staticBody, setStaticBody] = useState(
    'NEVANTA cung cấp giải pháp tuyển dụng và quản trị nhân sự tại nhà máy minh bạch, bảo mật theo chuẩn I18.'
  );

  // Revoke reason
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('Cập nhật lại chỉ tiêu tuyển dụng theo yêu cầu khách hàng.');

  const confirmedJds = useMemo(
    () => jdVersions.filter((j) => j.lifecycleStatus === 'CONFIRMED'),
    [jdVersions]
  );

  const effectiveDraftJdId = draftJdId || confirmedJds[0]?.jdVersionId || '';
  const selectedJdForDraft = confirmedJds.find((j) => j.jdVersionId === effectiveDraftJdId);

  const filtered = useMemo(() => {
    if (activeTab === 'drafts') {
      return webPublications.filter((p) =>
        ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISH_FAILED'].includes(p.publicationStatus)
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

  const selectedEvents = useMemo(
    () =>
      selected
        ? publicationEvents.filter((ev) => ev.publicationId === selected.publicationId)
        : [],
    [publicationEvents, selected]
  );

  const canDraftOrSubmit = currentRole.roleId === 'ACT-09' || currentRole.roleId === 'ACT-12';
  const canLegalApprove = currentRole.roleId === 'ACT-11' || currentRole.roleId === 'ACT-12';
  const isAct12 = currentRole.roleId === 'ACT-12';
  const canRevoke = ['ACT-09', 'ACT-12', 'ACT-01', 'ACT-03'].includes(currentRole.roleId);
  const canSimulateFail = ['ACT-09', 'ACT-12', 'ACT-14'].includes(currentRole.roleId);
  const canStaticContent = ['ACT-09', 'ACT-11', 'ACT-12'].includes(currentRole.roleId);

  const runPubAction = async (
    action: 'SUBMIT_REVIEW' | 'LEGAL_APPROVE' | 'PUBLISH' | 'REVOKE' | 'SIMULATE_FAIL',
    payload: Record<string, unknown> = {}
  ) => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await manageWebPublication(selected.publicationId, action, payload);
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && action === 'REVOKE') setRevokeOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJdForDraft) {
      setToast({ ok: false, text: 'Cần ít nhất 1 phiên bản JD đã CONFIRMED để tạo tin tuyển dụng.' });
      return;
    }
    const req = requisitions.find((r) => r.requisitionId === selectedJdForDraft.requisitionId);
    const hub = hubs.find((h) => h.hubId === req?.hubId);
    setBusy(true);
    try {
      const res = await manageWebPublication('', 'CREATE_DRAFT', {
        jd_version_id: selectedJdForDraft.jdVersionId,
        requisition_id: selectedJdForDraft.requisitionId,
        hub_id: req?.hubId ?? 'HUB-DHP',
        content_group_id: draftGroupId.trim() || `CG-${selectedJdForDraft.requisitionId}`,
        slug: draftSlug.trim() || `${selectedJdForDraft.requisitionId.toLowerCase()}-v${selectedJdForDraft.versionNumber}`,
        locale: 'vi',
        hub_name: hub?.name ?? 'Hub Hải Phòng',
        location_vi: draftLocationVi.trim(),
        location_en: draftLocationEn.trim(),
        title_vi: selectedJdForDraft.titleVi,
        title_en: selectedJdForDraft.titleEn,
        summary_vi: draftSummaryVi.trim(),
        summary_en: draftSummaryEn.trim(),
        requirements_vi: selectedJdForDraft.requirements,
        requirements_en: selectedJdForDraft.requirements,
        benefits_vi: selectedJdForDraft.benefits,
        benefits_en: selectedJdForDraft.benefits,
        salary_display_vi: selectedJdForDraft.salaryRange,
        salary_display_en: selectedJdForDraft.salaryRange,
        shift_vi: selectedJdForDraft.shiftPattern,
        shift_en: selectedJdForDraft.shiftPattern,
        valid_to: draftValidTo,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data?.publicationId) {
        setSelectedId(res.data.publicationId);
        setActiveTab('drafts');
        setDraftModalOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateStaticContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staticTitle.trim()) return;
    setBusy(true);
    try {
      const res = await manageWebPublication('', 'CREATE_STATIC_CONTENT', {
        content_group_id: staticGroupId.trim() || 'CG-STATIC',
        locale: staticLocale,
        title: staticTitle.trim(),
        body: staticBody.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setStaticModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handlePublishStaticContent = async (content: WebContent) => {
    setBusy(true);
    try {
      const res = await manageWebPublication('', 'CREATE_STATIC_CONTENT', {
        content_group_id: content.contentGroupId,
        locale: content.locale,
        title: content.title,
        body: content.body,
      });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const stepperSteps: StepItem[] = useMemo(() => {
    if (!selected) return [];
    const st = selected.publicationStatus;
    return [
      {
        id: 'draft',
        title: '1. Soạn thảo tin song ngữ (ACT-09)',
        subtitle: linkedJd
          ? `Nguồn: ${linkedJd.titleVi} · Nhóm song ngữ ${selected.contentGroupId ?? '—'}`
          : `Nhóm song ngữ: ${selected.contentGroupId ?? '—'}`,
        state: st === 'DRAFT' ? 'current' : 'done',
      },
      {
        id: 'review',
        title: '2. Trình rà soát & Pháp chế duyệt (ACT-11)',
        subtitle:
          st === 'IN_REVIEW'
            ? 'Đang chờ Pháp chế (ACT-11) xác nhận nội dung công khai'
            : ['APPROVED', 'PUBLISHED', 'REVOKED', 'EXPIRED'].includes(st)
            ? 'Pháp chế đã rà soát hợp lệ'
            : 'Chờ ACT-09 trình rà soát (SUBMIT_REVIEW)',
        state:
          st === 'IN_REVIEW'
            ? 'current'
            : ['APPROVED', 'PUBLISHED', 'REVOKED', 'EXPIRED'].includes(st)
            ? 'done'
            : 'pending',
      },
      {
        id: 'approved',
        title: '3. Phê duyệt xuất bản (ACT-12)',
        subtitle: selected.approvedBy
          ? `Đã duyệt bởi ${resolveUserName(selected.approvedBy)}`
          : 'Chờ Trưởng dự án phê duyệt xuất bản',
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
            ? 'Đã thu hồi khỏi trang tuyển dụng'
            : 'Chưa đăng lên trang tuyển dụng công khai',
        timestamp: selected.publishedAt ? formatDateVn(selected.publishedAt) : undefined,
        state: st === 'PUBLISHED' ? 'done' : st === 'REVOKED' ? 'locked' : 'pending',
      },
    ];
  }, [selected, linkedJd]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đăng tin tuyển dụng (UC-04)"
        subtitle="Biên tập song ngữ VI–EN (content_group_id), trình Pháp chế duyệt (ACT-11) và xuất bản công khai (ACT-12)."
        badge={{ label: 'Song ngữ VI–EN · Tách biệt nội bộ', tone: 'info' }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!currentRole.readOnly && canStaticContent && (
              <Button
                variant="secondary"
                disabled={busy}
                icon={<FileText className="w-3.5 h-3.5" />}
                onClick={() => setStaticModalOpen(true)}
              >
                Tạo trang tĩnh VI/EN
              </Button>
            )}
            {!currentRole.readOnly && canDraftOrSubmit && (
              <Button
                variant="primary"
                disabled={busy}
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setDraftModalOpen(true)}
              >
                Soạn tin tuyển mới
              </Button>
            )}
            <Link to="/careers">
              <Button variant="secondary" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                Xem trang /careers
              </Button>
            </Link>
          </div>
        }
      />

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'drafts' | 'published' | 'static')}
            tabs={[
              {
                id: 'drafts',
                label: 'Nháp & Chờ duyệt',
                count: webPublications.filter((p) =>
                  ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISH_FAILED'].includes(
                    p.publicationStatus
                  )
                ).length,
              },
              {
                id: 'published',
                label: 'Đang đăng & Đã gỡ',
                count: webPublications.filter((p) =>
                  ['PUBLISHED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'].includes(p.publicationStatus)
                ).length,
              },
              {
                id: 'static',
                label: 'Trang nội dung tĩnh (draft_id = NULL)',
                count: webContents.length,
              },
            ]}
          />
        </div>
        <CardBody className="p-0">
          {activeTab === 'static' ? (
            <DataTable
              data={webContents}
              rowKey={(c) => c.contentId}
              sourceFooter="Danh sách nội dung tĩnh song ngữ VI–EN (web_contents)"
              columns={[
                {
                  key: 'group',
                  header: 'Nhóm nội dung & Ngôn ngữ',
                  render: (c) => (
                    <div>
                      <p className="font-mono font-semibold text-[#1D5CE5]">{c.contentGroupId}</p>
                      <p className="text-xs text-[#64748B]">
                        {c.contentId} · {c.locale.toUpperCase()} · v{c.contentVersion}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'title',
                  header: 'Tiêu đề & Nội dung',
                  render: (c) => (
                    <div>
                      <p className="font-semibold text-[#0F172A]">{c.title}</p>
                      <p className="text-xs text-[#64748B] line-clamp-2">{c.body}</p>
                    </div>
                  ),
                },
                {
                  key: 'draft',
                  header: 'Nguồn tách',
                  render: (c) => (
                    <StatusPill
                      label={c.draftId ? `Từ nháp ${c.draftId}` : 'Nội dung tĩnh (draft_id = NULL)'}
                      tone="neutral"
                    />
                  ),
                },
                {
                  key: 'status',
                  header: 'Trạng thái',
                  render: (c) => <L3StatusPill status={c.status} />,
                },
                {
                  key: 'actions',
                  header: 'Hành động',
                  render: (c) => {
                    if (c.draftId || c.status !== 'DRAFT') {
                      return (
                        <span className="text-xs text-[#64748B]">
                          {c.status === 'PUBLISHED' ? 'Đang hiển thị' : '—'}
                        </span>
                      );
                    }
                    const alreadyPublished = webContents.some(
                      (item) =>
                        item.contentGroupId === c.contentGroupId &&
                        item.locale === c.locale &&
                        item.status === 'PUBLISHED'
                    );
                    if (alreadyPublished) {
                      return <StatusPill label="Đã có bản PUBLISHED" tone="success" />;
                    }
                    if (!currentRole.readOnly && isAct12) {
                      return (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => void handlePublishStaticContent(c)}
                        >
                          Xuất bản (ACT-12)
                        </Button>
                      );
                    }
                    return (
                      <span className="text-xs text-[#A16207]">Chờ ACT-12 xuất bản</span>
                    );
                  },
                },
              ]}
            />
          ) : (
            <DataTable
              data={filtered}
              rowKey={(r) => r.publicationId}
              selectedKey={selected?.publicationId}
              onSelectRow={(r) => setSelectedId(r.publicationId)}
              sourceFooter="Danh sách tin tuyển dụng công khai trên website"
              columns={[
                {
                  key: 'title',
                  header: 'Vị trí tuyển dụng (VI / EN)',
                  render: (r) => (
                    <div>
                      <p className="font-semibold text-[#0F172A]">{r.titleVi}</p>
                      <p className="text-xs text-[#64748B]">
                        {r.titleEn} · Nhóm: {r.contentGroupId ?? r.publicationId}
                      </p>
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
                  render: (r) => (
                    <span className="tabular-nums text-[#475569]">{formatDateVn(r.expiresAt)}</span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Trạng thái',
                  render: (r) => <L3StatusPill status={r.publicationStatus} />,
                },
              ]}
            />
          )}
        </CardBody>
      </Card>

      {selected && activeTab !== 'static' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7-col: Bilingual Preview & Workflow Controls */}
          <Card className="lg:col-span-7 min-w-0">
            <CardHeader
              title={`Nội dung song ngữ — ${selected.titleVi}`}
              subtitle={`Khu vực: ${selected.hubName} · /careers/${selected.slug} · Group: ${selected.contentGroupId ?? '—'}`}
              right={<L3StatusPill status={selected.publicationStatus} />}
            />
            <CardBody className="space-y-4">
              <Callout tone="info" title="Thông tin hiển thị công khai">
                Chỉ các mục cho phép (
                {selected.allowedFields.length > 0
                  ? selected.allowedFields.map(formatAllowedField).join(', ')
                  : 'Tiêu đề, Địa điểm, Lương, Ca làm việc, Yêu cầu, Quyền lợi'}
                ) được hiển thị trên website. Ghi chú nội bộ (
                {linkedJd?.internalNotes ? 'đang ẩn' : 'không có'}) tuyệt đối không hiển thị công
                khai.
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
                  <ReadOnlyField label="Tiêu đề (EN)" value={selected.titleEn} />
                  <ReadOnlyField label="Địa điểm (EN)" value={selected.locationEn} />
                  <ReadOnlyField label="Mức lương (EN)" value={selected.salaryDisplayEn} />
                  <ReadOnlyField label="Tóm tắt (EN)" value={selected.summaryEn} />
                </div>
              </div>

              {/* Workflow Action Matrix */}
              {currentRole.readOnly ? (
                <LockedButton
                  label="Thao tác đăng tin bị khóa"
                  reason="Tài khoản hiện tại chỉ có quyền xem."
                />
              ) : (
                <div className="space-y-3 pt-2 border-t border-[#E4EAF2]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    Chuỗi phê duyệt xuất bản (ACT-09 → ACT-11 → ACT-12)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selected.publicationStatus === 'DRAFT' && (
                      <Button
                        variant="primary"
                        disabled={busy || !canDraftOrSubmit}
                        icon={<Send className="w-4 h-4" />}
                        onClick={() => void runPubAction('SUBMIT_REVIEW')}
                      >
                        Trình rà soát (ACT-09)
                      </Button>
                    )}

                    {selected.publicationStatus === 'IN_REVIEW' && (
                      <Button
                        variant="primary"
                        disabled={busy || !canLegalApprove}
                        icon={<Scale className="w-4 h-4" />}
                        onClick={() => void runPubAction('LEGAL_APPROVE')}
                      >
                        Pháp chế duyệt nội dung (ACT-11)
                      </Button>
                    )}

                    {selected.publicationStatus === 'APPROVED' && (
                      <Button
                        variant="primary"
                        disabled={busy || !isAct12}
                        icon={<CheckCircle2 className="w-4 h-4" />}
                        onClick={() => void runPubAction('PUBLISH')}
                      >
                        Xuất bản công khai (ACT-12)
                      </Button>
                    )}

                    {selected.publicationStatus === 'PUBLISHED' && (
                      <>
                        <Button
                          variant="danger"
                          disabled={busy || !canRevoke}
                          icon={<Ban className="w-4 h-4" />}
                          onClick={() => setRevokeOpen(true)}
                        >
                          Thu hồi tin (REVOKE)
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={busy || !canSimulateFail}
                          icon={<AlertOctagon className="w-4 h-4" />}
                          onClick={() =>
                            void runPubAction('SIMULATE_FAIL', {
                              reason:
                                'Giả lập lỗi PUBLISH_FAILED — giữ nguyên bản đang PUBLISHED',
                            })
                          }
                        >
                          Giả lập lỗi phát hành (SIMULATE_FAIL)
                        </Button>
                      </>
                    )}

                    {selected.publicationStatus === 'REVOKED' && isAct12 && (
                      <Button
                        variant="primary"
                        disabled={busy}
                        icon={<CheckCircle2 className="w-4 h-4" />}
                        onClick={() => void runPubAction('PUBLISH')}
                      >
                        Xuất bản lại (ACT-12)
                      </Button>
                    )}
                  </div>

                  {!canLegalApprove && selected.publicationStatus === 'IN_REVIEW' && (
                    <p className="text-xs text-[#A16207]">
                      Đang chờ Pháp chế (ACT-11) hoặc Trưởng dự án (ACT-12) bấm rà soát pháp lý.
                    </p>
                  )}
                  {!isAct12 && selected.publicationStatus === 'APPROVED' && (
                    <p className="text-xs text-[#A16207]">
                      Đã được Pháp chế duyệt. Chỉ Trưởng dự án (ACT-12) được bấm xuất bản công khai.
                    </p>
                  )}
                </div>
              )}
            </CardBody>
          </Card>

          {/* Right 5-col: Stepper, Events & Fallback Policy */}
          <Card className="lg:col-span-5 min-w-0">
            <CardHeader
              title="Tiến trình đăng tin & Sự kiện"
              subtitle="Các bước kiểm duyệt và lịch sử xuất bản"
            />
            <CardBody className="space-y-4">
              <VerticalStepper steps={stepperSteps} />

              <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                <ReadOnlyField
                  label="Hạn hiển thị công khai"
                  value={formatDateVn(selected.expiresAt)}
                  mono
                />
                <ReadOnlyField
                  label="Đơn tuyển dụng gốc"
                  value={
                    linkedReq
                      ? `${linkedReq.title} (${REQ_STATUS_LABELS[linkedReq.status] ?? linkedReq.status})`
                      : selected.requisitionId
                  }
                />
              </div>

              {selectedEvents.length > 0 && (
                <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    Nhật ký sự kiện xuất bản ({selectedEvents.length})
                  </p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {selectedEvents.map((ev) => (
                      <div
                        key={ev.publicationEventId}
                        className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#1D5CE5]">
                            {ev.eventType}
                          </span>
                          <span className="text-[#64748B] tabular-nums">
                            {formatDateVn(ev.occurredAt)}
                          </span>
                        </div>
                        <p className="text-[#334155] mt-0.5">{ev.reason}</p>
                        <p className="text-[11px] text-[#64748B]">
                          Thực hiện: {resolveUserName(ev.actorId)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Callout tone="warning" title="Bảo vệ hiển thị khi có sự cố">
                <div className="flex items-start gap-1.5 text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Nếu việc cập nhật lên website gặp sự cố (<code>SIMULATE_FAIL</code>), bản tin
                    <code>PUBLISHED</code> hợp lệ trước đó vẫn được giữ nguyên trên trang tuyển
                    dụng.
                  </span>
                </div>
              </Callout>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Modal: Create Bilingual Web Publication Draft */}
      <Modal
        open={draftModalOpen}
        onClose={() => setDraftModalOpen(false)}
        title="Soạn bản tin tuyển dụng song ngữ (ACT-09)"
        subtitle="Khởi tạo tin tuyển dụng ở trạng thái DRAFT liên kết với JD đã CONFIRMED."
        size="lg"
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setDraftModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleCreateDraft(e)}>
              {busy ? 'Đang tạo...' : 'Tạo bản nháp tin tuyển'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreateDraft(e)} className="space-y-3">
          <SelectInput
            label="Phiên bản JD đã xác nhận (CONFIRMED)"
            required
            value={effectiveDraftJdId}
            onChange={(e) => setDraftJdId(e.target.value)}
            options={
              confirmedJds.length > 0
                ? confirmedJds.map((j) => ({
                    value: j.jdVersionId,
                    label: `${j.jdVersionId} — ${j.titleVi}`,
                  }))
                : [{ value: '', label: 'Chưa có JD CONFIRMED' }]
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <TextInput
              label="Nhóm song ngữ (content_group_id)"
              value={draftGroupId}
              onChange={(e) => setDraftGroupId(e.target.value)}
              placeholder="CG-REQ-01 (tự sinh nếu trống)"
            />
            <TextInput
              label="Slug đường dẫn"
              value={draftSlug}
              onChange={(e) => setDraftSlug(e.target.value)}
              placeholder="smt-operator-hp"
            />
            <TextInput
              label="Hạn hiển thị"
              type="date"
              required
              value={draftValidTo}
              onChange={(e) => setDraftValidTo(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Địa điểm (Tiếng Việt)"
              value={draftLocationVi}
              onChange={(e) => setDraftLocationVi(e.target.value)}
            />
            <TextInput
              label="Địa điểm (Tiếng Anh)"
              value={draftLocationEn}
              onChange={(e) => setDraftLocationEn(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextareaInput
              label="Tóm tắt (Tiếng Việt)"
              value={draftSummaryVi}
              onChange={(e) => setDraftSummaryVi(e.target.value)}
            />
            <TextareaInput
              label="Tóm tắt (Tiếng Anh)"
              value={draftSummaryEn}
              onChange={(e) => setDraftSummaryEn(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Create Static Bilingual Web Content (draft_id = NULL) */}
      <Modal
        open={staticModalOpen}
        onClose={() => setStaticModalOpen(false)}
        title="Tạo nội dung tĩnh song ngữ (draft_id = NULL)"
        subtitle="Trang thông tin chung trên Website tuyển dụng, liên kết qua content_group_id."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setStaticModalOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={(e) => void handleCreateStaticContent(e)}
            >
              {busy ? 'Đang lưu...' : 'Lưu nội dung tĩnh'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreateStaticContent(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Nhóm song ngữ (content_group_id)"
              required
              value={staticGroupId}
              onChange={(e) => setStaticGroupId(e.target.value)}
            />
            <SelectInput
              label="Ngôn ngữ"
              value={staticLocale}
              onChange={(e) => setStaticLocale(e.target.value as 'vi' | 'en')}
              options={[
                { value: 'vi', label: 'Tiếng Việt (VI)' },
                { value: 'en', label: 'Tiếng Anh (EN)' },
              ]}
            />
          </div>
          <TextInput
            label="Tiêu đề trang"
            required
            value={staticTitle}
            onChange={(e) => setStaticTitle(e.target.value)}
          />
          <TextareaInput
            label="Nội dung chi tiết"
            required
            value={staticBody}
            onChange={(e) => setStaticBody(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal: Revoke */}
      <Modal
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        title={`Thu hồi tin tuyển — ${selected?.publicationId ?? ''}`}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setRevokeOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void runPubAction('REVOKE', { reason: revokeReason })}
            >
              {busy ? 'Đang thu hồi...' : 'Xác nhận thu hồi'}
            </Button>
          </>
        }
      >
        <TextareaInput
          label="Lý do thu hồi tin đăng"
          required
          value={revokeReason}
          onChange={(e) => setRevokeReason(e.target.value)}
        />
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default WebPublicationsPage;
