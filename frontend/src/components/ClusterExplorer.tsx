import { useEffect, useMemo, useState } from 'react';
import type { Key, ReactNode } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { App as AntApp, Button, Dropdown, Empty, Form, Input, InputNumber, Modal, Select, Space, Tree, Typography } from 'antd';
import type { DataNode } from 'antd/es/tree';
import type { TFunction } from 'i18next';
import { Cable, Database, Folder, FolderPlus, Group, KeyRound, Link2, MessageSquareText, Plus, RefreshCw, ScrollText, Send, Server, Shield, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import ProducerPanel from './ProducerPanel';
import type {
  AclBinding,
  Broker,
  ClusterProfile,
  ConnectConnectorSummary,
  ConsumerGroupSummary,
  TopicDetail,
  TopicFolder,
  TopicSummary
} from '../types';

type OpenView =
  | { type: 'welcome' }
  | { type: 'config' }
  | { type: 'topic'; cluster: ClusterProfile; topic: string }
  | { type: 'broker'; cluster: ClusterProfile; brokerId: number }
  | { type: 'group'; cluster: ClusterProfile; groupId: string }
  | { type: 'acl'; cluster: ClusterProfile; acl: AclBinding }
  | { type: 'schema-subject'; cluster: ClusterProfile; subject: string; version?: number }
  | { type: 'connector'; cluster: ClusterProfile; connector: string };

type Props = {
  selectedKey?: string;
  onOpen: (view: OpenView) => void;
};

type ResourcePrefix = 'topics' | 'brokers' | 'groups' | 'acls' | 'schemas' | 'connect';

export default function ClusterExplorer({ selectedKey, onOpen }: Props) {
  const queryClient = useQueryClient();
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'explorer']);
  const [filter, setFilter] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Key[]>([]);
  const [topicCreateCluster, setTopicCreateCluster] = useState<ClusterProfile | null>(null);
  const [folderCreateCluster, setFolderCreateCluster] = useState<ClusterProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ cluster: ClusterProfile; topic: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [producerTarget, setProducerTarget] = useState<{ cluster: ClusterProfile; topic: string; partition: number } | null>(null);
  const [createTopicDraft, setCreateTopicDraft] = useState({ name: '', partitions: 1, replicationFactor: 1, configs: '' });
  const [createFolderDraft, setCreateFolderDraft] = useState({ name: '', mode: 'PREFIX', pattern: '' });
  const clustersQuery = useQuery({ queryKey: ['clusters'], queryFn: api.clusters });
  const configQuery = useQuery({ queryKey: ['config'], queryFn: api.getConfig });

  const expandedTopicClusterIds = useMemo(() => expandedClusterIds(expandedKeys, 'topics'), [expandedKeys]);
  const expandedBrokerClusterIds = useMemo(() => expandedClusterIds(expandedKeys, 'brokers'), [expandedKeys]);
  const expandedGroupClusterIds = useMemo(() => expandedClusterIds(expandedKeys, 'groups'), [expandedKeys]);
  const expandedAclClusterIds = useMemo(() => expandedClusterIds(expandedKeys, 'acls'), [expandedKeys]);
  const expandedSchemaClusterIds = useMemo(() => expandedClusterIds(expandedKeys, 'schemas'), [expandedKeys]);
  const expandedConnectClusterIds = useMemo(() => expandedClusterIds(expandedKeys, 'connect'), [expandedKeys]);
  const expandedTopicRefs = useMemo(() => expandedTopicKeys(expandedKeys), [expandedKeys]);

  const topicQueries = useQueries({
    queries: expandedTopicClusterIds.map((clusterId) => ({
      queryKey: ['topics', clusterId],
      queryFn: () => api.topics(clusterId)
    }))
  });
  const brokerQueries = useQueries({
    queries: expandedBrokerClusterIds.map((clusterId) => ({
      queryKey: ['brokers', clusterId],
      queryFn: () => api.brokers(clusterId)
    }))
  });
  const groupQueries = useQueries({
    queries: expandedGroupClusterIds.map((clusterId) => ({
      queryKey: ['consumer-groups', clusterId],
      queryFn: () => api.consumerGroups(clusterId)
    }))
  });
  const aclQueries = useQueries({
    queries: expandedAclClusterIds.map((clusterId) => ({
      queryKey: ['acls', clusterId],
      queryFn: () => api.acls(clusterId)
    }))
  });
  const schemaQueries = useQueries({
    queries: expandedSchemaClusterIds.map((clusterId) => ({
      queryKey: ['schema-subjects', clusterId],
      queryFn: () => api.schemaSubjects(clusterId)
    }))
  });
  const connectQueries = useQueries({
    queries: expandedConnectClusterIds.map((clusterId) => ({
      queryKey: ['connectors', clusterId],
      queryFn: () => api.connectConnectors(clusterId)
    }))
  });
  const topicDetailQueries = useQueries({
    queries: expandedTopicRefs.map((ref) => ({
      queryKey: ['topic', ref.clusterId, ref.topic],
      queryFn: () => api.topic(ref.clusterId, ref.topic)
    }))
  });

  const topicsByClusterId = useQueryMap<TopicSummary>(expandedTopicClusterIds, topicQueries);
  const brokersByClusterId = useQueryMap<Broker>(expandedBrokerClusterIds, brokerQueries);
  const groupsByClusterId = useQueryMap<ConsumerGroupSummary>(expandedGroupClusterIds, groupQueries);
  const aclsByClusterId = useQueryMap<AclBinding>(expandedAclClusterIds, aclQueries);
  const schemasByClusterId = useQueryMap<string>(expandedSchemaClusterIds, schemaQueries);
  const connectorsByClusterId = useQueryMap<ConnectConnectorSummary>(expandedConnectClusterIds, connectQueries);
  const topicDetailByKey = useMemo(() => {
    const details = new Map<string, TopicDetail | undefined>();
    const loading = new Map<string, boolean>();
    expandedTopicRefs.forEach((ref, index) => {
      const key = topicRefKey(ref.clusterId, ref.topic);
      details.set(key, topicDetailQueries[index]?.data);
      loading.set(key, Boolean(topicDetailQueries[index]?.isLoading || topicDetailQueries[index]?.isFetching));
    });
    return {
      get: (clusterId: string, topic: string) => details.get(topicRefKey(clusterId, topic)),
      isLoading: (clusterId: string, topic: string) => Boolean(loading.get(topicRefKey(clusterId, topic)))
    };
  }, [expandedTopicRefs, topicDetailQueries]);

  useEffect(() => {
    if (expandedKeys.length || !clustersQuery.data?.length) {
      return;
    }
    const groups = configQuery.data?.connectionGroups || [];
    setExpandedKeys([
      ...groups.map((group) => `group-folder:${group.id}`),
      ...(clustersQuery.data || []).map((cluster) => `cluster:${cluster.id}`)
    ]);
  }, [clustersQuery.data, configQuery.data?.connectionGroups, expandedKeys.length]);

  const treeData = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const groups = configQuery.data?.connectionGroups || [];
    const groupById = new Map(groups.map((group) => [group.id, group]));

    const topics = (cluster: ClusterProfile) => resourceChildren({
      clusterId: cluster.id,
      expandedIds: expandedTopicClusterIds,
      items: topicsByClusterId.get(cluster.id) || [],
      loading: topicsByClusterId.isLoading(cluster.id),
      emptyKey: 'topics',
      emptyTitle: t('explorer:empty.topics'),
      loadingLabel: t('explorer:loading.generic'),
      getSearchText: (topic) => topic.name,
      render: (topic) => ({
        key: `topic:${cluster.id}:${encodeURIComponent(topic.name)}`,
        title: (
          <TopicTitle
            label={topic.name}
            meta={String(topic.partitions)}
            onDelete={() => {
              setDeleteConfirm('');
              setDeleteTarget({ cluster, topic: topic.name });
            }}
            t={t}
          />
        ),
        icon: <MessageSquareText size={14} />,
        isLeaf: false,
        children: partitionChildren(cluster, topic.name, topicDetailByKey, (partition) => setProducerTarget({ cluster, topic: topic.name, partition }), t)
      }),
      needle
    });

    const brokers = (cluster: ClusterProfile) => resourceChildren({
      clusterId: cluster.id,
      expandedIds: expandedBrokerClusterIds,
      items: brokersByClusterId.get(cluster.id) || [],
      loading: brokersByClusterId.isLoading(cluster.id),
      emptyKey: 'brokers',
      emptyTitle: t('explorer:empty.brokers'),
      loadingLabel: t('explorer:loading.generic'),
      getSearchText: (broker) => `${broker.id} ${broker.host}:${broker.port}`,
      render: (broker) => ({
        key: `broker:${cluster.id}:${broker.id}`,
        title: <LeafTitle label={`${broker.host}:${broker.port}`} meta={`#${broker.id}`} />,
        icon: <Server size={14} />
      }),
      needle
    });

    const consumerGroups = (cluster: ClusterProfile) => resourceChildren({
      clusterId: cluster.id,
      expandedIds: expandedGroupClusterIds,
      items: groupsByClusterId.get(cluster.id) || [],
      loading: groupsByClusterId.isLoading(cluster.id),
      emptyKey: 'consumer-groups',
      emptyTitle: t('explorer:empty.consumerGroups'),
      loadingLabel: t('explorer:loading.generic'),
      getSearchText: (group) => `${group.groupId} ${group.state}`,
      render: (group) => ({
        key: `group:${cluster.id}:${encodeURIComponent(group.groupId)}`,
        title: <LeafTitle label={group.groupId} meta={group.state} />,
        icon: <Group size={14} />
      }),
      needle
    });

    const acls = (cluster: ClusterProfile) => resourceChildren({
      clusterId: cluster.id,
      expandedIds: expandedAclClusterIds,
      items: aclsByClusterId.get(cluster.id) || [],
      loading: aclsByClusterId.isLoading(cluster.id),
      emptyKey: 'acls',
      emptyTitle: t('explorer:empty.acls'),
      loadingLabel: t('explorer:loading.generic'),
      getSearchText: (acl) => Object.values(acl).join(' '),
      render: (acl) => ({
        key: `acl:${cluster.id}:${aclKey(acl)}`,
        title: <LeafTitle label={`${acl.resourceType}:${acl.resourceName}`} meta={`${acl.operation} ${acl.permissionType}`} />,
        icon: <Shield size={14} />
      }),
      needle
    });

    const schemas = (cluster: ClusterProfile) => resourceChildren({
      clusterId: cluster.id,
      expandedIds: expandedSchemaClusterIds,
      items: schemasByClusterId.get(cluster.id) || [],
      loading: schemasByClusterId.isLoading(cluster.id),
      emptyKey: 'subjects',
      emptyTitle: t('explorer:empty.subjects'),
      loadingLabel: t('explorer:loading.generic'),
      getSearchText: (subject) => subject,
      render: (subject) => ({
        key: `schema-subject:${cluster.id}:${encodeURIComponent(subject)}:latest`,
        title: <LeafTitle label={subject} />,
        icon: <ScrollText size={14} />
      }),
      needle
    });

    const connectors = (cluster: ClusterProfile) => resourceChildren({
      clusterId: cluster.id,
      expandedIds: expandedConnectClusterIds,
      items: connectorsByClusterId.get(cluster.id) || [],
      loading: connectorsByClusterId.isLoading(cluster.id),
      emptyKey: 'connectors',
      emptyTitle: t('explorer:empty.connectors'),
      loadingLabel: t('explorer:loading.generic'),
      getSearchText: (connector) => `${connector.name} ${connector.state} ${connector.connectorClass}`,
      render: (connector) => ({
        key: `connector:${cluster.id}:${encodeURIComponent(connector.name)}`,
        title: <LeafTitle label={connector.name} meta={connector.state} />,
        icon: <Link2 size={14} />
      }),
      needle
    });

    const clusterNode = (cluster: ClusterProfile): DataNode => ({
      key: `cluster:${cluster.id}`,
      title: (
        <div className="tree-title">
          <span>{cluster.name}</span>
          <Space size={4}>
            {cluster.groupId && <span className="env-badge">{groupById.get(cluster.groupId)?.name || cluster.groupId}</span>}
            <span className={`env-badge ${cluster.environment}`}>{cluster.environment}</span>
          </Space>
        </div>
      ),
      icon: <Database size={15} />,
      children: [
        resourceNode('topics', cluster.id, t('explorer:resources.topics'), <Folder size={15} />, topics(cluster), () => refreshResource(queryClient, 'topics', cluster.id), t, {
          onCreateTopic: () => {
            setCreateTopicDraft({ name: '', partitions: 1, replicationFactor: 1, configs: '' });
            setTopicCreateCluster(cluster);
          },
          onCreateFolder: () => {
            setCreateFolderDraft({ name: '', mode: 'PREFIX', pattern: '' });
            setFolderCreateCluster(cluster);
          }
        }),
        resourceNode('brokers', cluster.id, t('explorer:resources.brokers'), <Server size={15} />, brokers(cluster), () => refreshResource(queryClient, 'brokers', cluster.id), t),
        resourceNode('groups', cluster.id, t('explorer:resources.consumerGroups'), <Group size={15} />, consumerGroups(cluster), () => refreshResource(queryClient, 'groups', cluster.id), t),
        resourceNode('acls', cluster.id, t('explorer:resources.acls'), <Shield size={15} />, acls(cluster), () => refreshResource(queryClient, 'acls', cluster.id), t),
        resourceNode('schemas', cluster.id, t('explorer:resources.schemaRegistry'), <ScrollText size={15} />, schemas(cluster), () => refreshResource(queryClient, 'schemas', cluster.id), t),
        resourceNode('connect', cluster.id, t('explorer:resources.kafkaConnect'), <Cable size={15} />, connectors(cluster), () => refreshResource(queryClient, 'connect', cluster.id), t)
      ]
    });

    const clusters = (clustersQuery.data || []).filter((cluster) => {
      const groupName = groupById.get(cluster.groupId)?.name || cluster.groupId || '';
      const loadedLeafMatched = [
        ...(topicsByClusterId.get(cluster.id) || []).map((topic) => topic.name),
        ...(brokersByClusterId.get(cluster.id) || []).map((broker) => `${broker.id} ${broker.host}:${broker.port}`),
        ...(groupsByClusterId.get(cluster.id) || []).map((group) => group.groupId),
        ...(aclsByClusterId.get(cluster.id) || []).map((acl) => Object.values(acl).join(' ')),
        ...(schemasByClusterId.get(cluster.id) || []),
        ...(connectorsByClusterId.get(cluster.id) || []).map((connector) => connector.name)
      ].some((value) => value.toLowerCase().includes(needle));
      return !needle
        || cluster.name.toLowerCase().includes(needle)
        || cluster.id.toLowerCase().includes(needle)
        || groupName.toLowerCase().includes(needle)
        || loadedLeafMatched;
    });

    const grouped: DataNode[] = groups
      .map((group) => ({
        key: `group-folder:${group.id}`,
        title: <span>{group.name || group.id}</span>,
        icon: <Folder size={15} />,
        children: clusters.filter((cluster) => cluster.groupId === group.id).map(clusterNode)
      }))
      .filter((group) => group.children.length);
    const ungrouped: DataNode[] = clusters.filter((cluster) => !cluster.groupId || !groupById.has(cluster.groupId)).map(clusterNode);
    if (!grouped.length) {
      return ungrouped;
    }
    return ungrouped.length
      ? [...grouped, { key: 'group-folder:__ungrouped', title: <span>{t('explorer:resources.ungrouped')}</span>, icon: <Folder size={15} />, children: ungrouped }]
      : grouped;
  }, [
    aclsByClusterId,
    brokersByClusterId,
    clustersQuery.data,
    configQuery.data?.connectionGroups,
    connectorsByClusterId,
    expandedAclClusterIds,
    expandedBrokerClusterIds,
    expandedConnectClusterIds,
    expandedGroupClusterIds,
    expandedSchemaClusterIds,
    expandedTopicClusterIds,
    expandedTopicRefs,
    filter,
    groupsByClusterId,
    schemasByClusterId,
    topicDetailByKey,
    topicsByClusterId,
    queryClient,
    t
  ]);

  const clustersById = useMemo(
    () => new Map((clustersQuery.data || []).map((cluster) => [cluster.id, cluster])),
    [clustersQuery.data]
  );

  const handleSelect = (keys: Key[]) => {
    const key = String(keys[0] || '');
    const [type, clusterId, ...rest] = key.split(':');
    const cluster = clustersById.get(clusterId);
    if (!cluster) {
      return;
    }
    if (type === 'topic') {
      onOpen({ type: 'topic', cluster, topic: decodeURIComponent(rest[0] || '') });
    }
    if (type === 'broker') {
      onOpen({ type: 'broker', cluster, brokerId: Number(rest[0]) });
    }
    if (type === 'group') {
      onOpen({ type: 'group', cluster, groupId: decodeURIComponent(rest[0] || '') });
    }
    if (type === 'acl') {
      onOpen({ type: 'acl', cluster, acl: aclFromKey(rest.join(':')) });
    }
    if (type === 'schema-subject') {
      const version = rest[1] && rest[1] !== 'latest' ? Number(rest[1]) : undefined;
      onOpen({ type: 'schema-subject', cluster, subject: decodeURIComponent(rest[0] || ''), version });
    }
    if (type === 'connector') {
      onOpen({ type: 'connector', cluster, connector: decodeURIComponent(rest[0] || '') });
    }
    if (type === 'partition') {
      onOpen({ type: 'topic', cluster, topic: decodeURIComponent(rest[0] || '') });
    }
  };

  const createTopic = async () => {
    if (!topicCreateCluster) {
      return;
    }
    try {
      await api.createTopic(topicCreateCluster.id, {
        name: createTopicDraft.name,
        partitions: createTopicDraft.partitions,
        replicationFactor: createTopicDraft.replicationFactor,
        configs: parseProperties(createTopicDraft.configs)
      });
      message.success(t('explorer:topic.created'));
      setTopicCreateCluster(null);
      await queryClient.invalidateQueries({ queryKey: ['topics', topicCreateCluster.id], exact: true });
      onOpen({ type: 'topic', cluster: topicCreateCluster, topic: createTopicDraft.name });
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('explorer:topic.createFailed'));
    }
  };

  const createFolder = async () => {
    if (!folderCreateCluster) {
      return;
    }
    try {
      const currentConfig = queryClient.getQueryData<Awaited<ReturnType<typeof api.getConfig>>>(['config']) || await api.getConfig();
      const folder: TopicFolder = {
        id: uniqueFolderId(createFolderDraft.name, currentConfig.topicFolders || []),
        clusterId: folderCreateCluster.id,
        name: createFolderDraft.name,
        mode: createFolderDraft.mode,
        pattern: createFolderDraft.mode === 'MANUAL' ? '' : createFolderDraft.pattern,
        topics: []
      };
      const updatedConfig = await api.updateConfig({
        ...currentConfig,
        topicFolders: [...(currentConfig.topicFolders || []), folder]
      });
      queryClient.setQueryData(['config'], updatedConfig);
      await queryClient.invalidateQueries({ queryKey: ['topic-folders', folderCreateCluster.id], exact: true });
      message.success(t('explorer:folder.created'));
      setFolderCreateCluster(null);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('explorer:folder.createFailed'));
    }
  };

  const deleteTopic = async () => {
    if (!deleteTarget || deleteConfirm !== deleteTarget.topic) {
      return;
    }
    const topicKey = `topic:${deleteTarget.cluster.id}:${encodeURIComponent(deleteTarget.topic)}`;
    try {
      await api.deleteTopic(deleteTarget.cluster.id, deleteTarget.topic);
      message.success(t('explorer:topic.deleted'));
      setDeleteTarget(null);
      setDeleteConfirm('');
      setExpandedKeys((keys) => keys.filter((key) => String(key) !== topicKey));
      await queryClient.invalidateQueries({ queryKey: ['topics', deleteTarget.cluster.id], exact: true });
      await queryClient.invalidateQueries({ queryKey: ['topic', deleteTarget.cluster.id, deleteTarget.topic], exact: true });
      await queryClient.invalidateQueries({ queryKey: ['topic-folders', deleteTarget.cluster.id], exact: true });
      if (selectedKey === topicKey) {
        onOpen({ type: 'welcome' });
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('explorer:topic.deleteFailed'));
    }
  };

  return (
    <div className="explorer">
      <div className="explorer-header">
        <Typography.Text strong>{t('explorer:title')}</Typography.Text>
        <Button icon={<RefreshCw size={15} />} size="small" onClick={() => clustersQuery.refetch()} />
      </div>
      <Input.Search placeholder={t('explorer:searchPlaceholder')} allowClear value={filter} onChange={(event) => setFilter(event.target.value)} />
      <div className="explorer-body">
        {clustersQuery.data?.length ? (
          <Tree
            showIcon
            blockNode
            expandedKeys={expandedKeys}
            onExpand={setExpandedKeys}
            treeData={treeData}
            selectedKeys={selectedKey ? [selectedKey] : []}
            onSelect={handleSelect}
          />
        ) : (
          <Space direction="vertical" className="empty-side">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('explorer:empty.clusters')} />
            <Button type="primary" onClick={() => onOpen({ type: 'config' })}>
              {t('explorer:actions.openConfig')}
            </Button>
          </Space>
        )}
      </div>
      <Modal title={t('explorer:actions.createTopic')} open={Boolean(topicCreateCluster)} onCancel={() => setTopicCreateCluster(null)} onOk={createTopic} okText={t('common:actions.create')}>
        <Form layout="vertical">
          <Form.Item label={t('explorer:fields.name')} required>
            <Input value={createTopicDraft.name} onChange={(event) => setCreateTopicDraft({ ...createTopicDraft, name: event.target.value })} />
          </Form.Item>
          <Space>
            <Form.Item label={t('explorer:fields.partitions')} required>
              <InputNumber
                min={1}
                value={createTopicDraft.partitions}
                onChange={(value) => setCreateTopicDraft({ ...createTopicDraft, partitions: Number(value || 1) })}
              />
            </Form.Item>
            <Form.Item label={t('explorer:fields.replicationFactor')} required>
              <InputNumber
                min={1}
                value={createTopicDraft.replicationFactor}
                onChange={(value) => setCreateTopicDraft({ ...createTopicDraft, replicationFactor: Number(value || 1) })}
              />
            </Form.Item>
          </Space>
          <Form.Item label={t('explorer:fields.configs')}>
            <Input.TextArea
              className="mono-input"
              autoSize={{ minRows: 4, maxRows: 8 }}
              value={createTopicDraft.configs}
              onChange={(event) => setCreateTopicDraft({ ...createTopicDraft, configs: event.target.value })}
            />
          </Form.Item>
        </Form>
      </Modal>
      <Modal title={t('explorer:actions.createFolder')} open={Boolean(folderCreateCluster)} onCancel={() => setFolderCreateCluster(null)} onOk={createFolder} okText={t('common:actions.create')}>
        <Form layout="vertical">
          <Form.Item label={t('explorer:fields.name')} required>
            <Input value={createFolderDraft.name} onChange={(event) => setCreateFolderDraft({ ...createFolderDraft, name: event.target.value })} />
          </Form.Item>
          <Form.Item label={t('explorer:fields.mode')} required>
            <Select
              value={createFolderDraft.mode}
              options={[
                { value: 'PREFIX', label: 'PREFIX' },
                { value: 'REGEX', label: 'REGEX' },
                { value: 'MANUAL', label: 'MANUAL' }
              ]}
              onChange={(mode) => setCreateFolderDraft({ ...createFolderDraft, mode })}
            />
          </Form.Item>
          {createFolderDraft.mode !== 'MANUAL' && (
            <Form.Item label={t('explorer:fields.pattern')} required>
              <Input
                placeholder={t('explorer:fields.patternPlaceholder')}
                value={createFolderDraft.pattern}
                onChange={(event) => setCreateFolderDraft({ ...createFolderDraft, pattern: event.target.value })}
              />
            </Form.Item>
          )}
        </Form>
      </Modal>
      <Modal
        title={t('explorer:topic.deleteTitle', { topic: deleteTarget?.topic || '' })}
        open={Boolean(deleteTarget)}
        okText={t('common:actions.delete')}
        okButtonProps={{ danger: true, disabled: deleteConfirm !== deleteTarget?.topic }}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteConfirm('');
        }}
        onOk={deleteTopic}
      >
        <Typography.Paragraph>{t('explorer:topic.deleteWarning')}</Typography.Paragraph>
        <Input
          placeholder={t('explorer:topic.deleteConfirmPlaceholder')}
          value={deleteConfirm}
          onChange={(event) => setDeleteConfirm(event.target.value)}
        />
      </Modal>
      {producerTarget && (
        <ProducerPanel
          open={Boolean(producerTarget)}
          cluster={producerTarget.cluster}
          topic={producerTarget.topic}
          initialPartition={producerTarget.partition}
          onClose={() => setProducerTarget(null)}
          onProduced={() => message.success(t('explorer:producer.produced'))}
        />
      )}
    </div>
  );
}

