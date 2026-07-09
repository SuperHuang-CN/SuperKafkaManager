import type {
  AclBinding,
  Account,
  AuthStatus,
  Broker,
  BrokerConfig,
  ClusterProfile,
  ConfigImportPreview,
  ConnectConnectorDetail,
  ConnectConnectorPlugin,
  ConnectConnectorSummary,
  ConsumerGroupDetail,
  ConsumerGroupSummary,
  MessageImportPreview,
  MessageImportResult,
  MessageSearchTask,
  OffsetResetPreview,
  PublicAppConfig,
  ReadMessagesResponse,
  SchemaSubjectVersion,
  TopicDetail,
  TopicFolder,
  TopicPreference,
  TopicSummary
} from './types';
import type { SetupStatus } from './types';

type RequestOptions = RequestInit & {
  json?: unknown;
};

const appBase = import.meta.env.BASE_URL.replace(/\/$/, '');

export function withAppBase(path: string) {
  return `${appBase}${path.startsWith('/') ? path : `/${path}`}`;
}

function configPayload(config: PublicAppConfig) {
  return {
    sessionExpireMinutes: config.sessionExpireMinutes,
    allowDangerousOperations: config.allowDangerousOperations,
    connectionGroups: config.connectionGroups || [],
    clusters: config.clusters,
    schemaRegistries: config.schemaRegistries,
    connectClusters: config.connectClusters,
    topicFolders: config.topicFolders || [],
    topicPreferences: config.topicPreferences || {}
  };
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.json !== undefined) {
    headers.set('content-type', 'application/json');
  }
  const response = await fetch(withAppBase(path), {
    ...options,
    credentials: 'include',
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body
  });
  if (!response.ok) {
    let message = response.statusText;
    try {
      const error = await response.json();
      message = error.message || message;
    } catch {
      // Keep the HTTP status text.
    }
    throw new Error(message);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const api = {
  me: async (): Promise<AuthStatus> => {
    const status = await apiRequest<SetupStatus>('/api/setup/status');
    if (!status.initialized) {
      return { authenticated: false, setupRequired: true, username: null, user: null, setupStatus: status };
    }
    try {
      const user = await apiRequest<Account>('/api/auth/me');
      return { authenticated: true, setupRequired: false, username: user.username, user };
    } catch {
      return { authenticated: false, setupRequired: false, username: null, user: null };
    }
  },
  setupStatus: async () => {
    const status = await apiRequest<SetupStatus>('/api/setup/status');
    return { setupRequired: !status.initialized };
  },
  setup: async (payload: { storage?: unknown; admin: { username: string; displayName: string; password: string } }): Promise<AuthStatus> => {
    const user = await apiRequest<Account>('/api/setup/initialize', { method: 'POST', json: payload });
    return { authenticated: true, setupRequired: false, username: user.username, user };
  },
  testSetupStorage: (payload: unknown) => apiRequest<{ success: boolean; message: string }>('/api/setup/storage/test', { method: 'POST', json: payload }),
  login: async (payload: { username: string; password: string }): Promise<AuthStatus> => {
    const user = await apiRequest<Account>('/api/auth/login', { method: 'POST', json: payload });
    return { authenticated: true, setupRequired: false, username: user.username, user };
  },
  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ ok: boolean }>('/api/auth/change-password', { method: 'POST', json: payload }),
  updatePreferences: (payload: { locale: string }) =>
    apiRequest<Account>('/api/auth/preferences', { method: 'POST', json: payload }),
  accounts: () => apiRequest<Account[]>('/api/accounts'),
  createAccount: (payload: { username: string; displayName: string; password: string }) =>
    apiRequest<Account>('/api/accounts', { method: 'POST', json: payload }),
  updateAccount: (id: string, payload: { displayName: string }) =>
    apiRequest<Account>(`/api/accounts/${encodeURIComponent(id)}/actions/update-profile`, { method: 'POST', json: payload }),
  enableAccount: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/accounts/${encodeURIComponent(id)}/actions/enable`, { method: 'POST' }),
  disableAccount: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/accounts/${encodeURIComponent(id)}/actions/disable`, { method: 'POST' }),
  resetPassword: (id: string, payload: { password: string }) =>
    apiRequest<{ ok: boolean }>(`/api/accounts/${encodeURIComponent(id)}/actions/reset-password`, { method: 'POST', json: payload }),
  getConfig: () => apiRequest<PublicAppConfig>('/api/config'),
  exportConfig: (scope = 'ALL') => apiRequest<PublicAppConfig>(`/api/config/export?scope=${encodeURIComponent(scope)}`),
  importConfig: (config: PublicAppConfig) =>
    apiRequest<PublicAppConfig>('/api/config/action/import', {
      method: 'POST',
      json: configPayload(config)
    }),
  previewConfigImport: (payload: { config: PublicAppConfig; mode: string; scope: string }) =>
    apiRequest<ConfigImportPreview>('/api/config/import/action/preview', {
      method: 'POST',
      json: payload
    }),
  executeConfigImport: (payload: { config: PublicAppConfig; mode: string; scope: string }) =>
    apiRequest<PublicAppConfig>('/api/config/import/action/execute', {
      method: 'POST',
      json: payload
    }),
  updateConfig: (config: PublicAppConfig) =>
    apiRequest<PublicAppConfig>('/api/config/action/save', {
      method: 'POST',
      json: configPayload(config)
    }),
  clusters: () => apiRequest<ClusterProfile[]>('/api/clusters'),
  testCluster: (cluster: ClusterProfile) =>
    apiRequest<{ ok: boolean; message: string; diagnostics: string[]; sanitizedProperties: Record<string, string> }>(
      '/api/clusters/action/test',
      {
      method: 'POST',
      json: { cluster }
      }
    ),
  topics: (clusterId: string) => apiRequest<TopicSummary[]>(`/api/clusters/${encodeURIComponent(clusterId)}/topics`),
  topicFolders: (clusterId: string) =>
    apiRequest<TopicFolder[]>(`/api/clusters/${encodeURIComponent(clusterId)}/topic-folders`),
  toggleTopicFavorite: (clusterId: string, topic: string) =>
    apiRequest<TopicFolder[]>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/topic-folders/action/toggle-favorite`,
      { method: 'POST' }
    ),
  brokers: (clusterId: string) => apiRequest<Broker[]>(`/api/clusters/${encodeURIComponent(clusterId)}/brokers`),
  brokerConfigs: (clusterId: string, brokerId: number) =>
    apiRequest<BrokerConfig[]>(
      `/api/clusters/${encodeURIComponent(clusterId)}/brokers/${encodeURIComponent(String(brokerId))}/configs`
    ),
  acls: (clusterId: string) => apiRequest<AclBinding[]>(`/api/clusters/${encodeURIComponent(clusterId)}/acls`),
  createAcl: (clusterId: string, payload: AclBinding) =>
    apiRequest<{ ok: boolean }>(`/api/clusters/${encodeURIComponent(clusterId)}/acls/action/create`, {
      method: 'POST',
      json: payload
    }),
  deleteAcl: (clusterId: string, payload: AclBinding) =>
    apiRequest<{ ok: boolean }>(`/api/clusters/${encodeURIComponent(clusterId)}/acls/action/delete`, {
      method: 'POST',
      json: payload
    }),
  createTopic: (
    clusterId: string,
    payload: { name: string; partitions: number; replicationFactor: number; configs?: Record<string, string> }
  ) =>
    apiRequest<{ ok: boolean }>(`/api/clusters/${encodeURIComponent(clusterId)}/topics/action/create`, {
      method: 'POST',
      json: payload
    }),
  topic: (clusterId: string, topic: string) =>
    apiRequest<TopicDetail>(`/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}`),
  topicPreference: (clusterId: string, topic: string) =>
    apiRequest<TopicPreference>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/preferences`
    ),
  saveTopicPreference: (clusterId: string, topic: string, payload: TopicPreference) =>
    apiRequest<TopicPreference>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/preferences/action/save`,
      { method: 'POST', json: payload }
    ),
  deleteTopic: (clusterId: string, topic: string) =>
    apiRequest<{ ok: boolean }>(`/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/action/delete`, {
      method: 'POST'
    }),
  addPartitions: (clusterId: string, topic: string, totalPartitions: number) =>
    apiRequest<{ ok: boolean }>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/action/add-partitions`,
      { method: 'POST', json: { totalPartitions } }
    ),
  updateTopicConfigs: (clusterId: string, topic: string, payload: { set?: Record<string, string>; delete?: string[] }) =>
    apiRequest<{ ok: boolean }>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/action/update-configs`,
      { method: 'POST', json: payload }
    ),
  readMessages: (clusterId: string, topic: string, params: URLSearchParams) =>
    apiRequest<ReadMessagesResponse>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/messages?${params.toString()}`
    ),
  exportMessagesUrl: (clusterId: string, topic: string, params: URLSearchParams) =>
    withAppBase(`/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/export?${params.toString()}`),
  startMessageSearch: (
    clusterId: string,
    topic: string,
    payload: {
      partitions?: number[];
      query: string;
      startMode: string;
      offset?: number;
      timestamp?: number;
      maxResults: number;
      maxScanned: number;
      timeoutMs: number;
    }
  ) =>
    apiRequest<MessageSearchTask>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/messages/search/action/start`,
      { method: 'POST', json: payload }
    ),
  messageSearchTask: (clusterId: string, topic: string, taskId: string) =>
    apiRequest<MessageSearchTask>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/messages/search/${encodeURIComponent(taskId)}`
    ),
  cancelMessageSearch: (clusterId: string, topic: string, taskId: string) =>
    apiRequest<MessageSearchTask>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/messages/search/${encodeURIComponent(taskId)}/action/cancel`,
      { method: 'POST' }
    ),
  previewMessageImport: (
    clusterId: string,
    topic: string,
    payload: { format: string; content: string; defaultPartition?: number; maxPreview: number }
  ) =>
    apiRequest<MessageImportPreview>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/messages/import/action/preview`,
      { method: 'POST', json: payload }
    ),
  executeMessageImport: (
    clusterId: string,
    topic: string,
    payload: { format: string; content: string; defaultPartition?: number; maxRecords: number }
  ) =>
    apiRequest<MessageImportResult>(
      `/api/clusters/${encodeURIComponent(clusterId)}/topics/${encodeURIComponent(topic)}/messages/import/action/execute`,
      { method: 'POST', json: payload }
    ),
  consumerGroups: (clusterId: string) =>
    apiRequest<ConsumerGroupSummary[]>(`/api/clusters/${encodeURIComponent(clusterId)}/consumer-groups`),
  consumerGroup: (clusterId: string, groupId: string) =>
    apiRequest<ConsumerGroupDetail>(
      `/api/clusters/${encodeURIComponent(clusterId)}/consumer-groups/${encodeURIComponent(groupId)}`
    ),
  resetOffsetsDryRun: (
    clusterId: string,
    groupId: string,
    payload: { topic?: string; partitions?: number[]; mode: string; offset?: number; timestamp?: number }
  ) =>
    apiRequest<OffsetResetPreview>(
      `/api/clusters/${encodeURIComponent(clusterId)}/consumer-groups/${encodeURIComponent(groupId)}/offsets/action/reset-dry-run`,
      { method: 'POST', json: payload }
    ),
  resetOffsets: (
    clusterId: string,
    groupId: string,
    payload: { topic?: string; partitions?: number[]; mode: string; offset?: number; timestamp?: number }
  ) =>
    apiRequest<OffsetResetPreview>(
      `/api/clusters/${encodeURIComponent(clusterId)}/consumer-groups/${encodeURIComponent(groupId)}/offsets/action/reset`,
      { method: 'POST', json: payload }
    ),
  schemaSubjects: (clusterId: string) =>
    apiRequest<string[]>(`/api/clusters/${encodeURIComponent(clusterId)}/schemas/subjects`),
  schemaVersions: (clusterId: string, subject: string) =>
    apiRequest<number[]>(
      `/api/clusters/${encodeURIComponent(clusterId)}/schemas/subjects/${encodeURIComponent(subject)}/versions`
    ),
  schemaVersion: (clusterId: string, subject: string, version: number) =>
    apiRequest<SchemaSubjectVersion>(
      `/api/clusters/${encodeURIComponent(clusterId)}/schemas/subjects/${encodeURIComponent(subject)}/versions/${version}`
    ),
  registerSchema: (clusterId: string, payload: { subject: string; schemaType: string; schema: string }) =>
    apiRequest<SchemaSubjectVersion>(`/api/clusters/${encodeURIComponent(clusterId)}/schemas/subjects/action/register`, {
      method: 'POST',
      json: payload
    }),
  connectConnectors: (clusterId: string) =>
    apiRequest<ConnectConnectorSummary[]>(`/api/clusters/${encodeURIComponent(clusterId)}/connect/connectors`),
  connectConnector: (clusterId: string, name: string) =>
    apiRequest<ConnectConnectorDetail>(
      `/api/clusters/${encodeURIComponent(clusterId)}/connect/connectors/${encodeURIComponent(name)}`
    ),
  connectPlugins: (clusterId: string) =>
    apiRequest<ConnectConnectorPlugin[]>(`/api/clusters/${encodeURIComponent(clusterId)}/connect/connector-plugins`),
  createConnector: (clusterId: string, payload: { name: string; config: Record<string, string> }) =>
    apiRequest<ConnectConnectorDetail>(`/api/clusters/${encodeURIComponent(clusterId)}/connect/connectors/action/create`, {
      method: 'POST',
      json: payload
    }),
  connectAction: (clusterId: string, name: string, action: 'pause' | 'resume' | 'restart') =>
    apiRequest<{ ok: boolean }>(
      `/api/clusters/${encodeURIComponent(clusterId)}/connect/connectors/${encodeURIComponent(name)}/action/${action}`,
      { method: 'POST' }
    ),
  restartConnectorTask: (clusterId: string, name: string, taskId: number) =>
    apiRequest<{ ok: boolean }>(
      `/api/clusters/${encodeURIComponent(clusterId)}/connect/connectors/${encodeURIComponent(name)}/tasks/${taskId}/action/restart`,
      { method: 'POST' }
    ),
  produce: (
    clusterId: string,
    payload: { topic: string; partition?: number; key?: string; value: string; headers?: Record<string, string> }
  ) =>
    apiRequest<{ topic: string; partition: number; offset: number; timestamp: number }>(
      `/api/clusters/${encodeURIComponent(clusterId)}/action/produce`,
      { method: 'POST', json: payload }
    )
};
