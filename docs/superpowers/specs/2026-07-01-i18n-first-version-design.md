# Super Kafka Manager I18n First Version Design

Date: 2026-07-01

## Goal

Add first-version internationalization for the frontend with Chinese and English support.

The first version will:

- Support `zh-CN` and `en-US`.
- Provide a right-top language switcher.
- Remember the selected language in `localStorage`.
- Translate all visible static frontend UI copy.
- Synchronize Ant Design built-in locale with the selected language.
- Keep backend and upstream service error messages unchanged.

## Current Context

Super Kafka Manager is a Vite + React + TypeScript frontend backed by a Spring Boot backend.
The frontend uses Ant Design, React Query, lucide-react, Monaco Editor, and resizable panels.

Relevant frontend files include:

- `frontend/src/main.tsx`: application providers and Ant Design theme.
- `frontend/src/App.tsx`: shell, top bar, workspace tabs, logout, and welcome state.
- `frontend/src/components/LoginPage.tsx`: login and setup page.
- `frontend/src/components/ClusterExplorer.tsx`: left resource explorer.
- `frontend/src/components/ConfigView.tsx`: connection and security configuration.
- `frontend/src/components/TopicView.tsx`: topic details.
- `frontend/src/components/MessageBrowser.tsx`: message browsing and detail view.
- `frontend/src/components/MessageWorkbench.tsx`: message search, import, and preferences.
- `frontend/src/components/ProducerPanel.tsx`: produce messages.
- `frontend/src/components/TopicConfigsPanel.tsx`: topic config editing.
- `frontend/src/components/BrokerView.tsx`: broker metadata and configs.
- `frontend/src/components/AclView.tsx`: ACL browsing and editing.
- `frontend/src/components/ConsumerGroupsView.tsx`: consumer group details and offset reset.
- `frontend/src/components/SchemaRegistryView.tsx`: Schema Registry subject browsing and registration.
- `frontend/src/components/ConnectView.tsx`: Kafka Connect connector management.

The repository root at the time of design is not a git repository, so the design document can be saved but cannot be committed from this workspace.

## Chosen Approach

Use `i18next` and `react-i18next` instead of a custom translation context.

Install:

```bash
npm install i18next react-i18next i18next-browser-languagedetector
```

Do not install `i18next-http-backend` in the first version. Translation resources will be bundled with the frontend so the app has no extra runtime request or deployment path requirement for locale files.

Do not install extraction tooling in the first version. Key extraction and continuous translation checks can be added after the first migration stabilizes.

## Scope

### Included

Translate visible static UI copy in the frontend:

- Top bar, language switcher, logout success message, and welcome empty state.
- Login and administrator setup page.
- Left explorer labels, empty states, tooltips, and actions.
- Configuration center labels, tabs, table columns, buttons, placeholders, modals, import preview, diagnostics, and toast messages.
- Topic details, topic actions, partition display, topic config panel, and topic preference panel.
- Message browser, message detail tabs, search workbench, import preview, import result, and producer panel.
- Broker, ACL, Consumer Group, Schema Registry, and Kafka Connect views.
- Frontend fallback errors such as "Failed to save configuration".
- Ant Design built-in UI copy, including empty state, pagination, modal buttons, and confirmation copy.

### Excluded

Do not translate in the first version:

- Raw backend error messages returned by `ApiExceptionHandler`.
- Raw Kafka, Schema Registry, Kafka Connect, or Spring exception text.
- User-defined data such as cluster names, connection group names, topic names, consumer group IDs, connector names, schema subjects, config keys, and config values.
- Wire or protocol values that are part of Kafka or the app API contract, such as `JSONL`, `CSV`, `TEXT`, `SASL_SSL`, `EARLIEST`, `LATEST`, `OFFSET`, `TIMESTAMP`, `PREFIX`, `REGEX`, `MANUAL`, `ADD`, and `REPLACE`. These values may receive translated explanatory labels when they are presented as user-facing labels, but the underlying value must remain unchanged.

