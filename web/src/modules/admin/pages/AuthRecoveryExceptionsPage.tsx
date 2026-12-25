import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useNevantaStore } from '../../../store/useNevantaStore';

interface RecoveryExceptionRow {
  exception_id: string;
  object_id: string;
  hub_id: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | string;
  error_code: string | null;
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'IGNORED' | string;
  created_at: string;
  resolved_at: string | null;
  resolution_note: string | null;
}

const SEVERITY_STYLES: Record<string, string> = {
  CRITICAL: 'bg-[#FEECEE] text-[#C92A3E] border-[#FECDD3]',
  HIGH: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  MEDIUM: 'bg-[#FEFCE8] text-[#A16207] border-[#FEF08A]',
  LOW: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
};

const STATUS_OPTIONS = ['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'IGNORED'] as const;

export const AuthRecoveryExceptionsPage: React.FC = () => {
  const { resolveException } = useNevantaStore();
  const [rows, setRows] = useState<RecoveryExceptionRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('OPEN');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      let query = supabase
        .from('exception_queue')
        .select(
          'exception_id, object_id, hub_id, severity, error_code, message, status, created_at, resolved_at, resolution_note'
        )
        .eq('source', 'AUTH_RECOVERY')
        .order('created_at', { ascending: false })
        .limit(50);

      if (statusFilter !== 'ALL') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) {
        setErrorMsg('Không có quyền truy cập hoặc không thể tải danh sách ngoại lệ AUTH_RECOVERY.');
        setRows([]);
        return;
      }
      setRows((data ?? []) as RecoveryExceptionRow[]);
    } catch {
      setErrorMsg('Không thể kết nối tới cơ sở dữ liệu.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleResolve = async (exceptionId: string) => {
    setBusyId(exceptionId);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await resolveException(
        exceptionId,
        'IT Admin (ACT-14) đã xác minh và xử lý cảnh báo thu hồi phiên khôi phục mật khẩu.'
      );
      if (!res.ok) {
        setErrorMsg(res.message || 'Không thể đóng ngoại lệ.');
        return;
      }
      setInfoMsg(`Đã đóng ngoại lệ ${exceptionId}.`);
      await loadRows();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F1D3D] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-[#F87171]" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0F172A] leading-tight">
              Cảnh báo Khôi phục mật khẩu (ACT-14)
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Hàng chờ ngoại lệ <code className="font-mono">source = AUTH_RECOVERY</code> (tối đa 50 dòng mới nhất)
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadRows()}
          className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
              statusFilter === st
                ? 'bg-[#0F1D3D] text-white border-[#0F1D3D]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            {st}
          </button>
        ))}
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

      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang tải cảnh báo...
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B]">
            Không có cảnh báo <code className="font-mono">AUTH_RECOVERY</code> nào ở trạng thái{' '}
            <strong>{statusFilter}</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#475569] uppercase tracking-wider">
                  <th className="py-3 px-4">Mã ngoại lệ</th>
                  <th className="py-3 px-4">Mức độ</th>
                  <th className="py-3 px-4">Mã sự kiện</th>
                  <th className="py-3 px-4">Nội dung</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs text-[#334155]">
                {rows.map((r) => (
                  <tr key={r.exception_id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-mono font-semibold text-[#0F172A] whitespace-nowrap">
                      {r.exception_id}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          SEVERITY_STYLES[r.severity] || SEVERITY_STYLES.LOW
                        }`}
                      >
                        {r.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                      {r.error_code || 'RECOVERY_ALERT'}
                    </td>
                    <td className="py-3 px-4 max-w-md">{r.message}</td>
                    <td className="py-3 px-4 whitespace-nowrap font-semibold">{r.status}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#64748B]">
                      {new Date(r.created_at).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {r.status !== 'RESOLVED' && r.status !== 'IGNORED' ? (
                        <button
                          type="button"
                          disabled={busyId === r.exception_id}
                          onClick={() => void handleResolve(r.exception_id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F1D3D] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {busyId === r.exception_id ? 'Đang đóng...' : 'Đóng ngoại lệ'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">Đã xử lý</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthRecoveryExceptionsPage;
