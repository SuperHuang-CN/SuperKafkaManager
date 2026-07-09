import { Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { normalizeLanguage, type SupportedLanguage } from './types';

const languageOptions: Array<{ label: string; value: SupportedLanguage }> = [
  { label: '中文', value: 'zh-CN' },
  { label: 'English', value: 'en-US' }
];

function LanguageSwitcher() {
  const { i18n, t } = useTranslation('app');
  const language = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  return (
    <Select<SupportedLanguage>
      aria-label={t('language.label')}
      className="language-switcher"
      options={languageOptions}
      popupMatchSelectWidth={false}
      size="small"
      style={{ width: 120 }}
      value={language}
      onChange={(nextLanguage) => {
        void i18n.changeLanguage(nextLanguage);
      }}
    />
  );
}

export default LanguageSwitcher;
