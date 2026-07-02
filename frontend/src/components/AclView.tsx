import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntApp, Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import type { AclBinding, ClusterProfile } from '../types';

type Props = {
  cluster: ClusterProfile;
  selectedAcl?: AclBinding;
};

const resourceTypes = ['TOPIC', 'GROUP', 'CLUSTER', 'TRANSACTIONAL_ID', 'DELEGATION_TOKEN', 'USER'];
const patternTypes = ['LITERAL', 'PREFIXED'];
const operations = [
  'READ',
  'WRITE',
  'CREATE',
  'DELETE',
  'ALTER',
  'DESCRIBE',
  'CLUSTER_ACTION',
  'DESCRIBE_CONFIGS',
  'ALTER_CONFIGS',
  'IDEMPOTENT_WRITE',
  'ALL'
];
const permissionTypes = ['ALLOW', 'DENY'];

const defaultAcl: AclBinding = {
  resourceType: 'TOPIC',
  resourceName: '',
  patternType: 'LITERAL',
  principal: 'User:',
  host: '*',
  operation: 'READ',
  permissionType: 'ALLOW'
};

export default function AclView({ cluster, selectedAcl }: Props) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['common', 'acl']);
  const queryClient = useQueryClient();
  const [form] = Form.useForm<AclBinding>();
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const aclsQuery = useQuery({ queryKey: ['acls', cluster.id], queryFn: () => api.acls(cluster.id) });

  const rows = useMemo(() => {
    if (selectedAcl) {
      return [selectedAcl];
    }
    const needle = filter.trim().toLowerCase();
    if (!needle) {
      return aclsQuery.data || [];
    }
    return (aclsQuery.data || []).filter((acl) =>
      Object.values(acl).some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [aclsQuery.data, filter, selectedAcl]);

  const openCreate = () => {
    form.setFieldsValue(defaultAcl);
    setOpen(true);
  };

  const createAcl = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      await api.createAcl(cluster.id, values);
      await queryClient.invalidateQueries({ queryKey: ['acls', cluster.id] });
      setOpen(false);
      message.success(t('acl:success.created'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('acl:errors.createFailed'));
    } finally {
      setSaving(false);
    }
  };

  const deleteAcl = async (acl: AclBinding) => {
    try {
      await api.deleteAcl(cluster.id, acl);
      await queryClient.invalidateQueries({ queryKey: ['acls', cluster.id] });
      message.success(t('acl:success.deleted'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('acl:errors.deleteFailed'));
    }
  };

  return (
    <div className="workspace-panel">
      <div className="workspace-toolbar">
        <div>
          <Typography.Title level={4}>{selectedAcl ? t('acl:titleSingular') : t('acl:title')}</Typography.Title>
          <Typography.Text type="secondary">{t('acl:description', { cluster: cluster.name })}</Typography.Text>
        </div>
        <Space>
          {!selectedAcl && (
            <Input.Search allowClear placeholder={t('acl:searchPlaceholder')} value={filter} onChange={(event) => setFilter(event.target.value)} />
          )}
          <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
            {t('acl:actions.create')}
          </Button>
        </Space>
      </div>
      <div className={selectedAcl ? 'detail-panel' : undefined}>
        <Table<AclBinding>
          rowKey={(row) =>
            `${row.resourceType}:${row.resourceName}:${row.patternType}:${row.principal}:${row.host}:${row.operation}:${row.permissionType}`
          }
          size="small"
          loading={!selectedAcl && aclsQuery.isLoading}
          dataSource={rows}
          pagination={selectedAcl ? false : { pageSize: 14, showSizeChanger: true }}
          columns={[
            {
              title: t('acl:fields.resource'),
              render: (_, row) => (
                <Space>
                  <Tag>{row.resourceType}</Tag>
                  <Typography.Text>{row.resourceName}</Typography.Text>
                  <Tag>{row.patternType}</Tag>
                </Space>
              )
            },
            { title: t('acl:fields.principal'), dataIndex: 'principal', ellipsis: true },
            { title: t('common:fields.host'), dataIndex: 'host', width: 140 },
            {
              title: t('acl:fields.operation'),
              dataIndex: 'operation',
              width: 170,
              render: (operation) => <Tag color="blue">{operation}</Tag>
            },
            {
              title: t('acl:fields.permission'),
              dataIndex: 'permissionType',
              width: 130,
              render: (permission) => <Tag color={permission === 'DENY' ? 'red' : 'green'}>{permission}</Tag>
            },
            {
              title: t('common:fields.actions'),
              width: 100,
              render: (_, row) => (
                <Popconfirm title={t('acl:confirm.delete')} onConfirm={() => deleteAcl(row)}>
                  <Button danger size="small" icon={<Trash2 size={14} />} />
                </Popconfirm>
              )
            }
          ]}
        />
      </div>

      <Modal
        title={t('acl:createModal.title')}
        open={open}
        okText={t('common:actions.create')}
        cancelText={t('common:actions.cancel')}
        confirmLoading={saving}
        onOk={createAcl}
        onCancel={() => setOpen(false)}
      >
        <Form form={form} layout="vertical" initialValues={defaultAcl}>
          <Form.Item name="resourceType" label={t('acl:fields.resourceType')} rules={[{ required: true }]}>
            <Select options={resourceTypes.map((value) => ({ value, label: value }))} />
          </Form.Item>
          <Form.Item name="resourceName" label={t('acl:fields.resourceName')} rules={[{ required: true }]}>
            <Input placeholder={t('acl:placeholders.resourceName')} />
          </Form.Item>
          <Form.Item name="patternType" label={t('acl:fields.patternType')} rules={[{ required: true }]}>
            <Select options={patternTypes.map((value) => ({ value, label: value }))} />
          </Form.Item>
          <Form.Item name="principal" label={t('acl:fields.principal')} rules={[{ required: true }]}>
            <Input placeholder={t('acl:placeholders.principal')} />
          </Form.Item>
          <Form.Item name="host" label={t('common:fields.host')} rules={[{ required: true }]}>
            <Input placeholder={t('acl:placeholders.host')} />
          </Form.Item>
          <Form.Item name="operation" label={t('acl:fields.operation')} rules={[{ required: true }]}>
            <Select options={operations.map((value) => ({ value, label: value }))} />
          </Form.Item>
          <Form.Item name="permissionType" label={t('acl:fields.permission')} rules={[{ required: true }]}>
            <Select options={permissionTypes.map((value) => ({ value, label: value }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
