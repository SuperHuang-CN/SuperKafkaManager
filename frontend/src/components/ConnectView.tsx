import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntApp, Button, Card, Empty, Form, Input, Modal, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import Editor from '@monaco-editor/react';
import { Pause, Play, Plus, RefreshCcw, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { ClusterProfile, ConnectConnectorPlugin, ConnectConnectorSummary } from '../types';

type Props = {
  cluster: ClusterProfile;
  connectorName?: string;
};

export default function ConnectView({ cluster, connectorName }: Props) {
  const queryClient = useQueryClient();
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'connect']);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(connectorName ?? null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState({ name: '', connectorClass: '', config: '' });
  const connectorsQuery = useQuery({ queryKey: ['connectors', cluster.id], queryFn: () => api.connectConnectors(cluster.id) });
  const pluginsQuery = useQuery({ queryKey: ['connector-plugins', cluster.id], queryFn: () => api.connectPlugins(cluster.id) });
  const detailQuery = useQuery({
    queryKey: ['connector', cluster.id, selected],
    enabled: Boolean(selected),
    queryFn: () => api.connectConnector(cluster.id, selected!)
  });

  useEffect(() => {
    if (connectorName) {
      setSelected(connectorName);
    }
  }, [connectorName]);

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (connectorsQuery.data || []).filter((item) => !needle || item.name.toLowerCase().includes(needle));
  }, [connectorsQuery.data, filter]);

  const actionMessages = {
    pause: {
      success: t('connect:success.pauseRequested'),
      error: t('connect:errors.pauseFailed')
    },
    resume: {
      success: t('connect:success.resumeRequested'),
      error: t('connect:errors.resumeFailed')
    },
    restart: {
      success: t('connect:success.restartRequested'),
      error: t('connect:errors.restartFailed')
    }
  };

  const runAction = async (action: 'pause' | 'resume' | 'restart') => {
    if (!selected) {
      return;
    }
    try {
      await api.connectAction(cluster.id, selected, action);
      message.success(actionMessages[action].success);
      await queryClient.invalidateQueries({ queryKey: ['connectors', cluster.id] });
      await queryClient.invalidateQueries({ queryKey: ['connector', cluster.id, selected] });
    } catch (error) {
      message.error(error instanceof Error ? error.message : actionMessages[action].error);
    }
  };

  const createConnector = async () => {
    try {
      const config = parseProperties(createDraft.config);
      if (createDraft.connectorClass) {
        config['connector.class'] = createDraft.connectorClass;
      }
      await api.createConnector(cluster.id, { name: createDraft.name, config });
      message.success(t('connect:success.created'));
      setCreateOpen(false);
      setSelected(createDraft.name);
      await queryClient.invalidateQueries({ queryKey: ['connectors', cluster.id] });
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('connect:errors.createFailed'));
    }
  };

  const restartTask = async (taskId: number) => {
    if (!selected) {
      return;
    }
    try {
      await api.restartConnectorTask(cluster.id, selected, taskId);
      message.success(t('connect:success.taskRestartRequested', { taskId }));
      await queryClient.invalidateQueries({ queryKey: ['connector', cluster.id, selected] });
      await queryClient.invalidateQueries({ queryKey: ['connectors', cluster.id] });
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('connect:errors.taskRestartFailed'));
    }
  };

  const detailContent = selected ? (
    <div className={connectorName ? 'detail-panel topic-detail-card' : undefined}>
      <div className="detail-header">
        <div>
          <Typography.Title level={5}>{selected}</Typography.Title>
          <Typography.Text type="secondary">{detailQuery.data ? t('connect:detail.ready') : t('connect:detail.loading')}</Typography.Text>
        </div>
        <Space>
          <Button icon={<Pause size={15} />} onClick={() => runAction('pause')}>
            {t('connect:actions.pause')}
          </Button>
          <Button icon={<Play size={15} />} onClick={() => runAction('resume')}>
            {t('connect:actions.resume')}
          </Button>
          <Button icon={<RefreshCcw size={15} />} onClick={() => runAction('restart')}>
            {t('connect:actions.restart')}
          </Button>
        </Space>
      </div>
      <Tabs
        items={[
          {
            key: 'tasks',
            label: t('connect:tabs.tasks'),
            children: (
              <Table
                rowKey="id"
                size="small"
                dataSource={detailQuery.data?.status?.tasks || []}
                pagination={false}
                columns={[
                  { title: t('connect:fields.task'), dataIndex: 'id', width: 90 },
                  {
                    title: t('connect:fields.state'),
                    dataIndex: 'state',
                    width: 120,
                    render: (state: string) => <Tag color={state === 'RUNNING' ? 'green' : state === 'FAILED' ? 'red' : 'orange'}>{state}</Tag>
                  },
                  { title: t('connect:fields.worker'), dataIndex: 'worker_id', ellipsis: true },
                  {
                    title: t('common:fields.action'),
                    width: 120,
                    render: (_, row) => (
                      <Button size="small" icon={<RefreshCcw size={14} />} onClick={() => restartTask(row.id)}>
                        {t('connect:actions.restart')}
                      </Button>
                    )
                  }
                ]}
              />
            )
          },
          {
            key: 'status',
            label: t('connect:tabs.status'),
            children: <JsonEditor value={detailQuery.data?.status} />
          },
          {
            key: 'config',
            label: t('connect:tabs.config'),
            children: <JsonEditor value={detailQuery.data?.config} />
          },
          {
            key: 'info',
            label: t('connect:tabs.info'),
            children: <JsonEditor value={detailQuery.data?.info} />
          }
        ]}
      />
    </div>
  ) : (
    <Empty description={t('connect:empty.selectConnector')} />
  );

  return (
    <div className="workspace-panel">
      <div className="workspace-toolbar">
        <div>
          <Typography.Title level={4}>{t('connect:title')}</Typography.Title>
          <Typography.Text type="secondary">{t('connect:description', { cluster: cluster.name })}</Typography.Text>
        </div>
        <Space>
          <Tag className={`env-badge ${cluster.environment}`}>{cluster.environment}</Tag>
          <Button icon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
            {t('connect:actions.create')}
          </Button>
          <Button icon={<RefreshCw size={16} />} onClick={() => connectorsQuery.refetch()}>
            {t('common:actions.refresh')}
          </Button>
        </Space>
      </div>

      {connectorName ? detailContent : (
        <div className="split-grid">
          <Card>
            <Input.Search placeholder={t('connect:searchPlaceholder')} allowClear value={filter} onChange={(event) => setFilter(event.target.value)} />
            <Table<ConnectConnectorSummary>
              rowKey="name"
              size="small"
              loading={connectorsQuery.isLoading}
              dataSource={rows}
              pagination={{ pageSize: 20, size: 'small' }}
              rowClassName={(row) => (row.name === selected ? 'selected-row' : '')}
              onRow={(row) => ({ onClick: () => setSelected(row.name) })}
              columns={[
                { title: t('connect:fields.connector'), dataIndex: 'name', ellipsis: true },
                {
                  title: t('connect:fields.state'),
                  dataIndex: 'state',
                  width: 110,
                  render: (state: string) => <Tag color={state === 'RUNNING' ? 'green' : state === 'FAILED' ? 'red' : 'orange'}>{state}</Tag>
                },
                {
                  title: t('connect:fields.tasks'),
                  width: 86,
                  render: (_, row) => (
                    <Tag color={row.failedTasks > 0 ? 'red' : 'blue'}>
                      {row.totalTasks - row.failedTasks}/{row.totalTasks}
                    </Tag>
                  )
                }
              ]}
            />
          </Card>
          <Card className="topic-detail-card">{detailContent}</Card>
        </div>
      )}
      <Modal
        title={t('connect:createModal.title')}
        open={createOpen}
        okText={t('common:actions.create')}
        cancelText={t('common:actions.cancel')}
        onCancel={() => setCreateOpen(false)}
        onOk={createConnector}
        width={780}
      >
        <Form layout="vertical">
          <Form.Item label={t('common:fields.name')} required>
            <Input value={createDraft.name} onChange={(event) => setCreateDraft({ ...createDraft, name: event.target.value })} />
          </Form.Item>
          <Form.Item label={t('connect:fields.connectorClass')}>
            <Select
              showSearch
              value={createDraft.connectorClass || undefined}
              placeholder={t('connect:placeholders.installedPlugin')}
              options={(pluginsQuery.data || []).map((plugin: ConnectConnectorPlugin) => ({
                value: plugin.class,
                label: `${plugin.class} (${plugin.type}, ${plugin.version})`
              }))}
              onChange={(connectorClass) => setCreateDraft({ ...createDraft, connectorClass })}
            />
          </Form.Item>
          <Form.Item label={t('connect:fields.config')} required>
            <Input.TextArea
              className="mono-input"
              placeholder={t('connect:placeholders.configExample')}
              autoSize={{ minRows: 12, maxRows: 20 }}
              value={createDraft.config}
              onChange={(event) => setCreateDraft({ ...createDraft, config: event.target.value })}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function JsonEditor({ value }: { value: unknown }) {
  return (
    <Editor
      height="520px"
      language="json"
      value={JSON.stringify(value || {}, null, 2)}
      options={{ readOnly: true, minimap: { enabled: false }, fontSize: 12, wordWrap: 'on' }}
    />
  );
}

function parseProperties(raw: string) {
  const properties: Record<string, string> = {};
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const separator = trimmed.indexOf('=');
    if (separator > 0) {
      properties[trimmed.slice(0, separator).trim()] = trimmed.slice(separator + 1).trim();
    }
  }
  return properties;
}
