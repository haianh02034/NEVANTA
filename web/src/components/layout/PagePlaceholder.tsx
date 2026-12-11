import React from 'react';
import { Layers } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { Card, CardBody, Callout } from '../ui';

export const PagePlaceholder: React.FC<{
  title: string;
  subtitle: string;
  owner: '@portal-ui' | '@ops-ui';
  expectedFile: string;
}> = ({ title, subtitle, owner, expectedFile }) => (
  <div className="space-y-5">
    <PageHeader
      title={title}
      subtitle={subtitle}
      badge={{ label: `Đang chờ ${owner}`, tone: 'warning' }}
    />
    <Card>
      <CardBody className="py-10 text-center space-y-3">
        <div className="w-10 h-10 rounded-lg bg-[#EEF4FF] text-[#1D5CE5] flex items-center justify-center mx-auto">
          <Layers className="w-5 h-5" />
        </div>
        <h2 className="text-[15px] font-semibold text-[#0F172A]">{title}</h2>
        <p className="text-[13px] text-[#64748B] max-w-md mx-auto">
          Khung điều hướng, bộ token thiết kế và Store L3 đã sẵn sàng. Màn hình chi tiết sẽ tự động
          gắn vào route này ngay khi <span className="font-mono font-semibold">{expectedFile}</span>{' '}
          được triển khai.
        </p>
        <div className="max-w-md mx-auto text-left pt-2">
          <Callout tone="info" title="Tự động liên kết (Zero-Config Route Mount)">
            Export default component tại <code>{expectedFile}</code> để thay thế khung tạm này.
          </Callout>
        </div>
      </CardBody>
    </Card>
  </div>
);
