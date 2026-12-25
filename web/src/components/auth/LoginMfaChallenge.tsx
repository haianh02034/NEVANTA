import React, { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { isValidTotp, sanitizeTotpInput } from '../../lib/recovery';

interface LoginMfaChallengeProps {
  factors: Array<{ id: string; friendlyName?: string }>;
  onVerified: () => void;
  onSignOut: () => Promise<void>;
}

export const LoginMfaChallenge: React.FC<LoginMfaChallengeProps> = ({
  factors,
  onVerified,
  onSignOut,
}) => {
  const [selectedFactorId, setSelectedFactorId] = useState(factors[0]?.id ?? '');
  const [totpCode, setTotpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedFactorId || !isValidTotp(totpCode)) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số TOTP từ ứng dụng xác thực.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: selectedFactorId,
        code: totpCode,
      });
      if (error) {
        setErrorMsg('Mã TOTP không hợp lệ hoặc đã hết hạn.');
        setTotpCode('');
        return;
      }
      setTotpCode('');
      onVerified();
    } catch {
      setErrorMsg('Không thể xác minh MFA. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 max-w-md w-full space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F1D3D] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#60A5FA]" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A] leading-tight">
              Xác thực hai lớp (TOTP)
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Nhập mã 6 chữ số từ ứng dụng xác thực để tiếp tục
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-[#FEECEE] border border-[#FECDD3] text-xs font-medium text-[#C92A3E]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {factors.length > 1 && (
            <div>
              <label
                htmlFor="login-mfa-factor"
                className="block text-xs font-semibold text-[#334155] mb-1.5"
              >
                Thiết bị xác thực
              </label>
              <select
                id="login-mfa-factor"
                value={selectedFactorId}
                onChange={(e) => setSelectedFactorId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
              >
                {factors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.friendlyName || f.id}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="login-mfa-totp"
              className="block text-xs font-semibold text-[#334155] mb-1.5"
            >
              Mã TOTP 6 chữ số
            </label>
            <input
              id="login-mfa-totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(sanitizeTotpInput(e.target.value))}
              placeholder="123456"
              className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono tracking-[0.25em] text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void onSignOut()}
              className="flex-1 h-10 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#334155] cursor-pointer disabled:opacity-60"
            >
              Đăng xuất
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Xác nhận
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LoginMfaChallenge;