function expandedClusterIds(keys: Key[], prefix: ResourcePrefix) {
  return keys
    .map((key) => String(key))
    .filter((key) => key.startsWith(`${prefix}:`))
    .map((key) => key.slice(`${prefix}:`.length));
}

function expandedTopicKeys(keys: Key[]) {
  return keys
    .map((key) => String(key))
    .filter((key) => key.startsWith('topic:'))
    .map((key) => {
      const [, clusterId, encodedTopic] = key.split(':');
      return {
        clusterId,
        topic: decodeURIComponent(encodedTopic || '')
      };
    })
    .filter((ref) => ref.clusterId && ref.topic);
}

function topicRefKey(clusterId: string, topic: string) {
  return `${clusterId}:${encodeURIComponent(topic)}`;
}

function partitionChildren(
  cluster: ClusterProfile,
  topic: string,
  topicDetailByKey: {
    get: (clusterId: string, topic: string) => TopicDetail | undefined;
    isLoading: (clusterId: string, topic: string) => boolean;
  },
  onProduce: (partition: number) => void,
  t: TFunction
) {
  const detail = topicDetailByKey.get(cluster.id, topic);
  if (topicDetailByKey.isLoading(cluster.id, topic) && !detail) {
    return [{ key: `partition-loading:${cluster.id}:${encodeURIComponent(topic)}`, title: t('explorer:loading.partitions'), selectable: false }];
  }
  if (!detail) {
    return undefined;
  }
  if (!detail.partitions.length) {
    return [{ key: `partition-empty:${cluster.id}:${encodeURIComponent(topic)}`, title: t('explorer:empty.partitions'), selectable: false }];
  }
  return detail.partitions.map((partition) => ({
    key: `partition:${cluster.id}:${encodeURIComponent(topic)}:${partition.partition}`,
    title: (
      <PartitionTitle
        onProduce={() => onProduce(partition.partition)}
        label={t('explorer:partition.label', { partition: partition.partition })}
        meta={partition.leader ? t('explorer:partition.leader', { leader: partition.leader.id }) : t('explorer:partition.noLeader')}
        t={t}
      />
    ),
    icon: <KeyRound size={14} />
  }));
}

