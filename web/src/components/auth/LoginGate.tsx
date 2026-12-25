import React, { Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Mail, KeyRound, ShieldAlert, LogOut, Globe, ArrowRight, Loader2 } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { isUatSwitcherEnabled, supabase } from '../../lib/supabase';

const LoginMfaChallenge = React.lazy(() => import('./LoginMfaChallenge'));

export const LoginGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    session,
    authLoading,
    isAuthenticated,
    actorContext,
    roles,
    signIn,
    signOut,
    setRole,
  } = useNevantaStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // TOTP MFA challenge state (fail-closed: never enter children if AAL2 is required)
  const [mfaChecking, setMfaChecking] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaFactors, setMfaFactors] = useState<Array<{ id: string; friendlyName?: string }>>([]);

  const showUatQuickLogin = isUatSwitcherEnabled();

  useEffect(() => {
    let active = true;
    const checkMfa = async () => {
      if (!isAuthenticated || !session) {
        if (active) {
          setMfaRequired(false);
          setMfaFactors([]);
        }
        return;
      }

      const mfaApi = supabase?.auth?.mfa;
      if (
        !mfaApi ||
        typeof mfaApi.getAuthenticatorAssuranceLevel !== 'function' ||
        typeof mfaApi.listFactors !== 'function'
      ) {
        return;
      }

      setMfaChecking(true);
      try {
        const { data: aalData } = await mfaApi.getAuthenticatorAssuranceLevel();
        if (!active) return;

        if (aalData?.currentLevel === 'aal1' && aalData?.nextLevel === 'aal2') {
          const { data: factorData } = await mfaApi.listFactors();
          if (!active) return;
          const verifiedTotp = (factorData?.totp ?? [])
            .filter((f) => f.status === 'verified')
            .map((f) => ({ id: f.id, friendlyName: f.friendly_name || undefined }));

          if (verifiedTotp.length > 0) {
            setMfaFactors(verifiedTotp);
            setMfaRequired(true);
            return;
          }
        }
        setMfaRequired(false);
      } catch {
        // Keep current gate state if MFA check fails
      } finally {
        if (active) setMfaChecking(false);
      }
    };

    void checkMfa();
    return () => {
      active = false;
    };
  }, [isAuthenticated, session?.access_token]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm px-8 py-10 text-center max-w-sm w-full">
          <Loader2 className="w-8 h-8 text-[#1D5CE5] animate-spin mx-auto" />
          <p className="mt-4 text-sm font-semibold text-[#0F172A]">
            Đang kiểm tra phiên đăng nhập...
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Kết nối bảo mật tới NEVANTA Cloud
          </p>
        </div>
      </div>
    );
  }

  // Authenticated session whose RBAC role was revoked or unmapped (TC-U11-05)
  if (session && actorContext && (actorContext.roleId === 'REVOKED' || actorContext.roleId === 'UNMAPPED')) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#FECDD3] shadow-sm p-6 sm:p-8 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#FEECEE] text-[#C92A3E] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#0F172A]">
            Tài khoản đã bị thu hồi quyền truy cập
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Phiên làm việc của <span className="font-semibold">{actorContext.email || session.user.email}</span> hiện
            không có vai trò hoạt động (<code className="text-xs font-mono">{actorContext.roleId}</code>). Vui lòng liên hệ
            Trưởng dự án (ACT-12) hoặc IT Admin (ACT-14).
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => void signOut()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F1D3D] hover:bg-[#17284E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Đăng xuất
            </button>
            <Link
              to="/careers"
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] inline-flex items-center justify-center gap-2"
            >
              <Globe className="w-4 h-4 text-[#1D5CE5]" />
              Cổng Tuyển dụng Công khai
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isAuthenticated && mfaChecking) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm px-8 py-10 text-center max-w-sm w-full">
          <Loader2 className="w-8 h-8 text-[#1D5CE5] animate-spin mx-auto" />
          <p className="mt-4 text-sm font-semibold text-[#0F172A]">
            Đang kiểm tra xác thực hai lớp (MFA)...
          </p>
        </div>
      </div>
    );
  }

  if (isAuthenticated && mfaRequired) {
    return (
      <Suspense fallback={null}>
        <LoginMfaChallenge
          factors={mfaFactors}
          onVerified={() => setMfaRequired(false)}
          onSignOut={signOut}
        />
      </Suspense>
    );
  }

  if (isAuthenticated) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await signIn(email, password);
      if (!res.ok) {
        setErrorMsg(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (profileId: string) => {
    setErrorMsg(null);
    setSwitchingId(profileId);
    try {
      const res = await setRole(profileId);
      if (!res.ok) {
        setErrorMsg(res.message);
      }
    } finally {
      setSwitchingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className={`mx-auto w-full ${showUatQuickLogin ? 'max-w-5xl' : 'max-w-md'}`}>
        <div className={`grid gap-6 ${showUatQuickLogin ? 'lg:grid-cols-12 items-start' : ''}`}>
          {/* Standard Email + Password Login Card */}
          <div className={`bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 ${showUatQuickLogin ? 'lg:col-span-5' : ''}`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#0F1D3D] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#60A5FA]" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[#0F172A] leading-tight">
                  NEVANTA L3 Workbench
                </h1>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Đăng nhập cổng vận hành nội bộ (RBAC 5 chiều)
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-[#FEECEE] border border-[#FECDD3] text-xs font-medium text-[#C92A3E]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Email công việc
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ops-huu@nevanta.vn"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#334155]">
                    Mật khẩu
                  </label>
                  <Link
                    to="/auth/reset-password"
                    className="text-xs font-semibold text-[#1D5CE5] hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang đăng nhập...
                  </>
                ) : (
                  <>
                    Đăng nhập hệ thống
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
              <span className="text-[#64748B]">Ứng viên tìm việc?</span>
              <Link
                to="/careers"
                className="font-semibold text-[#1D5CE5] hover:underline inline-flex items-center gap-1"
              >
                <Globe className="w-3.5 h-3.5" />
                Mở Cổng Tuyển dụng Công khai
              </Link>
            </div>
          </div>

          {/* Local UAT Quick Role Switcher (strictly gated by VITE_ENABLE_UAT_SWITCHER=true) */}
          {showUatQuickLogin && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E2E8F0]">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Đăng nhập nhanh tài khoản UAT (Môi trường kiểm thử)
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Thực thi đăng nhập Supabase Auth thật (JWT + RLS server-side theo từng vai trò &amp; Hub).
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#FEF6E4] border border-[#F4D58D] text-[11px] font-semibold text-[#A16207] shrink-0">
                  UAT Local
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                {roles.map((r) => {
                  const busy = switchingId === r.profileId;
                  return (
                    <button
                      key={r.profileId}
                      type="button"
                      disabled={Boolean(switchingId) || submitting}
                      onClick={() => void handleQuickLogin(r.profileId)}
                      className="text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#1D5CE5] hover:bg-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A] truncate">
                          {r.roleNameVi}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-[#1D5CE5] shrink-0">
                          {busy ? '...' : r.roleId}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-0.5 truncate">
                        {r.userName} · {r.email}
                      </p>
                      <p className="text-[10px] text-[#64748B] mt-0.5 truncate">
                        Phạm vi: {r.hubScope.join(', ')} {r.readOnly ? '· Chỉ xem' : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
