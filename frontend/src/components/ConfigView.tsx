import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography
} from 'antd';
import { Download, Plus, Save, Trash2, Upload, Wand2, Wifi } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type {
  ClusterProfile,
  ConfigImportPreview,
  ConnectionGroup,
  ConnectProfile,
  PublicAppConfig,
  SchemaRegistryProfile,
  TopicFolder
} from '../types';

const MASK = '********';

const kafkaTemplates: Record<string, Record<string, string>> = {
  PLAINTEXT: {
    'security.protocol': 'PLAINTEXT'
  },
  SSL: {
    'security.protocol': 'SSL',
    'ssl.truststore.location': '/path/to/truststore.jks',
    'ssl.truststore.password': 'changeit'
  },
  SCRAM_SHA_512: {
    'security.protocol': 'SASL_SSL',
    'sasl.mechanism': 'SCRAM-SHA-512',
    'sasl.jaas.config': 'org.apache.kafka.common.security.scram.ScramLoginModule required username="user" password="password";'
  },
  GSSAPI: {
    'security.protocol': 'SASL_SSL',
    'sasl.mechanism': 'GSSAPI',
    'sasl.kerberos.service.name': 'kafka',
    'sasl.jaas.config': 'com.sun.security.auth.module.Krb5LoginModule required useKeyTab=true storeKey=true keyTab="/path/to/client.keytab" principal="user@REALM";'
  },
  OAUTH_OIDC: {
    'security.protocol': 'SASL_SSL',
    'sasl.mechanism': 'OAUTHBEARER',
    'sasl.login.callback.handler.class': 'org.apache.kafka.common.security.oauthbearer.secured.OAuthBearerLoginCallbackHandler',
    'sasl.oauthbearer.token.endpoint.url': 'https://issuer.example.com/oauth2/token',
    'sasl.oauthbearer.jwks.endpoint.url': 'https://issuer.example.com/oauth2/jwks',
    'sasl.jaas.config': 'org.apache.kafka.common.security.oauthbearer.OAuthBearerLoginModule required clientId="client-id" clientSecret="client-secret";'
  },
  MSK_IAM: {
    'security.protocol': 'SASL_SSL',
    'sasl.mechanism': 'AWS_MSK_IAM',
    'sasl.jaas.config': 'software.amazon.msk.auth.iam.IAMLoginModule required;',
    'sasl.client.callback.handler.class': 'software.amazon.msk.auth.iam.IAMClientCallbackHandler'
  }
};

const httpTemplates: Record<string, Record<string, string>> = {
  BASIC_AUTH: {
    'basic.auth.userinfo': 'user:password'
  },
  BEARER_TOKEN: {
    authorization: 'Bearer token'
  },
  SSL_HINTS: {
    'ssl.truststore.location': '/path/to/truststore.jks',
    'ssl.truststore.password': 'changeit'
  },
  OAUTH_HEADER: {
    authorization: 'Bearer access-token',
    'oauth.token.endpoint.url': 'https://issuer.example.com/oauth2/token'
  }
};

const emptyGroup = (): ConnectionGroup => ({
  id: '',
  name: '',
  description: ''
});

const emptyCluster = (): ClusterProfile => ({
  id: '',
  name: '',
  environment: 'dev',
  groupId: '',
  bootstrapServers: '',
  properties: {
    'security.protocol': 'PLAINTEXT'
  }
});

const emptySchemaRegistry = (): SchemaRegistryProfile => ({
  id: '',
  clusterId: '',
  name: '',
  groupId: '',
  url: '',
  properties: {}
});

const emptyConnect = (): ConnectProfile => ({
  id: '',
  clusterId: '',
  name: '',
  groupId: '',
  url: '',
  properties: {}
});

const emptyTopicFolder = (): TopicFolder => ({
  id: '',
  clusterId: '',
  name: '',
  mode: 'PREFIX',
  pattern: '',
  topics: []
});

function stringifyProperties(properties: Record<string, string> = {}) {
  return Object.entries(properties)
    .map(([key, value]) => `${key}=${isSensitiveKey(key) && value ? MASK : value}`)
    .join('\n');
}

