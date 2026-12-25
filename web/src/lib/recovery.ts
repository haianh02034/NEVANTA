export const UNIFORM_RECOVERY_MESSAGE =
  'Nếu địa chỉ email đủ điều kiện, chúng tôi đã gửi mã xác minh 8 chữ số. Vui lòng kiểm tra hộp thư hoặc thư rác.';

export const SESSION_REVOKED_PENDING_MESSAGE =
  'Mật khẩu đã được thay đổi. Hệ thống đang xử lý đăng xuất các thiết bị khác.';

export const RECOVERY_API_BASE = '/api/auth/recovery';

export interface MfaFactorOption {
  id: string;
  friendlyName?: string;
}

export interface RecoveryRequestResponse {
  ok: boolean;
  message: string;
}

export interface RecoveryVerifyResponse {
  ok: boolean;
  mfaRequired?: boolean;
  factors?: MfaFactorOption[];
  factorId?: string;
  message?: string;
}

export interface RecoveryMfaResponse {
  ok: boolean;
  message?: string;
}

export interface RecoveryCompleteResponse {
  ok: boolean;
  passwordChanged?: boolean;
  sessionRevoked?: boolean;
  message?: string;
}

export interface RecoveryCancelResponse {
  ok: boolean;
  message?: string;
}

export interface ApiResult<T> {
  status: number;
  data: T;
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function sanitizeOtpInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 8);
}

export function isValidOtp(otp: string): boolean {
  return /^\d{8}$/.test(otp);
}

export function sanitizeTotpInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

export function isValidTotp(code: string): boolean {
  return /^\d{6}$/.test(code);
}

export function isValidNewPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128;
}

async function postRecovery<T>(
  action: 'request' | 'verify' | 'mfa' | 'complete' | 'cancel',
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch
): Promise<ApiResult<T>> {
  const res = await fetchImpl(`${RECOVERY_API_BASE}/${action}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    data = {
      ok: res.ok,
      message: res.ok
        ? 'Yêu cầu đã được tiếp nhận.'
        : 'Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.',
    };
  }

  return {
    status: res.status,
    data: data as T,
  };
}

export function requestPasswordRecovery(
  input: { email: string; turnstileToken: string },
  fetchImpl?: typeof fetch
): Promise<ApiResult<RecoveryRequestResponse>> {
  return postRecovery<RecoveryRequestResponse>(
    'request',
    {
      email: input.email.trim().toLowerCase(),
      turnstileToken: input.turnstileToken,
    },
    fetchImpl
  );
}

export function verifyRecoveryOtp(
  input: { email: string; otp: string },
  fetchImpl?: typeof fetch
): Promise<ApiResult<RecoveryVerifyResponse>> {
  return postRecovery<RecoveryVerifyResponse>(
    'verify',
    {
      email: input.email.trim().toLowerCase(),
      otp: sanitizeOtpInput(input.otp),
    },
    fetchImpl
  );
}

export function verifyRecoveryMfa(
  input: { factorId: string; code: string },
  fetchImpl?: typeof fetch
): Promise<ApiResult<RecoveryMfaResponse>> {
  return postRecovery<RecoveryMfaResponse>(
    'mfa',
    {
      factorId: input.factorId,
      code: sanitizeTotpInput(input.code),
    },
    fetchImpl
  );
}

export function completePasswordRecovery(
  input: { newPassword: string },
  fetchImpl?: typeof fetch
): Promise<ApiResult<RecoveryCompleteResponse>> {
  return postRecovery<RecoveryCompleteResponse>(
    'complete',
    {
      newPassword: input.newPassword,
    },
    fetchImpl
  );
}

export function cancelPasswordRecovery(
  fetchImpl?: typeof fetch
): Promise<ApiResult<RecoveryCancelResponse>> {
  return postRecovery<RecoveryCancelResponse>('cancel', {}, fetchImpl);
}
