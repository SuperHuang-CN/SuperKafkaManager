import { useEffect, useMemo, useState } from 'react';
import { Alert, App as AntApp, AutoComplete, Badge, Button, Drawer, Input, Modal, Space, Table, Tag, Tooltip, Typography } from 'antd';
import { Check, Copy, Edit3, FileText, Plus, RefreshCw, RotateCcw, X } from 'lucide-react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { ClusterProfile } from '../types';
import {
  buildBulkPreviewRows,
  buildConfigRows,
  buildUpdatePayload,
  commonTopicConfigKeys,
  countPendingChanges,
  mergeDraft,
  parseBulkConfig,
  resetDraftValue,
  setDraftValue,
  summarizeConfigChanges,
  type BulkPreviewRow,
  type BulkPreviewStatus,
  type ConfigDraft,
  type ConfigRow,
  type ConfigChangeStatus
} from '../utils/topicConfigChanges';

type Props = {
  cluster: ClusterProfile;
  topic: string;
  configs: Record<string, string>;
  loading?: boolean;
  onRefresh: () => Promise<unknown> | unknown;
  onApplied: () => Promise<unknown> | unknown;
};

export default function TopicConfigsPanel({ cluster, topic, configs, loading, onRefresh, onApplied }: Props) {
  const { t } = useTranslation(['common', 'topic']);
  const { message } = AntApp.useApp();
  const [filter, setFilter] = useState('');
  const [draft, setDraft] = useState<ConfigDraft>({});
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [addKey, setAddKey] = useState('');
  const [addValue, setAddValue] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkRaw, setBulkRaw] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    setFilter('');
    setDraft({});
    setEditingKey(null);
    setEditingValue('');
    setReviewOpen(false);
  }, [topic]);

  const rows = useMemo(() => buildConfigRows(configs, draft, filter), [configs, draft, filter]);
  const reviewRows = useMemo(() => summarizeConfigChanges(configs, draft), [configs, draft]);
  const pendingCount = countPendingChanges(draft);
  const bulkPreview = useMemo(() => parseBulkConfig(bulkRaw), [bulkRaw]);
  const bulkPreviewRows = useMemo(() => buildBulkPreviewRows(bulkPreview, configs, draft), [bulkPreview, configs, draft]);
  const bulkHasInvalidRows = bulkPreviewRows.some((row) => row.status === 'INVALID');
  const bulkHasActionableRows = bulkPreviewRows.some((row) => row.status !== 'INVALID' && (row.status !== 'NO_OP' || row.message.includes('Overrides pending')));
  const keyOptions = useMemo(
    () =>
      Array.from(new Set([...commonTopicConfigKeys, ...Object.keys(configs)])).map((key) => ({
        value: key
      })),
    [configs]
  );
  const hasHighRiskChanges = reviewRows.some((row) => row.highRisk);

  const startEdit = (row: ConfigRow) => {
    setEditingKey(row.key);
    setEditingValue(row.nextValue ?? row.currentValue ?? '');
  };

  const saveEdit = () => {
    if (!editingKey) {
      return;
    }
    setDraft((previous) => setDraftValue(previous, editingKey, editingValue, configs));
    setEditingKey(null);
    setEditingValue('');
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditingValue('');
  };

  const discardRow = (key: string) => {
    setDraft((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
    if (editingKey === key) {
      cancelEdit();
    }
  };

  const resetOverride = (key: string) => {
    setDraft((previous) => resetDraftValue(previous, key, configs));
  };

  const copyValue = async (row: ConfigRow) => {
    const value = row.nextValue ?? row.currentValue;
    if (value == null) {
      return;
    }
    await navigator.clipboard.writeText(value);
    message.success(t('topic:configs.copied'));
  };

  const saveAdd = () => {
    const key = addKey.trim();
    if (!key) {
      message.warning(t('topic:configs.keyRequired'));
      return;
    }
    setDraft((previous) => setDraftValue(previous, key, addValue, configs));
    setAddOpen(false);
    setAddKey('');
    setAddValue('');
  };

  const applyBulk = () => {
    if (bulkHasInvalidRows || !bulkHasActionableRows) {
      return;
    }
    setDraft((previous) => mergeDraft(previous, bulkPreview.changes, configs));
    setBulkOpen(false);
    setBulkRaw('');
  };

  const copyCurrentConfigs = async () => {
    const raw = Object.entries(configs)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');
    await navigator.clipboard.writeText(raw);
    message.success(t('topic:configs.currentCopied'));
  };

  const applyChanges = async () => {
    if (!pendingCount) {
      return;
    }
    setApplying(true);
    try {
      await api.updateTopicConfigs(cluster.id, topic, buildUpdatePayload(draft));
      message.success(t('topic:configs.updated'));
      setDraft({});
      setReviewOpen(false);
      await onApplied();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('topic:configs.updateFailed'));
    } finally {
      setApplying(false);
    }
  };

  const columns = [
    {
      title: t('topic:fields.key'),
      dataIndex: 'key',
      width: 320,
      render: (key: string, row: ConfigRow) => (
        <Space size={6}>
          <Typography.Text className="config-key">{key}</Typography.Text>
          {row.highRisk && <Tag color="red">{t('topic:configs.risk')}</Tag>}
        </Space>
      )
    },
    {
      title: t('topic:fields.currentValue'),
      dataIndex: 'currentValue',
      ellipsis: true,
      render: (value: string | undefined) => <ConfigValue value={value} />
    },
    {
      title: t('topic:fields.nextValue'),
      width: 360,
      ellipsis: true,
      render: (_: unknown, row: ConfigRow) =>
        editingKey === row.key ? (
          <Input
            className="mono-input"
            value={editingValue}
            autoFocus
            onChange={(event) => setEditingValue(event.target.value)}
            onPressEnter={saveEdit}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                cancelEdit();
              }
            }}
          />
        ) : row.status === 'RESET' ? (
          <Typography.Text type="secondary">{t('topic:configs.useDefault')}</Typography.Text>
        ) : row.status === 'UNCHANGED' ? (
          <Typography.Text type="secondary">{t('common:empty.dash')}</Typography.Text>
        ) : (
          <ConfigValue value={row.nextValue} strong />
        )
    },
    {
      title: t('common:fields.status'),
      dataIndex: 'status',
      width: 120,
      render: (status: ConfigChangeStatus) => <StatusTag status={status} />
    },
    {
      title: t('common:fields.actions'),
      width: 176,
      render: (_: unknown, row: ConfigRow) =>
        editingKey === row.key ? (
          <Space size={4}>
            <Tooltip title={t('common:actions.save')}>
              <Button size="small" type="primary" icon={<Check size={14} />} onClick={saveEdit} />
            </Tooltip>
            <Tooltip title={t('common:actions.cancel')}>
              <Button size="small" icon={<X size={14} />} onClick={cancelEdit} />
            </Tooltip>
          </Space>
        ) : (
          <Space size={4}>
            <Tooltip title={t('common:actions.edit')}>
              <Button size="small" icon={<Edit3 size={14} />} onClick={() => startEdit(row)} />
            </Tooltip>
            <Tooltip title={t('topic:configs.resetOverride')}>
              <Button
                size="small"
                icon={<RotateCcw size={14} />}
                disabled={row.currentValue == null}
                onClick={() => resetOverride(row.key)}
              />
            </Tooltip>
            <Tooltip title={t('topic:configs.copyValue')}>
              <Button size="small" icon={<Copy size={14} />} disabled={row.currentValue == null && row.nextValue == null} onClick={() => copyValue(row)} />
            </Tooltip>
            {row.status !== 'UNCHANGED' && (
              <Tooltip title={t('topic:configs.discardChange')}>
                <Button size="small" icon={<X size={14} />} onClick={() => discardRow(row.key)} />
              </Tooltip>
            )}
          </Space>
        )
    }
  ];

  return (
    <div className="topic-configs-panel">
      <div className="config-toolbar">
        <Input.Search placeholder={t('topic:configs.searchPlaceholder')} allowClear value={filter} onChange={(event) => setFilter(event.target.value)} />
        <Space wrap>
          <Button icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
            {t('topic:actions.addConfig')}
          </Button>
          <Button icon={<FileText size={15} />} onClick={() => setBulkOpen(true)}>
            {t('topic:actions.bulkEdit')}
          </Button>
          <Button icon={<RefreshCw size={15} />} loading={loading} onClick={() => onRefresh()}>
            {t('common:actions.refresh')}
          </Button>
          <Badge count={pendingCount} size="small">
            <Button type="primary" disabled={!pendingCount} onClick={() => setReviewOpen(true)}>
              {t('common:actions.apply')}
            </Button>
          </Badge>
          <Button disabled={!pendingCount} onClick={() => setDraft({})}>
            {t('common:actions.discard')}
          </Button>
        </Space>
      </div>

      <Table<ConfigRow>
        rowKey="key"
        size="small"
        loading={loading}
        dataSource={rows}
        pagination={{ pageSize: 18, size: 'small' }}
        rowClassName={(row) => (row.status === 'UNCHANGED' ? '' : 'config-row-pending')}
        columns={columns}
      />

      <Drawer
        title={t('topic:configs.addTitle')}
        open={addOpen}
        onClose={() => setAddOpen(false)}
        width={520}
        footer={
          <Space>
            <Button type="primary" onClick={saveAdd}>
              {t('topic:configs.addToPending')}
            </Button>
            <Button onClick={() => setAddOpen(false)}>{t('common:actions.cancel')}</Button>
          </Space>
        }
      >
        <Space direction="vertical" className="full-width" size="middle">
          <AutoComplete
            value={addKey}
            options={keyOptions}
            filterOption={(input, option) => String(option?.value || '').toLowerCase().includes(input.toLowerCase())}
            onChange={setAddKey}
          >
            <Input placeholder={t('topic:configs.keyPlaceholder')} />
          </AutoComplete>
          <Input.TextArea
            className="mono-input"
            placeholder={t('common:fields.value')}
            autoSize={{ minRows: 4, maxRows: 10 }}
            value={addValue}
            onChange={(event) => setAddValue(event.target.value)}
          />
        </Space>
      </Drawer>

      <Drawer
        title={t('topic:configs.bulkTitle')}
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        width="min(1080px, 92vw)"
        extra={
          <Button icon={<Copy size={15} />} onClick={copyCurrentConfigs}>
            {t('topic:actions.copyCurrentConfigs')}
          </Button>
        }
        footer={
          <Space>
            <Button type="primary" disabled={!bulkRaw.trim() || bulkHasInvalidRows || !bulkHasActionableRows} onClick={applyBulk}>
              {t('topic:configs.addToPending')}
            </Button>
            <Button onClick={() => setBulkRaw('')}>{t('common:actions.clear')}</Button>
            <Button onClick={() => setBulkOpen(false)}>{t('common:actions.cancel')}</Button>
          </Space>
        }
      >
        <div className="bulk-edit-grid">
          <div className="bulk-edit-input">
            <Input.TextArea
              className="mono-input bulk-edit-textarea"
              placeholder={t('topic:configs.bulkPlaceholder')}
              value={bulkRaw}
              onChange={(event) => setBulkRaw(event.target.value)}
            />
          </div>
          <div className="bulk-edit-preview">
            <div className="bulk-preview-header">
              <Typography.Text strong>{t('topic:configs.preview')}</Typography.Text>
              {bulkRaw.trim() && (
                <Space size={6}>
                  <Tag>{t('topic:configs.rows', { count: bulkPreviewRows.length })}</Tag>
                  {bulkHasInvalidRows && <Tag color="red">{t('common:states.invalid')}</Tag>}
                  {!bulkHasInvalidRows && bulkHasActionableRows && <Tag color="green">{t('common:states.ready')}</Tag>}
                  {!bulkHasInvalidRows && !bulkHasActionableRows && <Tag>{t('common:states.noChanges')}</Tag>}
                </Space>
              )}
            </div>
            <Table<BulkPreviewRow>
              rowKey={(row) => `${row.status}:${row.key}:${row.line}`}
              size="small"
              dataSource={bulkPreviewRows}
              pagination={false}
              scroll={{ y: 520 }}
              locale={{ emptyText: t('topic:configs.pasteProperties') }}
              rowClassName={(row) => (row.status === 'INVALID' ? 'bulk-preview-invalid' : row.status === 'NO_OP' ? 'bulk-preview-noop' : '')}
              columns={[
                { title: t('common:fields.status'), dataIndex: 'status', width: 98, render: (status: BulkPreviewStatus) => <BulkStatusTag status={status} /> },
                {
                  title: t('topic:fields.key'),
                  dataIndex: 'key',
                  width: 210,
                  ellipsis: true,
                  render: (key: string, row: BulkPreviewRow) => (
                    <Space size={6}>
                      <Typography.Text className="config-key" ellipsis={{ tooltip: key }}>
                        {key}
                      </Typography.Text>
                      {row.highRisk && <Tag color="red">{t('topic:configs.risk')}</Tag>}
                    </Space>
                  )
                },
                { title: t('topic:configs.current'), dataIndex: 'currentValue', ellipsis: true, render: (value: string | undefined) => <ConfigValue value={value} /> },
                {
                  title: t('topic:fields.nextValue'),
                  dataIndex: 'nextValue',
                  ellipsis: true,
                  render: (_: string | undefined, row: BulkPreviewRow) =>
                    row.status === 'RESET' ? <Typography.Text type="secondary">{t('topic:configs.useDefault')}</Typography.Text> : <ConfigValue value={row.nextValue} strong={row.status !== 'NO_OP'} />
                },
                { title: t('topic:fields.line'), dataIndex: 'line', width: 64 },
                { title: t('common:fields.message'), dataIndex: 'message', ellipsis: true, render: (value: string) => <Typography.Text type="secondary">{translateBulkMessage(value, t)}</Typography.Text> }
              ]}
            />
          </div>
        </div>
      </Drawer>

      <Modal
        title={t('topic:configs.reviewTitle', { count: pendingCount })}
        open={reviewOpen}
        okText={t('topic:actions.applyChanges')}
        confirmLoading={applying}
        okButtonProps={{ disabled: !pendingCount }}
        onOk={applyChanges}
        onCancel={() => setReviewOpen(false)}
        width={920}
      >
        <Space direction="vertical" className="full-width" size="middle">
          {hasHighRiskChanges && <Alert type="warning" showIcon message={t('topic:configs.highRiskIncluded')} />}
          <Table<ConfigRow>
            rowKey="key"
            size="small"
            dataSource={reviewRows}
            pagination={false}
            columns={[
              { title: t('topic:fields.key'), dataIndex: 'key', width: 260, render: (key: string, row: ConfigRow) => <Space>{key}{row.highRisk && <Tag color="red">{t('topic:configs.risk')}</Tag>}</Space> },
              { title: t('topic:configs.current'), dataIndex: 'currentValue', render: (value: string | undefined) => <ConfigValue value={value} /> },
              {
                title: t('topic:fields.nextValue'),
                render: (_: unknown, row: ConfigRow) =>
                  row.status === 'RESET' ? <Typography.Text type="secondary">{t('topic:configs.useDefault')}</Typography.Text> : <ConfigValue value={row.nextValue} strong />
              },
              { title: t('common:fields.status'), dataIndex: 'status', width: 120, render: (status: ConfigChangeStatus) => <StatusTag status={status} /> }
            ]}
          />
        </Space>
      </Modal>
    </div>
  );
}

