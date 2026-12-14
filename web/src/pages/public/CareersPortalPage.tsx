import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  MapPin,
  Briefcase,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Copy,
  RefreshCw,
  Upload,
  AlertTriangle,
  Globe,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import {
  Card,
  CardHeader,
  CardBody,
  StatusPill,
  Button,
  TextInput,
  SelectInput,
  Callout,
  HighlightMetricBar,
  ToastBanner,
  type ToastMessage,
} from '../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const ALLOWED_CV_EXTS = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'];
const MAX_CV_BYTES = 5 * 1024 * 1024;
const EICAR_SIG = 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE';

export const CareersPortalPage: React.FC = () => {
  const { locale, setLocale, webPublications, webContents, hubs, submitPublicApplication } =
    useNevantaStore();
  const isVi = locale === 'vi';

  const todayStr = new Date().toISOString().slice(0, 10);
  const publishedJobs = useMemo(
    () =>
      webPublications.filter(
        (p) =>
          p.publicationStatus === 'PUBLISHED' && (!p.expiresAt || p.expiresAt >= todayStr)
      ),
    [webPublications, todayStr]
  );

  const publishedStaticContents = useMemo(
    () => webContents.filter((c) => c.status === 'PUBLISHED' && c.locale === locale),
    [webContents, locale]
  );

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Application form state (UC-05)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [cccdLast4, setCccdLast4] = useState('');
  const [area, setArea] = useState('Hải Phòng');
  const [fileMeta, setFileMeta] = useState<{
    fileName?: string;
    sizeBytes?: number;
    sampleText?: string;
  }>({});
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [consentGranted, setConsentGranted] = useState(false);
  const [customIdemKey, setCustomIdemKey] = useState('');
  const [receipt, setReceipt] = useState<{
    receiptId: string;
    submissionId: string;
    correlationId: string;
    duplicate: boolean;
    jobTitle: string;
    submittedAt: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const filteredJobs = useMemo(() => {
    return publishedJobs.filter((job) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        job.titleVi.toLowerCase().includes(q) ||
        job.titleEn.toLowerCase().includes(q) ||
        job.locationVi.toLowerCase().includes(q) ||
        job.hubName.toLowerCase().includes(q);
      const matchHub = hubFilter === 'ALL' || job.hubName.includes(hubFilter);
      return matchSearch && matchHub;
    });
  }, [publishedJobs, search, hubFilter]);

  const selectedJob =
    filteredJobs.find((j) => j.publicationId === selectedId) ?? filteredJobs[0] ?? null;

  const computedIdemKey = useMemo(() => {
    if (customIdemKey.trim()) return customIdemKey.trim();
    const digits = phone.replace(/\D/g, '').slice(-6);
    if (!selectedJob || !digits) return `idem-${selectedJob?.publicationId ?? 'PUB'}-xxxxxx`;
    return `idem-${selectedJob.publicationId}-${digits}`;
  }, [customIdemKey, phone, selectedJob]);

  const validateFileClient = (meta: {
    fileName?: string;
    sizeBytes?: number;
    sampleText?: string;
  }): string | null => {
    if (!meta.fileName) return null;
    const ext = meta.fileName.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_CV_EXTS.includes(ext)) {
      return isVi
        ? `Định dạng .${ext || '?'} không được hỗ trợ (chỉ nhận PDF, DOC, DOCX, JPG, PNG).`
        : `File extension .${ext || '?'} is not supported (PDF, DOC, DOCX, JPG, PNG only).`;
    }
    if ((meta.sizeBytes ?? 0) > MAX_CV_BYTES) {
      return isVi
        ? 'Dung lượng tệp vượt quá giới hạn tối đa 5MB.'
        : 'File size exceeds the 5MB limit.';
    }
    if (
      (meta.sampleText ?? '').toUpperCase().includes(EICAR_SIG) ||
      meta.fileName.toLowerCase().includes('eicar')
    ) {
      return isVi
        ? 'Phát hiện chữ ký mã độc thử nghiệm (EICAR) — từ chối tiếp nhận tệp.'
        : 'EICAR test malware signature detected — file rejected.';
    }
    return null;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let sampleText = '';
    try {
      const slice = file.slice(0, 4096);
      sampleText = await slice.text();
    } catch {
      sampleText = '';
    }
    const nextMeta = {
      fileName: file.name,
      sizeBytes: file.size,
      sampleText,
    };
    const err = validateFileClient(nextMeta);
    setFileMeta(nextMeta);
    setFileError(err);
    if (err) {
      setToast({ ok: false, text: err });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    if (!fullName.trim() || !phone.trim()) {
      setToast({
        ok: false,
        text: isVi
          ? 'Vui lòng nhập đầy đủ Họ tên và Số điện thoại liên hệ.'
          : 'Please enter both Full Name and Phone Number.',
      });
      return;
    }

    const err = validateFileClient(fileMeta);
    if (err) {
      setFileError(err);
      setToast({ ok: false, text: err });
      return;
    }

    setBusy(true);
    try {
      const res = await submitPublicApplication({
        publicationId: selectedJob.publicationId,
        fullName: fullName.trim(),
        phone: phone.trim(),
        consentGranted,
        idempotencyKey: customIdemKey.trim() || undefined,
        locale,
        noticeVersion: 'I18-v1.0',
        fileMeta: fileMeta.fileName ? fileMeta : undefined,
      });

      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setReceipt({
          receiptId: res.data.receiptId,
          submissionId: res.data.submissionId,
          correlationId: res.data.correlationId || res.data.receiptId,
          duplicate: res.data.duplicate,
          jobTitle: isVi ? selectedJob.titleVi : selectedJob.titleEn,
          submittedAt: new Date().toLocaleString(isVi ? 'vi-VN' : 'en-US'),
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const resetForm = () => {
    setFullName('');
    setPhone('');
    setCccdLast4('');
    setFileMeta({});
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setConsentGranted(false);
    setCustomIdemKey('');
    setReceipt(null);
  };

  return (
    <div className="space-y-5">
      {/* Compact Hero Search Strip */}
      <div className="rounded-xl bg-[#EEF4FF] border border-[#D6E4FF] p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <StatusPill
                label={
                  isVi
                    ? 'Không yêu cầu đăng nhập (A07-2)'
                    : 'No Candidate Login Required (A07-2)'
                }
                tone="info"
              />
              <StatusPill
                label={isVi ? 'Chuẩn bảo vệ dữ liệu I18' : 'I18 Data Protection'}
                tone="success"
              />
              <button
                type="button"
                onClick={() => setLocale(isVi ? 'en' : 'vi')}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white border border-[#CBD5E1] text-[#1D5CE5] hover:bg-[#F8FAFC] cursor-pointer"
              >
                <Globe className="w-3 h-3" />
                {isVi ? 'Switch to English' : 'Chuyển Tiếng Việt'}
              </button>
            </div>
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A]">
              {isVi ? 'Cơ hội việc làm tại NEVANTA' : 'Career Opportunities at NEVANTA'}
            </h1>
            <p className="text-[13px] text-[#475569] mt-1">
              {isVi
                ? 'Chỉ hiển thị các tin tuyển dụng đã phê duyệt xuất bản (PUBLISHED) và còn hiệu lực.'
                : 'Displaying only approved, currently valid PUBLISHED job listings.'}
            </p>
          </div>
          <div className="text-right hidden md:block">
            <p className="text-xs font-semibold text-[#1646B8]">
              {isVi ? 'Vị trí đang mở' : 'Open Positions'}
            </p>
            <p className="text-2xl font-bold text-[#1D5CE5] tabular-nums">
              {publishedJobs.length}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isVi
                  ? 'Tìm theo chức danh, nhà máy, khu công nghiệp...'
                  : 'Search by job title, factory, industrial park...'
              }
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-[#CBD5E1] text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]/20 focus:border-[#1D5CE5]"
            />
          </div>
          <SelectInput
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            options={[
              { value: 'ALL', label: isVi ? 'Tất cả khu vực / Hub' : 'All Regions / Hubs' },
              ...hubs.map((h) => ({ value: h.name.replace('Hub ', ''), label: h.name })),
            ]}
            className="h-10"
          />
        </div>
      </div>

      {/* Published Static Bilingual Web Contents */}
      {publishedStaticContents.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {publishedStaticContents.slice(0, 2).map((wc) => (
            <Card key={wc.contentId}>
              <CardBody className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1D5CE5]">{wc.title}</span>
                  <StatusPill label={wc.locale.toUpperCase()} tone="neutral" />
                </div>
                <p className="text-xs text-[#475569]">{wc.body}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* 7:5 Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7-col: Published Jobs List */}
        <div className="lg:col-span-7 min-w-0 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              {isVi ? 'Tin tuyển dụng đang công khai' : 'Published Job Openings'} (
              <span className="tabular-nums">{filteredJobs.length}</span>)
            </h2>
            <span className="text-xs text-[#64748B]">
              {isVi ? 'Chọn tin để xem chi tiết & ứng tuyển' : 'Select a listing to view & apply'}
            </span>
          </div>

          {filteredJobs.length === 0 ? (
            <Card>
              <CardBody className="text-center py-10 text-[13px] text-[#64748B]">
                {isVi
                  ? 'Không tìm thấy tin tuyển dụng đang công khai phù hợp bộ lọc.'
                  : 'No published jobs match your current filters.'}
              </CardBody>
            </Card>
          ) : (
            filteredJobs.map((job) => {
              const isSelected = selectedJob?.publicationId === job.publicationId;
              return (
                <button
                  key={job.publicationId}
                  type="button"
                  onClick={() => {
                    setSelectedId(job.publicationId);
                    setReceipt(null);
                  }}
                  className={`w-full text-left rounded-xl border p-4 transition-all duration-200 cursor-pointer shadow-card ${
                    isSelected
                      ? 'bg-[#EEF4FF] border-[#1D5CE5] border-l-[3px]'
                      : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-semibold text-[#1D5CE5]">
                          {job.publicationId}
                        </span>
                        <StatusPill label={isVi ? 'Đang tuyển' : 'Published'} tone="info" />
                      </div>
                      <h3 className="text-[15px] font-semibold text-[#0F172A] mt-1.5">
                        {isVi ? job.titleVi : job.titleEn}
                      </h3>
                      <p className="text-xs text-[#475569] mt-1 line-clamp-2">
                        {isVi ? job.summaryVi : job.summaryEn}
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="text-sm font-bold text-[#1D5CE5] tabular-nums">
                        {isVi ? job.salaryDisplayVi : job.salaryDisplayEn}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                        {isVi ? 'Hạn nộp:' : 'Valid until:'}{' '}
                        {isVi ? formatDateVn(job.expiresAt) : job.expiresAt}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#E4EAF2]/80 flex flex-wrap items-center gap-4 text-xs text-[#475569]">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#64748B]" />
                      {job.hubName}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
                      {isVi ? job.locationVi : job.locationEn}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                      {isVi ? job.shiftVi : job.shiftEn}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right 5-col: Sanitized Public JD Detail + Online Application Form (UC-05) */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          {selectedJob ? (
            <>
              <Card>
                <CardHeader
                  title={isVi ? selectedJob.titleVi : selectedJob.titleEn}
                  subtitle={`${selectedJob.hubName} · ${isVi ? selectedJob.locationVi : selectedJob.locationEn}`}
                  right={<StatusPill label="PUBLISHED" tone="info" />}
                />
                <CardBody className="space-y-4">
                  <HighlightMetricBar
                    label={isVi ? 'Mức thu nhập dự kiến' : 'Expected Compensation'}
                    value={isVi ? selectedJob.salaryDisplayVi : selectedJob.salaryDisplayEn}
                    sublabel={`${isVi ? 'Ca làm việc' : 'Shift'}: ${isVi ? selectedJob.shiftVi : selectedJob.shiftEn}`}
                  />

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      {isVi ? 'Yêu cầu công việc' : 'Requirements'}
                    </h4>
                    <ul className="space-y-1.5 text-[13px] text-[#0F172A]">
                      {(isVi ? selectedJob.requirementsVi : selectedJob.requirementsEn).map(
                        (r, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                            <span>{r}</span>
                          </li>
                        )
                      )}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      {isVi ? 'Quyền lợi' : 'Benefits'}
                    </h4>
                    <ul className="space-y-1.5 text-[13px] text-[#0F172A]">
                      {(isVi ? selectedJob.benefitsVi : selectedJob.benefitsEn).map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Briefcase className="w-4 h-4 text-[#1D5CE5] shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <p className="text-[11px] text-[#64748B] pt-2 border-t border-[#E4EAF2]">
                    {isVi
                      ? `Chỉ hiển thị trường công khai hợp lệ (${selectedJob.allowedFields.join(', ') || 'title, salary, location, requirements, benefits'}). Ghi chú nội bộ JD đã được cô lập.`
                      : `Sanitized public fields (${selectedJob.allowedFields.join(', ') || 'title, salary, location, requirements, benefits'}). Internal JD notes are isolated.`}
                  </p>
                </CardBody>
              </Card>

              {/* Application Form or Receipt Card */}
              <Card>
                <CardHeader
                  title={isVi ? 'Nộp hồ sơ trực tuyến (UC-05)' : 'Online Application (UC-05)'}
                  subtitle={
                    isVi
                      ? 'Không cần tạo tài khoản · Cấp mã biên nhận tức thì'
                      : 'No account required · Instant receipt_id issued'
                  }
                />
                <CardBody>
                  {receipt ? (
                    <div className="space-y-4">
                      <Callout
                        tone={receipt.duplicate ? 'warning' : 'success'}
                        title={
                          receipt.duplicate
                            ? isVi
                              ? 'Yêu cầu trùng khóa Idempotency — Đã trả lại biên nhận cũ'
                              : 'Idempotent Duplicate Request — Original Receipt Returned'
                            : isVi
                            ? 'Tiếp nhận hồ sơ thành công!'
                            : 'Application Received Successfully!'
                        }
                      >
                        {isVi
                          ? 'Hồ sơ của bạn đã được chuyển vào Hàng chờ xác minh ATS kèm chứng nhận đồng ý dữ liệu cá nhân I18.'
                          : 'Your application has been routed to ATS Intake with I18 personal data consent recorded.'}
                      </Callout>

                      <div className="rounded-lg bg-[#F8FAFC] border border-[#E4EAF2] p-4 space-y-2.5 text-[13px]">
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Receipt ID:</span>
                          <span className="font-mono font-bold text-[#1D5CE5] tabular-nums">
                            {receipt.receiptId}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Submission ID:</span>
                          <span className="font-mono text-xs text-[#0F172A] tabular-nums">
                            {receipt.submissionId}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Correlation ID:</span>
                          <span className="font-mono text-xs text-[#0F172A] tabular-nums">
                            {receipt.correlationId}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">{isVi ? 'Vị trí:' : 'Position:'}</span>
                          <span className="font-medium text-[#0F172A] text-right">
                            {receipt.jobTitle}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">{isVi ? 'Thời điểm:' : 'Submitted:'}</span>
                          <span className="tabular-nums text-[#0F172A]">{receipt.submittedAt}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#64748B]">Consent I18:</span>
                          <StatusPill label="I18-v1.0 Granted" tone="success" />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <Button
                          variant="secondary"
                          className="flex-1"
                          icon={<Copy className="w-3.5 h-3.5" />}
                          onClick={() => {
                            void navigator.clipboard?.writeText(receipt.receiptId);
                            setToast({
                              ok: true,
                              text: isVi
                                ? `Đã sao chép mã biên nhận ${receipt.receiptId}`
                                : `Copied receipt ID ${receipt.receiptId}`,
                            });
                          }}
                        >
                          {isVi ? 'Sao chép Receipt ID' : 'Copy Receipt ID'}
                        </Button>
                        <Button
                          variant="primary"
                          className="flex-1"
                          icon={<RefreshCw className="w-3.5 h-3.5" />}
                          onClick={resetForm}
                        >
                          {isVi ? 'Nộp hồ sơ khác' : 'Submit Another'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <TextInput
                          label={isVi ? 'Họ và tên' : 'Full Name'}
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={isVi ? 'Nguyễn Văn A' : 'Nguyen Van A'}
                        />
                        <TextInput
                          label={isVi ? 'Số điện thoại' : 'Phone Number'}
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0912345678"
                        />
                        <TextInput
                          label={isVi ? '4 số cuối CCCD (tùy chọn)' : 'National ID last 4'}
                          value={cccdLast4}
                          onChange={(e) => setCccdLast4(e.target.value)}
                          placeholder="4821"
                        />
                        <SelectInput
                          label={isVi ? 'Khu vực mong muốn' : 'Preferred Area'}
                          value={area}
                          onChange={(e) => setArea(e.target.value)}
                          options={[
                            { value: 'Hải Phòng', label: 'Hải Phòng (VSIP / Đình Vũ)' },
                            { value: 'Quảng Yên', label: 'Quảng Yên (Sông Khoai)' },
                            { value: 'Tây Hải Phòng', label: 'Tây Hải Phòng (Tràng Duệ)' },
                          ]}
                        />
                      </div>

                      {/* Real File Upload + Safety Validation (<=5MB, ext, EICAR check) */}
                      <div className="space-y-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt"
                          onChange={(e) => void handleFileChange(e)}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className={`w-full rounded-lg border border-dashed px-4 py-3.5 text-center cursor-pointer transition-colors ${
                            fileError
                              ? 'border-[#C92A3E] bg-[#FEECEE]/60'
                              : 'border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EEF4FF]/60 hover:border-[#1D5CE5]'
                          }`}
                        >
                          <Upload className="w-5 h-5 mx-auto text-[#1D5CE5] mb-1" />
                          <p className="text-xs font-semibold text-[#0F172A]">
                            {fileMeta.fileName
                              ? `${isVi ? 'Đã chọn tệp:' : 'Selected:'} ${fileMeta.fileName} (${Math.max(1, Math.round((fileMeta.sizeBytes ?? 0) / 1024))} KB)`
                              : isVi
                              ? 'Tải lên CV / Chứng chỉ nghề (PDF, DOC, DOCX, JPG, PNG ≤ 5MB)'
                              : 'Upload CV / Skill Certificate (PDF, DOC, DOCX, JPG, PNG ≤ 5MB)'}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-1">
                            {isVi
                              ? 'Kiểm tra định dạng, dung lượng ≤ 5MB và quét chữ ký mã độc EICAR tự động.'
                              : 'Validates format, size ≤ 5MB and scans for EICAR malware signature.'}
                          </p>
                        </button>
                        {fileError && (
                          <div className="flex items-center gap-1.5 text-xs text-[#C92A3E] font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{fileError}</span>
                          </div>
                        )}
                      </div>

                      <TextInput
                        label="Idempotency Key"
                        hint={isVi ? 'Chống nộp trùng khi mạng yếu' : 'Prevents duplicate submits'}
                        value={customIdemKey}
                        onChange={(e) => setCustomIdemKey(e.target.value)}
                        placeholder={computedIdemKey}
                        className="font-mono text-xs"
                      />

                      {/* Mandatory I18 Consent Checkbox */}
                      <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F8FAFC] border border-[#E4EAF2] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={consentGranted}
                          onChange={(e) => setConsentGranted(e.target.checked)}
                          className="mt-0.5 rounded border-[#CBD5E1] text-[#1D5CE5] focus:ring-[#1D5CE5]"
                        />
                        <span className="text-xs text-[#334155] leading-5">
                          <strong className="text-[#0F172A]">
                            {isVi
                              ? 'Chấp thuận Chính sách Dữ liệu Cá nhân (I18-v1.0) *'
                              : 'Personal Data Protection Consent (I18-v1.0) *'}
                          </strong>
                          <br />
                          {isVi
                            ? 'Tôi đồng ý cho NEVANTA thu thập và xử lý thông tin hồ sơ phục vụ tuyển dụng, xác minh danh tính và liên hệ phỏng vấn.'
                            : 'I consent to NEVANTA collecting and processing my personal data for recruitment screening and verification.'}
                        </span>
                      </label>

                      <Button
                        type="submit"
                        variant="primary"
                        disabled={busy}
                        className="w-full h-10"
                        icon={<ShieldCheck className="w-4 h-4" />}
                      >
                        {busy
                          ? isVi
                            ? 'Đang gửi hồ sơ...'
                            : 'Submitting...'
                          : isVi
                          ? 'Gửi hồ sơ ứng tuyển'
                          : 'Submit Application'}
                      </Button>
                    </form>
                  )}
                </CardBody>
              </Card>
            </>
          ) : (
            <Card>
              <CardBody className="text-center py-12 text-[13px] text-[#64748B]">
                {isVi ? 'Chọn một tin tuyển dụng bên trái để xem chi tiết.' : 'Select a job on the left.'}
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default CareersPortalPage;
