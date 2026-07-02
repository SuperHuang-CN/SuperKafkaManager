import { useEffect, useMemo, useRef, useState } from 'react';
import { App as AntApp, Button, Input, InputNumber, Select, Space, Table, Tabs, Typography } from 'antd';
import Editor from '@monaco-editor/react';
import { Copy, Download, Pause, Play, Save, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { ClusterProfile, MessageRecord, Partition, ReadMessagesResponse } from '../types';

type Props = {
  cluster: ClusterProfile;
  topic: string;
  partitions: Partition[];
  selectedMessage: MessageRecord | null;
  onMessageSelect: (message: MessageRecord | null) => void;
};

export default function MessageBrowser({ cluster, topic, partitions, selectedMessage, onMessageSelect }: Props) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'messages']);
  const [partition, setPartition] = useState(0);
  const [startMode, setStartMode] = useState('LATEST');
  const [offset, setOffset] = useState<number | null>(null);
  const [timestamp, setTimestamp] = useState<number | null>(null);
  const [limit, setLimit] = useState(100);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveTail, setLiveTail] = useState(false);
  const [data, setData] = useState<ReadMessagesResponse | null>(null);
  const tailOffsetRef = useRef<number | null>(null);

  const filteredRecords = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) {
      return data?.records || [];
    }
    return (data?.records || []).filter((record) =>
      [
        record.key,
        record.value,
        record.decodedValue,
        String(record.offset),
        JSON.stringify(record.headers || [])
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [data?.records, filter]);

  const buildParams = () => {
    const params = new URLSearchParams();
    params.set('partition', String(partition));
    params.set('startMode', startMode);
    params.set('limit', String(limit));
    params.set('timeoutMs', '5000');
    if (startMode === 'OFFSET' && offset != null) {
      params.set('offset', String(offset));
    }
    if (startMode === 'TIMESTAMP' && timestamp != null) {
      params.set('timestamp', String(timestamp));
    }
    if (filter.trim()) {
      params.set('filter', filter.trim());
    }
    return params;
  };

  const read = async () => {
    const params = buildParams();
    setLoading(true);
    try {
      const result = await api.readMessages(cluster.id, topic, params);
      setData(result);
      tailOffsetRef.current = result.endOffset;
      onMessageSelect(result.records[0] || null);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('messages:browser.errors.readFailed'));
    } finally {
      setLoading(false);
    }
  };

  const exportJsonl = () => {
    window.open(api.exportMessagesUrl(cluster.id, topic, buildParams()), '_blank');
  };

  useEffect(() => {
    if (!liveTail) {
      return undefined;
    }
    let stopped = false;
    const tick = async () => {
      const fromOffset = tailOffsetRef.current;
      const params = new URLSearchParams();
      params.set('partition', String(partition));
      params.set('startMode', fromOffset == null ? 'LATEST' : 'OFFSET');
      params.set('limit', String(Math.min(limit, 100)));
      params.set('timeoutMs', '2000');
      if (fromOffset != null) {
        params.set('offset', String(fromOffset));
      }
      if (filter.trim()) {
        params.set('filter', filter.trim());
      }
      try {
        const result = await api.readMessages(cluster.id, topic, params);
        if (stopped) {
          return;
        }
        tailOffsetRef.current = result.endOffset;
        setData((previous) => {
          const previousRecords = fromOffset == null ? [] : previous?.records || [];
          const merged = mergeRecords(previousRecords, result.records).slice(-500);
          return { ...result, records: merged };
        });
        if (result.records.length) {
          onMessageSelect(result.records[result.records.length - 1]);
        }
      } catch (error) {
        if (!stopped) {
          setLiveTail(false);
          message.error(error instanceof Error ? error.message : t('messages:browser.errors.liveTailStopped'));
        }
      }
    };
    tick();
    const timer = window.setInterval(tick, 2000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [cluster.id, filter, limit, liveTail, message, onMessageSelect, partition, t, topic]);

  const copyText = async (value: string | null | undefined, label: string) => {
    if (!value) {
      return;
    }
    await navigator.clipboard.writeText(value);
    message.success(t('messages:browser.copySuccess', { label }));
  };

  const editorValue = selectedMessage?.value || '';
  const language = resolveLanguage(editorValue, selectedMessage?.valueEncoding);
  const decodedValue = selectedMessage?.decodedValue || '';
  const decodedLanguage = resolveLanguage(decodedValue, selectedMessage?.decodedEncoding);

  return (
    <div className="message-browser">
      <Space className="message-toolbar" wrap>
        <Select
          value={partition}
          style={{ width: 140 }}
          options={(partitions.length ? partitions : [{ partition: 0 } as Partition]).map((item) => ({
            value: item.partition,
            label: t('messages:browser.partitionLabel', { partition: item.partition })
          }))}
          onChange={setPartition}
        />
        <Select
          value={startMode}
          style={{ width: 130 }}
          options={[
            { value: 'LATEST', label: t('common:offsetModes.latest') },
            { value: 'EARLIEST', label: t('common:offsetModes.earliest') },
            { value: 'OFFSET', label: t('common:offsetModes.offset') },
            { value: 'TIMESTAMP', label: t('common:offsetModes.timestamp') }
          ]}
          onChange={setStartMode}
        />
        {startMode === 'OFFSET' && (
          <InputNumber min={0} value={offset ?? 0} onChange={(value) => setOffset(Number(value || 0))} />
        )}
        {startMode === 'TIMESTAMP' && (
          <InputNumber
            min={0}
            value={timestamp ?? Date.now()}
            onChange={(value) => setTimestamp(Number(value || Date.now()))}
            style={{ width: 180 }}
          />
        )}
        <InputNumber min={1} max={500} value={limit} onChange={(value) => setLimit(Number(value || 100))} />
        <Input.Search
          placeholder={t('messages:browser.filterPlaceholder')}
          allowClear
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          style={{ width: 220 }}
        />
        <Button type="primary" icon={<Search size={16} />} loading={loading} onClick={read}>
          {t('messages:browser.actions.read')}
        </Button>
        <Button
          icon={liveTail ? <Pause size={16} /> : <Play size={16} />}
          onClick={() => {
            if (!liveTail) {
              tailOffsetRef.current = data?.endOffset ?? null;
            }
            setLiveTail(!liveTail);
          }}
        >
          {liveTail ? t('messages:browser.actions.stopTail') : t('messages:browser.actions.liveTail')}
        </Button>
        <Button icon={<Download size={16} />} disabled={!data} onClick={exportJsonl}>
          {t('messages:browser.actions.export')}
        </Button>
        {data && (
          <Typography.Text type="secondary">
            {t('messages:browser.status.summary', {
              start: data.startOffset,
              end: data.endOffset,
              records: data.records.length
            })}
            {filter ? t('messages:browser.status.shown', { shown: filteredRecords.length }) : ''}
          </Typography.Text>
        )}
      </Space>
      <div className="message-grid">
        <div className="message-records">
          <Table<MessageRecord>
            rowKey={(row) => `${row.partition}:${row.offset}`}
            size="small"
            loading={loading}
            dataSource={filteredRecords}
            pagination={false}
            tableLayout="fixed"
            rowClassName={(row) => (row.offset === selectedMessage?.offset ? 'selected-row' : '')}
            onRow={(row) => ({
              onClick: () => onMessageSelect(row)
            })}
            columns={[
              { title: t('common:fields.partition'), dataIndex: 'partition', width: 92 },
              { title: t('common:fields.offset'), dataIndex: 'offset', width: 92 },
              { title: t('common:fields.timestamp'), width: 170, render: (_, row) => new Date(row.timestamp).toLocaleString() },
              {
                title: t('common:fields.key'),
                dataIndex: 'key',
                width: 220,
                ellipsis: true,
                render: (value) => <MessageCell value={value} />
              },
              {
                title: t('common:fields.value'),
                ellipsis: true,
                render: (_, row) => <MessageCell value={row.decodedValue ?? row.value} mono />
              },
              { title: t('messages:browser.columns.valueSize'), dataIndex: 'valueSize', width: 100 }
            ]}
          />
        </div>
        <div className="message-detail">
          <div className="detail-line">
            <Typography.Text strong>{t('messages:browser.encoding')}</Typography.Text>
            <Typography.Text>
              {selectedMessage?.decodedEncoding || selectedMessage?.valueEncoding || '-'}
            </Typography.Text>
          </div>
          <div className="message-actions">
            <Button
              size="small"
              icon={<Save size={14} />}
              disabled={!selectedMessage?.valueBase64}
              onClick={() => downloadBase64(selectedMessage?.valueBase64, `${topic}-${selectedMessage?.partition}-${selectedMessage?.offset}.value.bin`)}
            >
              {t('common:fields.value')}
            </Button>
            <Button
              size="small"
              icon={<Save size={14} />}
              disabled={!selectedMessage?.keyBase64}
              onClick={() => downloadBase64(selectedMessage?.keyBase64, `${topic}-${selectedMessage?.partition}-${selectedMessage?.offset}.key.bin`)}
            >
              {t('common:fields.key')}
            </Button>
            <Button size="small" icon={<Copy size={14} />} disabled={!selectedMessage?.value} onClick={() => copyText(selectedMessage?.value, t('common:fields.value'))}>
              {t('common:fields.value')}
            </Button>
            <Button
              size="small"
              icon={<Copy size={14} />}
              disabled={!selectedMessage?.decodedValue}
              onClick={() => copyText(selectedMessage?.decodedValue, t('messages:browser.copyLabels.decodedValue'))}
            >
              {t('messages:browser.tabs.decoded')}
            </Button>
            <Button
              size="small"
              icon={<Copy size={14} />}
              disabled={!selectedMessage?.valueBase64}
              onClick={() => copyText(selectedMessage?.valueBase64, t('messages:browser.copyLabels.base64Value'))}
            >
              {t('messages:browser.tabs.base64')}
            </Button>
          </div>
          <Tabs
            size="small"
            className="message-tabs"
            items={[
              {
                key: 'raw',
                label: t('messages:browser.tabs.raw'),
                children: <MessageEditor value={editorValue} language={language} />
              },
              {
                key: 'decoded',
                label: t('messages:browser.tabs.decoded'),
                children: <MessageEditor value={decodedValue} language={decodedLanguage} />
              },
              {
                key: 'headers',
                label: t('messages:browser.tabs.headers'),
                children: <MessageEditor value={JSON.stringify(selectedMessage?.headers || [], null, 2)} language="json" />
              }
            ]}
          />
        </div>
      </div>
    </div>
  );
}

function MessageEditor({ value, language }: { value: string; language: string }) {
  return (
    <Editor
      height="100%"
      language={language}
      value={prettyIfJson(value)}
      options={{
        readOnly: true,
        minimap: { enabled: false },
        fontSize: 12,
        wordWrap: 'on',
        scrollBeyondLastLine: false
      }}
    />
  );
}

function MessageCell({ value, mono }: { value: string | null | undefined; mono?: boolean }) {
  const text = value ?? '';
  if (!text) {
    return <Typography.Text type="secondary">-</Typography.Text>;
  }
  return (
    <Typography.Text className={mono ? 'message-table-cell message-table-value' : 'message-table-cell'} ellipsis={{ tooltip: text }}>
      {text}
    </Typography.Text>
  );
}

function mergeRecords(existing: MessageRecord[], incoming: MessageRecord[]) {
  const records = new Map<string, MessageRecord>();
  for (const record of existing.concat(incoming)) {
    records.set(`${record.partition}:${record.offset}`, record);
  }
  return Array.from(records.values()).sort((left, right) => {
    if (left.partition !== right.partition) {
      return left.partition - right.partition;
    }
    return left.offset - right.offset;
  });
}

function prettyIfJson(value: string) {
  if (looksXml(value)) {
    return prettyXml(value);
  }
  if (!looksJson(value)) {
    return value;
  }
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function resolveLanguage(value: string, encoding?: string | null) {
  if (looksJson(value)) {
    return 'json';
  }
  if (looksXml(value)) {
    return 'xml';
  }
  return encoding?.startsWith('HEX') ? 'text' : 'text';
}

function looksJson(value: string) {
  const trimmed = value.trim();
  return (trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'));
}

function looksXml(value: string) {
  const trimmed = value.trim();
  return trimmed.startsWith('<') && trimmed.endsWith('>');
}

function prettyXml(value: string) {
  const xml = value.replace(/>\s*</g, '><');
  const parts = xml.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n');
  let indent = 0;
  return parts
    .map((line) => {
      if (/^<\/.+>/.test(line)) {
        indent = Math.max(indent - 1, 0);
      }
      const result = `${'  '.repeat(indent)}${line}`;
      if (/^<[^!?/][^>]*[^/]?>$/.test(line) && !/^<.+>.*<\/.+>$/.test(line)) {
        indent += 1;
      }
      return result;
    })
    .join('\n');
}

function downloadBase64(value: string | null | undefined, filename: string) {
  if (!value) {
    return;
  }
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  const url = URL.createObjectURL(new Blob([bytes]));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
