import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  HelpCircle,
  ListChecks,
  MousePointerClick,
  PanelLeftOpen,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export interface GuideNavGroup {
  id: string;
  label?: string;
  items: {
    to: string;
    label: string;
    icon: React.ReactNode;
  }[];
}

export const ROUTE_DESCRIPTIONS: Record<string, string> = {
  '/ops': 'Bảng điều khiển tổng hợp công việc hôm nay, cảnh báo việc cần xử lý và lối tắt thao tác nhanh.',
  '/crm/customers': 'Quản lý thông tin nhà máy/khách hàng và các đơn tuyển dụng đang mở.',
  '/crm/jds': 'Soạn thảo, gửi duyệt và theo dõi các phiên bản tin tuyển dụng (JD).',
  '/web-publications': 'Đăng và quản lý tin tuyển dụng hiển thị trên trang tuyển dụng công khai.',
  '/vms/partners': 'Quản lý đối tác cung ứng, mức phí nhận việc, giao chỉ tiêu và ứng viên giới thiệu.',
  '/vms/disputes': 'Xử lý các trường hợp trùng nguồn ứng viên giữa các đối tác và quyết định giữ/trả phí.',
  '/ats/intake': 'Tiếp nhận hồ sơ ứng viên mới từ các nguồn và gắn vào đơn tuyển phù hợp.',
  '/job-fit': 'Đánh giá mức độ phù hợp của ứng viên so với yêu cầu của từng đơn tuyển.',
  '/ats/pipeline': 'Theo dõi tiến độ phỏng vấn, chọn lọc và chuyển vòng cho ứng viên.',
  '/passport': 'Quản lý hồ sơ cá nhân, giấy tờ tùy thân và trạng thái xác minh của ứng viên.',
  '/ats/d1': 'Xác nhận ứng viên đi làm ngày đầu (D1) và đối chiếu chứng từ.',
  '/employment/dx': 'Theo dõi lịch kiểm tra và trạng thái làm việc của người lao động sau khi nhận việc.',
  '/employment/k03': 'Kiểm tra và đối soát các trường hợp đủ 30 ngày làm việc (mốc K03).',
  '/employment/support': 'Tiếp nhận và xử lý các yêu cầu hỗ trợ, sự cố của người lao động.',
  '/commercial/contracts': 'Quản lý hợp đồng, điều khoản thương mại và bảng phí áp dụng.',
  '/commercial/charges': 'Theo dõi các khoản phí cần thu, trạng thái thanh toán và đối soát công nợ.',
  '/commercial/costs': 'Ghi nhận và theo dõi chi phí vận hành theo từng kỳ.',
  '/commercial/period-lock': 'Chốt sổ dữ liệu tài chính và vận hành cuối kỳ để đảm bảo toàn vẹn số liệu.',
  '/crm/catalogs': 'Quản lý danh mục dùng chung, khu vực (Hub) và chỉ tiêu vận hành.',
  '/admin/rbac': 'Phân quyền vai trò và phạm vi truy cập khu vực cho nhân sự.',
  '/admin/pii': 'Cấu hình và kiểm soát bảo mật thông tin cá nhân của ứng viên.',
  '/admin/integrations': 'Theo dõi trạng thái đồng bộ dữ liệu với các hệ thống liên quan.',
  '/admin/audit': 'Tra cứu lịch sử thao tác và thay đổi dữ liệu trong hệ thống.',
};

interface NavigationGuideModalProps {
  open: boolean;
  onClose: () => void;
  roleName: string;
  roleId: string;
  groups: GuideNavGroup[];
}

