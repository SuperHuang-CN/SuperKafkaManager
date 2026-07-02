import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntApp, Button, Card, Empty, Form, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import Editor from '@monaco-editor/react';
import { Plus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { ClusterProfile } from '../types';

type Props = {
  cluster: ClusterProfile;
  subjectName?: string;
  versionNumber?: number;
};

export default function SchemaRegistryView({ cluster, subjectName, versionNumber }: Props) {
  const queryClient = useQueryClient();
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'schema']);
  const [filter, setFilter] = useState('');
  const [subject, setSubject] = useState<string | null>(subjectName ?? null);
  const [version, setVersion] = useState<number | null>(versionNumber ?? null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [registerDraft, setRegisterDraft] = useState({ subject: '', schemaType: 'AVRO', schema: '' });

  const subjectsQuery = useQuery({
    queryKey: ['schema-subjects', cluster.id],
    queryFn: () => api.schemaSubjects(cluster.id)
  });
  const versionsQuery = useQuery({
    queryKey: ['schema-versions', cluster.id, subject],
    enabled: Boolean(subject),
    queryFn: () => api.schemaVersions(cluster.id, subject!)
  });
  const schemaQuery = useQuery({
    queryKey: ['schema-version', cluster.id, subject, version],
    enabled: Boolean(subject && version),
    queryFn: () => api.schemaVersion(cluster.id, subject!, version!)
  });

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (subjectsQuery.data || [])
      .filter((item) => !needle || item.toLowerCase().includes(needle))
      .map((name) => ({ name }));
  }, [subjectsQuery.data, filter]);

  useEffect(() => {
    if (!subjectName) {
      return;
    }
    setSubject(subjectName);
    setVersion(versionNumber ?? null);
  }, [subjectName, versionNumber]);

  useEffect(() => {
    if (subjectName && !versionNumber && versionsQuery.data?.length) {
      setVersion(versionsQuery.data[versionsQuery.data.length - 1]);
    }
  }, [subjectName, versionNumber, versionsQuery.data]);

  const openSubject = (name: string) => {
    setSubject(name);
    setVersion(null);
    api.schemaVersions(cluster.id, name)
      .then((versions) => setVersion(versions[versions.length - 1] || null))
      .catch((error) => message.error(error instanceof Error ? error.message : t('schema:errors.loadVersionsFailed')));
  };

  const registerSchema = async () => {
    try {
      const result = await api.registerSchema(cluster.id, registerDraft);
      message.success(t('schema:success.registered', { version: result.version }));
      setRegisterOpen(false);
      setSubject(registerDraft.subject);
      setVersion(result.version);
      await queryClient.invalidateQueries({ queryKey: ['schema-subjects', cluster.id] });
      await queryClient.invalidateQueries({ queryKey: ['schema-versions', cluster.id, registerDraft.subject] });
      await queryClient.invalidateQueries({ queryKey: ['schema-version', cluster.id, registerDraft.subject, result.version] });
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('schema:errors.registerFailed'));
    }
  };

  return (
    <div className="workspace-panel">
      <div className="workspace-toolbar">
        <div>
          <Typography.Title level={4}>{t('schema:title')}</Typography.Title>
          <Typography.Text type="secondary">{t('schema:description', { cluster: cluster.name })}</Typography.Text>
        </div>
        <Space>
          <Tag className={`env-badge ${cluster.environment}`}>{cluster.environment}</Tag>
          <Button icon={<Plus size={16} />} onClick={() => setRegisterOpen(true)}>
            {t('schema:actions.register')}
          </Button>
          <Button icon={<RefreshCw size={16} />} onClick={() => subjectsQuery.refetch()}>
            {t('common:actions.refresh')}
          </Button>
        </Space>
      </div>

      {subjectName ? (
        <div className="detail-panel topic-detail-card">
          {subject ? (
            <Space direction="vertical" className="full-width" size="middle">
              <div className="detail-header">
                <div>
                  <Typography.Title level={5}>{subject}</Typography.Title>
                  <Typography.Text type="secondary">
                    {schemaQuery.data ? `${schemaQuery.data.schemaType} #${schemaQuery.data.id}` : t('schema:empty.selectVersion')}
                  </Typography.Text>
                </div>
                <Select
                  value={version ?? undefined}
                  placeholder={t('schema:fields.version')}
                  style={{ width: 140 }}
                  loading={versionsQuery.isLoading}
                  options={(versionsQuery.data || []).map((item) => ({ value: item, label: `v${item}` }))}
                  onChange={setVersion}
                />
              </div>
              <Editor
                height="560px"
                language="json"
                value={prettySchema(schemaQuery.data?.schema || '')}
                options={{ readOnly: true, minimap: { enabled: false }, fontSize: 12, wordWrap: 'on' }}
              />
            </Space>
          ) : (
            <Empty description={t('schema:empty.selectSubject')} />
          )}
        </div>
      ) : (
        <div className="split-grid">
          <Card>
            <Input.Search placeholder={t('schema:searchPlaceholder')} allowClear value={filter} onChange={(event) => setFilter(event.target.value)} />
            <Table
              rowKey="name"
              size="small"
              loading={subjectsQuery.isLoading}
              dataSource={rows}
              pagination={{ pageSize: 24, size: 'small' }}
              rowClassName={(row) => (row.name === subject ? 'selected-row' : '')}
              onRow={(row) => ({ onClick: () => openSubject(row.name) })}
              columns={[{ title: t('schema:fields.subject'), dataIndex: 'name', ellipsis: true }]}
            />
          </Card>
          <Card className="topic-detail-card">
            {subject ? (
              <Space direction="vertical" className="full-width" size="middle">
                <div className="detail-header">
                  <div>
                    <Typography.Title level={5}>{subject}</Typography.Title>
                    <Typography.Text type="secondary">
                      {schemaQuery.data ? `${schemaQuery.data.schemaType} #${schemaQuery.data.id}` : t('schema:empty.selectVersion')}
                    </Typography.Text>
                  </div>
                  <Select
                    value={version ?? undefined}
                    placeholder={t('schema:fields.version')}
                    style={{ width: 140 }}
                    loading={versionsQuery.isLoading}
                    options={(versionsQuery.data || []).map((item) => ({ value: item, label: `v${item}` }))}
                    onChange={setVersion}
                  />
                </div>
                <Editor
                  height="560px"
                  language="json"
                  value={prettySchema(schemaQuery.data?.schema || '')}
                  options={{ readOnly: true, minimap: { enabled: false }, fontSize: 12, wordWrap: 'on' }}
                />
              </Space>
            ) : (
              <Empty description={t('schema:empty.selectSubject')} />
            )}
          </Card>
        </div>
      )}
      <Modal
        title={t('schema:registerModal.title')}
        open={registerOpen}
        okText={t('schema:actions.register')}
        cancelText={t('common:actions.cancel')}
        onCancel={() => setRegisterOpen(false)}
        onOk={registerSchema}
        width={760}
      >
        <Form layout="vertical">
          <Form.Item label={t('schema:fields.subject')} required>
            <Input
              value={registerDraft.subject}
              onChange={(event) => setRegisterDraft({ ...registerDraft, subject: event.target.value })}
            />
          </Form.Item>
          <Form.Item label={t('schema:fields.schemaType')}>
            <Select
              value={registerDraft.schemaType}
              options={[
                { value: 'AVRO', label: 'AVRO' },
                { value: 'JSON', label: 'JSON' },
                { value: 'PROTOBUF', label: 'PROTOBUF' }
              ]}
              onChange={(schemaType) => setRegisterDraft({ ...registerDraft, schemaType })}
            />
          </Form.Item>
          <Form.Item label={t('schema:fields.schema')} required>
            <Input.TextArea
              className="mono-input"
              autoSize={{ minRows: 12, maxRows: 20 }}
              value={registerDraft.schema}
              onChange={(event) => setRegisterDraft({ ...registerDraft, schema: event.target.value })}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function prettySchema(value: string) {
  if (!value) {
    return '';
  }
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}