function ConfigValue({ value, strong }: { value?: string; strong?: boolean }) {
  const { t } = useTranslation(['common']);
  if (value == null || value === '') {
    return <Typography.Text type="secondary">{t('common:empty.dash')}</Typography.Text>;
  }
  return (
    <Typography.Text className="config-value" strong={strong} ellipsis={{ tooltip: value }}>
      {value}
    </Typography.Text>
  );
}

function StatusTag({ status }: { status: ConfigChangeStatus }) {
  const { t } = useTranslation(['topic']);
  const meta: Record<ConfigChangeStatus, { color?: string; label: string }> = {
    UNCHANGED: { label: t('topic:configs.current') },
    ADDED: { color: 'green', label: t('topic:configs.added') },
    MODIFIED: { color: 'orange', label: t('topic:configs.modified') },
    RESET: { color: 'red', label: t('topic:configs.reset') }
  };
  return <Tag color={meta[status].color}>{meta[status].label}</Tag>;
}

function BulkStatusTag({ status }: { status: BulkPreviewStatus }) {
  const { t } = useTranslation(['topic']);
  const meta: Record<BulkPreviewStatus, { color?: string; label: string }> = {
    INVALID: { color: 'red', label: t('topic:configs.invalid') },
    ADDED: { color: 'green', label: t('topic:configs.added') },
    MODIFIED: { color: 'orange', label: t('topic:configs.modified') },
    RESET: { color: 'red', label: t('topic:configs.reset') },
    NO_OP: { label: t('topic:configs.noOp') }
  };
  return <Tag color={meta[status].color}>{meta[status].label}</Tag>;
}

function translateBulkMessage(value: string, t: TFunction) {
  if (!value) {
    return t('common:empty.dash');
  }
  return value
    .split('; ')
    .map((message) => {
      const duplicateMatch = message.match(/^duplicate key uses line (\d+)$/);
      if (duplicateMatch) {
        return t('topic:configs.bulkMessages.duplicateKeyUsesLine', { line: duplicateMatch[1] });
      }
      const key = bulkMessageKeys[message];
      return key ? t(key) : message;
    })
    .join('; ');
}

const bulkMessageKeys: Record<string, string> = {
  'Reset key is empty': 'topic:configs.bulkMessages.resetKeyEmpty',
  'Expected key=value or -key': 'topic:configs.bulkMessages.expectedFormat',
  'Config key is empty': 'topic:configs.bulkMessages.configKeyEmpty',
  'Invalid line': 'topic:configs.bulkMessages.invalidLine',
  'Overrides pending': 'topic:configs.bulkMessages.overridesPending',
  'Reset key is not currently overridden': 'topic:configs.bulkMessages.resetKeyNotOverridden',
  'Same as current value': 'topic:configs.bulkMessages.sameAsCurrent'
};
