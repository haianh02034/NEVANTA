import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  ShieldCheck,
  Smartphone,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { isValidTotp, sanitizeTotpInput } from '../../../lib/recovery';

interface TotpFactorSummary {
  id: string;
  friendlyName?: string;
  status: string;
  createdAt?: string;
}

interface PendingEnroll {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

export const MfaEnrollPage: React.FC = () => {
  const [factors, setFactors] = useState<TotpFactorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [friendlyName, setFriendlyName] = useState('NEVANTA Authenticator');
  const [pending, setPending] = useState<PendingEnroll | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const loadFactors = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) {
        setErrorMsg('Không thể tải danh sách thiết bị MFA. Vui lòng thử lại.');
        return;
      }
      const list = (data?.totp ?? []).map((f) => ({
        id: f.id,
        friendlyName: f.friendly_name || undefined,
        status: String(f.status || 'unverified'),
        createdAt: f.created_at,
      }));
      setFactors(list);
    } catch {
      setErrorMsg('Không thể kết nối dịch vụ xác thực MFA.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  const handleStartEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setCopiedSecret(false);
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: friendlyName.trim() || 'NEVANTA Authenticator',
      });
      if (error || !data?.id || !data.totp) {
        setErrorMsg(error?.message || 'Không thể khởi tạo TOTP. Kiểm tra GoTrue MFA đã bật chưa.');
        return;
      }
      setPending({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
        uri: data.totp.uri,
      });
      setVerifyCode('');
    } catch {
      setErrorMsg('Đã xảy ra lỗi khi tạo mã QR TOTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySecret = async () => {
    if (!pending?.secret) return;
    try {
      await navigator.clipboard.writeText(pending.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setErrorMsg('Trình duyệt không cho phép sao chép tự động. Vui lòng chọn và sao chép thủ công.');
    }
  };

  const handleConfirmEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    setErrorMsg(null);
    setInfoMsg(null);
    if (!isValidTotp(verifyCode)) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số TOTP từ ứng dụng xác thực.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pending.factorId,
        code: verifyCode,
      });
      if (error) {
        setErrorMsg('Mã TOTP không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.');
        setVerifyCode('');
        return;
      }
      setPending(null);
      setVerifyCode('');
      setCopiedSecret(false);
      setInfoMsg('Đã kích hoạt xác thực hai lớp (TOTP) thành công.');
      await loadFactors();
    } catch {
      setErrorMsg('Không thể xác minh mã TOTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnenroll = async (factorId: string) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        setErrorMsg(error.message || 'Không thể gỡ thiết bị xác thực này.');
        return;
      }
      setInfoMsg('Đã gỡ thiết bị xác thực TOTP.');
      await loadFactors();
    } catch {
      setErrorMsg('Không thể gỡ thiết bị xác thực.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F1D3D] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#60A5FA]" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A] leading-tight">
              Đăng ký xác thực hai lớp (TOTP)
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Bảo vệ tài khoản NEVANTA bằng ứng dụng Authenticator (Google / Microsoft / 1Password)
            </p>
          </div>
        </div>
        <Link
          to="/profile"
          className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] inline-flex items-center gap-1 shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Hồ sơ
        </Link>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-[#FEECEE] border border-[#FECDD3] text-xs font-medium text-[#C92A3E] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div className="p-3 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#15803D] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Enrolled factors */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-[#1D5CE5]" />
          Thiết bị TOTP đã đăng ký
        </h2>

        {loading ? (
          <div className="py-4 flex items-center gap-2 text-xs text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang tải danh sách thiết bị...
          </div>
        ) : factors.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Chưa có thiết bị TOTP nào được đăng ký cho tài khoản này.
          </p>
        ) : (
          <ul className="divide-y divide-[#E2E8F0]">
            {factors.map((f) => (
              <li key={f.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    {f.friendlyName || 'Authenticator'}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Trạng thái:{' '}
                    <span
                      className={
                        f.status === 'verified'
                          ? 'text-[#15803D] font-semibold'
                          : 'text-[#B45309] font-semibold'
                      }
                    >
                      {f.status === 'verified' ? 'Đã xác minh' : 'Chưa xác minh'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleUnenroll(f.id)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#FECDD3] text-[#C92A3E] hover:bg-[#FEECEE] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Gỡ
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Enroll new factor */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#0F172A]">Thêm thiết bị TOTP mới</h2>

        {!pending ? (
          <form onSubmit={handleStartEnroll} className="space-y-3">
            <div>
              <label
                htmlFor="mfa-friendly-name"
                className="block text-xs font-semibold text-[#334155] mb-1.5"
              >
                Tên thiết bị (để dễ nhận diện)
              </label>
              <input
                id="mfa-friendly-name"
                type="text"
                maxLength={60}
                value={friendlyName}
                onChange={(e) => setFriendlyName(e.target.value)}
                placeholder="Ví dụ: iPhone Cá nhân"
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-4 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Tạo mã QR đăng ký
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirmEnroll} className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <img
                src={
                  pending.qrCode.startsWith('data:')
                    ? pending.qrCode
                    : `data:image/svg+xml;utf8,${encodeURIComponent(pending.qrCode)}`
                }
                alt="Mã QR đăng ký TOTP"
                className="w-40 h-40 rounded-lg border border-[#CBD5E1] bg-white p-2 shrink-0"
              />
              <div className="space-y-2.5 text-xs text-[#475569] min-w-0 flex-1">
                <p className="font-semibold text-[#0F172A]">
                  1. Quét mã QR bằng ứng dụng Authenticator
                </p>
                <p>Hoặc nhập khóa thủ công bên dưới (không chia sẻ khóa này cho người khác):</p>
                <div className="flex items-center gap-2">
                  <code className="px-2.5 py-1.5 rounded-lg bg-white border border-[#CBD5E1] font-mono text-[11px] text-[#0F172A] break-all select-all flex-1">
                    {pending.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopySecret()}
                    className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedSecret ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        Đã chép
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Sao chép
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="mfa-enroll-code"
                className="block text-xs font-semibold text-[#334155] mb-1.5"
              >
                2. Nhập mã TOTP 6 chữ số để xác nhận kích hoạt
              </label>
              <input
                id="mfa-enroll-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(sanitizeTotpInput(e.target.value))}
                placeholder="123456"
                className="w-full sm:w-56 h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm font-mono tracking-[0.25em] text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setPending(null);
                  setVerifyCode('');
                  setCopiedSecret(false);
                }}
                className="h-10 px-4 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#334155] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 px-4 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Xác nhận kích hoạt MFA
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default MfaEnrollPage;
