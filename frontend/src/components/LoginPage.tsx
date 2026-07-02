import { useState } from 'react';
import { App as AntApp, Button, Card, Form, Input, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { api } from '../api';
import LanguageSwitcher from '../i18n/LanguageSwitcher';
import type { AuthStatus } from '../types';

type Props = {
  setupRequired: boolean;
  onDone: (status: AuthStatus) => void | Promise<void>;
};

type LoginFormValues = {
  username: string;
  password: string;
};

export default function LoginPage({ setupRequired, onDone }: Props) {
  const { message } = AntApp.useApp();
  const { t } = useTranslation(['auth']);
  const [loading, setLoading] = useState(false);

  const submit = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      let status: AuthStatus;
      if (setupRequired) {
        status = await api.setup(values);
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
    <div className="login-page">
      <Card className="login-card">
        <div className="login-language">
          <LanguageSwitcher />
        </div>
        <div className="login-brand">
          <span className="brand-mark large">S</span>
          <div>
            <Typography.Title level={3}>Super Kafka Manager</Typography.Title>
            <Typography.Text type="secondary">
              {setupRequired ? t('auth:subtitle.setup') : t('auth:subtitle.login')}
            </Typography.Text>
          </div>
        </div>
        <Form<LoginFormValues> layout="vertical" initialValues={{ username: 'admin' }} onFinish={submit}>
          <Form.Item
            label={t('auth:fields.username')}
            name="username"
            rules={[{ required: true, message: t('auth:validation.usernameRequired') }]}
          >
            <Input autoFocus />
          </Form.Item>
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
          <Button type="primary" htmlType="submit" loading={loading} block>
            {setupRequired ? t('auth:actions.initialize') : t('auth:actions.signIn')}
          </Button>
        </Form>
      </Card>
    </div>
  );
}
