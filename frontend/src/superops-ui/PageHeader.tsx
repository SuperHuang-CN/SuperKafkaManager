import type { ReactNode } from 'react';
import { Button, Space, Typography } from 'antd';
import { RefreshCcw } from 'lucide-react';

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function PageHeader({ title, subtitle, actions, refreshing, onRefresh }: PageHeaderProps) {
  return (
    <div style={{ alignItems: 'flex-start', display: 'flex', gap: 12, justifyContent: 'space-between', marginBottom: 12 }}>
      <Space direction="vertical" size={2}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        {subtitle ? <Typography.Text type="secondary">{subtitle}</Typography.Text> : null}
      </Space>
      <Space>
        {actions}
        {onRefresh ? <Button icon={<RefreshCcw size={14} />} loading={refreshing} onClick={onRefresh} /> : null}
      </Space>
    </div>
  );
}
