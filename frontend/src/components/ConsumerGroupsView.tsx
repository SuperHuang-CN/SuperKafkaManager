import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntApp, Button, Card, Form, Input, InputNumber, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { ClusterProfile, ConsumerGroupSummary, OffsetResetPreview } from '../types';

type Props = {
  cluster: ClusterProfile;
  groupId?: string;
};

export default function ConsumerGroupsView({ cluster, groupId }: Props) {
  const queryClient = useQueryClient();
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'consumerGroups']);
  const [filter, setFilter] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(groupId ?? null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetMode, setResetMode] = useState('LATEST');
  const [resetTopic, setResetTopic] = useState('');
  const [resetPartitions, setResetPartitions] = useState('');
  const [resetOffset, setResetOffset] = useState<number | null>(null);
  const [resetTimestamp, setResetTimestamp] = useState<number | null>(null);
  const [preview, setPreview] = useState<OffsetResetPreview | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const groupsQuery = useQuery({ queryKey: ['consumer-groups', cluster.id], queryFn: () => api.consumerGroups(cluster.id) });
  const detailQuery = useQuery({
    queryKey: ['consumer-group', cluster.id, selectedGroup],
    enabled: Boolean(selectedGroup),
    queryFn: () => api.consumerGroup(cluster.id, selectedGroup!)
  });

  useEffect(() => {
    if (groupId) {
      setSelectedGroup(groupId);
    }
  }, [groupId]);

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (groupsQuery.data || []).filter((group) => !needle || group.groupId.toLowerCase().includes(needle));
  }, [groupsQuery.data, filter]);

  const resetPayload = () => {
    const partitions = resetPartitions
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map(Number)
      .filter((item) => Number.isFinite(item));
    return {
      topic: resetTopic.trim() || undefined,
      partitions: partitions.length ? partitions : undefined,
      mode: resetMode,
      offset: resetMode === 'OFFSET' ? resetOffset ?? undefined : undefined,
      timestamp: resetMode === 'TIMESTAMP' ? resetTimestamp ?? undefined : undefined
    };
  };

  const dryRun = async () => {
    if (!selectedGroup) {
      return;
    }
    setResetLoading(true);
    try {
      const result = await api.resetOffsetsDryRun(cluster.id, selectedGroup, resetPayload());
      setPreview(result);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('consumerGroups:errors.dryRunFailed'));
    } finally {
      setResetLoading(false);
    }
  };

  const executeReset = async () => {
    if (!selectedGroup) {
      return;
    }
    setResetLoading(true);
    try {
      await api.resetOffsets(cluster.id, selectedGroup, resetPayload());
      message.success(t('consumerGroups:success.offsetsReset'));
      setResetOpen(false);
      setPreview(null);
      await queryClient.invalidateQueries({ queryKey: ['consumer-group', cluster.id, selectedGroup] });
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('consumerGroups:errors.resetFailed'));
    } finally {
      setResetLoading(false);
    }
  };

  const detailContent = (
    <Card className={groupId ? 'resource-card' : undefined}>
      <div className="detail-header">
        <div>
          <Typography.Title level={5}>{selectedGroup || t('consumerGroups:empty.selectGroup')}</Typography.Title>
          {detailQuery.data && (
            <Typography.Text type="secondary">
              {t('consumerGroups:detailSummary', { state: detailQuery.data.state, count: detailQuery.data.memberCount })}
            </Typography.Text>
          )}
        </div>
        <Button icon={<RotateCcw size={15} />} disabled={!selectedGroup} onClick={() => setResetOpen(true)}>
          {t('consumerGroups:actions.resetOffsets')}
        </Button>
      </div>
      <Table
        rowKey={(row) => `${row.topic}:${row.partition}`}
        size="small"
        loading={detailQuery.isLoading}
        dataSource={detailQuery.data?.offsets || []}
        pagination={{ pageSize: 20, size: 'small' }}
        columns={[
          { title: t('consumerGroups:fields.topic'), dataIndex: 'topic', ellipsis: true },
          { title: t('common:fields.partition'), dataIndex: 'partition', width: 90 },
          { title: t('consumerGroups:fields.current'), dataIndex: 'currentOffset', width: 120 },
          { title: t('consumerGroups:fields.end'), dataIndex: 'endOffset', width: 120 },
          {
            title: t('consumerGroups:fields.lag'),
            dataIndex: 'lag',
            width: 120,
            render: (lag: number) => <Tag color={lag > 0 ? 'orange' : 'green'}>{lag}</Tag>
          }
        ]}
      />
    </Card>
  );

  return (
    <div className="workspace-panel">
      <div className="workspace-toolbar">
        <div>
          <Typography.Title level={4}>{t('consumerGroups:title')}</Typography.Title>
          <Typography.Text type="secondary">{t('consumerGroups:description', { cluster: cluster.name })}</Typography.Text>
        </div>
        <Space>
          <Tag className={`env-badge ${cluster.environment}`}>{cluster.environment}</Tag>
          <Button icon={<RefreshCw size={16} />} onClick={() => groupsQuery.refetch()}>
            {t('common:actions.refresh')}
          </Button>
        </Space>
      </div>

      {groupId ? detailContent : (
        <div className="split-grid">
          <Card>
            <Input.Search placeholder={t('consumerGroups:searchPlaceholder')} allowClear value={filter} onChange={(event) => setFilter(event.target.value)} />
            <Table<ConsumerGroupSummary>
              rowKey="groupId"
              size="small"
              loading={groupsQuery.isLoading}
              dataSource={rows}
              pagination={{ pageSize: 20, size: 'small' }}
              rowClassName={(row) => (row.groupId === selectedGroup ? 'selected-row' : '')}
              onRow={(row) => ({ onClick: () => setSelectedGroup(row.groupId) })}
              columns={[
                { title: t('consumerGroups:fields.group'), dataIndex: 'groupId', ellipsis: true },
                { title: t('consumerGroups:fields.state'), dataIndex: 'state', width: 130 },
                { title: t('consumerGroups:fields.simple'), width: 90, render: (_, row) => (row.simple ? t('consumerGroups:boolean.yes') : t('consumerGroups:boolean.no')) }
              ]}
            />
          </Card>
          {detailContent}
        </div>
      )}
      <Modal
        title={selectedGroup ? t('consumerGroups:resetModal.titleForGroup', { group: selectedGroup }) : t('consumerGroups:resetModal.title')}
        open={resetOpen}
        width={860}
        onCancel={() => setResetOpen(false)}
        footer={[
          <Button key="dry-run" loading={resetLoading} onClick={dryRun}>
            {t('consumerGroups:actions.dryRun')}
          </Button>,
          <Button key="execute" type="primary" danger loading={resetLoading} disabled={!preview} onClick={executeReset}>
            {t('consumerGroups:actions.executeReset')}
          </Button>
        ]}
      >
        <Form layout="vertical">
          <Space align="start" wrap>
            <Form.Item label={t('common:fields.mode')}>
              <Select
                value={resetMode}
                style={{ width: 150 }}
                options={[
                  { value: 'LATEST', label: t('common:offsetModes.latest') },
                  { value: 'EARLIEST', label: t('common:offsetModes.earliest') },
                  { value: 'TIMESTAMP', label: t('common:offsetModes.timestamp') },
                  { value: 'OFFSET', label: t('common:offsetModes.offset') }
                ]}
                onChange={setResetMode}
              />
            </Form.Item>
            <Form.Item label={t('consumerGroups:fields.topicFilter')}>
              <Input value={resetTopic} onChange={(event) => setResetTopic(event.target.value)} />
            </Form.Item>
            <Form.Item label={t('common:fields.partitions')}>
              <Input placeholder={t('consumerGroups:placeholders.partitions')} value={resetPartitions} onChange={(event) => setResetPartitions(event.target.value)} />
            </Form.Item>
            {resetMode === 'OFFSET' && (
              <Form.Item label={t('consumerGroups:fields.targetOffset')}>
                <InputNumber min={0} value={resetOffset ?? undefined} onChange={(value) => setResetOffset(Number(value || 0))} />
              </Form.Item>
            )}
            {resetMode === 'TIMESTAMP' && (
              <Form.Item label={t('consumerGroups:fields.timestampMs')}>
                <InputNumber
                  min={0}
                  value={resetTimestamp ?? Date.now()}
                  onChange={(value) => setResetTimestamp(Number(value || Date.now()))}
                  style={{ width: 180 }}
                />
              </Form.Item>
            )}
          </Space>
        </Form>
        {preview && (
          <>
            <Typography.Text type={preview.activeMembers > 0 ? 'danger' : 'secondary'}>
              {t('consumerGroups:activeMembersWarning', { state: preview.state, count: preview.activeMembers })}
            </Typography.Text>
            <Table
              rowKey={(row) => `${row.topic}:${row.partition}`}
              size="small"
              className="modal-table"
              dataSource={preview.items}
              pagination={{ pageSize: 8, size: 'small' }}
              columns={[
                { title: t('consumerGroups:fields.topic'), dataIndex: 'topic', ellipsis: true },
                { title: t('common:fields.partition'), dataIndex: 'partition', width: 90 },
                { title: t('consumerGroups:fields.current'), dataIndex: 'currentOffset', width: 110 },
                { title: t('consumerGroups:fields.target'), dataIndex: 'targetOffset', width: 110 },
                { title: t('consumerGroups:fields.end'), dataIndex: 'endOffset', width: 110 },
                { title: t('consumerGroups:fields.lagAfter'), dataIndex: 'lagAfterReset', width: 110 }
              ]}
            />
          </>
        )}
      </Modal>
    </div>
  );
}
