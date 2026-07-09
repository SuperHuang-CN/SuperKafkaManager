import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntApp, Button, Drawer, Form, Input, Layout, Space, Spin, Table, Tabs, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { LogOut, Settings, Shield, UserCircle } from 'lucide-react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { api } from './api';
import LoginPage from './components/LoginPage';
import ClusterExplorer from './components/ClusterExplorer';
import TopicView from './components/TopicView';
import ConfigView from './components/ConfigView';
import ConsumerGroupsView from './components/ConsumerGroupsView';
import SchemaRegistryView from './components/SchemaRegistryView';
import ConnectView from './components/ConnectView';
import BrokerView from './components/BrokerView';
import AclView from './components/AclView';
import LanguageSwitcher from './i18n/LanguageSwitcher';
import type { Account, AclBinding, AuthStatus, ClusterProfile } from './types';

type OpenView =
  | { type: 'welcome' }
  | { type: 'config' }
  | { type: 'topic'; cluster: ClusterProfile; topic: string }
  | { type: 'broker'; cluster: ClusterProfile; brokerId: number }
  | { type: 'group'; cluster: ClusterProfile; groupId: string }
  | { type: 'acl'; cluster: ClusterProfile; acl: AclBinding }
  | { type: 'schema-subject'; cluster: ClusterProfile; subject: string; version?: number }
  | { type: 'connector'; cluster: ClusterProfile; connector: string };

const EXPLORER_WIDTH_STORAGE_KEY = 'super-kafka-manager:explorer-width';
const LEGACY_EXPLORER_WIDTH_STORAGE_KEY = 'awalon-kafka-manager:explorer-width';
const DEFAULT_EXPLORER_WIDTH = 320;
const MIN_EXPLORER_WIDTH = 240;
const MAX_EXPLORER_WIDTH = 520;
const FALLBACK_LAYOUT_WIDTH = 1440;

