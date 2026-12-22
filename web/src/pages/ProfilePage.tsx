import React, { useState, useEffect, useMemo } from 'react';
import { User, Mail, Phone, ShieldCheck, MapPin, Save, RotateCcw, Building2 } from 'lucide-react';
import { useNevantaStore } from '../store/useNevantaStore';
import { PageHeader } from '../components/layout';
import {
  Card,
  CardHeader,
  CardBody,
  TextInput,
  Button,
  StatusPill,
  ReadOnlyField,
  ToastBanner,
  type ToastMessage,
} from '../components/ui';

const PROFILE_STORAGE_PREFIX = 'nevanta.profile.prefs.v1';

interface LocalProfileData {
  displayName: string;
  phone: string;
  department: string;
  note: string;
}

function loadLocalProfile(key: string): Partial<LocalProfileData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<LocalProfileData>;
  } catch {
    return {};
  }
}

export const ProfilePage: React.FC = () => {
  const { currentRole, hubs } = useNevantaStore();
  const storageKey = `${PROFILE_STORAGE_PREFIX}:${currentRole.userId || currentRole.roleId}`;

  const [displayName, setDisplayName] = useState(currentRole.userName);
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const saved = loadLocalProfile(storageKey);
    setDisplayName(saved.displayName ?? currentRole.userName);
    setPhone(saved.phone ?? '');
    setDepartment(saved.department ?? '');
    setNote(saved.note ?? '');
  }, [storageKey, currentRole.userName]);

  const initials = useMemo(
    () =>
      (displayName || currentRole.userName)
        .split(' ')
        .filter(Boolean)
        .slice(-2)
        .map((w) => w[0])
        .join('')
        .toUpperCase(),
    [displayName, currentRole.userName]
  );

  const scopeLabel = useMemo(() => {
    if (currentRole.hubScope.includes('ALL')) return 'Toàn hệ thống';
    if (currentRole.hubScope.length === 0) return 'Chưa cấp phạm vi';
    return currentRole.hubScope
      .map((id) => hubs.find((h) => h.hubId === id)?.name ?? id)
      .join(', ');
  }, [currentRole.hubScope, hubs]);

  const cleanRoleTitle = currentRole.roleNameVi.replace(/\s*\(ACT-\d+\)/gi, '').trim();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: LocalProfileData = {
        displayName: displayName.trim() || currentRole.userName,
        phone: phone.trim(),
        department: department.trim(),
        note: note.trim(),
      };
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
      setToast({ ok: true, text: 'Đã lưu thông tin hồ sơ cá nhân trên trình duyệt.' });
    } catch {
      setToast({ ok: false, text: 'Không thể lưu thông tin hồ sơ. Vui lòng thử lại.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDisplayName(currentRole.userName);
    setPhone('');
    setDepartment('');
    setNote('');
    try {
      window.localStorage.removeItem(storageKey);
      setToast({ ok: true, text: 'Đã khôi phục thông tin mặc định.' });
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hồ sơ cá nhân"
        subtitle="Xem và cập nhật thông tin cá nhân, vai trò và phạm vi phụ trách của bạn."
      />

      {toast && <ToastBanner toast={toast} onDismiss={() => setToast(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Profile Summary Card */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardBody className="flex flex-col items-center text-center py-6 space-y-3">
              <div className="w-20 h-20 rounded-full bg-[#EEF4FF] text-[#1D5CE5] font-bold text-2xl flex items-center justify-center ring-4 ring-[#F8FAFC]">
                {initials || 'NV'}
              </div>
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-[#0F172A]">
                  {displayName || currentRole.userName}
                </h3>
                <p className="text-xs text-[#64748B]">{cleanRoleTitle}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <StatusPill label={currentRole.roleId} tone="info" />
                {currentRole.readOnly ? (
                  <StatusPill label="Chỉ xem" tone="warning" />
                ) : (
                  <StatusPill label="Đang hoạt động" tone="success" />
                )}
              </div>
              <div className="w-full pt-3 mt-2 border-t border-[#E2E8F0] space-y-2 text-left text-xs">
                <div className="flex items-center gap-2 text-[#475569]">
                  <Mail className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  <span className="truncate">{currentRole.email}</span>
                </div>
                <div className="flex items-center gap-2 text-[#475569]">
                  <MapPin className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  <span className="truncate">{scopeLabel}</span>
                </div>
                {phone && (
                  <div className="flex items-center gap-2 text-[#475569]">
                    <Phone className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                    <span>{phone}</span>
                  </div>
                )}
                {department && (
                  <div className="flex items-center gap-2 text-[#475569]">
                    <Building2 className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                    <span>{department}</span>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Quyền hạn & Phạm vi"
              subtitle="Được quản trị bởi hệ thống phân quyền."
            />
            <CardBody className="space-y-3">
              <ReadOnlyField label="Vai trò hệ thống" value={`${cleanRoleTitle} (${currentRole.roleId})`} />
              <ReadOnlyField label="Khu vực phụ trách" value={scopeLabel} />
              <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[11px] text-[#64748B]">
                <ShieldCheck className="w-4 h-4 text-[#1D5CE5] shrink-0" />
                <span>Để thay đổi vai trò hoặc khu vực phụ trách, vui lòng liên hệ Quản trị hệ thống.</span>
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Right Edit Form */}
        <div className="lg:col-span-8">
          <Card>
            <CardHeader
              title="Chỉnh sửa thông tin cá nhân"
              subtitle="Thông tin bổ sung giúp đồng nghiệp dễ dàng liên hệ và nhận diện tài khoản của bạn."
            />
            <CardBody>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <TextInput
                    label="Họ và tên hiển thị"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Nhập họ và tên"
                  />
                  <TextInput
                    label="Email tài khoản"
                    value={currentRole.email}
                    disabled
                    onChange={() => {}}
                  />
                  <TextInput
                    label="Số điện thoại liên hệ"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ví dụ: 0912 345 678"
                  />
                  <TextInput
                    label="Phòng ban / Bộ phận"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Ví dụ: Vận hành kỹ thuật"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Ghi chú / Chữ ký ngắn
                  </label>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ví dụ: Phụ trách hỗ trợ kỹ thuật ca sáng..."
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]/20 focus:border-[#1D5CE5]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleReset}
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                  >
                    Khôi phục mặc định
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={saving}
                    icon={<Save className="w-3.5 h-3.5" />}
                  >
                    {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card className="mt-4">
            <CardBody className="flex items-start gap-3 text-xs text-[#64748B]">
              <User className="w-4 h-4 text-[#1D5CE5] shrink-0 mt-0.5" />
              <p>
                Các thay đổi ở trang này hiện được lưu cục bộ trên trình duyệt theo tài khoản{' '}
                <strong className="text-[#0F172A]">{currentRole.email}</strong>. Khi cần đồng bộ lên hệ thống xác thực trung tâm, vui lòng liên hệ Quản trị viên IT.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
