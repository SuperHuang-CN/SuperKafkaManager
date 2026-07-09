export type ClusterProfile = {
  id: string;
  name: string;
  environment: string;
  groupId: string;
  bootstrapServers: string;
  properties: Record<string, string>;
};

export type ConnectionGroup = {
  id: string;
  name: string;
  description?: string | null;
};

export type SchemaRegistryProfile = {
  id: string;
  clusterId: string;
  name: string;
  groupId: string;
  url: string;
  properties: Record<string, string>;
};

export type ConnectProfile = {
  id: string;
  clusterId: string;
  name: string;
  groupId: string;
  url: string;
  properties: Record<string, string>;
};

export type PublicAppConfig = {
  adminUsername: string;
  sessionExpireMinutes: number;
  allowDangerousOperations: boolean;
  connectionGroups: ConnectionGroup[];
  clusters: ClusterProfile[];
  schemaRegistries: SchemaRegistryProfile[];
  connectClusters: ConnectProfile[];
  topicFolders: TopicFolder[];
  topicPreferences: Record<string, TopicPreference>;
};

export type TopicPreference = {
  keyContentType: string;
  valueContentType: string;
  liveTailLimit: number;
};

export type TopicFolder = {
  id: string;
  clusterId: string;
  name: string;
  mode: 'PREFIX' | 'REGEX' | 'MANUAL' | string;
  pattern: string;
  topics: string[];
};

export type AuthStatus = {
  authenticated: boolean;
  setupRequired: boolean;
  username?: string | null;
  user?: Account | null;
  setupStatus?: SetupStatus | null;
};

export type SetupStatus = {
  initialized: boolean;
  storageConfigured?: boolean;
  source?: 'ENV' | 'CONFIG_FILE' | 'UNCONFIGURED';
  capabilities?: {
    localProviders?: string[];
    remoteProviders?: string[];
  };
  storage?: {
    provider?: string;
    local?: { path?: string };
  };
};

export type Account = {
  id: string;
  username: string;
  displayName: string;
  locale: string;
  role: 'SUPER_ADMIN' | 'USER';
  enabled: boolean;
  builtIn: boolean;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

export type TopicSummary = {
  name: string;
  internal: boolean;
  partitions: number;
};

export type Broker = {
  id: number;
  host: string;
  port: number;
  rack?: string | null;
};

export type BrokerConfig = {
  name: string;
  value: string | null;
  source: string;
  readOnly: boolean;
  sensitive: boolean;
};

export type AclBinding = {
  resourceType: string;
  resourceName: string;
  patternType: string;
  principal: string;
  host: string;
  operation: string;
  permissionType: string;
};

export type Partition = {
  partition: number;
  leader?: Broker | null;
  replicas: Broker[];
  isr: Broker[];
};

export type TopicDetail = {
  name: string;
  internal: boolean;
  partitions: Partition[];
  configs: Record<string, string>;
};

export type MessageHeader = {
  key: string;
  value: string | null;
  encoding: string;
};

export type MessageRecord = {
  partition: number;
  offset: number;
  timestamp: number;
  timestampType: string;
  key: string | null;
  keyEncoding: string;
  keyBase64: string | null;
  value: string | null;
  valueEncoding: string;
  valueBase64: string | null;
  decodedValue: string | null;
  decodedEncoding: string | null;
  valueSize: number;
  headers: MessageHeader[];
};

export type ReadMessagesResponse = {
  topic: string;
  partition: number;
  startOffset: number;
  endOffset: number;
  records: MessageRecord[];
};

export type MessageSearchTask = {
  id: string;
  status: string;
  clusterId: string;
  topic: string;
  query: string;
  createdAt: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  totalScanned: number;
  totalMatched: number;
  error?: string | null;
  results: MessageRecord[];
};

export type MessageImportRecord = {
  line: number;
  partition?: number | null;
  key?: string | null;
  value: string;
  headers: Record<string, string>;
};

export type MessageImportPreview = {
  format: string;
  totalRecords: number;
  previewRecords: MessageImportRecord[];
  errors: string[];
};

export type MessageImportResult = {
  totalRecords: number;
  successCount: number;
  failureCount: number;
  items: {
    line: number;
    partition?: number | null;
    offset?: number | null;
    timestamp?: number | null;
    error?: string | null;
  }[];
};

export type ConsumerGroupSummary = {
  groupId: string;
  state: string;
  simple: boolean;
};

export type ConsumerGroupDetail = {
  groupId: string;
  state: string;
  partitionAssignor: string;
  memberCount: number;
  offsets: {
    topic: string;
    partition: number;
    currentOffset: number;
    endOffset: number;
    lag: number;
  }[];
};

export type OffsetResetPreview = {
  groupId: string;
  state: string;
  activeMembers: number;
  items: {
    topic: string;
    partition: number;
    currentOffset: number;
    targetOffset: number;
    endOffset: number;
    lagAfterReset: number;
  }[];
};

export type SchemaSubjectVersion = {
  subject: string | null;
  version: number;
  id: number;
  schemaType: string;
  schema: string;
};

export type ConnectConnectorSummary = {
  name: string;
  connectorClass: string;
  type: string;
  state: string;
  workerId: string;
  totalTasks: number;
  failedTasks: number;
};

export type ConnectConnectorDetail = {
  name: string;
  info: unknown;
  status: {
    name?: string;
    connector?: { state?: string; worker_id?: string };
    tasks?: { id: number; state?: string; worker_id?: string; trace?: string }[];
  };
  config: Record<string, string>;
};

export type ConnectConnectorPlugin = {
  class: string;
  type: string;
  version: string;
};

export type ConfigImportPreview = {
  mode: string;
  scope: string;
  additions: number;
  replacements: number;
  changes: {
    type: string;
    id: string;
    action: string;
    currentName?: string | null;
    incomingName?: string | null;
  }[];
};
