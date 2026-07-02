import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, Input, Space, Table, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { Broker, BrokerConfig, ClusterProfile } from '../types';

type Props = {
  cluster: ClusterProfile;
  brokerId?: number;
};

export default function BrokerView({ cluster, brokerId }: Props) {
  const { t } = useTranslation(['common', 'broker']);
  const [selectedBrokerId, setSelectedBrokerId] = useState<number | null>(brokerId ?? null);
  const [filter, setFilter] = useState('');
  const brokersQuery = useQuery({ queryKey: ['brokers', cluster.id], queryFn: () => api.brokers(cluster.id) });
  const configsQuery = useQuery({
    queryKey: ['broker-configs', cluster.id, selectedBrokerId],
    queryFn: () => api.brokerConfigs(cluster.id, selectedBrokerId ?? -1),
    enabled: selectedBrokerId != null
  });

  useEffect(() => {
    if (brokerId != null) {
      setSelectedBrokerId(brokerId);
      return;
    }
    if (selectedBrokerId == null && brokersQuery.data?.length) {
      setSelectedBrokerId(brokersQuery.data[0].id);
    }
  }, [brokerId, brokersQuery.data, selectedBrokerId]);

  const filteredConfigs = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) {
      return configsQuery.data || [];
    }
    return (configsQuery.data || []).filter((config) =>
      [config.name, config.value, config.source]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [configsQuery.data, filter]);

  return (
    <div className="workspace-panel">
      <div className="workspace-toolbar">
        <div>
          <Typography.Title level={4}>{t('broker:title')}</Typography.Title>
          <Typography.Text type="secondary">{t('broker:description', { cluster: cluster.name })}</Typography.Text>
        </div>
      </div>
      {brokerId == null ? (
        <div className="split-grid">
          <Card>
            <Table<Broker>
              rowKey="id"
              size="small"
              loading={brokersQuery.isLoading}
              dataSource={brokersQuery.data || []}
              pagination={false}
              rowClassName={(row) => (row.id === selectedBrokerId ? 'selected-row' : '')}
              onRow={(row) => ({
                onClick: () => setSelectedBrokerId(row.id)
              })}
              columns={[
                { title: t('common:fields.id'), dataIndex: 'id', width: 70 },
                { title: t('common:fields.host'), dataIndex: 'host', ellipsis: true },
                { title: t('broker:fields.port'), dataIndex: 'port', width: 90 },
                {
                  title: t('broker:fields.rack'),
                  dataIndex: 'rack',
                  width: 120,
                  render: (rack) => rack || t('common:empty.dash')
                }
              ]}
            />
          </Card>
          <BrokerConfigPanel filter={filter} setFilter={setFilter} loading={configsQuery.isFetching} configs={filteredConfigs} />
        </div>
      ) : (
        <BrokerConfigPanel filter={filter} setFilter={setFilter} loading={configsQuery.isFetching} configs={filteredConfigs} />
      )}
    </div>
  );
}

function BrokerConfigPanel({
  filter,
  setFilter,
  loading,
  configs
}: {
  filter: string;
  setFilter: (filter: string) => void;
  loading: boolean;
  configs: BrokerConfig[];
}) {
  const { t } = useTranslation(['common', 'broker']);
  return (
    <Card className="resource-card">
      <Space direction="vertical" className="full-width">
        <Input.Search
          allowClear
          placeholder={t('broker:searchPlaceholder')}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
        <Table<BrokerConfig>
          rowKey="name"
          size="small"
          loading={loading}
          dataSource={configs}
          pagination={{ pageSize: 12, showSizeChanger: true }}
          columns={[
            { title: t('common:fields.name'), dataIndex: 'name', ellipsis: true },
            {
              title: t('common:fields.value'),
              dataIndex: 'value',
              ellipsis: true,
              render: (_, row) => (row.sensitive ? <Tag color="red">{t('broker:tags.sensitive')}</Tag> : row.value || t('common:empty.dash'))
            },
            {
              title: t('broker:fields.source'),
              dataIndex: 'source',
              width: 150,
              render: (source) => <Tag>{source}</Tag>
            },
            {
              title: t('broker:fields.flags'),
              width: 120,
              render: (_, row) => (
                <Space size={4} wrap>
                  {row.readOnly && <Tag>{t('broker:tags.readOnly')}</Tag>}
                  {row.sensitive && <Tag color="red">{t('broker:tags.secret')}</Tag>}
                </Space>
              )
            }
          ]}
        />
      </Space>
    </Card>
  );
}
