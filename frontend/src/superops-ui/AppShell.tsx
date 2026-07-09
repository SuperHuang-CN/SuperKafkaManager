import type { ReactNode } from 'react';
import { Button, Layout, Menu, Space, Typography } from 'antd';
import { LogOut, Shield, UserCircle } from 'lucide-react';
import type { SuperOpsAppConfig, SuperOpsCurrentUser } from './types';
import { superOpsTokens } from './tokens';

export interface AppShellProps {
  config: SuperOpsAppConfig;
  activeKey?: string;
  currentUser?: SuperOpsCurrentUser;
  actions?: ReactNode;
  children: ReactNode;
  onNavigate?: (item: string) => void;
  onOpenSecurity?: () => void;
  onLogout?: () => void;
}

export function AppShell({ config, activeKey, currentUser, actions, children, onNavigate, onOpenSecurity, onLogout }: AppShellProps) {
  return (
    <Layout style={{ minHeight: '100vh', background: superOpsTokens.color.bg }}>
      <Layout.Header
        style={{
          alignItems: 'center',
          background: superOpsTokens.color.surface,
          borderBottom: `1px solid ${superOpsTokens.color.border}`,
          display: 'flex',
          gap: 16,
          height: superOpsTokens.size.topbarHeight,
          lineHeight: `${superOpsTokens.size.topbarHeight}px`,
          padding: '0 12px'
        }}
      >
        <Typography.Text strong style={{ color: superOpsTokens.color.textStrong, minWidth: 168 }}>
          {config.productName}
        </Typography.Text>
        <Menu
          mode="horizontal"
          selectedKeys={activeKey ? [activeKey] : []}
          items={config.navItems.map((item) => ({ key: item.key, icon: item.icon, label: item.label }))}
          onClick={({ key }) => onNavigate?.(key)}
          style={{ borderBottom: 0, flex: 1, minWidth: 0 }}
        />
        <Space size={8}>
          {actions}
          {currentUser ? (
            <Button icon={<UserCircle size={15} />} onClick={onOpenSecurity}>
              {currentUser.displayName || currentUser.username}
            </Button>
          ) : null}
          {onOpenSecurity ? <Button icon={<Shield size={15} />} onClick={onOpenSecurity} /> : null}
          {onLogout ? <Button icon={<LogOut size={15} />} onClick={onLogout} /> : null}
        </Space>
      </Layout.Header>
      <Layout.Content style={{ minHeight: 0 }}>{children}</Layout.Content>
    </Layout>
  );
}