function PartitionTitle({ label, meta, onProduce, t }: { label: string; meta?: string; onProduce: () => void; t: TFunction }) {
  return (
    <Dropdown
      trigger={['contextMenu']}
      menu={{
        items: [
          {
            key: 'produce',
            icon: <Send size={14} />,
            label: t('explorer:actions.produce')
          }
        ],
        onClick: ({ domEvent }) => {
          domEvent.stopPropagation();
          onProduce();
        }
      }}
    >
      <span className="resource-node-title" onContextMenu={(event) => event.stopPropagation()}>
        <LeafTitle label={label} meta={meta} />
      </span>
    </Dropdown>
  );
}

function TopicTitle({ label, meta, onDelete, t }: { label: string; meta?: string; onDelete: () => void; t: TFunction }) {
  return (
    <Dropdown
      trigger={['contextMenu']}
      menu={{
        items: [
          {
            key: 'delete',
            icon: <Trash2 size={14} />,
            label: t('explorer:actions.delete'),
            danger: true
          }
        ],
        onClick: ({ domEvent }) => {
          domEvent.stopPropagation();
          onDelete();
        }
      }}
    >
      <span className="resource-node-title" onContextMenu={(event) => event.stopPropagation()}>
        <LeafTitle label={label} meta={meta} />
      </span>
    </Dropdown>
  );
}

