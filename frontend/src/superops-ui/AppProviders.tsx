import type { PropsWithChildren } from 'react';
import { useEffect } from 'react';
import { App as AntApp, ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import zhCN from 'antd/locale/zh_CN';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { i18n as I18nInstance } from 'i18next';
import { superOpsAntdTheme } from './antdTheme';

const antdLocales = {
  'en-US': enUS,
  'zh-CN': zhCN
};

function SuperOpsAntdBridge({ children }: PropsWithChildren) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'en-US' ? 'en-US' : 'zh-CN';

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <ConfigProvider locale={antdLocales[language]} theme={superOpsAntdTheme}>
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  );
}

export function AppProviders({
  children,
  i18n,
  queryClient
}: PropsWithChildren<{ i18n: I18nInstance; queryClient: QueryClient }>) {
  return (
    <I18nextProvider i18n={i18n}>
      <SuperOpsAntdBridge>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </SuperOpsAntdBridge>
    </I18nextProvider>
  );
}
