import type { ReactNode } from 'react';
import { Card, Space, Typography } from 'antd';
import { superOpsTokens } from './tokens';

export interface LoginShellProps {
  productName: string;
  title: ReactNode;
  subtitle?: ReactNode;
  languageSwitcher?: ReactNode;
  children: ReactNode;
}

export function LoginShell({ productName, title, subtitle, languageSwitcher, children }: LoginShellProps) {
  return (
    <main
      className="superops-login-shell"
      style={{
        alignItems: 'center',
        background: superOpsTokens.color.bg,
        display: 'flex',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: 24
      }}
    >
      <Card style={{ width: 380, boxShadow: superOpsTokens.shadow.md }}>
        <Space direction="vertical" size={18} style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>{languageSwitcher}</div>
          <Space direction="vertical" size={4}>
            <Typography.Text type="secondary">{productName}</Typography.Text>
            <Typography.Title level={3} style={{ margin: 0 }}>
              {title}
            </Typography.Title>
            {subtitle ? <Typography.Paragraph type="secondary">{subtitle}</Typography.Paragraph> : null}
          </Space>
          {children}
        </Space>
      </Card>
    </main>
  );
}
