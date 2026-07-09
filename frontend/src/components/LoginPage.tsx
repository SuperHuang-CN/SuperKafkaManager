import { useEffect, useState } from 'react';
import { Alert, App as AntApp, Button, Form, Input, Radio, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { api, withAppBase } from '../api';
import LanguageSwitcher from '../i18n/LanguageSwitcher';
import { LoginShell } from '../superops-ui';
import type { AuthStatus, SetupStatus } from '../types';

type Props = {
  setupRequired: boolean;
  onDone: (status: AuthStatus) => void | Promise<void>;
};

type LoginFormValues = {
  username: string;
  displayName: string;
  password: string;
  confirmPassword: string;
};

export default function LoginPage({ setupRequired, onDone }: Props) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['auth']);
  const [loading, setLoading] = useState(false);
  const [setupStatus, setSetupStatus] = useState<SetupStatus | null>(null);
  const storageConfigured = setupStatus?.storageConfigured === true;
  const remoteProviders = setupStatus?.capabilities?.remoteProviders || [];
  const [storageMode, setStorageMode] = useState<'LOCAL' | 'REMOTE'>('LOCAL');
  const [localPath, setLocalPath] = useState('/data/super-kafka-manager/system/super-kafka-manager');
  const [remoteProvider, setRemoteProvider] = useState('POSTGRESQL');
  const [remote, setRemote] = useState({ host: '', port: '5432', database: '', username: '', password: '', sslMode: 'prefer' });
  const [storageTested, setStorageTested] = useState(false);
  const [testingStorage, setTestingStorage] = useState(false);

  useEffect(() => {
    if (!setupRequired) return;
    void apiRequestSetupStatus().then((status) => {
      setSetupStatus(status);
      setStorageTested(status.storageConfigured === true);
    }).catch(() => undefined);
  }, [setupRequired]);

  const storagePayload = () => storageMode === 'LOCAL'
    ? { mode: 'LOCAL', provider: 'H2', local: { path: localPath } }
    : { mode: 'REMOTE', provider: remoteProvider, remote: { ...remote, port: Number(remote.port || 0) } };

  const testStorage = async () => {
    setTestingStorage(true);
    try {
      await api.testSetupStorage(storagePayload());
      setStorageTested(true);
      message.success('系统存储连接测试通过');
    } catch (error) {
      setStorageTested(false);
      message.error(error instanceof Error ? error.message : '连接测试失败');
    } finally {
      setTestingStorage(false);
    }
  };

  const submit = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      let status: AuthStatus;
      if (setupRequired) {
        if (values.password !== values.confirmPassword) {
          message.error('两次输入的密码不一致');
          return;
        }
        if (!storageConfigured && !storageTested) {
          message.error('请先测试系统存储连接');
          return;
        }
        status = await api.setup({
          storage: storageConfigured ? undefined : storagePayload(),
          admin: { username: values.username, displayName: values.displayName, password: values.password }
        });
        message.success(t('auth:success.initialized'));
      } else {
        status = await api.login(values);
      }
      await onDone(status);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('auth:errors.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginShell
      productName="SuperKafkaManager"
      title={setupRequired ? '初始化 SuperKafkaManager' : t('auth:actions.signIn')}
      subtitle={setupRequired ? '配置系统存储并创建第一个内置超管账号' : t('auth:subtitle.login')}
      languageSwitcher={<LanguageSwitcher />}
    >
        <Form<LoginFormValues> layout="vertical" initialValues={{ username: 'admin', displayName: 'Super Admin' }} onFinish={submit}>
          {setupRequired && storageConfigured ? (
            <Alert style={{ marginBottom: 12 }} type="info" message={`系统存储已配置${setupStatus?.source === 'ENV' ? '（环境变量）' : ''}`} showIcon />
          ) : setupRequired ? (
            <>
              <Form.Item label="系统存储" required>
                <Radio.Group value={storageMode} onChange={(event) => { setStorageMode(event.target.value); setStorageTested(false); }}>
                  <Radio.Button value="LOCAL">本地数据库</Radio.Button>
                  <Radio.Button value="REMOTE">远程数据库</Radio.Button>
                </Radio.Group>
              </Form.Item>
              {storageMode === 'LOCAL' ? (
                <Form.Item label="H2 文件路径" required>
                  <Input value={localPath} onChange={(event) => { setLocalPath(event.target.value); setStorageTested(false); }} />
                </Form.Item>
              ) : (
                <>
                  <Form.Item label="数据库类型" required>
                    <Select value={remoteProvider} onChange={setRemoteProvider} options={(remoteProviders.length ? remoteProviders : ['POSTGRESQL', 'MYSQL', 'MARIADB', 'KINGBASE', 'HIGHGO', 'DAMENG']).map((value) => ({ label: value, value }))} />
                  </Form.Item>
                  <Form.Item label="连接地址" required><Input value={remote.host} onChange={(event) => setRemote((current) => ({ ...current, host: event.target.value }))} /></Form.Item>
                  <Form.Item label="端口" required><Input value={remote.port} onChange={(event) => setRemote((current) => ({ ...current, port: event.target.value }))} /></Form.Item>
                  <Form.Item label="数据库名" required><Input value={remote.database} onChange={(event) => setRemote((current) => ({ ...current, database: event.target.value }))} /></Form.Item>
                  <Form.Item label="用户名" required><Input value={remote.username} onChange={(event) => setRemote((current) => ({ ...current, username: event.target.value }))} /></Form.Item>
                  <Form.Item label="密码"><Input.Password value={remote.password} onChange={(event) => setRemote((current) => ({ ...current, password: event.target.value }))} /></Form.Item>
                </>
              )}
              <Button style={{ marginBottom: 16 }} onClick={testStorage} loading={testingStorage} block>
                {storageTested ? '连接已通过，重新测试' : '测试存储连接'}
              </Button>
            </>
          ) : null}
          <Form.Item
            label={t('auth:fields.username')}
            name="username"
            rules={[{ required: true, message: t('auth:validation.usernameRequired') }]}
          >
            <Input autoFocus />
          </Form.Item>
          {setupRequired ? (
            <Form.Item
              label="显示名"
              name="displayName"
              rules={[{ required: true, message: '请输入显示名' }]}
            >
              <Input />
            </Form.Item>
          ) : null}
          <Form.Item
            label={t('auth:fields.password')}
            name="password"
            rules={[
              { required: true, message: t('auth:validation.passwordRequired') },
              ...(setupRequired ? [{ min: 8, message: t('auth:validation.passwordMin') }] : [])
            ]}
          >
            <Input.Password />
          </Form.Item>
          {setupRequired ? (
            <Form.Item
              label="确认密码"
              name="confirmPassword"
              rules={[
                { required: true, message: '请再次输入密码' },
                { min: 8, message: t('auth:validation.passwordMin') }
              ]}
            >
              <Input.Password />
            </Form.Item>
          ) : null}
          <Button type="primary" htmlType="submit" loading={loading} block>
            {setupRequired ? '创建超管并进入' : t('auth:actions.signIn')}
          </Button>
        </Form>
    </LoginShell>
  );
}

async function apiRequestSetupStatus() {
  return apiRequestLocal<SetupStatus>('/api/setup/status');
}

async function apiRequestLocal<T>(path: string) {
  const response = await fetch(withAppBase(path), { credentials: 'include' });
  if (!response.ok) throw new Error(response.statusText);
  return response.json() as Promise<T>;
}