function App() {
  const queryClient = useQueryClient();
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['app']);
  const workspaceLayoutRef = useRef<HTMLDivElement | null>(null);
  const isExplorerResizingRef = useRef(false);
  const pendingExplorerWidthRef = useRef<number | null>(null);
  const [tabs, setTabs] = useState<OpenView[]>([{ type: 'welcome' }]);
  const [activeKey, setActiveKey] = useState(viewKey({ type: 'welcome' }));
  const [workspaceWidth, setWorkspaceWidth] = useState(0);
  const [explorerWidth, setExplorerWidth] = useState(readStoredExplorerWidth);
  const [securityOpen, setSecurityOpen] = useState(false);
  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.me });

  const currentUser = meQuery.data?.user || null;
  const username = currentUser?.displayName || meQuery.data?.username || 'admin';
  const refreshAuth = async (status: AuthStatus) => {
    queryClient.setQueryData(['me'], status);
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  const activeView = useMemo(() => tabs.find((tab) => viewKey(tab) === activeKey) || tabs[0], [activeKey, tabs]);
  const selectedExplorerKey = useMemo(() => explorerKey(activeView), [activeView]);
  const layoutWidth = workspaceWidth || FALLBACK_LAYOUT_WIDTH;
  const explorerDefaultSize = widthToPanelPercent(explorerWidth, layoutWidth);
  const explorerMinSize = widthToPanelPercent(MIN_EXPLORER_WIDTH, layoutWidth);
  const explorerMaxSize = widthToPanelPercent(MAX_EXPLORER_WIDTH, layoutWidth);

  useLayoutEffect(() => {
    const node = workspaceLayoutRef.current;
    if (!node) {
      return undefined;
    }

    const updateWidth = () => setWorkspaceWidth(node.getBoundingClientRect().width);
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(node);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const persistExplorerLayout = useCallback((sizes: number[]) => {
    if (!workspaceWidth || !sizes[0] || !isExplorerResizingRef.current) {
      return;
    }
    const nextWidth = clampExplorerWidth((workspaceWidth * sizes[0]) / 100);
    setExplorerWidth(nextWidth);
    pendingExplorerWidthRef.current = nextWidth;
  }, [workspaceWidth]);

  const handleExplorerDragging = useCallback((isDragging: boolean) => {
    isExplorerResizingRef.current = isDragging;
    if (!isDragging && pendingExplorerWidthRef.current != null) {
      window.localStorage.setItem(EXPLORER_WIDTH_STORAGE_KEY, String(pendingExplorerWidthRef.current));
      pendingExplorerWidthRef.current = null;
    }
  }, []);

  const openView = (nextView: OpenView) => {
    const nextKey = viewKey(nextView);
    setTabs((currentTabs) => (
      currentTabs.some((tab) => viewKey(tab) === nextKey)
        ? currentTabs
        : [...currentTabs, nextView]
    ));
    setActiveKey(nextKey);
  };

  const closeTab = (targetKey: string) => {
    setTabs((currentTabs) => {
      if (targetKey === 'welcome') {
        return currentTabs;
      }
      const targetIndex = currentTabs.findIndex((tab) => viewKey(tab) === targetKey);
      const nextTabs = currentTabs.filter((tab) => viewKey(tab) !== targetKey);
      if (activeKey === targetKey) {
        const fallback = nextTabs[Math.max(0, targetIndex - 1)] || nextTabs[0] || { type: 'welcome' as const };
        setActiveKey(viewKey(fallback));
      }
      return nextTabs.length ? nextTabs : [{ type: 'welcome' }];
    });
  };

  if (meQuery.isLoading) {
    return (
      <div className="full-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!meQuery.data?.authenticated) {
    return <LoginPage setupRequired={Boolean(meQuery.data?.setupRequired)} onDone={refreshAuth} />;
  }

  const logout = async () => {
    await api.logout();
    await queryClient.clear();
    message.success(t('app:logoutSuccess'));
    window.location.reload();
  };

  return (
    <Layout className="app-shell">
      <Layout.Header className="topbar">
        <div className="brand">
          <span className="brand-mark">S</span>
          <span>SuperKafkaManager</span>
        </div>
        <div className="topbar-actions">
          <Button icon={<Settings size={16} />} onClick={() => openView({ type: 'config' })}>
            {t('app:config')}
          </Button>
          <LanguageSwitcher />
          <Button icon={<UserCircle size={16} />} onClick={() => setSecurityOpen(true)}>
            {username}
          </Button>
          <Button icon={<Shield size={16} />} onClick={() => setSecurityOpen(true)}>
            安全
          </Button>
          <Button icon={<LogOut size={16} />} onClick={logout} />
        </div>
      </Layout.Header>
      <div ref={workspaceLayoutRef} className="workspace-layout">
        <PanelGroup
          key={workspaceWidth > 0 ? 'measured' : 'fallback'}
          direction="horizontal"
          className="workspace-panel-group"
          onLayout={persistExplorerLayout}
        >
          <Panel
            id="explorer"
            order={1}
            className="sidebar-panel"
            defaultSize={explorerDefaultSize}
            minSize={explorerMinSize}
            maxSize={explorerMaxSize}
          >
            <div className="sidebar">
              <ClusterExplorer selectedKey={selectedExplorerKey} onOpen={openView} />
            </div>
          </Panel>
          <PanelResizeHandle className="explorer-resize-handle" onDragging={handleExplorerDragging} />
          <Panel id="workspace" order={2} className="content-panel" minSize={20}>
            <Layout.Content className="content">
              <Tabs
                type="editable-card"
                hideAdd
                activeKey={activeKey}
                className="workspace-tabs"
                onChange={setActiveKey}
                onEdit={(targetKey, action) => {
                  if (action === 'remove') {
                    closeTab(String(targetKey));
                  }
                }}
                items={tabs.map((tab) => ({
                  key: viewKey(tab),
                  label: viewLabel(tab, t),
                  closable: viewKey(tab) !== 'welcome',
                  children: renderView(tab, t)
                }))}
              />
            </Layout.Content>
          </Panel>
        </PanelGroup>
      </div>
      {currentUser ? <SecurityCenter open={securityOpen} currentUser={currentUser} onClose={() => setSecurityOpen(false)} /> : null}
    </Layout>
  );
}

function readStoredExplorerWidth() {
  if (typeof window === 'undefined') {
    return DEFAULT_EXPLORER_WIDTH;
  }
  const storedWidth = Number(window.localStorage.getItem(EXPLORER_WIDTH_STORAGE_KEY));
  if (Number.isFinite(storedWidth) && storedWidth > 0) {
    return clampExplorerWidth(storedWidth);
  }
  const legacyStoredWidth = Number(window.localStorage.getItem(LEGACY_EXPLORER_WIDTH_STORAGE_KEY));
  if (Number.isFinite(legacyStoredWidth) && legacyStoredWidth > 0) {
    const migratedWidth = clampExplorerWidth(legacyStoredWidth);
    window.localStorage.setItem(EXPLORER_WIDTH_STORAGE_KEY, String(migratedWidth));
    window.localStorage.removeItem(LEGACY_EXPLORER_WIDTH_STORAGE_KEY);
    return migratedWidth;
  }
  return DEFAULT_EXPLORER_WIDTH;
}

function clampExplorerWidth(width: number) {
  return Math.min(MAX_EXPLORER_WIDTH, Math.max(MIN_EXPLORER_WIDTH, Math.round(width)));
}

function widthToPanelPercent(width: number, layoutWidth: number) {
  return (clampExplorerWidth(width) / layoutWidth) * 100;
}

function SecurityCenter({ open, currentUser, onClose }: { open: boolean; currentUser: Account; onClose: () => void }) {
  const { message } = AntApp.useApp();
  const queryClient = useQueryClient();
  const [createForm] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: api.accounts,
    enabled: open && currentUser.role === 'SUPER_ADMIN'
  });

  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: ['accounts'] });
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  };

  const createAccount = async (values: { username: string; displayName: string; password: string }) => {
    try {
      await api.createAccount(values);
      createForm.resetFields();
      await reload();
      message.success('用户已创建');
    } catch (error) {
      message.error(error instanceof Error ? error.message : '创建用户失败');
    }
  };

  const changePassword = async (values: { currentPassword: string; newPassword: string }) => {
    try {
      await api.changePassword(values);
      passwordForm.resetFields();
      message.success('密码已更新');
    } catch (error) {
      message.error(error instanceof Error ? error.message : '修改密码失败');
    }
  };

  const renameAccount = async (account: Account) => {
    const displayName = window.prompt('显示名', account.displayName);
    if (!displayName) return;
    try {
      await api.updateAccount(account.id, { displayName });
      await reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : '更新失败');
    }
  };

  const resetPassword = async (account: Account) => {
    const password = window.prompt(`为 ${account.username} 设置新密码`);
    if (!password) return;
    try {
      await api.resetPassword(account.id, { password });
      message.success('密码已重置');
    } catch (error) {
      message.error(error instanceof Error ? error.message : '重置失败');
    }
  };

  const toggleAccount = async (account: Account) => {
    try {
      if (account.enabled) {
        await api.disableAccount(account.id);
      } else {
        await api.enableAccount(account.id);
      }
      await reload();
    } catch (error) {
      message.error(error instanceof Error ? error.message : '操作失败');
    }
  };

  return (
    <Drawer
      title={
        <div className="security-title">
          <strong>安全中心</strong>
          <span>{currentUser.displayName} · {currentUser.role === 'SUPER_ADMIN' ? '超管' : '用户'}</span>
        </div>
      }
      width={760}
      open={open}
      onClose={onClose}
    >
      <div className="security-grid">
        <div className="security-card">
          <Typography.Title level={5}>修改密码</Typography.Title>
          <Form form={passwordForm} layout="vertical" onFinish={changePassword}>
            <Form.Item label="当前密码" name="currentPassword" rules={[{ required: true, message: '请输入当前密码' }]}>
              <Input.Password />
            </Form.Item>
            <Form.Item label="新密码" name="newPassword" rules={[{ required: true, message: '请输入新密码' }, { min: 8, message: '密码至少 8 位' }]}>
              <Input.Password />
            </Form.Item>
            <Button htmlType="submit">保存密码</Button>
          </Form>
        </div>
        <div className="security-card">
          <Typography.Title level={5}>语言偏好</Typography.Title>
          <Typography.Text type="secondary">通过顶部语言选择器切换。</Typography.Text>
        </div>
      </div>

      {currentUser.role === 'SUPER_ADMIN' ? (
        <div className="security-card account-admin-card">
          <Typography.Title level={5}>用户管理</Typography.Title>
          <Form form={createForm} layout="inline" className="account-create-form" onFinish={createAccount}>
            <Form.Item name="username" rules={[{ required: true, message: '请输入用户名' }]}>
              <Input placeholder="用户名" />
            </Form.Item>
            <Form.Item name="displayName" rules={[{ required: true, message: '请输入显示名' }]}>
              <Input placeholder="显示名" />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, message: '请输入初始密码' }, { min: 8, message: '密码至少 8 位' }]}>
              <Input.Password placeholder="初始密码" />
            </Form.Item>
            <Button type="primary" htmlType="submit">新建</Button>
          </Form>
          <Table<Account>
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={accountsQuery.data || []}
            loading={accountsQuery.isFetching}
            columns={[
              { title: '用户名', dataIndex: 'username' },
              { title: '显示名', dataIndex: 'displayName' },
              { title: '角色', dataIndex: 'role', render: (role) => <Tag color={role === 'SUPER_ADMIN' ? 'blue' : 'default'}>{role === 'SUPER_ADMIN' ? '超管' : '用户'}</Tag> },
              { title: '状态', dataIndex: 'enabled', render: (enabled) => <Tag color={enabled ? 'green' : 'red'}>{enabled ? '启用' : '禁用'}</Tag> },
              {
                title: '操作',
                render: (_, account) => (
                  <Space>
                    <Button size="small" disabled={account.role === 'SUPER_ADMIN' || account.builtIn} onClick={() => renameAccount(account)}>编辑</Button>
                    <Button size="small" onClick={() => resetPassword(account)}>重置密码</Button>
                    <Button size="small" danger disabled={account.role === 'SUPER_ADMIN' || account.builtIn} onClick={() => toggleAccount(account)}>
                      {account.enabled ? '禁用' : '启用'}
                    </Button>
                  </Space>
                )
              }
            ]}
          />
        </div>
      ) : null}
    </Drawer>
  );
}

