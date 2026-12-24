import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, User, Building2, X } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';

interface Item {
  id: string;
  title: string;
  sub: string;
  type: 'applicant' | 'customer';
  path: string;
}

export const GlobalSearchBar: React.FC = () => {
  const navigate = useNavigate();
  const { applications, persons, customers, isHubVisible } = useNevantaStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const clickOut = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const keyOut = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', clickOut);
    document.addEventListener('keydown', keyOut);
    return () => {
      document.removeEventListener('mousedown', clickOut);
      document.removeEventListener('keydown', keyOut);
    };
  }, []);

  const results = useMemo<Item[]>(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const items: Item[] = [];

    for (const app of applications) {
      if (!isHubVisible(app.hubId)) continue;
      const p = persons.find((x) => x.personId === app.personId);
      const name = p?.fullName || '';
      if (
        name.toLowerCase().includes(t) ||
        (app.personId && app.personId.toLowerCase().includes(t)) ||
        (app.applicationId && app.applicationId.toLowerCase().includes(t))
      ) {
        items.push({
          id: app.applicationId,
          title: name || app.personId,
          sub: `Mã HS: ${app.applicationId}`,
          type: 'applicant',
          path: '/ats/pipeline',
        });
        if (items.length >= 8) break;
      }
    }

    if (items.length < 8) {
      for (const c of customers) {
        if (
          (c.name && c.name.toLowerCase().includes(t)) ||
          (c.code && c.code.toLowerCase().includes(t)) ||
          (c.customerId && c.customerId.toLowerCase().includes(t))
        ) {
          items.push({
            id: c.customerId,
            title: c.name,
            sub: `Mã KH: ${c.code}`,
            type: 'customer',
            path: '/crm/customers',
          });
          if (items.length >= 8) break;
        }
      }
    }
    return items;
  }, [q, applications, persons, customers, isHubVisible]);

  return (
    <div ref={ref} className="relative w-64 lg:w-80">
      <div className="relative flex items-center">
        <Search className="absolute left-3 w-4 h-4 text-[#64748B] pointer-events-none" />
        <input
          type="text"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (q.trim().length >= 2) setOpen(true);
          }}
          placeholder="Tìm ứng viên, mã hồ sơ, khách hàng..."
          className="w-full h-9 pl-9 pr-8 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#1D5CE5] focus:bg-white transition-colors"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ('');
              setOpen(false);
            }}
            className="absolute right-2.5 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 mt-1 bg-white rounded-xl border border-[#E2E8F0] shadow-popover z-50 overflow-hidden">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[#64748B] text-center">
              Không tìm thấy kết quả phù hợp
            </div>
          ) : (
            <div className="max-h-[320px] overflow-y-auto divide-y divide-[#F1F5F9]">
              <div className="px-3 py-1.5 bg-[#F8FAFC] text-[10px] font-bold text-[#64748B] uppercase">
                Kết quả ({results.length})
              </div>
              {results.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQ('');
                    navigate(i.path);
                  }}
                  className="w-full text-left px-3 py-2.5 hover:bg-[#F8FAFC] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      i.type === 'applicant'
                        ? 'bg-[#EEF4FF] text-[#1D5CE5]'
                        : 'bg-[#FEF3C7] text-[#D97706]'
                    }`}
                  >
                    {i.type === 'applicant' ? (
                      <User className="w-3.5 h-3.5" />
                    ) : (
                      <Building2 className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#0F172A] truncate">{i.title}</p>
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">{i.sub}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
