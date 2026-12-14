import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Globe } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { locale, setLocale } = useNevantaStore();

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col overflow-x-hidden">
      <header className="h-16 bg-white border-b border-[#E2E8F0] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <Link to="/careers" className="flex items-center gap-2.5 min-w-0 cursor-pointer">
            <div className="w-9 h-9 rounded-lg bg-[#0F1D3D] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="3.5" fill="#60A5FA" />
                <circle cx="16" cy="8" r="3.5" fill="#3B82F6" />
                <circle cx="8" cy="16" r="3.5" fill="#2563EB" />
                <circle cx="16" cy="16" r="3.5" fill="#93C5FD" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[14px] sm:text-[15px] font-bold text-[#0F172A] leading-4 truncate">
                NEVANTA Careers
              </p>
              <p className="hidden sm:block text-[11px] text-[#64748B] mt-0.5 truncate">
                {locale === 'vi'
                  ? 'Cổng Tuyển dụng Chính thức · Đông HP · Tây HP · Quảng Yên'
                  : 'Official Recruitment Portal · Hai Phong & Quang Yen'}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* VI | EN Language Pill Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setLocale('vi')}
                className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 inline-flex items-center gap-1 cursor-pointer ${
                  locale === 'vi'
                    ? 'bg-[#1D5CE5] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Globe className="w-3 h-3" />
                VI
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                  locale === 'en'
                    ? 'bg-[#1D5CE5] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              to="/ops"
              className="min-h-[38px] px-2.5 sm:px-3.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 transition-colors duration-200 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              <span className="hidden sm:inline">
                {locale === 'vi' ? 'Cổng nội bộ L3' : 'Internal L3 Workbench'}
              </span>
              <span className="sm:hidden">{locale === 'vi' ? 'Nội bộ' : 'Admin'}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 min-w-0">
        {children}
      </main>

      <footer className="bg-white border-t border-[#E2E8F0] py-4 px-4 sm:px-6 text-center text-xs text-[#64748B]">
        {locale === 'vi'
          ? '© 2027 NEVANTA — NECIMATECH GROUP · Bảo vệ dữ liệu cá nhân theo chuẩn I18 (Không yêu cầu đăng nhập ứng viên Giai đoạn 1).'
          : '© 2027 NEVANTA — NECIMATECH GROUP · Personal Data Protection I18 Compliant (No candidate login required in Phase 1).'}
      </footer>
    </div>
  );
};