function renderView(view: OpenView, t: TFunction<'app'>) {
  if (view.type === 'welcome') {
    return (
      <div className="empty-workspace">
        <Typography.Title level={3}>{t('app:welcome.title')}</Typography.Title>
        <Typography.Text type="secondary">{t('app:welcome.description')}</Typography.Text>
      </div>
    );
  }
  if (view.type === 'config') {
    return <ConfigView />;
  }
  if (view.type === 'topic') {
    return <TopicView cluster={view.cluster} topicName={view.topic} />;
  }
  if (view.type === 'broker') {
    return <BrokerView cluster={view.cluster} brokerId={view.brokerId} />;
  }
  if (view.type === 'group') {
    return <ConsumerGroupsView cluster={view.cluster} groupId={view.groupId} />;
  }
  if (view.type === 'acl') {
    return <AclView cluster={view.cluster} selectedAcl={view.acl} />;
  }
  if (view.type === 'schema-subject') {
    return <SchemaRegistryView cluster={view.cluster} subjectName={view.subject} versionNumber={view.version} />;
  }
  return <ConnectView cluster={view.cluster} connectorName={view.connector} />;
}

function viewKey(view: OpenView) {
  if (view.type === 'welcome') {
    return 'welcome';
  }
  if (view.type === 'config') {
    return 'config';
  }
  if (view.type === 'topic') {
    return `topic:${view.cluster.id}:${encodeURIComponent(view.topic)}`;
  }
  if (view.type === 'broker') {
    return `broker:${view.cluster.id}:${view.brokerId}`;
  }
  if (view.type === 'group') {
    return `group:${view.cluster.id}:${encodeURIComponent(view.groupId)}`;
  }
  if (view.type === 'acl') {
    return `acl:${view.cluster.id}:${aclKey(view.acl)}`;
  }
  if (view.type === 'schema-subject') {
    return `schema-subject:${view.cluster.id}:${encodeURIComponent(view.subject)}:${view.version ?? 'latest'}`;
  }
  if (view.type === 'connector') {
    return `connector:${view.cluster.id}:${encodeURIComponent(view.connector)}`;
  }
  return 'workspace';
}

function explorerKey(view: OpenView) {
  if (view.type === 'topic') {
    return viewKey(view);
  }
  return undefined;
}

function viewLabel(view: OpenView, t: TFunction<'app'>) {
  if (view.type === 'welcome') {
    return t('app:tabs.home');
  }
  if (view.type === 'config') {
    return t('app:tabs.config');
  }
  if (view.type === 'topic') {
    return view.topic;
  }
  if (view.type === 'broker') {
    return t('app:tabs.broker', { id: view.brokerId });
  }
  if (view.type === 'group') {
    return view.groupId;
  }
  if (view.type === 'acl') {
    return `${view.acl.resourceType}:${view.acl.resourceName}`;
  }
  if (view.type === 'schema-subject') {
    return view.version ? `${view.subject} v${view.version}` : view.subject;
  }
  if (view.type === 'connector') {
    return view.connector;
  }
  return t('app:tabs.workspace');
}

function aclKey(acl: AclBinding) {
  return [
    acl.resourceType,
    acl.resourceName,
    acl.patternType,
    acl.principal,
    acl.host,
    acl.operation,
    acl.permissionType
  ].map(encodeURIComponent).join('|');
}

export default App;