function resourceNode(
  prefix: ResourcePrefix,
  clusterId: string,
  title: string,
  icon: ReactNode,
  children: DataNode[] | undefined,
  onRefresh: () => void,
  t: TFunction,
  actions?: {
    onCreateTopic?: () => void;
    onCreateFolder?: () => void;
  }
): DataNode {
  const menuItems = [
    ...(actions?.onCreateTopic
      ? [{
        key: 'create-topic',
        icon: <Plus size={14} />,
        label: t('explorer:actions.createTopic')
      }]
      : []),
    ...(actions?.onCreateFolder
      ? [{
        key: 'create-folder',
        icon: <FolderPlus size={14} />,
        label: t('explorer:actions.createFolder')
      }]
      : []),
    {
      key: 'refresh',
      icon: <RefreshCw size={14} />,
      label: t('explorer:actions.refresh')
    }
  ];
  return {
    key: `${prefix}:${clusterId}`,
    title: (
      <Dropdown
        trigger={['contextMenu']}
        menu={{
          items: menuItems,
          onClick: ({ key, domEvent }) => {
            domEvent.stopPropagation();
            if (key === 'create-topic') {
              actions?.onCreateTopic?.();
            }
            if (key === 'create-folder') {
              actions?.onCreateFolder?.();
            }
            if (key === 'refresh') {
              onRefresh();
            }
          }
        }}
      >
        <span className="resource-node-title" onContextMenu={(event) => event.stopPropagation()}>
          {title}
        </span>
      </Dropdown>
    ),
    icon,
    selectable: false,
    isLeaf: false,
    children
  };
}

