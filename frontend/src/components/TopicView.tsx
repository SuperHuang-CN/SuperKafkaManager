import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, Empty, Input, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { ClusterProfile, MessageRecord, TopicFolder, TopicSummary } from '../types';
import TopicConfigsPanel from './TopicConfigsPanel';
import MessageBrowser from './MessageBrowser';
import { MessageFindPanel, MessageImportPanel, TopicMessagePreferencesPanel, topicPartitionOptions } from './MessageWorkbench';

type Props = {
  cluster: ClusterProfile;
  topicName?: string;
  onOpenTopic?: (topic: string) => void;
};

export default function TopicView({ cluster, topicName, onOpenTopic }: Props) {
  const { t } = useTranslation(['common', 'topic']);
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [selectedTopic, setSelectedTopic] = useState<string | undefined>(topicName);
  const [selectedMessage, setSelectedMessage] = useState<MessageRecord | null>(null);

  useEffect(() => {
    setSelectedTopic(topicName);
    setSelectedMessage(null);
  }, [topicName]);

  const topicsQuery = useQuery({
    queryKey: ['topics', cluster.id],
    queryFn: () => api.topics(cluster.id)
  });
  const topicFoldersQuery = useQuery({
    queryKey: ['topic-folders', cluster.id],
    queryFn: () => api.topicFolders(cluster.id)
  });
  const detailQuery = useQuery({
    queryKey: ['topic', cluster.id, selectedTopic],
    enabled: Boolean(selectedTopic),
    queryFn: () => api.topic(cluster.id, selectedTopic!)
  });

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const selectedFolder = (topicFoldersQuery.data || []).find((folder) => folder.id === selectedFolderId);
    return (topicsQuery.data || []).filter((topic) => {
      const textMatched = !needle || topic.name.toLowerCase().includes(needle);
      const folderMatched = !selectedFolder || matchesTopicFolder(topic.name, selectedFolder);
      return textMatched && folderMatched;
    });
  }, [topicsQuery.data, topicFoldersQuery.data, selectedFolderId, filter]);

  const folderOptions = useMemo(
    () => [
      { value: '', label: t('topic:allTopics') },
      ...(topicFoldersQuery.data || []).map((folder) => ({ value: folder.id, label: folder.name || folder.id }))
    ],
    [topicFoldersQuery.data, t]
  );
  const partitionOptions = useMemo(
    () => topicPartitionOptions(detailQuery.data?.partitions || []),
    [detailQuery.data?.partitions]
  );

  return (
    <div className="workspace-panel">
      {!topicName ? (
        <Card className="resource-card topic-list-card">
          <Space direction="vertical" className="full-width">
            <Input.Search placeholder={t('topic:searchPlaceholder')} allowClear value={filter} onChange={(event) => setFilter(event.target.value)} />
            <Select value={selectedFolderId} options={folderOptions} onChange={setSelectedFolderId} />
          </Space>
          <Table<TopicSummary>
            rowKey="name"
            size="small"
            loading={topicsQuery.isLoading}
            dataSource={rows}
            pagination={{ pageSize: 20, size: 'small' }}
            rowClassName={(row) => (row.name === selectedTopic ? 'selected-row' : '')}
            onRow={(row) => ({
              onClick: () => {
                setSelectedTopic(row.name);
                onOpenTopic?.(row.name);
              }
            })}
            columns={[
              { title: t('topic:title'), dataIndex: 'name', ellipsis: true },
              { title: t('common:fields.partitions'), dataIndex: 'partitions', width: 92 },
              {
                title: t('common:fields.type'),
                width: 86,
                render: (_, row) => (row.internal ? <Tag>{t('topic:types.internal')}</Tag> : <Tag color="blue">{t('topic:types.user')}</Tag>)
              }
            ]}
          />
        </Card>
      ) : selectedTopic ? (
        <div className="detail-panel topic-detail-card">
          <Tabs
            items={[
              {
                key: 'overview',
                label: t('topic:tabs.overview'),
                children: (
                  <div className="topic-overview">
                    <Typography.Title className="topic-overview-title" level={5}>{selectedTopic}</Typography.Title>
                    <Typography.Text className="topic-overview-meta" type="secondary">
                      {t('topic:metadata.partitions', { count: detailQuery.data?.partitions.length || 0 })}
                    </Typography.Text>
                    <Table
                      rowKey="partition"
                      size="small"
                      loading={detailQuery.isLoading}
                      dataSource={detailQuery.data?.partitions || []}
                      pagination={false}
                      columns={[
                        { title: t('common:fields.partition'), dataIndex: 'partition', width: 90 },
                        {
                          title: t('topic:fields.leader'),
                          render: (_, row) => (row.leader ? `${row.leader.id} ${row.leader.host}:${row.leader.port}` : t('common:empty.dash'))
                        },
                        {
                          title: t('topic:fields.replicas'),
                          render: (_, row) => row.replicas.map((broker) => broker.id).join(', ')
                        },
                        {
                          title: t('topic:fields.isr'),
                          render: (_, row) => row.isr.map((broker) => broker.id).join(', ')
                        }
                      ]}
                    />
                  </div>
                )
              },
              {
                key: 'messages',
                label: t('topic:tabs.messages'),
                children: (
                  <Tabs
                    size="small"
                    className="message-mode-tabs"
                    items={[
                      {
                        key: 'browse',
                        label: t('topic:tabs.browse'),
                        children: (
                          <MessageBrowser
                            cluster={cluster}
                            topic={selectedTopic}
                            partitions={detailQuery.data?.partitions || []}
                            selectedMessage={selectedMessage}
                            onMessageSelect={setSelectedMessage}
                          />
                        )
                      },
                      {
                        key: 'find',
                        label: t('topic:tabs.find'),
                        children: (
                          <MessageFindPanel
                            cluster={cluster}
                            topic={selectedTopic}
                            partitionOptions={partitionOptions}
                            onMessageSelect={setSelectedMessage}
                          />
                        )
                      },
                      {
                        key: 'import',
                        label: t('common:actions.import'),
                        children: (
                          <MessageImportPanel
                            cluster={cluster}
                            topic={selectedTopic}
                            partitionOptions={partitionOptions}
                          />
                        )
                      },
                      {
                        key: 'preferences',
                        label: t('topic:tabs.preferences'),
                        children: (
                          <TopicMessagePreferencesPanel
                            cluster={cluster}
                            topic={selectedTopic}
                          />
                        )
                      }
                    ]}
                  />
                )
              },
              {
                key: 'configs',
                label: t('topic:configs.title'),
                children: (
                  <TopicConfigsPanel
                    cluster={cluster}
                    topic={selectedTopic}
                    configs={detailQuery.data?.configs || {}}
                    loading={detailQuery.isLoading || detailQuery.isFetching}
                    onRefresh={() => detailQuery.refetch()}
                    onApplied={() => queryClient.invalidateQueries({ queryKey: ['topic', cluster.id, selectedTopic] })}
                  />
                )
              }
            ]}
          />
        </div>
      ) : (
        <Empty description={t('topic:selectTopic')} />
      )}
    </div>
  );
}

function matchesTopicFolder(topic: string, folder: TopicFolder) {
  if (folder.mode === 'MANUAL') {
    return (folder.topics || []).includes(topic);
  }
  if (folder.mode === 'REGEX') {
    try {
      return new RegExp(folder.pattern).test(topic);
    } catch {
      return false;
    }
  }
  return topic.startsWith(folder.pattern || '');
}
