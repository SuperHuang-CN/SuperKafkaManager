import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { App as AntApp, Alert, Button, Input, InputNumber, Select, Space, Table, Tag, Typography } from 'antd';
import { Ban, Play, Save, Search, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import i18n from '../i18n';
import type {
  ClusterProfile,
  MessageImportPreview,
  MessageImportResult,
  MessageRecord,
  MessageSearchTask,
  Partition,
  TopicPreference
} from '../types';

type Props = {
  cluster: ClusterProfile;
  topic: string;
  partitionOptions: { value: number; label: string }[];
};

const contentTypeValues = ['auto', 'raw', 'string', 'json', 'xml', 'avro', 'json_schema', 'protobuf'] as const;

export function topicPartitionOptions(partitions: Partition[]) {
  return partitions.map((partition) => ({
    value: partition.partition,
    label: i18n.t('messages:browser.partitionLabel', { partition: partition.partition })
  }));
}

export function MessageFindPanel({
  cluster,
  topic,
  partitionOptions,
  onMessageSelect
}: {
  cluster: ClusterProfile;
  topic: string;
  partitionOptions: { value: number; label: string }[];
  onMessageSelect: (message: MessageRecord | null) => void;
}) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'messages']);
  const localizedPartitionOptions = useMemo(
    () => partitionOptions.map((option) => ({ ...option, label: t('messages:browser.partitionLabel', { partition: option.value }) })),
    [partitionOptions, t]
  );
  const [query, setQuery] = useState('');
  const [selectedPartitions, setSelectedPartitions] = useState<number[]>([]);
  const [startMode, setStartMode] = useState('EARLIEST');
  const [offset, setOffset] = useState<number | null>(null);
  const [timestamp, setTimestamp] = useState<number | null>(null);
  const [maxResults, setMaxResults] = useState(100);
  const [maxScanned, setMaxScanned] = useState(100000);
  const [timeoutMs, setTimeoutMs] = useState(120000);
  const [task, setTask] = useState<MessageSearchTask | null>(null);
  const [starting, setStarting] = useState(false);

  const running = task?.status === 'QUEUED' || task?.status === 'RUNNING';
  const taskId = task?.id;

  useEffect(() => {
    if (!taskId || !running) {
      return undefined;
    }
    const timer = window.setInterval(async () => {
      try {
        const next = await api.messageSearchTask(cluster.id, topic, taskId);
        setTask(next);
      } catch (error) {
        message.error(error instanceof Error ? error.message : t('messages:search.errors.refreshFailed'));
        window.clearInterval(timer);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [cluster.id, message, running, t, taskId, topic]);

  const start = async () => {
    setStarting(true);
    try {
      const next = await api.startMessageSearch(cluster.id, topic, {
        query,
        partitions: selectedPartitions.length ? selectedPartitions : undefined,
        startMode,
        offset: startMode === 'OFFSET' && offset != null ? offset : undefined,
        timestamp: startMode === 'TIMESTAMP' && timestamp != null ? timestamp : undefined,
        maxResults,
        maxScanned,
        timeoutMs
      });
      setTask(next);
      message.success(t('messages:search.success.started'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('messages:search.errors.startFailed'));
    } finally {
      setStarting(false);
    }
  };

  const cancel = async () => {
    if (!task) {
      return;
    }
    const next = await api.cancelMessageSearch(cluster.id, topic, task.id);
    setTask(next);
  };

  return (
    <Space direction="vertical" className="full-width" size="middle">
      <Space wrap>
        <Input.Search placeholder={t('messages:search.queryPlaceholder')} value={query} onChange={(event) => setQuery(event.target.value)} style={{ width: 260 }} />
        <Select
          mode="multiple"
          allowClear
          maxTagCount="responsive"
          placeholder={t('messages:search.allPartitions')}
          value={selectedPartitions}
          options={localizedPartitionOptions}
          onChange={setSelectedPartitions}
          style={{ minWidth: 220 }}
        />
        <Select
          value={startMode}
          style={{ width: 130 }}
          options={[
            { value: 'EARLIEST', label: t('common:offsetModes.earliest') },
            { value: 'LATEST', label: t('common:offsetModes.latest') },
            { value: 'OFFSET', label: t('common:offsetModes.offset') },
            { value: 'TIMESTAMP', label: t('common:offsetModes.timestamp') }
          ]}
          onChange={setStartMode}
        />
        {startMode === 'OFFSET' && <InputNumber min={0} value={offset ?? 0} onChange={(value) => setOffset(Number(value || 0))} />}
        {startMode === 'TIMESTAMP' && (
          <InputNumber min={0} value={timestamp ?? Date.now()} onChange={(value) => setTimestamp(Number(value || Date.now()))} style={{ width: 180 }} />
        )}
        <InputNumber min={1} max={1000} value={maxResults} onChange={(value) => setMaxResults(Number(value || 100))} />
        <InputNumber min={1} max={5000000} value={maxScanned} onChange={(value) => setMaxScanned(Number(value || 100000))} />
        <InputNumber min={1000} max={300000} value={timeoutMs} onChange={(value) => setTimeoutMs(Number(value || 120000))} />
        <Button type="primary" icon={<Search size={16} />} loading={starting} disabled={!query.trim()} onClick={start}>
          {t('messages:search.actions.start')}
        </Button>
        <Button icon={<Ban size={16} />} disabled={!running} onClick={cancel}>
          {t('common:actions.cancel')}
        </Button>
      </Space>

      {task && (
        <Space wrap>
          <Tag color={statusColor(task.status)}>{task.status}</Tag>
          <Typography.Text type="secondary">{t('messages:search.progress.scanned', { count: task.totalScanned })}</Typography.Text>
          <Typography.Text type="secondary">{t('messages:search.progress.matched', { count: task.totalMatched })}</Typography.Text>
          {task.error && <Typography.Text type="danger">{task.error}</Typography.Text>}
        </Space>
      )}

      <Table<MessageRecord>
        rowKey={(row) => `${row.partition}:${row.offset}`}
        size="small"
        dataSource={task?.results || []}
        pagination={{ pageSize: 12, size: 'small' }}
        onRow={(row) => ({ onClick: () => onMessageSelect(row) })}
        columns={[
          { title: t('common:fields.partition'), dataIndex: 'partition', width: 90 },
          { title: t('common:fields.offset'), dataIndex: 'offset', width: 110 },
          { title: t('common:fields.timestamp'), width: 190, render: (_, row) => new Date(row.timestamp).toLocaleString() },
          { title: t('common:fields.key'), dataIndex: 'key', ellipsis: true },
          { title: t('common:fields.value'), dataIndex: 'value', ellipsis: true }
        ]}
      />
    </Space>
  );
}

export function MessageImportPanel({
  cluster,
  topic,
  partitionOptions
}: Props) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'messages']);
  const localizedPartitionOptions = useMemo(
    () => partitionOptions.map((option) => ({ ...option, label: t('messages:browser.partitionLabel', { partition: option.value }) })),
    [partitionOptions, t]
  );
  const [format, setFormat] = useState('JSONL');
  const [defaultPartition, setDefaultPartition] = useState<number | undefined>();
  const [content, setContent] = useState('');
  const [preview, setPreview] = useState<MessageImportPreview | null>(null);
  const [result, setResult] = useState<MessageImportResult | null>(null);
  const [loading, setLoading] = useState(false);

  const previewImport = async () => {
    setLoading(true);
    try {
      const next = await api.previewMessageImport(cluster.id, topic, { format, content, defaultPartition, maxPreview: 50 });
      setPreview(next);
      setResult(null);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('messages:import.errors.previewFailed'));
    } finally {
      setLoading(false);
    }
  };

  const executeImport = async () => {
    setLoading(true);
    try {
      const next = await api.executeMessageImport(cluster.id, topic, { format, content, defaultPartition, maxRecords: 10000 });
      setResult(next);
      message.success(t('messages:import.success.imported', { count: next.successCount }));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('messages:import.errors.importFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Space direction="vertical" className="full-width" size="middle">
      <Space wrap>
        <Select
          value={format}
          style={{ width: 120 }}
          options={[
            { value: 'JSONL', label: 'JSONL' },
            { value: 'CSV', label: 'CSV' },
            { value: 'TEXT', label: 'TEXT' }
          ]}
          onChange={setFormat}
        />
        <Select
          allowClear
          placeholder={t('messages:import.defaultPartition')}
          value={defaultPartition}
          options={localizedPartitionOptions}
          onChange={setDefaultPartition}
          style={{ width: 190 }}
        />
        <Button icon={<Play size={16} />} loading={loading} disabled={!content.trim()} onClick={previewImport}>
          {t('messages:import.actions.preview')}
        </Button>
        <Button type="primary" icon={<Upload size={16} />} loading={loading} disabled={!preview?.previewRecords.length} onClick={executeImport}>
          {t('common:actions.import')}
        </Button>
      </Space>
      <Input.TextArea
        className="mono-input"
        autoSize={{ minRows: 8, maxRows: 18 }}
        placeholder={placeholderFor(format, t)}
        value={content}
        onChange={(event) => setContent(event.target.value)}
      />
      {preview?.errors.length ? <Alert type="warning" showIcon message={preview.errors.join('\n')} /> : null}
      {preview && (
        <Table
          rowKey="line"
          size="small"
          dataSource={preview.previewRecords}
          pagination={{ pageSize: 8, size: 'small' }}
          columns={[
            { title: t('messages:import.columns.line'), dataIndex: 'line', width: 80 },
            { title: t('common:fields.partition'), dataIndex: 'partition', width: 100, render: (value) => value ?? '-' },
            { title: t('common:fields.key'), dataIndex: 'key', ellipsis: true },
            { title: t('common:fields.value'), dataIndex: 'value', ellipsis: true },
            { title: t('messages:import.columns.headers'), dataIndex: 'headers', ellipsis: true, render: (headers) => JSON.stringify(headers || {}) }
          ]}
        />
      )}
      {result && (
        <Space direction="vertical" className="full-width">
          <Space wrap>
            <Tag color="green">{t('messages:import.result.success', { count: result.successCount })}</Tag>
            <Tag color={result.failureCount ? 'red' : 'default'}>{t('messages:import.result.failed', { count: result.failureCount })}</Tag>
            <Typography.Text type="secondary">{t('messages:import.result.total', { count: result.totalRecords })}</Typography.Text>
          </Space>
          <Table
            rowKey={(_, index) => String(index)}
            size="small"
            dataSource={result.items}
            pagination={{ pageSize: 8, size: 'small' }}
            columns={[
              { title: t('messages:import.columns.line'), dataIndex: 'line', width: 80 },
              { title: t('common:fields.partition'), dataIndex: 'partition', width: 100, render: (value) => value ?? '-' },
              { title: t('common:fields.offset'), dataIndex: 'offset', width: 120, render: (value) => value ?? '-' },
              { title: t('common:fields.timestamp'), dataIndex: 'timestamp', width: 190, render: (value) => (value ? new Date(value).toLocaleString() : '-') },
              { title: t('messages:import.columns.error'), dataIndex: 'error', ellipsis: true, render: (value) => value || '-' }
            ]}
          />
        </Space>
      )}
    </Space>
  );
}

export function TopicMessagePreferencesPanel({ cluster, topic }: { cluster: ClusterProfile; topic: string }) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'messages']);
  const contentTypeOptions = useMemo(
    () =>
      contentTypeValues.map((value) => ({
        value,
        label: t(`messages:preferences.contentTypes.${value}`)
      })),
    [t]
  );
  const preferenceQuery = useQuery({ queryKey: ['topic-preference', cluster.id, topic], queryFn: () => api.topicPreference(cluster.id, topic) });
  const [draft, setDraft] = useState<TopicPreference>({ keyContentType: 'auto', valueContentType: 'auto', liveTailLimit: 100 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (preferenceQuery.data) {
      setDraft(preferenceQuery.data);
    }
  }, [preferenceQuery.data]);

  const save = async () => {
    setSaving(true);
    try {
      const next = await api.saveTopicPreference(cluster.id, topic, draft);
      setDraft(next);
      message.success(t('messages:preferences.success.saved'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('messages:preferences.errors.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Space direction="vertical" className="full-width" size="middle">
      <Space wrap>
        <Typography.Text>{t('messages:preferences.fields.keyType')}</Typography.Text>
        <Select value={draft.keyContentType} options={contentTypeOptions} onChange={(value) => setDraft({ ...draft, keyContentType: value })} style={{ width: 150 }} />
        <Typography.Text>{t('messages:preferences.fields.valueType')}</Typography.Text>
        <Select value={draft.valueContentType} options={contentTypeOptions} onChange={(value) => setDraft({ ...draft, valueContentType: value })} style={{ width: 150 }} />
        <Typography.Text>{t('messages:preferences.fields.tailLimit')}</Typography.Text>
        <InputNumber min={1} max={500} value={draft.liveTailLimit} onChange={(value) => setDraft({ ...draft, liveTailLimit: Number(value || 100) })} />
        <Button type="primary" icon={<Save size={16} />} loading={saving} onClick={save}>
          {t('common:actions.save')}
        </Button>
      </Space>
      <Typography.Text type="secondary">
        {t('messages:preferences.description')}
      </Typography.Text>
    </Space>
  );
}

function statusColor(status: string) {
  if (status === 'COMPLETED') {
    return 'green';
  }
  if (status === 'FAILED' || status === 'CANCELLED') {
    return 'red';
  }
  return 'blue';
}

function placeholderFor(format: string, t: (key: string) => string) {
  if (format === 'CSV') {
    return t('messages:import.placeholders.csv');
  }
  if (format === 'TEXT') {
    return t('messages:import.placeholders.text');
  }
  return t('messages:import.placeholders.jsonl');
}