function parseProperties(raw: string, existing: Record<string, string> = {}) {
  const properties: Record<string, string> = {};
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const separator = trimmed.indexOf('=');
    if (separator > 0) {
      const key = trimmed.slice(0, separator).trim();
      const value = trimmed.slice(separator + 1).trim();
      properties[key] = value === MASK && existing[key] ? existing[key] : value;
    }
  }
  return properties;
}

function isSensitiveKey(key: string) {
  const normalized = key.toLowerCase();
  return (
    normalized.includes('password') ||
    normalized.includes('secret') ||
    normalized.includes('token') ||
    normalized.includes('credential') ||
    normalized.includes('authorization') ||
    normalized.includes('jaas.config') ||
    normalized.includes('basic.auth.userinfo') ||
    normalized.includes('basic.auth.user.info')
  );
}

function normalizeConfig(config: PublicAppConfig): PublicAppConfig {
  return {
    ...config,
    connectionGroups: config.connectionGroups || [],
    clusters: (config.clusters || []).map((cluster) => ({ ...cluster, groupId: cluster.groupId || '' })),
    schemaRegistries: (config.schemaRegistries || []).map((registry) => ({ ...registry, groupId: registry.groupId || '' })),
    connectClusters: (config.connectClusters || []).map((connect) => ({ ...connect, groupId: connect.groupId || '' })),
    topicFolders: config.topicFolders || [],
    topicPreferences: config.topicPreferences || {}
  };
}