export const NavigationGuideModal: React.FC<NavigationGuideModalProps> = ({
  open,
  onClose,
  roleName,
  roleId,
  groups,
}) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'steps' | 'pages'>('steps');
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setTab('steps');
      setStepIndex(0);
    }
  }, [open, roleId]);

  const allItems = groups.flatMap((g) => g.items);
  const quickActionItems = allItems.filter((i) => i.to !== '/ops').slice(0, 4);

  const handleGoTo = (path: string) => {
    navigate(path);
    onClose();
  };

  const steps = [
    {
      title: '1. Làm quen thanh điều hướng bên trái',
      subtitle: 'Thu gọn gọn gàng, di chuột là tự mở rộng.',
      content: (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 space-y-2.5 text-xs text-[#1E3A8A]">
            <div className="flex items-start gap-2.5">
              <PanelLeftOpen className="w-4 h-4 mt-0.5 shrink-0 text-[#1D5CE5]" />
              <p>
                Khi bấm <strong>Thu gọn menu</strong>, chỉ cần <strong>di chuột vào các biểu tượng</strong> là menu tự sổ ra. Bấm chọn trang xong, menu sẽ <strong>tự thu vào</strong> để nhường không gian làm việc.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <MousePointerClick className="w-4 h-4 mt-0.5 shrink-0 text-[#1D5CE5]" />
              <p>
                Bất kỳ lúc nào bị rối hoặc muốn quay về màn hình chính, hãy bấm vào <strong>logo NEVANTA</strong> ở góc trên bên trái để về trang <strong>Tổng quan hôm nay (/ops)</strong>.
              </p>
            </div>
          </div>
          <p className="text-xs text-[#64748B]">
            <strong>Gợi ý thao tác:</strong> Bạn có thể bấm vào tiêu đề từng nhóm (như <em>Đơn tuyển & Nguồn</em>, <em>Tuyển dụng & Đánh giá</em>) để mở hoặc đóng bớt cho dễ nhìn.
          </p>
        </div>
      ),
    },
    {
      title: '2. Bắt đầu công việc hằng ngày',
      subtitle: 'Ưu tiên các mục có số thông báo màu cam.',
      content: (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 space-y-2 text-xs text-[#92400E]">
            <p className="font-semibold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#D97706]" />
              Dấu hiệu việc cần xử lý ngay
            </p>
            <p>
              Các nhãn số màu cam (ví dụ{' '}
              <span className="inline-flex min-w-[20px] h-5 px-1.5 rounded-full bg-[#F59E0B] text-[#0F172A] text-[11px] font-bold items-center justify-center align-middle mx-0.5">
                3
              </span>
              ) bên cạnh tên menu cho biết số hồ sơ/đề xuất đang chờ bạn duyệt hoặc kiểm tra.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F172A]">Trang Tổng quan hôm nay (/ops)</p>
              <p className="text-[11px] text-[#64748B]">
                Xem danh sách việc cần làm hôm nay và chuyển nhanh đến từng mục.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleGoTo('/ops')}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Mở /ops
            </Button>
          </div>
        </div>
      ),
    },
    {
      title: '3. Gợi ý thao tác nhanh cho vai trò của bạn',
      subtitle: `Chọn một trang bên dưới để đi tới và bắt đầu ngay (${roleId}).`,
      content: (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {quickActionItems.map((item) => (
              <button
                key={item.to}
                type="button"
                onClick={() => handleGoTo(item.to)}
                className="text-left rounded-xl border border-[#E2E8F0] bg-white hover:border-[#93C5FD] hover:bg-[#F8FAFC] p-3 transition-colors flex flex-col justify-between gap-2 cursor-pointer group"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#1D5CE5] flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F172A] group-hover:text-[#1D5CE5] truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-[#64748B] leading-relaxed mt-0.5 line-clamp-2">
                      {ROUTE_DESCRIPTIONS[item.to] ?? 'Trang chức năng vận hành hệ thống.'}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D5CE5]">
                  Đi tới trang này
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B]">
            <strong>Mẹo trong mỗi trang:</strong> Bấm vào <strong>một dòng trong bảng</strong> để mở bảng chi tiết ở bên phải. Dùng ô tìm kiếm và bộ lọc khu vực ở phía trên để tìm nhanh dữ liệu.
          </p>
        </div>
      ),
    },
  ];

  const isLastStep = stepIndex === steps.length - 1;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Hướng dẫn sử dụng — ${roleName}`}
      subtitle={`Chỉ dẫn thao tác và danh sách trang dành cho vai trò ${roleId}.`}
      size="lg"
      footer={
        tab === 'steps' ? (
          <div className="w-full flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {steps.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Bước ${i + 1}`}
                  onClick={() => setStepIndex(i)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    i === stepIndex ? 'w-6 bg-[#1D5CE5]' : 'w-2 bg-[#CBD5E1] hover:bg-[#94A3B8]'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              {stepIndex > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setStepIndex((s) => s - 1)}
                  icon={<ChevronLeft className="w-3.5 h-3.5" />}
                >
                  Quay lại
                </Button>
              )}
              {isLastStep ? (
                <Button variant="primary" size="sm" onClick={onClose}>
                  Bắt đầu làm việc
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setStepIndex((s) => s + 1)}
                  icon={<ChevronRight className="w-3.5 h-3.5" />}
                >
                  Tiếp theo
                </Button>
              )}
            </div>
          </div>
        ) : (
          <Button variant="primary" onClick={onClose}>
            Đã hiểu, đóng hướng dẫn
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {/* Mode Switcher */}
        <div className="inline-flex p-1 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setTab('steps')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'steps'
                ? 'bg-white text-[#1D5CE5] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Chỉ dẫn từng bước
          </button>
          <button
            type="button"
            onClick={() => setTab('pages')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'pages'
                ? 'bg-white text-[#1D5CE5] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Tất cả trang ({allItems.length})
          </button>
        </div>

        {tab === 'steps' ? (
          <div className="space-y-2.5">
            <div>
              <h4 className="text-sm font-bold text-[#0F172A]">{steps[stepIndex].title}</h4>
              <p className="text-xs text-[#64748B] mt-0.5">{steps[stepIndex].subtitle}</p>
            </div>
            {steps[stepIndex].content}
            <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] pt-1">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>
                Bạn có thể mở lại hướng dẫn này bất kỳ lúc nào từ nút <strong>Hướng dẫn menu</strong> ở cuối thanh điều hướng.
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {groups.map((group) => (
              <div key={group.id} className="space-y-1.5">
                {group.label && (
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">
                    {group.label}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {group.items.map((item) => (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => handleGoTo(item.to)}
                      className="text-left rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#93C5FD] hover:bg-white p-2.5 flex items-start gap-2.5 transition-colors cursor-pointer group"
                    >
                      <div className="w-7 h-7 rounded-md bg-white border border-[#E2E8F0] text-[#1D5CE5] flex items-center justify-center shrink-0 mt-0.5">
                        {item.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#0F172A] group-hover:text-[#1D5CE5] truncate">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-[#64748B] leading-relaxed mt-0.5">
                          {ROUTE_DESCRIPTIONS[item.to] ?? 'Trang chức năng phục vụ vận hành hệ thống.'}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