## File Structure

Add these frontend files:

```text
frontend/src/i18n/index.ts
frontend/src/i18n/resources/en-US.ts
frontend/src/i18n/resources/zh-CN.ts
frontend/src/i18n/types.ts
frontend/src/i18n/AntdLocaleProvider.tsx
```

Responsibilities:

- `index.ts`: creates and initializes the shared i18next instance.
- `resources/en-US.ts`: English translation resources and baseline key shape.
- `resources/zh-CN.ts`: Chinese translation resources with the same key shape.
- `types.ts`: language constants, locale shape helpers, and shared language type.
- `AntdLocaleProvider.tsx`: maps the current i18next language to Ant Design locale and preserves the existing theme configuration.

## Dependencies And Initialization

Initialize i18next with:

- `LanguageDetector` from `i18next-browser-languagedetector`.
- `initReactI18next` from `react-i18next`.
- Local bundled resources.
- `fallbackLng: 'en-US'`.
- `supportedLngs: ['en-US', 'zh-CN']`.
- `load: 'currentOnly'`, so i18next does not try less-specific fallback variants such as `zh` when only `zh-CN` is bundled.
- `interpolation.escapeValue: false`, because React escapes rendered text.
- `react.useSuspense: false`, because resources are loaded synchronously from the bundle.

Language detection order:

1. `localStorage`
2. browser navigator language

Use this storage key:

```text
super-kafka-manager:language
```

The i18next configuration should include:

```ts
detection: {
  order: ['localStorage', 'navigator'],
  lookupLocalStorage: 'super-kafka-manager:language',
  caches: ['localStorage'],
  convertDetectedLanguage: (language) => (
    language?.toLowerCase().startsWith('zh') ? 'zh-CN' : language
  )
}
```

The application should normalize browser languages starting with `zh` to `zh-CN`; unsupported non-Chinese languages should fall back to `en-US`.

## Namespaces

Use namespaces to keep translation files maintainable:

```text
common
app
auth
explorer
config
topic
messages
producer
consumerGroups
schema
connect
acl
broker
```

Namespace intent:

- `common`: shared actions, statuses, generic table labels, validation labels, and generic fallback errors.
- `app`: shell, top bar, welcome page, tab labels, and logout.
- `auth`: login and setup page.
- `explorer`: left resource explorer.
- `config`: connection and security center.
- `topic`: topic details, partitions, topic configs, and topic preferences.
- `messages`: message browse, search, import, export, and message detail.
- `producer`: message producer panel.
- `consumerGroups`: consumer group listing, details, and offset reset.
- `schema`: Schema Registry.
- `connect`: Kafka Connect.
- `acl`: ACLs.
- `broker`: brokers and broker configs.

Components should request only the namespaces they use:

```ts
const { t } = useTranslation(['common', 'config']);
```

## Resource Shape

Use nested resources rather than one flat global file.

Example:

```ts
const enUS = {
  common: {
    actions: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      refresh: 'Refresh'
    },
    errors: {
      unknown: 'Something went wrong'
    }
  },
  app: {
    config: 'Config',
    logoutSuccess: 'Logged out',
    welcome: {
      title: 'Select a cluster resource',
      description: 'Open topics, brokers, ACLs, consumer groups, or configuration from the left explorer.'
    }
  },
  topic: {
    configs: {
      reviewTitle: 'Review {{count}} Config Changes'
    }
  }
} as const;
```

The Chinese resource must implement the same shape:

```ts
const zhCN: LocaleShape<typeof enUS> = {
  common: {
    actions: {
      save: '保存',
      cancel: '取消',
      delete: '删除',
      refresh: '刷新'
    },
    errors: {
      unknown: '操作失败'
    }
  },
  app: {
    config: '配置',
    logoutSuccess: '已退出登录',
    welcome: {
      title: '选择一个集群资源',
      description: '从左侧资源树打开 Topic、Broker、ACL、消费组或配置。'
    }
  },
  topic: {
    configs: {
      reviewTitle: '审阅 {{count}} 项配置变更'
    }
  }
};
```