export default function ConfigView() {
  const { t } = useTranslation(['common', 'config']);
  const queryClient = useQueryClient();
  const { message } = AntApp.useApp();
  const configQuery = useQuery({ queryKey: ['config'], queryFn: api.getConfig });
  const [draft, setDraft] = useState<PublicAppConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<{ title: string; ok: boolean; lines: string[]; properties: Record<string, string> } | null>(null);
  const [importConfig, setImportConfig] = useState<PublicAppConfig | null>(null);
  const [importPreview, setImportPreview] = useState<ConfigImportPreview | null>(null);
  const [importMode, setImportMode] = useState('MERGE');
  const [importScope, setImportScope] = useState('CONNECTIONS');
  const [importOpen, setImportOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (configQuery.data) {
      setDraft(normalizeConfig(configQuery.data));
    }
  }, [configQuery.data]);

  const groupOptions = useMemo(
    () => [
      { value: '', label: t('config:fields.ungrouped') },
      ...((draft?.connectionGroups || []).map((group) => ({ value: group.id, label: group.name || group.id })))
    ],
    [draft?.connectionGroups, t]
  );

  const clusterOptions = useMemo(
    () => (draft?.clusters || []).map((cluster) => ({ value: cluster.id, label: cluster.name || cluster.id })),
    [draft?.clusters]
  );

  const save = async () => {
    if (!draft) {
      return;
    }
    setSaving(true);
    try {
      await api.updateConfig(draft);
      await queryClient.invalidateQueries({ queryKey: ['config'] });
      await queryClient.invalidateQueries({ queryKey: ['clusters'] });
      message.success(t('config:success.saved'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('config:errors.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const exportToFile = async (scope: string) => {
    try {
      const config = await api.exportConfig(scope);
      const url = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `super-${scope.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('config:errors.exportFailed'));
    }
  };

  const importFromFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    try {
      const parsed = normalizeConfig(JSON.parse(await file.text()) as PublicAppConfig);
      const preview = await api.previewConfigImport({ config: parsed, mode: importMode, scope: importScope });
      setImportConfig(parsed);
      setImportPreview(preview);
      setImportOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('config:errors.previewFailed'));
    }
  };

  const executeImport = async () => {
    if (!importConfig) {
      return;
    }
    setSaving(true);
    try {
      const updated = await api.executeConfigImport({ config: importConfig, mode: importMode, scope: importScope });
      setDraft(normalizeConfig(updated));
      setImportOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['config'] });
      await queryClient.invalidateQueries({ queryKey: ['clusters'] });
      message.success(t('config:success.imported'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('config:errors.importFailed'));
    } finally {
      setSaving(false);
    }
  };

  const updateGroup = (index: number, patch: Partial<ConnectionGroup>) => {
    if (!draft) {
      return;
    }
    const connectionGroups = draft.connectionGroups.slice();
    connectionGroups[index] = { ...connectionGroups[index], ...patch };
    setDraft({ ...draft, connectionGroups });
  };

  const updateCluster = (index: number, patch: Partial<ClusterProfile>) => {
    if (!draft) {
      return;
    }
    const clusters = draft.clusters.slice();
    clusters[index] = { ...clusters[index], ...patch };
    setDraft({ ...draft, clusters });
  };

  const updateSchemaRegistry = (index: number, patch: Partial<SchemaRegistryProfile>) => {
    if (!draft) {
      return;
    }
    const schemaRegistries = draft.schemaRegistries.slice();
    schemaRegistries[index] = { ...schemaRegistries[index], ...patch };
    setDraft({ ...draft, schemaRegistries });
  };

  const updateConnect = (index: number, patch: Partial<ConnectProfile>) => {
    if (!draft) {
      return;
    }
    const connectClusters = draft.connectClusters.slice();
    connectClusters[index] = { ...connectClusters[index], ...patch };
    setDraft({ ...draft, connectClusters });
  };

  const updateTopicFolder = (index: number, patch: Partial<TopicFolder>) => {
    if (!draft) {
      return;
    }
    const topicFolders = draft.topicFolders.slice();
    topicFolders[index] = { ...topicFolders[index], ...patch };
    setDraft({ ...draft, topicFolders });
  };

  const applyClusterTemplate = (index: number, template: string) => {
    const cluster = draft?.clusters[index];
    if (!cluster || !kafkaTemplates[template]) {
      return;
    }
    updateCluster(index, { properties: { ...cluster.properties, ...kafkaTemplates[template] } });
  };

  const applyRegistryTemplate = (index: number, template: string) => {
    const registry = draft?.schemaRegistries[index];
    if (!registry || !httpTemplates[template]) {
      return;
    }
    updateSchemaRegistry(index, { properties: { ...registry.properties, ...httpTemplates[template] } });
  };

  const applyConnectTemplate = (index: number, template: string) => {
    const connect = draft?.connectClusters[index];
    if (!connect || !httpTemplates[template]) {
      return;
    }
    updateConnect(index, { properties: { ...connect.properties, ...httpTemplates[template] } });
  };

  const testCluster = async (cluster: ClusterProfile) => {
    setTestingId(cluster.id || cluster.name);
    try {
      const result = await api.testCluster(cluster);
      setDiagnostics({
        title: cluster.name || cluster.id,
        ok: result.ok,
        lines: result.diagnostics || [result.message],
        properties: result.sanitizedProperties || {}
      });
      if (result.ok) {
        message.success(result.message);
      } else {
        message.error(result.message);
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('config:errors.connectionFailed'));
    } finally {
      setTestingId(null);
    }
  };

  if (!draft) {
    return <div className="workspace-panel" />;
  }

  return (
    <div className="workspace-panel">
      <div className="workspace-toolbar">
        <div>
          <Typography.Title level={4}>{t('config:title')}</Typography.Title>
          <Typography.Text type="secondary">{t('config:description')}</Typography.Text>
        </div>
        <Space wrap>
          <Select value={importMode} options={[{ value: 'MERGE' }, { value: 'REPLACE' }]} onChange={setImportMode} style={{ width: 110 }} />
          <Select value={importScope} options={[{ value: 'CONNECTIONS' }, { value: 'ALL' }]} onChange={setImportScope} style={{ width: 150 }} />
          <input ref={fileInputRef} type="file" accept="application/json,.json" hidden onChange={importFromFile} />
          <Button icon={<Download size={16} />} onClick={() => exportToFile('ALL')}>
            {t('config:actions.exportAll')}
          </Button>
          <Button icon={<Download size={16} />} onClick={() => exportToFile('CONNECTIONS')}>
            {t('config:actions.exportConnections')}
          </Button>
          <Button icon={<Upload size={16} />} loading={saving} onClick={() => fileInputRef.current?.click()}>
            {t('config:actions.importFile')}
          </Button>
          <Button type="primary" icon={<Save size={16} />} loading={saving} onClick={save}>
            {t('common:actions.save')}
          </Button>
        </Space>
      </div>

      {diagnostics && (
        <Alert
          className="config-diagnostics"
          type={diagnostics.ok ? 'success' : 'warning'}
          showIcon
          closable
          onClose={() => setDiagnostics(null)}
          message={t('config:diagnostics.connectionTest', { title: diagnostics.title })}
          description={
            <Space direction="vertical" className="full-width">
              {diagnostics.lines.map((line) => (
                <Typography.Text key={line}>{line}</Typography.Text>
              ))}
              <Typography.Text code>{stringifyProperties(diagnostics.properties)}</Typography.Text>
            </Space>
          }
        />
      )}

      <Card>
        <Form layout="vertical">
          <Space align="start" wrap>
            <Form.Item label={t('config:fields.sessionExpireMinutes')}>
              <InputNumber
                min={10}
                max={10080}
                value={draft.sessionExpireMinutes}
                onChange={(value) => setDraft({ ...draft, sessionExpireMinutes: Number(value || 720) })}
              />
            </Form.Item>
            <Form.Item label={t('config:fields.dangerZone')}>
              <Checkbox
                checked={draft.allowDangerousOperations}
                onChange={(event) => setDraft({ ...draft, allowDangerousOperations: event.target.checked })}
              >
                {t('config:fields.enableDangerousOperations')}
              </Checkbox>
            </Form.Item>
          </Space>
        </Form>

        <Tabs
          items={[
            {
              key: 'groups',
              label: t('config:tabs.groups'),
              children: (
                <ConfigSection
                  title={t('config:sections.connectionGroups')}
                  action={
                    <Button icon={<Plus size={16} />} onClick={() => setDraft({ ...draft, connectionGroups: [...draft.connectionGroups, emptyGroup()] })}>
                      {t('config:actions.addGroup')}
                    </Button>
                  }
                >
                  <Table<ConnectionGroup>
                    rowKey={(_, index) => `group-${index}`}
                    dataSource={draft.connectionGroups}
                    pagination={false}
                    columns={[
                      {
                        title: t('config:fields.group'),
                        width: 260,
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Input placeholder={t('common:fields.id')} value={row.id} onChange={(event) => updateGroup(index, { id: event.target.value })} />
                            <Input placeholder={t('common:fields.name')} value={row.name} onChange={(event) => updateGroup(index, { name: event.target.value })} />
                          </Space>
                        )
                      },
                      {
                        title: t('config:fields.description'),
                        render: (_, row, index) => (
                          <Input value={row.description || ''} onChange={(event) => updateGroup(index, { description: event.target.value })} />
                        )
                      },
                      {
                        title: t('common:fields.actions'),
                        width: 100,
                        render: (_, _row, index) => (
                          <Popconfirm
                            title={t('config:confirm.removeGroup')}
                            onConfirm={() => setDraft({ ...draft, connectionGroups: draft.connectionGroups.filter((_, i) => i !== index) })}
                          >
                            <Button danger icon={<Trash2 size={15} />} />
                          </Popconfirm>
                        )
                      }
                    ]}
                  />
                </ConfigSection>
              )
            },
            {
              key: 'clusters',
              label: t('config:tabs.kafkaClusters'),
              children: (
                <ConfigSection
                  title={t('config:sections.kafkaClusters')}
                  action={
                    <Button icon={<Plus size={16} />} onClick={() => setDraft({ ...draft, clusters: [...draft.clusters, emptyCluster()] })}>
                      {t('config:actions.addCluster')}
                    </Button>
                  }
                >
                  <Table<ClusterProfile>
                    rowKey={(_, index) => `cluster-${index}`}
                    dataSource={draft.clusters}
                    pagination={false}
                    columns={[
                      {
                        title: t('config:fields.cluster'),
                        width: 280,
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Input placeholder={t('common:fields.id')} value={row.id} onChange={(event) => updateCluster(index, { id: event.target.value })} />
                            <Input placeholder={t('common:fields.name')} value={row.name} onChange={(event) => updateCluster(index, { name: event.target.value })} />
                            <Input placeholder={t('config:fields.environment')} value={row.environment} onChange={(event) => updateCluster(index, { environment: event.target.value })} />
                            <Select value={row.groupId || ''} options={groupOptions} onChange={(value) => updateCluster(index, { groupId: value })} />
                          </Space>
                        )
                      },
                      {
                        title: t('config:fields.bootstrapServers'),
                        width: 260,
                        render: (_, row, index) => (
                          <Input.TextArea
                            autoSize={{ minRows: 5, maxRows: 9 }}
                            value={row.bootstrapServers}
                            onChange={(event) => updateCluster(index, { bootstrapServers: event.target.value })}
                          />
                        )
                      },
                      {
                        title: t('config:fields.securityProperties'),
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Select
                              placeholder={t('config:fields.securityTemplate')}
                              options={Object.keys(kafkaTemplates).map((value) => ({ value, label: value }))}
                              onChange={(value) => applyClusterTemplate(index, value)}
                              suffixIcon={<Wand2 size={14} />}
                            />
                            <Input.TextArea
                              className="mono-input"
                              autoSize={{ minRows: 6, maxRows: 12 }}
                              value={stringifyProperties(row.properties)}
                              onChange={(event) => updateCluster(index, { properties: parseProperties(event.target.value, row.properties) })}
                            />
                          </Space>
                        )
                      },
                      {
                        title: t('common:fields.actions'),
                        width: 190,
                        render: (_, row, index) => (
                          <Space direction="vertical">
                            <Tag className={`env-badge ${row.environment}`}>{row.environment || 'dev'}</Tag>
                            <Button icon={<Wifi size={15} />} loading={testingId === (row.id || row.name)} onClick={() => testCluster(row)}>
                              {t('common:actions.test')}
                            </Button>
                            <Popconfirm
                              title={t('config:confirm.removeCluster')}
                              onConfirm={() => setDraft({ ...draft, clusters: draft.clusters.filter((_, i) => i !== index) })}
                            >
                              <Button danger icon={<Trash2 size={15} />}>
                                {t('common:actions.delete')}
                              </Button>
                            </Popconfirm>
                          </Space>
                        )
                      }
                    ]}
                  />
                </ConfigSection>
              )
            },
            {
              key: 'schema',
              label: t('config:tabs.schemaRegistry'),
              children: (
                <ConfigSection
                  title={t('config:sections.schemaRegistry')}
                  action={
                    <Button icon={<Plus size={16} />} onClick={() => setDraft({ ...draft, schemaRegistries: [...draft.schemaRegistries, emptySchemaRegistry()] })}>
                      {t('config:actions.addRegistry')}
                    </Button>
                  }
                >
                  <Table<SchemaRegistryProfile>
                    rowKey={(_, index) => `schema-${index}`}
                    dataSource={draft.schemaRegistries}
                    pagination={false}
                    columns={[
                      {
                        title: t('config:fields.profile'),
                        width: 280,
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Input placeholder={t('common:fields.id')} value={row.id} onChange={(event) => updateSchemaRegistry(index, { id: event.target.value })} />
                            <Select placeholder={t('config:fields.clusterId')} value={row.clusterId || undefined} options={clusterOptions} onChange={(value) => updateSchemaRegistry(index, { clusterId: value })} />
                            <Input placeholder={t('common:fields.name')} value={row.name} onChange={(event) => updateSchemaRegistry(index, { name: event.target.value })} />
                            <Select value={row.groupId || ''} options={groupOptions} onChange={(value) => updateSchemaRegistry(index, { groupId: value })} />
                          </Space>
                        )
                      },
                      {
                        title: t('config:fields.url'),
                        width: 300,
                        render: (_, row, index) => (
                          <Input value={row.url} placeholder="http://localhost:8081" onChange={(event) => updateSchemaRegistry(index, { url: event.target.value })} />
                        )
                      },
                      {
                        title: t('config:fields.securityProperties'),
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Select
                              placeholder={t('config:fields.authSslTemplate')}
                              options={Object.keys(httpTemplates).map((value) => ({ value, label: value }))}
                              onChange={(value) => applyRegistryTemplate(index, value)}
                              suffixIcon={<Wand2 size={14} />}
                            />
                            <Input.TextArea
                              className="mono-input"
                              autoSize={{ minRows: 4, maxRows: 10 }}
                              value={stringifyProperties(row.properties)}
                              onChange={(event) => updateSchemaRegistry(index, { properties: parseProperties(event.target.value, row.properties) })}
                            />
                          </Space>
                        )
                      },
                      {
                        title: t('common:fields.actions'),
                        width: 110,
                        render: (_, _row, index) => (
                          <Popconfirm
                            title={t('config:confirm.removeRegistry')}
                            onConfirm={() => setDraft({ ...draft, schemaRegistries: draft.schemaRegistries.filter((_, i) => i !== index) })}
                          >
                            <Button danger icon={<Trash2 size={15} />} />
                          </Popconfirm>
                        )
                      }
                    ]}
                  />
                </ConfigSection>
              )
            },
            {
              key: 'connect',
              label: t('config:tabs.kafkaConnect'),
              children: (
                <ConfigSection
                  title={t('config:sections.kafkaConnect')}
                  action={
                    <Button icon={<Plus size={16} />} onClick={() => setDraft({ ...draft, connectClusters: [...draft.connectClusters, emptyConnect()] })}>
                      {t('config:actions.addConnect')}
                    </Button>
                  }
                >
                  <Table<ConnectProfile>
                    rowKey={(_, index) => `connect-${index}`}
                    dataSource={draft.connectClusters}
                    pagination={false}
                    columns={[
                      {
                        title: t('config:fields.profile'),
                        width: 280,
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Input placeholder={t('common:fields.id')} value={row.id} onChange={(event) => updateConnect(index, { id: event.target.value })} />
                            <Select placeholder={t('config:fields.clusterId')} value={row.clusterId || undefined} options={clusterOptions} onChange={(value) => updateConnect(index, { clusterId: value })} />
                            <Input placeholder={t('common:fields.name')} value={row.name} onChange={(event) => updateConnect(index, { name: event.target.value })} />
                            <Select value={row.groupId || ''} options={groupOptions} onChange={(value) => updateConnect(index, { groupId: value })} />
                          </Space>
                        )
                      },
                      {
                        title: t('config:fields.url'),
                        width: 300,
                        render: (_, row, index) => (
                          <Input value={row.url} placeholder="http://localhost:8083" onChange={(event) => updateConnect(index, { url: event.target.value })} />
                        )
                      },
                      {
                        title: t('config:fields.securityProperties'),
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Select
                              placeholder={t('config:fields.authSslTemplate')}
                              options={Object.keys(httpTemplates).map((value) => ({ value, label: value }))}
                              onChange={(value) => applyConnectTemplate(index, value)}
                              suffixIcon={<Wand2 size={14} />}
                            />
                            <Input.TextArea
                              className="mono-input"
                              autoSize={{ minRows: 4, maxRows: 10 }}
                              value={stringifyProperties(row.properties)}
                              onChange={(event) => updateConnect(index, { properties: parseProperties(event.target.value, row.properties) })}
                            />
                          </Space>
                        )
                      },
                      {
                        title: t('common:fields.actions'),
                        width: 110,
                        render: (_, _row, index) => (
                          <Popconfirm
                            title={t('config:confirm.removeConnect')}
                            onConfirm={() => setDraft({ ...draft, connectClusters: draft.connectClusters.filter((_, i) => i !== index) })}
                          >
                            <Button danger icon={<Trash2 size={15} />} />
                          </Popconfirm>
                        )
                      }
                    ]}
                  />
                </ConfigSection>
              )
            },
            {
              key: 'folders',
              label: t('config:tabs.topicFolders'),
              children: (
                <ConfigSection
                  title={t('config:sections.topicFolders')}
                  action={
                    <Button icon={<Plus size={16} />} onClick={() => setDraft({ ...draft, topicFolders: [...draft.topicFolders, emptyTopicFolder()] })}>
                      {t('config:actions.addFolder')}
                    </Button>
                  }
                >
                  <Table<TopicFolder>
                    rowKey={(_, index) => `folder-${index}`}
                    dataSource={draft.topicFolders}
                    pagination={false}
                    columns={[
                      {
                        title: t('config:fields.folder'),
                        width: 280,
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Input placeholder={t('common:fields.id')} value={row.id} onChange={(event) => updateTopicFolder(index, { id: event.target.value })} />
                            <Input placeholder={t('common:fields.name')} value={row.name} onChange={(event) => updateTopicFolder(index, { name: event.target.value })} />
                            <Select placeholder={t('config:fields.clusterId')} value={row.clusterId || undefined} options={clusterOptions} onChange={(value) => updateTopicFolder(index, { clusterId: value })} />
                          </Space>
                        )
                      },
                      {
                        title: t('config:fields.match'),
                        width: 220,
                        render: (_, row, index) => (
                          <Space direction="vertical" className="full-width">
                            <Select
                              value={row.mode}
                              options={[
                                { value: 'PREFIX', label: 'PREFIX' },
                                { value: 'REGEX', label: 'REGEX' },
                                { value: 'MANUAL', label: 'MANUAL' }
                              ]}
                              onChange={(value) => updateTopicFolder(index, { mode: value })}
                            />
                            <Input placeholder={t('config:fields.prefixOrRegex')} value={row.pattern} onChange={(event) => updateTopicFolder(index, { pattern: event.target.value })} />
                          </Space>
                        )
                      },
                      {
                        title: t('config:fields.manualTopics'),
                        render: (_, row, index) => (
                          <Input.TextArea
                            className="mono-input"
                            autoSize={{ minRows: 4, maxRows: 10 }}
                            value={(row.topics || []).join('\n')}
                            onChange={(event) =>
                              updateTopicFolder(index, {
                                topics: event.target.value
                                  .split('\n')
                                  .map((item) => item.trim())
                                  .filter(Boolean)
                              })
                            }
                          />
                        )
                      },
                      {
                        title: t('common:fields.actions'),
                        width: 100,
                        render: (_, _row, index) => (
                          <Popconfirm
                            title={t('config:confirm.removeFolder')}
                            onConfirm={() => setDraft({ ...draft, topicFolders: draft.topicFolders.filter((_, i) => i !== index) })}
                          >
                            <Button danger icon={<Trash2 size={15} />} />
                          </Popconfirm>
                        )
                      }
                    ]}
                  />
                </ConfigSection>
              )
            }
          ]}
        />
      </Card>

      <Modal
        title={t('config:importPreview.title')}
        open={importOpen}
        okText={t('common:actions.import')}
        confirmLoading={saving}
        onOk={executeImport}
        onCancel={() => setImportOpen(false)}
        width={820}
      >
        {importPreview && (
          <Space direction="vertical" className="full-width">
            <Space wrap>
              <Tag color="blue">{importPreview.mode}</Tag>
              <Tag>{importPreview.scope}</Tag>
              <Tag color="green">{t('config:importPreview.additions', { count: importPreview.additions })}</Tag>
              <Tag color="orange">{t('config:importPreview.replacements', { count: importPreview.replacements })}</Tag>
            </Space>
            <Table
              rowKey={(_, index) => String(index)}
              size="small"
              dataSource={importPreview.changes}
              pagination={{ pageSize: 8, size: 'small' }}
              columns={[
                { title: t('common:fields.type'), dataIndex: 'type', width: 150 },
                { title: t('common:fields.id'), dataIndex: 'id', ellipsis: true },
                { title: t('common:fields.action'), dataIndex: 'action', width: 120, render: (action) => <Tag color={action === 'ADD' ? 'green' : 'orange'}>{action}</Tag> },
                { title: t('config:importPreview.current'), dataIndex: 'currentName', ellipsis: true, render: (value) => value || '-' },
                { title: t('config:importPreview.incoming'), dataIndex: 'incomingName', ellipsis: true, render: (value) => value || '-' }
              ]}
            />
          </Space>
        )}
      </Modal>
    </div>
  );
}

function ConfigSection({ title, action, children }: { title: string; action: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <div className="section-heading">
        <Typography.Title level={5}>{title}</Typography.Title>
        {action}
      </div>
      {children}
    </>
  );
}
