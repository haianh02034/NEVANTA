import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LifeBuoy, MailCheck, ShieldAlert, ShieldCheck } from 'lucide-react';

export const RecoverySupportPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-xl">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F1D3D] flex items-center justify-center shrink-0">
              <LifeBuoy className="w-5 h-5 text-[#60A5FA]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A] leading-tight">
                Hỗ trợ khôi phục tài khoản
              </h1>
              <p className="text-xs text-[#64748B] mt-0.5">
                Hướng dẫn khi không truy cập được email công việc hoặc không tự đặt lại được mật khẩu
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <div className="space-y-1 leading-relaxed">
              <p className="font-semibold">Nguyên tắc bảo mật bắt buộc</p>
              <p>
                Bộ phận IT Admin (ACT-14) <strong>không bao giờ</strong> yêu cầu bạn gửi mật khẩu cũ,
                mã OTP 8 chữ số hoặc mã TOTP 6 chữ số qua điện thoại, Zalo hay email.
              </p>
            </div>
          </div>

          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <MailCheck className="w-4 h-4 text-[#1D5CE5]" />
              Các trường hợp cần liên hệ IT Admin (ACT-14)
            </h2>
            <ul className="space-y-2 text-xs text-[#475569] leading-relaxed list-disc pl-5">
              <li>Không còn truy cập được vào hộp thư email công việc đã đăng ký.</li>
              <li>Tài khoản chỉ đăng nhập qua <strong>SSO</strong> (không dùng mật khẩu nội bộ Supabase).</li>
              <li>Tài khoản <strong>được mời nhưng chưa kích hoạt</strong> lần đầu.</li>
              <li>Tài khoản dịch vụ (<code>SERVICE</code> / <code>SYSTEM</code>) hoặc bị khóa tạm thời.</li>
              <li>Vai trò bắt buộc MFA nhưng chưa đăng ký ứng dụng xác thực (<strong>TOTP</strong>) hoặc bị mất thiết bị xác thực.</li>
            </ul>
          </section>

          <section className="space-y-2.5 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#15803D]" />
              Thông tin cần chuẩn bị khi mở yêu cầu
            </h2>
            <ol className="space-y-1.5 text-xs text-[#475569] leading-relaxed list-decimal pl-5">
              <li>Họ tên, mã nhân viên / vai trò hiện tại và Hub đang làm việc.</li>
              <li>Email công việc liên kết với tài khoản NEVANTA.</li>
              <li>Xác nhận của quản lý trực tiếp hoặc Trưởng dự án (ACT-12) nếu mất email / mất thiết bị MFA.</li>
              <li>Thời điểm gặp sự cố (không đính kèm ảnh chụp chứa mã OTP hoặc mật khẩu).</li>
            </ol>
          </section>

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/auth/reset-password"
              className="flex-1 h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              Thử khôi phục lại
            </Link>
            <Link
              to="/"
              className="flex-1 h-10 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay về đăng nhập
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecoverySupportPage;
