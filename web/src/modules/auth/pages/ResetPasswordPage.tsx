import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  SESSION_REVOKED_PENDING_MESSAGE,
  UNIFORM_RECOVERY_MESSAGE,
  cancelPasswordRecovery,
  completePasswordRecovery,
  isValidEmail,
  isValidNewPassword,
  isValidOtp,
  isValidTotp,
  requestPasswordRecovery,
  sanitizeOtpInput,
  sanitizeTotpInput,
  verifyRecoveryMfa,
  verifyRecoveryOtp,
  type MfaFactorOption,
} from '../../../lib/recovery';

type Step = 'request' | 'verify' | 'mfa' | 'complete' | 'done';

export const ResetPasswordPage: React.FC = () => {
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaFactors, setMfaFactors] = useState<MfaFactorOption[]>([]);
  const [selectedFactorId, setSelectedFactorId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [sessionRevoked, setSessionRevoked] = useState<boolean>(true);
  const [doneMessage, setDoneMessage] = useState<string>('');

  // Cloudflare Turnstile (reuses CareersPortalPage explicit render pattern)
  const turnstileSiteKey =
    (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || '';
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (step !== 'request' || !turnstileSiteKey || typeof window === 'undefined') {
      setTurnstileToken('');
      return;
    }

    type TurnstileApi = {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback': () => void;
          'error-callback': () => void;
        }
      ) => string;
      remove?: (widgetId: string) => void;
    };

    const getTurnstile = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

    const mountWidget = () => {
      const api = getTurnstile();
      const el = turnstileContainerRef.current;
      if (!api || !el || turnstileWidgetIdRef.current) return;
      turnstileWidgetIdRef.current = api.render(el, {
        sitekey: turnstileSiteKey,
        callback: (token: string) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    };

    if (getTurnstile()) {
      mountWidget();
    } else {
      const scriptId = 'cf-turnstile-script';
      let script = document.getElementById(scriptId) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', mountWidget);
      return () => {
        script?.removeEventListener('load', mountWidget);
        if (turnstileWidgetIdRef.current) {
          getTurnstile()?.remove?.(turnstileWidgetIdRef.current);
          turnstileWidgetIdRef.current = null;
        }
      };
    }

    return () => {
      if (turnstileWidgetIdRef.current) {
        getTurnstile()?.remove?.(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [step, turnstileSiteKey]);

  const clearSensitiveFields = () => {
    setOtp('');
    setTotpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setTurnstileToken('');
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isValidEmail(email)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    const isProd = Boolean(import.meta.env.PROD);
    if ((turnstileSiteKey || isProd) && !turnstileToken) {
      setErrorMsg('Vui lòng hoàn tất xác minh bảo mật trước khi gửi yêu cầu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordRecovery({
        email,
        turnstileToken,
      });
      setTurnstileToken('');
      if (res.status === 202 || res.data.ok) {
        setInfoMsg(res.data.message || UNIFORM_RECOVERY_MESSAGE);
        setStep('verify');
      } else {
        setErrorMsg(res.data.message || 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.');
      }
    } catch {
      setErrorMsg('Không thể kết nối máy chủ. Vui lòng thử lại sau.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidEmail(email)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    const cleanOtp = sanitizeOtpInput(otp);
    if (!isValidOtp(cleanOtp)) {
      setErrorMsg('Mã xác minh phải gồm đúng 8 chữ số.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyRecoveryOtp({ email, otp: cleanOtp });
      setOtp('');
      if (!res.data.ok) {
        setErrorMsg(
          res.data.message || 'Mã xác minh không hợp lệ hoặc đã hết hạn. Vui lòng kiểm tra lại.'
        );
        return;
      }

      if (res.data.mfaRequired) {
        const factors = res.data.factors ?? [];
        setMfaFactors(factors);
        setSelectedFactorId(res.data.factorId || factors[0]?.id || '');
        setStep('mfa');
      } else {
        setStep('complete');
      }
    } catch {
      setOtp('');
      setErrorMsg('Không thể kết nối máy chủ. Vui lòng thử lại sau.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanCode = sanitizeTotpInput(totpCode);
    if (!isValidTotp(cleanCode)) {
      setErrorMsg('Mã xác thực hai lớp (TOTP) phải gồm đúng 6 chữ số.');
      return;
    }
    if (!selectedFactorId) {
      setErrorMsg('Không tìm thấy thiết bị xác thực TOTP hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyRecoveryMfa({
        factorId: selectedFactorId,
        code: cleanCode,
      });
      setTotpCode('');
      if (!res.data.ok) {
        setErrorMsg(res.data.message || 'Mã xác thực hai lớp không hợp lệ.');
        return;
      }
      setStep('complete');
    } catch {
      setTotpCode('');
      setErrorMsg('Không thể kết nối máy chủ. Vui lòng thử lại sau.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidNewPassword(newPassword)) {
      setErrorMsg('Mật khẩu mới phải có từ 8 đến 128 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await completePasswordRecovery({ newPassword });
      setNewPassword('');
      setConfirmPassword('');
      if (!res.data.ok) {
        setErrorMsg(res.data.message || 'Không thể cập nhật mật khẩu. Vui lòng thử lại.');
        return;
      }
      const revoked = res.data.sessionRevoked !== false;
      setSessionRevoked(revoked);
      setDoneMessage(
        revoked
          ? res.data.message || 'Mật khẩu của bạn đã được thay đổi thành công.'
          : res.data.message || SESSION_REVOKED_PENDING_MESSAGE
      );
      setEmail('');
      setStep('done');
    } catch {
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg('Không thể kết nối máy chủ. Vui lòng thử lại sau.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await cancelPasswordRecovery();
    } catch {
      // Ignore network errors during local state clear
    } finally {
      clearSensitiveFields();
      setMfaFactors([]);
      setSelectedFactorId('');
      setStep('request');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-[#0F1D3D] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#60A5FA]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A] leading-tight">
                Khôi phục mật khẩu
              </h1>
              <p className="text-xs text-[#64748B] mt-0.5">
                NEVANTA L3 Workbench · Xác minh qua mã 8 chữ số
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-[#FEECEE] border border-[#FECDD3] text-xs font-medium text-[#C92A3E]"
            >
              {errorMsg}
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={handleRequestSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="recovery-email"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Email công việc
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="recovery-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@nevanta.vn"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  />
                </div>
              </div>

              {turnstileSiteKey ? (
                <div className="flex justify-center pt-1">
                  <div ref={turnstileContainerRef} />
                </div>
              ) : (
                <p className="text-[11px] text-[#64748B]">
                  Chế độ phát triển cục bộ: widget Turnstile chưa cấu hình.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang gửi yêu cầu...
                  </>
                ) : (
                  'Gửi mã xác minh 8 chữ số'
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setInfoMsg(null);
                    setStep('verify');
                  }}
                  className="text-xs font-semibold text-[#1D5CE5] hover:underline cursor-pointer"
                >
                  Tôi đã có mã
                </button>
              </div>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              {infoMsg && (
                <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A] leading-relaxed space-y-1">
                  <p className="font-medium">{infoMsg}</p>
                  <p className="text-[11px] text-[#3B82F6]">
                    Vui lòng kiểm tra thư mục thư rác, nhập mã đã nhận trên thiết bị khác, hoặc thử lại sau nếu chưa thấy email.
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="verify-email"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Email công việc
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="verify-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@nevanta.vn"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="verify-otp"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Mã xác minh 8 chữ số
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="verify-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={8}
                    value={otp}
                    onChange={(e) => setOtp(sanitizeOtpInput(e.target.value))}
                    placeholder="12345678"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm font-mono tracking-[0.2em] text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Mã chỉ sử dụng một lần và hết hạn sau 10 phút.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang xác minh...
                  </>
                ) : (
                  'Xác minh mã'
                )}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setOtp('');
                    setStep('request');
                  }}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  Yêu cầu mã mới
                </button>
              </div>
            </form>
          )}

          {step === 'mfa' && (
            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#1D5CE5]" />
                <span>
                  Tài khoản yêu cầu xác thực hai lớp (TOTP). Nhập mã 6 chữ số từ ứng dụng xác thực của bạn.
                </span>
              </div>

              {mfaFactors.length > 1 && (
                <div>
                  <label
                    htmlFor="mfa-factor"
                    className="block text-xs font-semibold text-[#334155] mb-1.5"
                  >
                    Thiết bị xác thực
                  </label>
                  <select
                    id="mfa-factor"
                    value={selectedFactorId}
                    onChange={(e) => setSelectedFactorId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  >
                    {mfaFactors.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.friendlyName || f.id}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="mfa-totp"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Mã TOTP 6 chữ số
                </label>
                <input
                  id="mfa-totp"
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
                  onClick={() => void handleCancel()}
                  className="flex-1 h-10 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#334155] cursor-pointer disabled:opacity-60"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang kiểm tra...
                    </>
                  ) : (
                    'Xác nhận MFA'
                  )}
                </button>
              </div>
            </form>
          )}

          {step === 'complete' && (
            <form onSubmit={handleCompleteSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Mật khẩu mới
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="new-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 8 ký tự"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Xác nhận mật khẩu mới
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="confirm-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCancel()}
                  className="flex-1 h-10 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#334155] cursor-pointer disabled:opacity-60"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    'Đổi mật khẩu'
                  )}
                </button>
              </div>
            </form>
          )}

          {step === 'done' && (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-[#ECFDF3] text-[#15803D] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Mật khẩu đã được thay đổi
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">{doneMessage}</p>

              {!sessionRevoked && (
                <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2 text-left">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                  <span>
                    Việc đăng xuất các thiết bị khác đang được hệ thống xử lý nền. Vui lòng đăng nhập lại bằng mật khẩu mới.
                  </span>
                </div>
              )}

              <Link
                to="/"
                className="w-full h-10 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                Quay về trang đăng nhập
              </Link>
            </div>
          )}

          {step !== 'done' && (
            <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
              <Link
                to="/"
                className="font-semibold text-[#64748B] hover:text-[#0F172A] inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại đăng nhập
              </Link>
              <Link
                to="/auth/recovery-support"
                className="font-semibold text-[#1D5CE5] hover:underline"
              >
                Không truy cập được email?
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
