import { useEffect, type PropsWithChildren } from 'react';
import { ConfigProvider, theme } from 'antd';
import en_US from 'antd/locale/en_US';
import zh_CN from 'antd/locale/zh_CN';
import { useTranslation } from 'react-i18next';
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
      theme={{
        algorithm: theme.compactAlgorithm,
        token: {
          borderRadius: 4,
          borderRadiusSM: 3,
          controlHeight: 26,
          controlHeightSM: 22,
          controlHeightLG: 30,
          colorPrimary: '#2563eb',
          fontSize: 12,
          fontSizeSM: 11,
          fontSizeLG: 13,
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          lineHeight: 1.35,
          margin: 10,
          marginSM: 8,
          marginXS: 6,
          marginXXS: 3,
          padding: 10,
          paddingSM: 8,
          paddingXS: 6,
          paddingXXS: 3
        },
        components: {
          Button: {
            paddingInline: 8,
            paddingInlineSM: 6
          },
          Layout: {
            bodyBg: '#f4f6f8',
            headerBg: '#111827',
            siderBg: '#ffffff'
          },
          Table: {
            cellFontSizeSM: 12,
            cellPaddingBlockSM: 4,
            cellPaddingInlineSM: 6,
            headerBorderRadius: 4
          },
          Tabs: {
            cardHeight: 30,
            horizontalItemPadding: '7px 10px',
            horizontalMargin: '0 0 6px 0',
            titleFontSize: 12
          }
        }
      }}
    >
      {children}
    </ConfigProvider>
  );
}

export default AntdLocaleProvider;