Use i18next interpolation syntax with double braces:

```ts
t('topic:configs.reviewTitle', { count: pendingCount })
```

## Type Safety

Use `en-US` as the baseline shape.

`types.ts` should define:

```ts
export const supportedLanguages = ['en-US', 'zh-CN'] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

export type LocaleShape<T> = {
  [K in keyof T]: T[K] extends string ? string : LocaleShape<T[K]>;
};
```

`zh-CN.ts` should import `enUS` and use:

```ts
const zhCN: LocaleShape<typeof enUS> = { ... };
```

This catches missing or extra resource structure at compile time while allowing translated values to differ from English.

If the project later needs fully typed translation keys in `t()`, add a `react-i18next.d.ts` augmentation after the initial migration is stable.

## Provider Integration

Update `frontend/src/main.tsx` so i18next is initialized before rendering.

High-level provider order:

```tsx
import i18n from './i18n';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nextProvider i18n={i18n}>
      <AntdLocaleProvider>
        <AntApp>
          <QueryClientProvider client={queryClient}>
            <App />
          </QueryClientProvider>
        </AntApp>
      </AntdLocaleProvider>
    </I18nextProvider>
  </React.StrictMode>
);
```

`AntdLocaleProvider` should keep the existing Ant Design theme tokens and component configuration currently in `main.tsx`. It should add:

- `locale={antdLocale}`
- `document.documentElement.lang = resolvedLanguage`

Ant Design locale mapping:

- `zh-CN` -> `antd/locale/zh_CN`
- `en-US` -> `antd/locale/en_US`

The provider should re-render when i18next emits a language change. It can use `useTranslation()` to subscribe to language changes.

## Language Switcher

Add a compact language switcher to the top bar in `frontend/src/App.tsx`.

Placement:

```text
[Config] [中文 / English] [admin] [logout icon]
```

Behavior:

- Current language is selected.
- Selecting a language calls `i18n.changeLanguage(nextLanguage)`.
- Change is immediate and does not refresh the page.
- The selected language is cached by the language detector in `localStorage`.
- Option labels are fixed in their own language:
  - `zh-CN`: `中文`
  - `en-US`: `English`

The language switcher itself should be small enough for the existing compact operational UI. A compact Ant Design `Select` is preferred because it is familiar and takes predictable width.

## Translation Migration Rules

Replace user-facing static strings with `t()`.

Examples:

```tsx
<Button>{t('common:actions.save')}</Button>
<Input placeholder={t('config:fields.clusterId')} />
message.success(t('config:save.success'));
```

Replace dynamic template strings with interpolation:

```tsx
message.success(t('messages:copy.success', { label }));
```

Keep raw data as-is:

```tsx
<Tag>{topic.name}</Tag>
<Typography.Text>{connector.status}</Typography.Text>
```

For select options whose value is an API enum, keep the value and translate only the label:

```ts
[
  { value: 'EARLIEST', label: t('common:offsetModes.earliest') },
  { value: 'LATEST', label: t('common:offsetModes.latest') }
]
```

Avoid translating code-like values, config keys, or protocol constants when the user needs to copy or recognize the exact value.

## Error Handling

First version behavior:

- Keep `apiRequest` behavior unchanged.
- If an API response contains `error.message`, show that raw message.
- Translate frontend fallback messages.

Example:

```ts
message.error(error instanceof Error ? error.message : t('config:errors.saveFailed'));
```

Backend raw messages that remain English in the first version include examples such as:

- `Invalid username or password`
- `Dangerous operations are disabled in configuration`
- `Unknown cluster: ...`
- Upstream Kafka, Schema Registry, or Kafka Connect error strings

Future version path:

