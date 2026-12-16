import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Globe,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import {
  StatusPill,
  Button,
  TextInput,
  SelectInput,
  Callout,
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

/** Machin-style onInView Reveal (opacity 0->1, y 30->0, 0.6s cubic-bezier(0.44,0,0.56,1)) */
const Reveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  fadeOnly?: boolean;
}> = ({ children, className = '', delayMs = 0, fadeOnly = false }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`${fadeOnly ? 'machin-reveal-fade' : 'machin-reveal'} ${
        visible ? 'is-visible' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};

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
  const [feedbackIdx, setFeedbackIdx] = useState(0);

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
  const applySectionRef = useRef<HTMLElement | null>(null);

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

  const selectJobAndScroll = (publicationId: string, scroll = false) => {
    setSelectedId(publicationId);
    setReceipt(null);
    if (scroll) {
      applySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const processSteps = isVi
    ? [
        {
          num: '01',
          title: 'Nộp hồ sơ nhanh, không cần tạo tài khoản',
          desc: 'Chọn vị trí phù hợp, điền thông tin liên hệ và xác nhận bảo mật. Hệ thống cấp ngay mã xác nhận hồ sơ.',
        },
        {
          num: '02',
          title: 'Liên hệ tư vấn & xếp lịch phỏng vấn',
          desc: 'Chuyên viên khu vực gọi xác nhận thông tin, giải đáp rõ về ca làm việc, thu nhập và hẹn lịch phỏng vấn trực tiếp.',
        },
        {
          num: '03',
          title: 'Đón tiếp & hướng dẫn ngày đầu nhận việc',
          desc: 'Đội ngũ tại nhà máy hỗ trợ làm thủ tục nhận việc ngay từ ngày đầu tiên, đảm bảo đúng quyền lợi đã trao đổi.',
        },
        {
          num: '04',
          title: 'Đồng hành xuyên suốt quá trình làm việc',
          desc: 'Hỗ trợ giải đáp thắc mắc, điều chuyển khu vực khi cần và bảo mật tuyệt đối thông tin cá nhân của người lao động.',
        },
      ]
    : [
        {
          num: '01',
          title: 'Apply Online Without Creating an Account',
          desc: 'Select an open role, enter basic contact details, and confirm privacy consent to receive an instant confirmation code.',
        },
        {
          num: '02',
          title: 'Transparent Screening & Interview Scheduling',
          desc: 'Regional coordinators review your details, walk through shift & pay terms, and arrange your interview.',
        },
        {
          num: '03',
          title: 'Guided First-Day Factory Onboarding',
          desc: 'Onsite coordinators support your first day at the industrial park so every step is smooth and clear.',
        },
        {
          num: '04',
          title: 'Ongoing Workforce Support & Privacy',
          desc: 'Continuous support during employment with strict personal data protection.',
        },
      ];

  const testimonials = isVi
    ? [
        {
          quote:
            'Quy trình nộp hồ sơ trên NEVANTA rất rõ ràng, không phải tạo tài khoản rườm rà. Nộp xong có ngay mã biên nhận và ngày hôm sau điều phối Hub đã gọi hẹn lịch phỏng vấn tại VSIP.',
          author: 'Nguyễn Minh Tuấn',
          role: 'Công nhân vận hành SMT · Hub Đông Hải Phòng',
        },
        {
          quote:
            'Thông tin ca làm việc và mức thu nhập công khai khớp hoàn toàn với lúc nhận việc D1 tại nhà máy. Các bạn Onsite hỗ trợ thủ tục ngày đầu rất sát sao.',
          author: 'Trần Thị Lan Anh',
          role: 'Kỹ thuật viên QC · Hub Tây Hải Phòng (Tràng Duệ)',
        },
        {
          quote:
            'Chúng tôi đánh giá cao tiêu chuẩn bảo vệ dữ liệu cá nhân I18 và quy trình xác minh hai lớp của NEVANTA — giúp giảm tỷ lệ sai lệch hồ sơ khi tiếp nhận nhân sự mới.',
          author: 'Phạm Quốc Hưng',
          role: 'Quản lý Nhân sự Nhà máy · KCN Sông Khoai, Quảng Yên',
        },
      ]
    : [
        {
          quote:
            'Applying on NEVANTA was effortless with no account creation required. I received my receipt ID instantly and the Hub coordinator scheduled my VSIP interview the next day.',
          author: 'Nguyen Minh Tuan',
          role: 'SMT Line Operator · East Hai Phong Hub',
        },
        {
          quote:
            'Published shift schedules and compensation matched my Day-1 onboarding terms 100%. Onsite coordinators guided every step on my first day.',
          author: 'Tran Thi Lan Anh',
          role: 'QC Technician · West Hai Phong Hub (Trang Due)',
        },
        {
          quote:
            'We value NEVANTA’s I18 data protection compliance and dual-checked D1 verification, which significantly improves onboarding accuracy across our factory lines.',
          author: 'Pham Quoc Hung',
          role: 'Factory HR Manager · Song Khoai IP, Quang Yen',
        },
      ];

  const marqueeItems = isVi
    ? [
        'VSIP HẢI PHÒNG',
        'KCN ĐÌNH VŨ',
        'KCN TRÀNG DUỆ',
        'KCN SÔNG KHOAI QUẢNG YÊN',
        'ỨNG TUYỂN KHÔNG CẦN TÀI KHOẢN',
        'BẢO MẬT THÔNG TIN ỨNG VIÊN',
        'HỖ TRỢ NHẬN VIỆC TẠI NHÀ MÁY',
      ]
    : [
        'VSIP HAI PHONG',
        'DINH VU INDUSTRIAL ZONE',
        'TRANG DUE INDUSTRIAL PARK',
        'SONG KHOAI QUANG YEN',
        'NO ACCOUNT REQUIRED',
        'CANDIDATE DATA PRIVACY',
        'ONSITE ONBOARDING SUPPORT',
      ];

  return (
    <div className="w-full">
      {/* =====================================================================
          1. HERO / BANNER SECTION — Machin-copy Industrial Blue + Architectural Grid
          ===================================================================== */}
      <section className="relative bg-[#064FBC] text-[#FFFFFF] overflow-hidden">
        {/* Background Industrial Park Photo with Machin Blue-Charcoal Scrim */}
        <img
          src="/images/hero-factory-vn.jpg"
          alt={
            isVi
              ? 'Khu công nghiệp công nghệ cao tại Hải Phòng, Việt Nam'
              : 'Modern industrial manufacturing park in Hai Phong, Vietnam'
          }
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-40 mix-blend-luminosity"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#064FBC]/92 via-[#064FBC]/80 to-[#1B1B1B]/75"
          aria-hidden="true"
        />
        <div className="relative max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 pt-28 pb-16 lg:pt-36 lg:pb-24">
          {/* Top architectural hairline */}
          <div className="border-t border-[#F6F6F6]/25 border-b border-[#F6F6F6]/25">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Content Column */}
              <div className="lg:col-span-8 py-12 lg:py-16 lg:pr-12 space-y-8">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-machin-mono text-[11px] uppercase tracking-[0.14em] text-[#F6F6F6]/85">
                    {isVi ? 'NEVANTA · CỔNG TUYỂN DỤNG CHÍNH THỨC' : 'NEVANTA · OFFICIAL CAREERS PORTAL'}
                  </span>
                  <span className="text-[#F6F6F6]/30">/</span>
                  <button
                    type="button"
                    onClick={() => setLocale(isVi ? 'en' : 'vi')}
                    className="inline-flex items-center gap-1.5 font-machin-mono text-[11px] uppercase tracking-[0.1em] text-[#FFFFFF] hover:text-[#F6F6F6]/80 underline underline-offset-4 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {isVi ? 'Switch to English' : 'Chuyển Tiếng Việt'}
                  </button>
                </div>

                <div className="space-y-5">
                  <h1 className="text-[36px] sm:text-[48px] lg:text-[60px] font-bold tracking-[-0.03em] leading-[1.16] text-[#FFFFFF] max-w-3xl">
                    {isVi
                      ? 'Cơ hội việc làm công nghiệp chuẩn mực tại Hải Phòng & Quảng Yên.'
                      : 'Industrial career opportunities built for scale in Hai Phong & Quang Yen.'}
                  </h1>
                  <p className="text-[15px] sm:text-[17px] leading-relaxed text-[#F6F6F6]/80 max-w-2xl">
                    {isVi
                      ? 'Tổng hợp các vị trí tuyển dụng chính thức, còn hạn và minh bạch thu nhập. Nộp hồ sơ trực tiếp không cần đăng ký tài khoản, bảo mật thông tin tuyệt đối.'
                      : 'Official, verified job openings with transparent pay and shifts. Apply directly with no account required and full personal data privacy.'}
                  </p>
                </div>

                {/* Dual Machin CTA Buttons */}
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href="#positions"
                    className="machin-btn-arrow min-h-[48px] px-6 bg-[#FFFFFF] hover:bg-[#F6F6F6] text-[#1B1B1B] text-[14px] font-semibold inline-flex items-center gap-2.5 transition-colors duration-200"
                  >
                    <span>{isVi ? 'Xem vị trí đang mở' : 'Explore Open Positions'}</span>
                    <ArrowRight className="w-4 h-4 text-[#064FBC]" />
                  </a>
                  <a
                    href="#apply"
                    className="machin-btn-arrow-up min-h-[48px] px-6 bg-transparent hover:bg-[#FFFFFF]/10 text-[#FFFFFF] border border-[#F6F6F6]/40 text-[14px] font-semibold inline-flex items-center gap-2.5 transition-colors duration-200"
                  >
                    <span>{isVi ? 'Nộp hồ sơ ngay' : 'Apply Online Now'}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Right Bordered Metrics Column (Machin Collection & Borders Wrapper) */}
              <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#F6F6F6]/25 bg-[#1B1B1B]/30 flex flex-col justify-between">
                <div className="p-8 lg:p-10 space-y-6">
                  <p className="font-machin-mono text-[11px] uppercase tracking-[0.14em] text-[#F6F6F6]/70">
                    {isVi ? 'TRẠNG THÁI TUYỂN DỤNG' : 'LIVE RECRUITMENT STATUS'}
                  </p>

                  <div className="space-y-1">
                    <p className="text-[52px] font-bold tracking-[-0.04em] leading-none tabular-nums text-[#FFFFFF]">
                      {String(publishedJobs.length).padStart(2, '0')}
                    </p>
                    <p className="text-[13px] text-[#F6F6F6]/80">
                      {isVi ? 'Vị trí đang công khai & còn hạn' : 'Active published positions'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#F6F6F6]/20">
                    <div>
                      <p className="font-machin-mono text-[11px] uppercase text-[#F6F6F6]/60">
                        {isVi ? 'Khu vực' : 'Hubs'}
                      </p>
                      <p className="text-[20px] font-bold tabular-nums mt-0.5">
                        {String(hubs.length || 3).padStart(2, '0')}
                      </p>
                    </div>
                    <div>
                      <p className="font-machin-mono text-[11px] uppercase text-[#F6F6F6]/60">
                        {isVi ? 'Cam kết' : 'Promise'}
                      </p>
                      <p className="text-[18px] font-bold mt-0.5">
                        {isVi ? 'Minh bạch' : 'Verified'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-8 py-5 border-t border-[#F6F6F6]/25 bg-[#1B1B1B]/35 flex items-center justify-between text-[12px] text-[#F6F6F6]/85">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#FFFFFF]" />
                    {isVi ? 'Nộp hồ sơ nhanh · Không cần đăng nhập' : 'Quick Apply · No Login Required'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. ABOUT NEVANTA SECTION — Machin Light Gray (#F6F6F6) Asymmetric Editorial
          ===================================================================== */}
      <section id="about" className="bg-[#F6F6F6] border-b border-[#E4E4E4] py-20 lg:py-28 scroll-mt-[75px]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-14">
          {/* Top 32% / 68% Asymmetric Header */}
          <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4">
              <p className="font-machin-mono text-[12px] uppercase tracking-[0.14em] text-[#666666]">
                {isVi ? 'VỀ NEVANTA' : 'ABOUT NEVANTA'}
              </p>
            </div>
            <div className="lg:col-span-8">
              <h2 className="text-[26px] sm:text-[34px] lg:text-[40px] font-semibold tracking-[-0.025em] leading-[1.24] text-[#1B1B1B]">
                {isVi ? (
                  <>
                    NEVANTA kết nối trực tiếp{' '}
                    <span className="text-[#064FBC]">nhân lực công nghiệp chất lượng cao</span> với
                    các nhà máy trọng điểm tại Đông Hải Phòng, Tây Hải Phòng và Quảng Yên.
                  </>
                ) : (
                  <>
                    NEVANTA connects{' '}
                    <span className="text-[#064FBC]">skilled industrial workforce</span> directly
                    with major manufacturing sites across East Hai Phong, West Hai Phong, and Quang
                    Yen.
                  </>
                )}
              </h2>
            </div>
          </Reveal>

          {/* Editorial Photo + 3-Column Architectural Feature Grid (Machin About Layout) */}
          <Reveal delayMs={80} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 relative overflow-hidden border border-[#E4E4E4] bg-[#1B1B1B] group min-h-[280px]">
              <img
                src="/images/about-team-vn.jpg"
                alt={
                  isVi
                    ? 'Đội ngũ kỹ thuật viên và công nhân vận hành dây chuyền SMT tại Việt Nam'
                    : 'Vietnamese industrial technicians at a modern SMT manufacturing line'
                }
                className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.44,0,0.56,1)] group-hover:scale-[1.04]"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1B1B1B]/85 via-[#1B1B1B]/40 to-transparent p-6">
                <p className="font-machin-mono text-[11px] uppercase tracking-[0.12em] text-[#F6F6F6]/80">
                  {isVi ? 'HẢI PHÒNG · QUẢNG YÊN' : 'HAI PHONG · QUANG YEN'}
                </p>
                <p className="text-[14px] font-semibold text-[#FFFFFF] mt-1">
                  {isVi
                    ? 'Môi trường sản xuất điện tử & cơ khí chính xác hiện đại'
                    : 'Modern electronics & precision manufacturing environments'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 border-t border-l border-[#E4E4E4] bg-[#FFFFFF]">
            <div className="p-8 border-r border-b border-[#E4E4E4] space-y-4">
              <span className="font-machin-mono text-[12px] text-[#064FBC] font-medium">
                01 / {isVi ? 'MINH BẠCH' : 'VERIFIED'}
              </span>
              <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1B1B1B]">
                {isVi ? 'Thông tin công khai rõ ràng' : 'Verified Public Listings'}
              </h3>
              <p className="text-[13.5px] leading-relaxed text-[#666666]">
                {isVi
                  ? 'Mọi tin tuyển dụng đều được kiểm duyệt chính thức, hiển thị rõ mức thu nhập, ca làm việc và địa điểm nhà máy.'
                  : 'Every job listing is officially reviewed with transparent pay ranges, shifts, and factory locations.'}
              </p>
            </div>

            <div className="p-8 border-r border-b border-[#E4E4E4] space-y-4">
              <span className="font-machin-mono text-[12px] text-[#064FBC] font-medium">
                02 / {isVi ? 'NHANH GỌN' : 'FAST APPLY'}
              </span>
              <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1B1B1B]">
                {isVi ? 'Ứng tuyển 1 chạm · Xác nhận ngay' : 'Instant Confirmation · No Login'}
              </h3>
              <p className="text-[13.5px] leading-relaxed text-[#666666]">
                {isVi
                  ? 'Không cần tạo tài khoản hay mật khẩu. Nộp xong nhận ngay mã xác nhận hồ sơ, tránh gửi trùng khi mạng yếu.'
                  : 'No account or password needed. Receive an instant confirmation code with built-in duplicate submit protection.'}
              </p>
            </div>

            <div className="p-8 border-r border-b border-[#E4E4E4] space-y-4">
              <span className="font-machin-mono text-[12px] text-[#064FBC] font-medium">
                03 / {isVi ? 'BẢO MẬT' : 'PRIVACY'}
              </span>
              <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1B1B1B]">
                {isVi ? 'Bảo vệ thông tin cá nhân' : 'Personal Data Protection'}
              </h3>
              <p className="text-[13.5px] leading-relaxed text-[#666666]">
                {isVi
                  ? 'Thông tin cá nhân và tệp CV đính kèm (≤ 5MB) được kiểm tra an toàn tự động và chỉ dùng cho mục đích tuyển dụng.'
                  : 'Personal details and uploaded CVs (≤ 5MB) are automatically checked for safety and used solely for recruitment.'}
              </p>
            </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* =====================================================================
          2.5. INDUSTRIAL MARQUEE STRIP — Machin Dark Showcase Band
          ===================================================================== */}
      <section className="bg-[#1B1B1B] text-[#F6F6F6] border-b border-[#F6F6F6]/15 py-5 overflow-hidden">
        <div className="machin-marquee-track">
          {[...marqueeItems, ...marqueeItems].map((item, i) => (
            <div
              key={i}
              className="inline-flex items-center gap-6 px-6 font-machin-mono text-[12px] uppercase tracking-[0.14em] text-[#F6F6F6]/85 whitespace-nowrap"
            >
              <span>{item}</span>
              <span className="w-1.5 h-1.5 bg-[#064FBC]" aria-hidden="true" />
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          3. OPEN POSITIONS SECTION — Machin Equipment-style White Hairline Grid
          ===================================================================== */}
      <section id="positions" className="bg-[#FFFFFF] border-b border-[#E4E4E4] py-20 lg:py-28">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-10">
          {/* Header + Search/Filter Controls */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3">
              <p className="font-machin-mono text-[12px] uppercase tracking-[0.14em] text-[#064FBC]">
                {isVi ? 'VỊ TRÍ ĐANG TUYỂN DỤNG' : 'OPEN POSITIONS'}
              </p>
              <h2 className="text-[30px] sm:text-[38px] font-bold tracking-[-0.03em] leading-[1.2] text-[#1B1B1B]">
                {isVi ? 'Tin tuyển dụng đang công khai' : 'Published Job Openings'}{' '}
                <span className="font-machin-mono text-[#064FBC] text-[24px] sm:text-[28px] tabular-nums">
                  ({filteredJobs.length})
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 w-full lg:w-[560px]">
              <div className="sm:col-span-7 relative">
                <Search className="w-4 h-4 text-[#666666] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isVi
                      ? 'Tìm theo chức danh, nhà máy, KCN...'
                      : 'Search by title, factory, industrial park...'
                  }
                  className="w-full h-11 pl-10 pr-3.5 bg-[#F6F6F6] border border-[#E4E4E4] text-[13px] text-[#1B1B1B] placeholder:text-[#666666] focus:outline-none focus:bg-[#FFFFFF] focus:border-[#064FBC] transition-colors"
                />
              </div>
              <div className="sm:col-span-5">
                <SelectInput
                  value={hubFilter}
                  onChange={(e) => setHubFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: isVi ? 'Tất cả khu vực / Hub' : 'All Regions / Hubs' },
                    ...hubs.map((h) => ({ value: h.name.replace('Hub ', ''), label: h.name })),
                  ]}
                  className="h-11 rounded-none bg-[#F6F6F6] border-[#E4E4E4]"
                />
              </div>
            </div>
          </div>

          {/* Hairline Grid of Jobs */}
          {filteredJobs.length === 0 ? (
            <div className="border border-[#E4E4E4] bg-[#F6F6F6] py-16 px-6 text-center">
              <p className="text-[14px] text-[#666666]">
                {isVi
                  ? 'Không tìm thấy tin tuyển dụng đang công khai phù hợp bộ lọc.'
                  : 'No published jobs match your current filters.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-[#E4E4E4]">
              {filteredJobs.map((job, idx) => {
                const isSelected = selectedJob?.publicationId === job.publicationId;
                return (
                  <div
                    key={job.publicationId}
                    onClick={() => selectJobAndScroll(job.publicationId, false)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectJobAndScroll(job.publicationId, false);
                      }
                    }}
                    className={`group p-7 sm:p-8 border-r border-b border-[#E4E4E4] transition-colors duration-200 cursor-pointer flex flex-col justify-between gap-6 ${
                      isSelected
                        ? 'bg-[#F6F6F6] ring-1 ring-inset ring-[#064FBC]'
                        : 'bg-[#FFFFFF] hover:bg-[#F6F6F6]/70'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-machin-mono text-[12px] font-medium text-[#064FBC]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <StatusPill
                            label={isVi ? 'Đang tuyển' : 'Open'}
                            tone={isSelected ? 'info' : 'neutral'}
                          />
                        </div>
                        <span className="font-machin-mono text-[11px] text-[#666666] tabular-nums">
                          {isVi ? 'Hạn:' : 'Until:'}{' '}
                          {isVi ? formatDateVn(job.expiresAt) : job.expiresAt}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-[20px] font-bold tracking-[-0.02em] leading-[1.3] text-[#1B1B1B] group-hover:text-[#064FBC] transition-colors">
                          {isVi ? job.titleVi : job.titleEn}
                        </h3>
                        <p className="text-[13.5px] text-[#666666] mt-2 line-clamp-2 leading-relaxed">
                          {isVi ? job.summaryVi : job.summaryEn}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-[#1B1B1B]/80 pt-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-[#064FBC]" />
                          {job.hubName}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#666666]" />
                          {isVi ? job.locationVi : job.locationEn}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#666666]" />
                          {isVi ? job.shiftVi : job.shiftEn}
                        </span>
                      </div>
                    </div>

                    <div className="pt-5 border-t border-[#E4E4E4] flex items-center justify-between gap-4">
                      <div>
                        <p className="font-machin-mono text-[10px] uppercase tracking-[0.1em] text-[#666666]">
                          {isVi ? 'Thu nhập dự kiến' : 'Compensation'}
                        </p>
                        <p className="text-[16px] font-bold text-[#064FBC] tabular-nums mt-0.5">
                          {isVi ? job.salaryDisplayVi : job.salaryDisplayEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectJobAndScroll(job.publicationId, true);
                        }}
                        className={`min-h-[40px] px-4 text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#064FBC] text-[#FFFFFF]'
                            : 'bg-[#1B1B1B] text-[#FFFFFF] hover:bg-[#064FBC]'
                        }`}
                      >
                        <span>
                          {isSelected
                            ? isVi
                              ? 'Đang chọn · Ứng tuyển'
                              : 'Selected · Apply'
                            : isVi
                            ? 'Xem & Ứng tuyển'
                            : 'View & Apply'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          4. SELECTED JOB DETAIL & ONLINE APPLICATION PORTAL (UC-05)
          ===================================================================== */}
      <section
        id="apply"
        ref={applySectionRef}
        className="bg-[#F6F6F6] border-b border-[#E4E4E4] py-20 lg:py-28 scroll-mt-20"
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-10">
          <div className="space-y-2">
            <p className="font-machin-mono text-[12px] uppercase tracking-[0.14em] text-[#064FBC]">
              {isVi ? 'CHI TIẾT VỊ TRÍ & NỘP HỒ SƠ' : 'POSITION DETAILS & APPLICATION'}
            </p>
            <h2 className="text-[28px] sm:text-[36px] font-bold tracking-[-0.03em] leading-[1.25] text-[#1B1B1B]">
              {selectedJob
                ? isVi
                  ? selectedJob.titleVi
                  : selectedJob.titleEn
                : isVi
                ? 'Chọn một vị trí để ứng tuyển'
                : 'Select a position to apply'}
            </h2>
          </div>

          {selectedJob ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E4E4E4] bg-[#FFFFFF]">
              {/* Left 5-col: Sanitized Public JD Detail */}
              <div className="lg:col-span-5 p-7 sm:p-9 border-b lg:border-b-0 lg:border-r border-[#E4E4E4] space-y-7">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-machin-mono text-[11px] uppercase tracking-[0.1em] text-[#064FBC] font-medium">
                      {selectedJob.hubName}
                    </span>
                    <p className="text-[13px] text-[#666666] mt-1">
                      {isVi ? selectedJob.locationVi : selectedJob.locationEn}
                    </p>
                  </div>
                  <StatusPill label={isVi ? 'Đang tuyển' : 'Open'} tone="info" />
                </div>

                {/* Compensation Highlight Block */}
                <div className="bg-[#064FBC] text-[#FFFFFF] p-6 space-y-1">
                  <p className="font-machin-mono text-[11px] uppercase tracking-[0.12em] text-[#F6F6F6]/75">
                    {isVi ? 'Mức thu nhập dự kiến' : 'Expected Compensation'}
                  </p>
                  <p className="text-[24px] font-bold tracking-[-0.02em] tabular-nums">
                    {isVi ? selectedJob.salaryDisplayVi : selectedJob.salaryDisplayEn}
                  </p>
                  <p className="text-[12.5px] text-[#F6F6F6]/85 pt-1">
                    {isVi ? 'Ca làm việc' : 'Shift'}:{' '}
                    {isVi ? selectedJob.shiftVi : selectedJob.shiftEn}
                  </p>
                </div>

                {/* Requirements */}
                <div className="space-y-3">
                  <h4 className="font-machin-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#666666]">
                    {isVi ? 'Yêu cầu công việc' : 'Requirements'}
                  </h4>
                  <ul className="space-y-2.5 text-[13.5px] text-[#1B1B1B]">
                    {(isVi ? selectedJob.requirementsVi : selectedJob.requirementsEn).map(
                      (r, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#064FBC] shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>

                {/* Benefits */}
                <div className="space-y-3">
                  <h4 className="font-machin-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#666666]">
                    {isVi ? 'Quyền lợi' : 'Benefits'}
                  </h4>
                  <ul className="space-y-2.5 text-[13.5px] text-[#1B1B1B]">
                    {(isVi ? selectedJob.benefitsVi : selectedJob.benefitsEn).map((b, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <Briefcase className="w-4 h-4 text-[#1B1B1B] shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="text-[11.5px] text-[#666666] pt-4 border-t border-[#E4E4E4] leading-relaxed">
                  {isVi
                    ? 'Thông tin tuyển dụng đã được xác thực chính thức bởi NEVANTA. Mọi quyền lợi và thu nhập được áp dụng minh bạch khi nhận việc.'
                    : 'This job listing is officially verified by NEVANTA. All stated compensation and benefits apply transparently upon onboarding.'}
                </p>
              </div>

              {/* Right 7-col: Online Application Form or Receipt */}
              <div className="lg:col-span-7 p-7 sm:p-9">
                <div className="pb-6 mb-6 border-b border-[#E4E4E4] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[20px] font-bold tracking-[-0.02em] leading-[1.3] text-[#1B1B1B]">
                      {isVi ? 'Nộp hồ sơ trực tuyến' : 'Online Application'}
                    </h3>
                    <p className="text-[13px] text-[#666666] mt-0.5">
                      {isVi
                        ? 'Không cần tạo tài khoản · Nhận mã xác nhận ngay'
                        : 'No account required · Instant confirmation code'}
                    </p>
                  </div>
                  <span className="font-machin-mono text-[11px] uppercase tracking-[0.1em] text-[#064FBC] bg-[#F6F6F6] border border-[#E4E4E4] px-3 py-1 self-start">
                    {isVi ? 'Bảo mật' : 'Private'}
                  </span>
                </div>

                {receipt ? (
                  <div className="space-y-5">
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

                    <div className="bg-[#F6F6F6] border border-[#E4E4E4] p-5 space-y-3 text-[13.5px]">
                      <div className="flex justify-between gap-4">
                        <span className="text-[#666666]">Receipt ID:</span>
                        <span className="font-machin-mono font-bold text-[#064FBC] tabular-nums">
                          {receipt.receiptId}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#666666]">Submission ID:</span>
                        <span className="font-machin-mono text-xs text-[#1B1B1B] tabular-nums">
                          {receipt.submissionId}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#666666]">Correlation ID:</span>
                        <span className="font-machin-mono text-xs text-[#1B1B1B] tabular-nums">
                          {receipt.correlationId}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#666666]">{isVi ? 'Vị trí:' : 'Position:'}</span>
                        <span className="font-semibold text-[#1B1B1B] text-right">
                          {receipt.jobTitle}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#666666]">{isVi ? 'Thời điểm:' : 'Submitted:'}</span>
                        <span className="tabular-nums text-[#1B1B1B]">{receipt.submittedAt}</span>
                      </div>
                      <div className="flex justify-between gap-4 items-center">
                        <span className="text-[#666666]">Consent I18:</span>
                        <StatusPill label="I18-v1.0 Granted" tone="success" />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <Button
                        variant="secondary"
                        className="flex-1 rounded-none"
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
                        className="flex-1 rounded-none !bg-[#064FBC] hover:!bg-[#053E96]"
                        icon={<RefreshCw className="w-3.5 h-3.5" />}
                        onClick={resetForm}
                      >
                        {isVi ? 'Nộp hồ sơ khác' : 'Submit Another'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <TextInput
                        label={isVi ? 'Họ và tên' : 'Full Name'}
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={isVi ? 'Nguyễn Văn A' : 'Nguyen Van A'}
                        className="rounded-none"
                      />
                      <TextInput
                        label={isVi ? 'Số điện thoại' : 'Phone Number'}
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912345678"
                        className="rounded-none"
                      />
                      <TextInput
                        label={isVi ? '4 số cuối CCCD (tùy chọn)' : 'National ID last 4'}
                        value={cccdLast4}
                        onChange={(e) => setCccdLast4(e.target.value)}
                        placeholder="4821"
                        className="rounded-none"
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
                        className="rounded-none"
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
                        className={`w-full border border-dashed px-5 py-4 text-center cursor-pointer transition-colors ${
                          fileError
                            ? 'border-[#C92A3E] bg-[#FEECEE]/60'
                            : 'border-[#E4E4E4] bg-[#F6F6F6] hover:bg-[#FFFFFF] hover:border-[#064FBC]'
                        }`}
                      >
                        <Upload className="w-5 h-5 mx-auto text-[#064FBC] mb-1.5" />
                        <p className="text-[13px] font-semibold text-[#1B1B1B]">
                          {fileMeta.fileName
                            ? `${isVi ? 'Đã chọn tệp:' : 'Selected:'} ${fileMeta.fileName} (${Math.max(1, Math.round((fileMeta.sizeBytes ?? 0) / 1024))} KB)`
                            : isVi
                            ? 'Tải lên CV / Chứng chỉ nghề (PDF, DOC, DOCX, JPG, PNG ≤ 5MB)'
                            : 'Upload CV / Skill Certificate (PDF, DOC, DOCX, JPG, PNG ≤ 5MB)'}
                        </p>
                        <p className="text-[11.5px] text-[#666666] mt-1">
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
                      label={isVi ? 'Mã tránh gửi trùng (tùy chọn)' : 'Reference Key (optional)'}
                      hint={isVi ? 'Hệ thống tự tạo nếu để trống' : 'Auto-generated if left blank'}
                      value={customIdemKey}
                      onChange={(e) => setCustomIdemKey(e.target.value)}
                      placeholder={computedIdemKey}
                      className="font-machin-mono text-xs rounded-none"
                    />

                    {/* Mandatory Privacy Consent Checkbox */}
                    <label className="flex items-start gap-3 p-4 bg-[#F6F6F6] border border-[#E4E4E4] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentGranted}
                        onChange={(e) => setConsentGranted(e.target.checked)}
                        className="mt-1 border-[#9E9E9E] text-[#064FBC] focus:ring-[#064FBC]"
                      />
                      <span className="text-[12.5px] text-[#1B1B1B]/85 leading-relaxed">
                        <strong className="text-[#1B1B1B]">
                          {isVi
                            ? 'Đồng ý Chính sách Bảo mật Thông tin Cá nhân *'
                            : 'Personal Data Privacy Consent *'}
                        </strong>
                        <br />
                        {isVi
                          ? 'Tôi đồng ý cho NEVANTA thu thập và sử dụng thông tin hồ sơ để liên hệ tư vấn và sắp xếp phỏng vấn.'
                          : 'I consent to NEVANTA collecting and processing my personal data for recruitment screening and interviews.'}
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[48px] bg-[#064FBC] hover:bg-[#053E96] disabled:opacity-60 text-[#FFFFFF] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {busy
                          ? isVi
                            ? 'Đang gửi hồ sơ...'
                            : 'Submitting...'
                          : isVi
                          ? 'Gửi hồ sơ ứng tuyển'
                          : 'Submit Application'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <div className="border border-[#E4E4E4] bg-[#FFFFFF] py-14 text-center text-[14px] text-[#666666]">
              {isVi
                ? 'Chọn một tin tuyển dụng ở phía trên để xem chi tiết.'
                : 'Select a job listing above to view details and apply.'}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          5. RECRUITMENT PROCESS — Machin Services-style Sticky Left + Steps Right
          ===================================================================== */}
      <section id="process" className="bg-[#FFFFFF] border-b border-[#E4E4E4] py-20 lg:py-28">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Sticky Left Column */}
            <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
              <p className="font-machin-mono text-[12px] uppercase tracking-[0.14em] text-[#064FBC]">
                {isVi ? 'QUY TRÌNH ĐỒNG HÀNH' : 'OUR PROCESS'}
              </p>
              <h2 className="text-[30px] sm:text-[38px] font-bold tracking-[-0.03em] leading-[1.2] text-[#1B1B1B]">
                {isVi
                  ? 'Hỗ trợ chuyên nghiệp ở mọi giai đoạn tuyển dụng.'
                  : 'Professional support at every stage of your career journey.'}
              </h2>
              <p className="text-[14px] leading-relaxed text-[#666666]">
                {isVi
                  ? 'Từ lúc nộp hồ sơ trực tuyến đến ngày nhận việc D1 và quá trình làm việc tại nhà máy, đội ngũ điều phối NEVANTA luôn đồng hành minh bạch.'
                  : 'From online application to Day-1 factory onboarding and ongoing employment, NEVANTA coordinators support you with full transparency.'}
              </p>
              {/* Machin Services-style Sticky Editorial Photo */}
              <div className="overflow-hidden border border-[#E4E4E4] bg-[#F6F6F6] group">
                <img
                  src="/images/process-onsite-vn.jpg"
                  alt={
                    isVi
                      ? 'Điều phối Onsite NEVANTA đón tiếp người lao động ngày nhận việc D1 tại nhà máy'
                      : 'NEVANTA onsite coordinator welcoming new factory workers on Day 1'
                  }
                  className="w-full h-[240px] sm:h-[270px] object-cover transition-transform duration-700 ease-[cubic-bezier(0.44,0,0.56,1)] group-hover:scale-[1.04]"
                />
              </div>
              <a
                href="#positions"
                className="machin-btn-arrow inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#064FBC] hover:underline underline-offset-4"
              >
                <span>{isVi ? 'Quay lại danh sách vị trí' : 'Back to open positions'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            {/* Right Column: Numbered Process Cards */}
            <div className="lg:col-span-7 divide-y divide-[#E4E4E4] border-t border-b border-[#E4E4E4]">
              {processSteps.map((step) => (
                <div key={step.num} className="py-8 flex flex-col sm:flex-row gap-5 sm:gap-8">
                  <span className="font-machin-mono text-[14px] font-medium text-[#064FBC] shrink-0">
                    {step.num}
                  </span>
                  <div className="space-y-2">
                    <h3 className="text-[19px] font-bold tracking-[-0.02em] text-[#1B1B1B]">
                      {step.title}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-[#666666]">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5.5. FEEDBACK / TESTIMONIALS — Machin Feedback Section (#FFFFFF)
          ===================================================================== */}
      <section
        id="feedback"
        className="bg-[#FFFFFF] border-b border-[#E4E4E4] py-20 lg:py-28 scroll-mt-[75px]"
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14">
          <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-4">
              <p className="font-machin-mono text-[12px] uppercase tracking-[0.14em] text-[#064FBC]">
                {isVi ? 'PHẢN HỒI THỰC TẾ' : 'FEEDBACK'}
              </p>
              <h2 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.03em] leading-[1.2] text-[#1B1B1B]">
                {isVi
                  ? 'Tin tưởng từ người lao động & đối tác nhà máy.'
                  : 'Trusted by workers and industrial partners.'}
              </h2>
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setFeedbackIdx((i) => (i - 1 + testimonials.length) % testimonials.length)
                  }
                  aria-label={isVi ? 'Đánh giá trước' : 'Previous feedback'}
                  className="w-11 h-11 border border-[#E4E4E4] hover:border-[#064FBC] hover:bg-[#064FBC] hover:text-[#FFFFFF] text-[#1B1B1B] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFeedbackIdx((i) => (i + 1) % testimonials.length)}
                  aria-label={isVi ? 'Đánh giá tiếp' : 'Next feedback'}
                  className="w-11 h-11 border border-[#E4E4E4] hover:border-[#064FBC] hover:bg-[#064FBC] hover:text-[#FFFFFF] text-[#1B1B1B] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="font-machin-mono text-[12px] text-[#666666] ml-2 tabular-nums">
                  {String(feedbackIdx + 1).padStart(2, '0')} /{' '}
                  {String(testimonials.length).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="lg:col-span-8 border border-[#E4E4E4] bg-[#F6F6F6] p-8 sm:p-12 space-y-8">
              <p className="text-[20px] sm:text-[24px] font-medium tracking-[-0.015em] leading-[1.45] text-[#1B1B1B]">
                “{testimonials[feedbackIdx].quote}”
              </p>
              <div className="pt-6 border-t border-[#E4E4E4] flex items-center justify-between gap-4">
                <div>
                  <p className="text-[15px] font-bold text-[#1B1B1B]">
                    {testimonials[feedbackIdx].author}
                  </p>
                  <p className="text-[13px] text-[#666666] mt-0.5">
                    {testimonials[feedbackIdx].role}
                  </p>
                </div>
                <span className="font-machin-mono text-[11px] uppercase tracking-[0.12em] text-[#064FBC]">
                  VERIFIED
                </span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* =====================================================================
          6. PUBLISHED BILINGUAL NOTICES / INSIGHTS (Machin Blog Section)
          ===================================================================== */}
      {publishedStaticContents.length > 0 && (
        <section className="bg-[#F6F6F6] border-b border-[#E4E4E4] py-20 lg:py-24">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 space-y-10">
            <div className="space-y-2">
              <p className="font-machin-mono text-[12px] uppercase tracking-[0.14em] text-[#064FBC]">
                {isVi ? 'THÔNG BÁO & TÀI LIỆU CÔNG KHAI' : 'INSIGHTS & PUBLIC NOTICES'}
              </p>
              <h2 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.03em] leading-[1.22] text-[#1B1B1B]">
                {isVi ? 'Thông tin chính thức dành cho ứng viên' : 'Official candidate resources'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {publishedStaticContents.slice(0, 4).map((wc) => (
                <article
                  key={wc.contentId}
                  className="bg-[#FFFFFF] border border-[#E4E4E4] p-7 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-machin-mono text-[11px] uppercase tracking-[0.1em] text-[#064FBC]">
                      {wc.locale.toUpperCase()} · PUBLISHED
                    </span>
                    <StatusPill label={wc.locale.toUpperCase()} tone="neutral" />
                  </div>
                  <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#1B1B1B]">
                    {wc.title}
                  </h3>
                  <p className="text-[13.5px] leading-relaxed text-[#666666]">{wc.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          7. BOTTOM CTA BAND — Machin Blue Accent Banner
          ===================================================================== */}
      <section className="bg-[#064FBC] text-[#FFFFFF] py-16 lg:py-20">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2 max-w-2xl">
            <p className="font-machin-mono text-[11px] uppercase tracking-[0.14em] text-[#F6F6F6]/75">
              {isVi ? 'SẴN SÀNG BẮT ĐẦU' : 'READY TO APPLY'}
            </p>
            <h2 className="text-[28px] sm:text-[36px] font-bold tracking-[-0.03em] leading-[1.22]">
              {isVi
                ? 'Tìm vị trí phù hợp và nhận biên nhận hồ sơ ngay hôm nay.'
                : 'Find your next industrial role and get an instant receipt today.'}
            </h2>
          </div>
          <a
            href="#apply"
            className="min-h-[48px] px-7 bg-[#FFFFFF] hover:bg-[#F6F6F6] text-[#1B1B1B] text-[14px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
          >
            <span>{isVi ? 'Đi tới biểu mẫu ứng tuyển' : 'Go to Application Form'}</span>
            <ArrowRight className="w-4 h-4 text-[#064FBC]" />
          </a>
        </div>
      </section>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default CareersPortalPage;
