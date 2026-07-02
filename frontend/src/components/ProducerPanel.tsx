import { useEffect, useState } from 'react';
import { App as AntApp, Button, Drawer, Form, Input, InputNumber, Space } from 'antd';
import { Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { ClusterProfile } from '../types';

type Props = {
  open: boolean;
  cluster: ClusterProfile;
  topic: string;
  initialPartition?: number | null;
  onClose: () => void;
  onProduced: () => void;
};

export default function ProducerPanel({ open, cluster, topic, initialPartition = null, onClose, onProduced }: Props) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'producer']);
  const [loading, setLoading] = useState(false);
  const [keyValue, setKeyValue] = useState('');
  const [value, setValue] = useState('');
  const [partition, setPartition] = useState<number | null>(null);
  const [headers, setHeaders] = useState('');

  useEffect(() => {
    if (open) {
      setPartition(initialPartition);
    }
  }, [initialPartition, open, topic]);

  const send = async () => {
    setLoading(true);
    try {
      const parsedHeaders: Record<string, string> = {};
      for (const line of headers.split('\n')) {
        const trimmed = line.trim();
        const separator = trimmed.indexOf('=');
        if (separator > 0) {
          parsedHeaders[trimmed.slice(0, separator).trim()] = trimmed.slice(separator + 1).trim();
        }
      }
      await api.produce(cluster.id, {
        topic,
        key: keyValue || undefined,
        value,
        partition: partition ?? undefined,
        headers: parsedHeaders
      });
      onProduced();
      onClose();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('producer:errors.produceFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Drawer title={t('producer:drawerTitle', { topic })} open={open} onClose={onClose} width={560}>
      <Form layout="vertical">
        <Form.Item label={t('common:fields.partition')}>
          <InputNumber min={0} value={partition ?? undefined} onChange={(next) => setPartition(next == null ? null : Number(next))} />
        </Form.Item>
        <Form.Item label={t('common:fields.key')}>
          <Input value={keyValue} onChange={(event) => setKeyValue(event.target.value)} />
        </Form.Item>
        <Form.Item label={t('producer:fields.headers')}>
          <Input.TextArea
            className="mono-input"
            placeholder={t('producer:placeholders.headers')}
            autoSize={{ minRows: 3, maxRows: 6 }}
            value={headers}
            onChange={(event) => setHeaders(event.target.value)}
          />
        </Form.Item>
        <Form.Item label={t('common:fields.value')} required>
          <Input.TextArea
            className="mono-input"
            autoSize={{ minRows: 10, maxRows: 18 }}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </Form.Item>
        <Space>
          <Button type="primary" icon={<Send size={16} />} loading={loading} disabled={!value} onClick={send}>
            {t('producer:actions.produce')}
          </Button>
          <Button onClick={onClose}>{t('common:actions.cancel')}</Button>
        </Space>
      </Form>
    </Drawer>
  );
}
