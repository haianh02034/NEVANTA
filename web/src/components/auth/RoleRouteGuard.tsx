import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldOff, ArrowLeft } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { canAccessRoute } from '../../lib/rbac';

export const RoleRouteGuard: React.FC<{
  path: string;
  children: React.ReactNode;
}> = ({ path, children }) => {
  const { currentRole, accessPolicies } = useNevantaStore();

  // Ngoại lệ SEC-07 đang hiệu lực cho phép ACT-04 mở /employment/support khi được ACT-12 cấp
  const hasSupportException =
    path === '/employment/support' &&
    currentRole.roleId === 'ACT-04' &&
    accessPolicies.some(
      (ap) =>
        ap.userId === currentRole.userId &&
        ap.policyStatus === 'ACTIVE' &&
        ['support_cases', 'evidences', 'SUPPORT_ONLY'].includes(ap.resource) &&
        (!ap.expiresAt || new Date(ap.expiresAt).getTime() > Date.now())
    );

  if (canAccessRoute(path, currentRole.roleId) || hasSupportException) {
    return <>{children}</>;
  }

  const cleanRoleName = currentRole.roleNameVi.replace(/\s*\(ACT-\d+\)/gi, '').trim();

  return (
    <div className="py-12 px-4 flex items-center justify-center">
      <div className="bg-white rounded-2xl border border-[#FECDD3] shadow-card p-6 sm:p-8 max-w-lg w-full text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#FEECEE] text-[#C92A3E] flex items-center justify-center mx-auto">
          <ShieldOff className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#C92A3E]">
            403 · Không có quyền truy cập
          </p>
          <h1 className="text-lg sm:text-xl font-bold text-[#0F172A]">
            Trang này không thuộc phạm vi vai trò của bạn
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Tài khoản <span className="font-semibold text-[#0F172A]">{currentRole.userName}</span> (
            <span className="font-semibold">{cleanRoleName}</span> ·{' '}
            <code className="text-xs font-mono text-[#1D5CE5]">{currentRole.roleId}</code>) không được
            cấp quyền mở đường dẫn <code className="text-xs font-mono bg-[#F1F5F9] px-1.5 py-0.5 rounded">{path}</code>.
          </p>
        </div>
        <div className="pt-2 flex justify-center">
          <Link
            to="/ops"
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1D5CE5] hover:bg-[#1E40AF] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Về Tổng quan hôm nay
          </Link>
        </div>
      </div>
    </div>
  );
};
