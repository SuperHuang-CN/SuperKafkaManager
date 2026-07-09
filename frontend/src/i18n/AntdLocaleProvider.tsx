import { useEffect, type PropsWithChildren } from 'react';
import { ConfigProvider } from 'antd';
import en_US from 'antd/locale/en_US';
import zh_CN from 'antd/locale/zh_CN';
import { useTranslation } from 'react-i18next';
import { superOpsAntdTheme } from '../theme/superOpsAntdTheme';
import { normalizeLanguage, type SupportedLanguage } from './types';

const antdLocales = {
  'en-US': en_US,
  'zh-CN': zh_CN
} satisfies Record<SupportedLanguage, typeof en_US>;

function AntdLocaleProvider({ children }: PropsWithChildren) {
  const { i18n } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <ConfigProvider
      locale={antdLocales[language]}
      theme={superOpsAntdTheme}
    >
      {children}
    </ConfigProvider>
  );
}

export default AntdLocaleProvider;
