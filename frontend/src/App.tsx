import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntApp, Button, Layout, Spin, Tabs, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { LogOut, Settings } from 'lucide-react';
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
import type { AclBinding, AuthStatus, ClusterProfile } from './types';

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
  const meQuery = useQuery({ queryKey: ['me'], queryFn: api.me });

  const username = meQuery.data?.username || 'admin';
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
          <span>Super Kafka Manager</span>
        </div>
        <div className="topbar-actions">
          <Button icon={<Settings size={16} />} onClick={() => openView({ type: 'config' })}>
            {t('app:config')}
          </Button>
          <LanguageSwitcher />
          <span className="user-chip">{username}</span>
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