- Add stable backend error codes to API error responses.
- Translate by error code in the frontend.
- Keep the raw message as diagnostic detail when useful.

## Migration Order

Use this order to reduce risk:

1. Add dependencies and i18n infrastructure.
2. Move existing Ant Design theme config into `AntdLocaleProvider`.
3. Add the top-bar language switcher.
4. Migrate `App.tsx` and `LoginPage.tsx`.
5. Migrate `ClusterExplorer.tsx`.
6. Migrate `ConfigView.tsx`.
7. Migrate topic and message components:
   - `TopicView.tsx`
   - `TopicConfigsPanel.tsx`
   - `MessageBrowser.tsx`
   - `MessageWorkbench.tsx`
   - `ProducerPanel.tsx`
8. Migrate remaining resource views:
   - `BrokerView.tsx`
   - `AclView.tsx`
   - `ConsumerGroupsView.tsx`
   - `SchemaRegistryView.tsx`
   - `ConnectView.tsx`
9. Run global scans for remaining visible hard-coded UI copy.
10. Build and manually verify both languages.

## Testing And Verification

Run:

```bash
cd frontend
npm run build
npm run test:configs
```

Manual verification:

- First load uses cached language when present.
- First load uses browser Chinese preference when no cached language exists and browser language starts with `zh`.
- Other unsupported browser languages fall back to English.
- Right-top language switch changes visible UI text immediately.
- Refresh preserves the selected language.
- Ant Design built-in empty text, pagination, modal buttons, and confirmation copy follow the selected language.
- Toasts and modal titles use the selected language.
- API raw error messages still display when returned by the backend.
- User data and Kafka technical values remain unchanged.
- Chinese labels fit in the compact top bar, toolbars, buttons, tables, and modals without overlap.

Useful scans:

```bash
cd frontend
rg -n "'[A-Z][^']{2,}'|\"[A-Z][^\"]{2,}\"" src -g '*.tsx' -g '*.ts'
rg -n "[\\x{4e00}-\\x{9fff}]" src -g '*.tsx' -g '*.ts'
```

The first scan needs manual judgment because many strings are enum values, config keys, CSS class names, or data constants.

## Risks And Mitigations

Risk: The app has many existing hard-coded strings, especially in `ConfigView.tsx` and `ClusterExplorer.tsx`.

Mitigation: Migrate by module and keep each namespace focused.

Risk: Chinese labels may be longer than the current compact English UI.

Mitigation: Prefer concise Chinese labels and manually verify the dense toolbar and table layouts.

Risk: Some strings are technical constants and should not be translated.

Mitigation: Keep enum values and protocol strings unchanged; translate only explanatory labels.

Risk: Raw backend errors remain English.

Mitigation: Make this explicit for first-version acceptance and design a backend error-code path for a later version.

Risk: TypeScript may not fully type every `t()` key in the first version.

Mitigation: Enforce matching resource shape between English and Chinese now; add deeper `react-i18next` type augmentation later if needed.

## Acceptance Criteria

The first version is complete when:

- `i18next`, `react-i18next`, and browser language detection are installed and configured.
- `zh-CN` and `en-US` resources exist and share the same structure.
- The top-right language switcher works without page refresh.
- Selected language persists across refreshes.
- Ant Design locale follows the selected language.
- All visible static frontend UI copy in the included scope is translated.
- Backend and upstream service raw error messages are intentionally left unchanged.
- `npm run build` passes.
- Existing frontend config test passes.
- Manual smoke testing confirms both languages are usable in the main workflows.

## References

- react-i18next `useTranslation`: https://react.i18next.com/latest/usetranslation-hook
- react-i18next `I18nextProvider`: https://react.i18next.com/latest/i18nextprovider
- i18next API and initialization options: https://www.i18next.com/overview/api
- i18next namespaces: https://www.i18next.com/principles/namespaces
- i18next browser language detector: https://github.com/i18next/i18next-browser-languageDetector
