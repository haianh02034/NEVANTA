import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Globe, Menu, X } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { locale, setLocale } = useNevantaStore();
  const isVi = locale === 'vi';

  const [isScrolled, setIsScrolled] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');

  const navItems = [
    { href: '#about', id: 'about', label: isVi ? 'Giới thiệu' : 'About' },
    { href: '#positions', id: 'positions', label: isVi ? 'Vị trí tuyển dụng' : 'Positions' },
    { href: '#apply', id: 'apply', label: isVi ? 'Ứng tuyển' : 'Apply' },
    { href: '#process', id: 'process', label: isVi ? 'Quy trình' : 'Process' },
    { href: '#feedback', id: 'feedback', label: isVi ? 'Đánh giá' : 'Feedback' },
  ];

  // Machin Header Scroll Trigger: transparent over Hero -> #F6F6F6 pinned bar on scroll
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 40);
      setShowBackTop(y > 520);

      // Scroll spy for active nav item
      const ids = ['feedback', 'process', 'apply', 'positions', 'about'];
      let current = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 140) {
            current = id;
            break;
          }
        }
      }
      setActiveSection(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const solidHeader = isScrolled || mobileMenuOpen;

  return (
    <div className="font-machin min-h-screen bg-[#FFFFFF] text-[#1B1B1B] flex flex-col overflow-x-hidden">
      {/* Machin-style Fixed Pinned Header (Desktop Transparent -> Desktop BG #F6F6F6) */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ease-[cubic-bezier(0.44,0,0.56,1)] ${
          solidHeader
            ? 'bg-[#F6F6F6]/95 backdrop-blur-md border-b border-[#E4E4E4] shadow-[0_4px_24px_rgba(27,27,27,0.06)]'
            : 'bg-transparent border-b border-[#F6F6F6]/20'
        }`}
      >
        <div className="max-w-[1440px] mx-auto h-[75px] px-5 sm:px-8 lg:px-14 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link
            to="/careers"
            onClick={() => {
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-3 min-w-0 cursor-pointer group"
          >
            <div
              className={`w-9 h-9 flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-[1.04] ${
                solidHeader ? 'bg-[#064FBC]' : 'bg-[#FFFFFF]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <rect
                  x="4"
                  y="4"
                  width="6.5"
                  height="6.5"
                  fill={solidHeader ? '#FFFFFF' : '#064FBC'}
                />
                <rect
                  x="13.5"
                  y="4"
                  width="6.5"
                  height="6.5"
                  fill={solidHeader ? '#FFFFFF' : '#064FBC'}
                  fillOpacity="0.5"
                />
                <rect
                  x="4"
                  y="13.5"
                  width="6.5"
                  height="6.5"
                  fill={solidHeader ? '#FFFFFF' : '#064FBC'}
                  fillOpacity="0.5"
                />
                <rect
                  x="13.5"
                  y="13.5"
                  width="6.5"
                  height="6.5"
                  fill={solidHeader ? '#FFFFFF' : '#064FBC'}
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p
                className={`text-[16px] font-bold tracking-[-0.03em] leading-none transition-colors duration-300 ${
                  solidHeader ? 'text-[#1B1B1B]' : 'text-[#FFFFFF]'
                }`}
              >
                NEVANTA
              </p>
              <p
                className={`font-machin-mono text-[10px] uppercase tracking-[0.12em] mt-1 truncate transition-colors duration-300 ${
                  solidHeader ? 'text-[#666666]' : 'text-[#F6F6F6]/75'
                }`}
              >
                {isVi ? 'Tuyển dụng Công nghiệp' : 'Industrial Workforce'}
              </p>
            </div>
          </Link>

          {/* Center Nav Links with Active Section Indicator */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`relative py-1 text-[13px] font-medium transition-colors duration-200 ${
                    solidHeader
                      ? isActive
                        ? 'text-[#064FBC]'
                        : 'text-[#1B1B1B]/80 hover:text-[#064FBC]'
                      : isActive
                      ? 'text-[#FFFFFF]'
                      : 'text-[#F6F6F6]/80 hover:text-[#FFFFFF]'
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute left-0 right-0 -bottom-0.5 h-[2px] transition-all duration-300 ${
                      isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                    } ${solidHeader ? 'bg-[#064FBC]' : 'bg-[#FFFFFF]'}`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* VI | EN Toggle */}
            <div
              className={`hidden sm:inline-flex items-center border p-0.5 transition-colors duration-300 ${
                solidHeader
                  ? 'border-[#E4E4E4] bg-[#FFFFFF]'
                  : 'border-[#F6F6F6]/30 bg-[#1B1B1B]/20'
              }`}
            >
              <button
                type="button"
                onClick={() => setLocale('vi')}
                className={`min-h-[32px] px-2.5 text-[11px] font-machin-mono font-medium uppercase tracking-wider transition-colors duration-200 inline-flex items-center gap-1 cursor-pointer ${
                  locale === 'vi'
                    ? solidHeader
                      ? 'bg-[#1B1B1B] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] text-[#064FBC]'
                    : solidHeader
                    ? 'text-[#666666] hover:text-[#1B1B1B]'
                    : 'text-[#F6F6F6]/80 hover:text-[#FFFFFF]'
                }`}
              >
                <Globe className="w-3 h-3" />
                VI
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`min-h-[32px] px-2.5 text-[11px] font-machin-mono font-medium uppercase tracking-wider transition-colors duration-200 cursor-pointer ${
                  locale === 'en'
                    ? solidHeader
                      ? 'bg-[#1B1B1B] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] text-[#064FBC]'
                    : solidHeader
                    ? 'text-[#666666] hover:text-[#1B1B1B]'
                    : 'text-[#F6F6F6]/80 hover:text-[#FFFFFF]'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              to="/ops"
              className={`machin-btn-arrow-up min-h-[38px] px-3.5 sm:px-4 text-[12px] font-semibold tracking-[-0.01em] inline-flex items-center gap-1.5 transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                solidHeader
                  ? 'bg-[#064FBC] hover:bg-[#053E96] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] hover:bg-[#F6F6F6] text-[#1B1B1B]'
              }`}
            >
              <span className="hidden sm:inline">
                {isVi ? 'Cổng nội bộ L3' : 'Internal L3'}
              </span>
              <span className="sm:hidden">{isVi ? 'Nội bộ' : 'L3'}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </Link>

            {/* Mobile Drawer Trigger (Machin Phone -> Phone Opened) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className={`lg:hidden w-9 h-9 inline-flex items-center justify-center border transition-colors cursor-pointer ${
                solidHeader
                  ? 'border-[#E4E4E4] text-[#1B1B1B] bg-[#FFFFFF]'
                  : 'border-[#F6F6F6]/30 text-[#FFFFFF] bg-[#1B1B1B]/20'
              }`}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Panel */}
        <div
          className={`lg:hidden overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.44,0,0.56,1)] bg-[#F6F6F6] border-t border-[#E4E4E4] ${
            mobileMenuOpen ? 'max-h-[420px] opacity-100' : 'max-h-0 opacity-0 border-t-0'
          }`}
        >
          <div className="px-5 py-5 space-y-4">
            <nav className="flex flex-col divide-y divide-[#E4E4E4]" aria-label="Mobile">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`py-3 text-[14px] font-semibold flex items-center justify-between ${
                    activeSection === item.id ? 'text-[#064FBC]' : 'text-[#1B1B1B]'
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#9E9E9E]" />
                </a>
              ))}
            </nav>

            <div className="pt-2 flex items-center justify-between gap-3">
              <span className="font-machin-mono text-[11px] uppercase tracking-wider text-[#666666]">
                {isVi ? 'Ngôn ngữ' : 'Language'}
              </span>
              <div className="inline-flex items-center border border-[#E4E4E4] bg-[#FFFFFF] p-0.5">
                <button
                  type="button"
                  onClick={() => setLocale('vi')}
                  className={`px-3 py-1 text-[11px] font-machin-mono uppercase ${
                    locale === 'vi' ? 'bg-[#1B1B1B] text-[#FFFFFF]' : 'text-[#666666]'
                  }`}
                >
                  VI
                </button>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={`px-3 py-1 text-[11px] font-machin-mono uppercase ${
                    locale === 'en' ? 'bg-[#1B1B1B] text-[#FFFFFF]' : 'text-[#666666]'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Full-bleed main container so Hero goes seamlessly under the transparent fixed header */}
      <main className="flex-1 w-full min-w-0">{children}</main>

      {/* Machin-style Dark Industrial Footer (#1B1B1B) */}
      <footer className="bg-[#1B1B1B] text-[#F6F6F6] border-t border-[#F6F6F6]/15">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 py-14 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#F6F6F6]/15">
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-[#064FBC] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
                    <rect x="4" y="4" width="6.5" height="6.5" fill="#FFFFFF" />
                    <rect x="13.5" y="4" width="6.5" height="6.5" fill="#FFFFFF" fillOpacity="0.55" />
                    <rect x="4" y="13.5" width="6.5" height="6.5" fill="#FFFFFF" fillOpacity="0.55" />
                    <rect x="13.5" y="13.5" width="6.5" height="6.5" fill="#FFFFFF" />
                  </svg>
                </div>
                <span className="text-[18px] font-bold tracking-[-0.03em] text-[#FFFFFF]">
                  NEVANTA
                </span>
              </div>
              <p className="text-[13px] leading-relaxed text-[#9E9E9E] max-w-md">
                {isVi
                  ? 'Nền tảng tuyển dụng & vận hành nhân lực công nghiệp chính thức thuộc NECIMATECH GROUP. Kết nối trực tiếp người lao động với các khu công nghiệp trọng điểm tại Hải Phòng và Quảng Ninh.'
                  : 'Official industrial recruitment & workforce operations portal by NECIMATECH GROUP. Connecting skilled workers directly with key industrial parks in Hai Phong and Quang Ninh.'}
              </p>
              <div className="inline-flex items-center gap-2 font-machin-mono text-[11px] uppercase tracking-[0.08em] text-[#F6F6F6]/70 border border-[#F6F6F6]/20 px-3 py-1.5">
                <span className="w-1.5 h-1.5 bg-[#064FBC]" />
                {isVi ? 'Cam kết bảo mật thông tin ứng viên' : 'Candidate Data Privacy Guaranteed'}
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="font-machin-mono text-[11px] uppercase tracking-[0.12em] text-[#9E9E9E]">
                {isVi ? 'Khu vực vận hành' : 'Operating Hubs'}
              </p>
              <ul className="space-y-2 text-[13px] text-[#F6F6F6]/85">
                <li>{isVi ? 'Hub Đông Hải Phòng (VSIP · Đình Vũ)' : 'East Hai Phong Hub (VSIP · Dinh Vu)'}</li>
                <li>{isVi ? 'Hub Tây Hải Phòng (Tràng Duệ)' : 'West Hai Phong Hub (Trang Due)'}</li>
                <li>{isVi ? 'Hub Quảng Yên (Sông Khoai)' : 'Quang Yen Hub (Song Khoai)'}</li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <p className="font-machin-mono text-[11px] uppercase tracking-[0.12em] text-[#9E9E9E]">
                {isVi ? 'Điều hướng' : 'Navigation'}
              </p>
              <ul className="space-y-2 text-[13px] text-[#F6F6F6]/85">
                {navItems.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="hover:text-[#FFFFFF] transition-colors duration-150"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <p className="font-machin-mono text-[11px] uppercase tracking-[0.12em] text-[#9E9E9E]">
                {isVi ? 'Hệ thống' : 'Platform'}
              </p>
              <ul className="space-y-2 text-[13px] text-[#F6F6F6]/85">
                <li>
                  <Link to="/ops" className="hover:text-[#FFFFFF] inline-flex items-center gap-1">
                    {isVi ? 'Cổng nội bộ L3' : 'Internal L3 Workbench'}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </li>
                <li className="text-[#9E9E9E] text-xs">
                  {isVi ? 'Ứng tuyển trực tiếp, không cần tài khoản' : 'Apply directly, no account needed'}
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[#9E9E9E]">
            <p>
              {isVi
                ? '© 2027 NEVANTA — NECIMATECH GROUP. Bảo lưu mọi quyền.'
                : '© 2027 NEVANTA — NECIMATECH GROUP. All rights reserved.'}
            </p>
            <p className="font-machin-mono text-[11px] tracking-wider uppercase text-[#9E9E9E]">
              {isVi ? 'Đông HP · Tây HP · Quảng Yên' : 'East HP · West HP · Quang Yen'}
            </p>
          </div>
        </div>
      </footer>

      {/* Floating Back-to-Top Button */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label={isVi ? 'Lên đầu trang' : 'Back to top'}
        className={`fixed bottom-6 right-6 z-30 w-11 h-11 bg-[#1B1B1B] hover:bg-[#064FBC] text-[#FFFFFF] border border-[#F6F6F6]/20 shadow-lg inline-flex items-center justify-center transition-all duration-300 cursor-pointer ${
          showBackTop
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <ArrowUp className="w-4 h-4" />
      </button>
    </div>
  );
};