function refreshResource(queryClient: QueryClient, prefix: ResourcePrefix, clusterId: string) {
  const queryKeyByPrefix: Record<ResourcePrefix, unknown[]> = {
    topics: ['topics', clusterId],
    brokers: ['brokers', clusterId],
    groups: ['consumer-groups', clusterId],
    acls: ['acls', clusterId],
    schemas: ['schema-subjects', clusterId],
    connect: ['connectors', clusterId]
  };
  void queryClient.invalidateQueries({ queryKey: queryKeyByPrefix[prefix], exact: true });
}

function parseProperties(raw: string) {
  const configs: Record<string, string> = {};
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const separator = trimmed.indexOf('=');
    if (separator > 0) {
      configs[trimmed.slice(0, separator).trim()] = trimmed.slice(separator + 1).trim();
    }
  }
  return configs;
}

function uniqueFolderId(name: string, folders: TopicFolder[]) {
  const base = slugify(name) || `folder-${Date.now()}`;
  const existing = new Set(folders.map((folder) => folder.id));
  if (!existing.has(base)) {
    return base;
  }
  let suffix = 2;
  while (existing.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function resourceChildren<T>({
  clusterId,
  expandedIds,
  items,
  loading,
  emptyKey,
  emptyTitle,
  loadingLabel,
  getSearchText,
  render,
  needle
}: {
  clusterId: string;
  expandedIds: string[];
  items: T[];
  loading: boolean;
  emptyKey: string;
  emptyTitle: string;
  loadingLabel: string;
  getSearchText: (item: T) => string;
  render: (item: T) => DataNode;
  needle: string;
}) {
  if (!expandedIds.includes(clusterId)) {
    return undefined;
  }
  if (loading && !items.length) {
    return [{ key: `loading:${clusterId}:${emptyKey}`, title: loadingLabel, selectable: false }];
  }
  const filtered = items.filter((item) => !needle || getSearchText(item).toLowerCase().includes(needle));
  if (!filtered.length) {
    return [{ key: `empty:${clusterId}:${emptyKey}`, title: emptyTitle, selectable: false }];
  }
  return filtered.map(render);
}

function useQueryMap<T>(clusterIds: string[], queries: { data?: T[]; isLoading?: boolean; isFetching?: boolean }[]) {
  return useMemo(() => {
    const data = new Map<string, T[]>();
    const loading = new Map<string, boolean>();
    clusterIds.forEach((clusterId, index) => {
      data.set(clusterId, queries[index]?.data || []);
      loading.set(clusterId, Boolean(queries[index]?.isLoading || queries[index]?.isFetching));
    });
    return {
      get: (clusterId: string) => data.get(clusterId),
      isLoading: (clusterId: string) => Boolean(loading.get(clusterId))
    };
  }, [clusterIds, queries]);
}

function LeafTitle({ label, meta }: { label: string; meta?: string }) {
  return (
    <div className="tree-title leaf-title">
      <span className="tree-leaf-name">{label}</span>
      {meta && <span className="muted-count">{meta}</span>}
    </div>
  );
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

function aclFromKey(key: string): AclBinding {
  const [resourceType, resourceName, patternType, principal, host, operation, permissionType] = key
    .split('|')
    .map(decodeURIComponent);
  return { resourceType, resourceName, patternType, principal, host, operation, permissionType };
}
