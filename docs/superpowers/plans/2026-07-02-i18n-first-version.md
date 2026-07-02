# I18n First Version Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add first-version frontend internationalization for `en-US` and `zh-CN`, with a top-bar language switcher, persisted language selection, translated static UI copy, and Ant Design locale synchronization.

**Architecture:** Use `i18next`, `react-i18next`, and `i18next-browser-languagedetector` with bundled TypeScript translation resources. English is the baseline resource shape; Chinese must satisfy the same shape through TypeScript. Ant Design locale and the existing compact theme live in a small provider that re-renders when the i18next language changes.

**Tech Stack:** Vite, React 18, TypeScript, Ant Design 5, React Query, i18next, react-i18next, i18next-browser-languagedetector.

---

## Execution Constraints

The current workspace root `/Users/huangchao/NodeProjects/SuperKafkaManager` is not a git repository. In this workspace, every task checkpoint should run:

```bash
git rev-parse --show-toplevel
```

Expected:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Because commits cannot be created here, record completed tasks in the final implementation summary. If this plan is executed from a real git worktree later, commit after each task with the commit messages listed in the task checkpoints.

## File Map

Create:

- `frontend/src/i18n/index.ts`: initializes and exports the i18next instance.
- `frontend/src/i18n/types.ts`: supported language constants and resource shape helper.
- `frontend/src/i18n/resources/en-US.ts`: English resources and baseline key shape.
- `frontend/src/i18n/resources/zh-CN.ts`: Chinese resources with the same shape.
- `frontend/src/i18n/AntdLocaleProvider.tsx`: existing Ant Design theme plus locale mapping.
- `frontend/src/i18n/LanguageSwitcher.tsx`: compact top-bar language selector.

Modify:

- `frontend/package.json`: add dependencies.
- `frontend/package-lock.json`: lock dependencies.
- `frontend/src/main.tsx`: import i18n and move Ant Design `ConfigProvider` responsibility into `AntdLocaleProvider`.
- `frontend/src/App.tsx`: translate shell copy and add language switcher.
- `frontend/src/components/LoginPage.tsx`: translate login/setup copy.
- `frontend/src/components/ClusterExplorer.tsx`: translate explorer labels, modals, toasts, and context menus.
- `frontend/src/components/ConfigView.tsx`: translate configuration center copy.
- `frontend/src/components/TopicView.tsx`: translate topic detail copy.
- `frontend/src/components/TopicConfigsPanel.tsx`: translate topic config editor copy.
- `frontend/src/components/MessageBrowser.tsx`: translate message browser copy.
- `frontend/src/components/MessageWorkbench.tsx`: translate message search/import/preferences copy.
- `frontend/src/components/ProducerPanel.tsx`: translate producer panel copy.
- `frontend/src/components/BrokerView.tsx`: translate broker view copy.
- `frontend/src/components/AclView.tsx`: translate ACL view copy.
- `frontend/src/components/ConsumerGroupsView.tsx`: translate consumer group copy.
- `frontend/src/components/SchemaRegistryView.tsx`: translate Schema Registry copy.
- `frontend/src/components/ConnectView.tsx`: translate Kafka Connect copy.

Verify:

- `frontend`: `npm run build`
- `frontend`: `npm run test:configs`
- `frontend`: hard-coded visible string scans listed in Task 10.

## Task 1: Install Dependencies

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/package-lock.json`

- [ ] **Step 1: Install i18n packages**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm install i18next react-i18next i18next-browser-languagedetector
```

Expected: the command exits with code `0`. npm may print audit details; the exact package count can differ with cache state. The next step verifies the required dependencies directly.

- [ ] **Step 2: Verify dependency entries**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
node -e "const p=require('./package.json'); for (const name of ['i18next','react-i18next','i18next-browser-languagedetector']) { if (!p.dependencies[name]) throw new Error(name + ' missing'); console.log(name + '=' + p.dependencies[name]); }"
```

Expected: three lines are printed, each beginning with `i18next=`, `react-i18next=`, and `i18next-browser-languagedetector=`.

- [ ] **Step 3: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/package.json frontend/package-lock.json
git commit -m "chore: add i18n dependencies"
```

## Task 2: Add I18n Infrastructure

**Files:**
- Create: `frontend/src/i18n/types.ts`
- Create: `frontend/src/i18n/resources/en-US.ts`
- Create: `frontend/src/i18n/resources/zh-CN.ts`
- Create: `frontend/src/i18n/index.ts`

- [ ] **Step 1: Create language types**

Create `frontend/src/i18n/types.ts`:

```ts
export const supportedLanguages = ['en-US', 'zh-CN'] as const;

export type SupportedLanguage = (typeof supportedLanguages)[number];

export type LocaleShape<T> = {
  [K in keyof T]: T[K] extends string ? string : LocaleShape<T[K]>;
};

export function isSupportedLanguage(language: string | undefined): language is SupportedLanguage {
  return Boolean(language && supportedLanguages.includes(language as SupportedLanguage));
}

export function normalizeLanguage(language: string | undefined): SupportedLanguage {
  if (language?.toLowerCase().startsWith('zh')) {
    return 'zh-CN';
  }
  return isSupportedLanguage(language) ? language : 'en-US';
}
```

- [ ] **Step 2: Create the initial English resource**

Create `frontend/src/i18n/resources/en-US.ts` with the baseline namespaces and the first migrated keys:

```ts
const enUS = {
  common: {
    actions: {
      add: 'Add',
      apply: 'Apply',
      cancel: 'Cancel',
      clear: 'Clear',
      close: 'Close',
      copy: 'Copy',
      create: 'Create',
      delete: 'Delete',
      discard: 'Discard',
      download: 'Download',
      edit: 'Edit',
      import: 'Import',
      refresh: 'Refresh',
      reset: 'Reset',
      save: 'Save',
      search: 'Search',
      test: 'Test',
      upload: 'Upload'
    },
    fields: {
      action: 'Action',
      actions: 'Actions',
      host: 'Host',
      id: 'ID',
      key: 'Key',
      message: 'Message',
      mode: 'Mode',
      name: 'Name',
      offset: 'Offset',
      partition: 'Partition',
      partitions: 'Partitions',
      pattern: 'Pattern',
      status: 'Status',
      timestamp: 'Timestamp',
      type: 'Type',
      value: 'Value'
    },
    states: {
      failed: 'failed',
      invalid: 'invalid',
      loading: 'Loading...',
      noChanges: 'no changes',
      ready: 'ready',
      success: 'success'
    },
    errors: {
      unknown: 'Something went wrong'
    },
    offsetModes: {
      earliest: 'Earliest',
      latest: 'Latest',
      offset: 'Offset',
      timestamp: 'Timestamp'
    },
    empty: {
      dash: '-'
    }
  },
  app: {
    config: 'Config',
    language: {
      label: 'Language',
      english: 'English',
      chinese: '中文'
    },
    logoutSuccess: 'Logged out',
    tabs: {
      broker: 'Broker {{id}}',
      config: 'Config',
      home: 'Home',
      workspace: 'Workspace'
    },
    welcome: {
      title: 'Select a cluster resource',
      description: 'Open topics, brokers, ACLs, consumer groups, or configuration from the left explorer.'
    }
  },
  auth: {
    subtitle: {
      setup: 'Initialize the administrator account',
      login: 'Sign in with the administrator account'
    },
    fields: {
      username: 'Username',
      password: 'Password'
    },
    validation: {
      usernameRequired: 'Username is required',
      passwordRequired: 'Password is required',
      passwordMin: 'Password must be at least 8 characters'
    },
    actions: {
      initialize: 'Initialize',
      signIn: 'Sign in'
    },
    success: {
      initialized: 'Administrator initialized'
    },
    errors: {
      failed: 'Authentication failed'
    }
  },
  explorer: {},
  config: {},
  topic: {},
  messages: {},
  producer: {},
  consumerGroups: {},
  schema: {},
  connect: {},
  acl: {},
  broker: {}
} as const;

export default enUS;
```

- [ ] **Step 3: Create the initial Chinese resource**

Create `frontend/src/i18n/resources/zh-CN.ts`:

```ts
import enUS from './en-US';
import type { LocaleShape } from '../types';

const zhCN: LocaleShape<typeof enUS> = {
  common: {
    actions: {
      add: '添加',
      apply: '应用',
      cancel: '取消',
      clear: '清空',
      close: '关闭',
      copy: '复制',
      create: '创建',
      delete: '删除',
      discard: '放弃',
      download: '下载',
      edit: '编辑',
      import: '导入',
      refresh: '刷新',
      reset: '重置',
      save: '保存',
      search: '搜索',
      test: '测试',
      upload: '上传'
    },
    fields: {
      action: '操作',
      actions: '操作',
      host: '主机',
      id: 'ID',
      key: '键',
      message: '消息',
      mode: '模式',
      name: '名称',
      offset: '位移',
      partition: '分区',
      partitions: '分区',
      pattern: '匹配规则',
      status: '状态',
      timestamp: '时间戳',
      type: '类型',
      value: '值'
    },
    states: {
      failed: '失败',
      invalid: '无效',
      loading: '加载中...',
      noChanges: '无变更',
      ready: '就绪',
      success: '成功'
    },
    errors: {
      unknown: '操作失败'
    },
    offsetModes: {
      earliest: '最早',
      latest: '最新',
      offset: '指定位移',
      timestamp: '指定时间'
    },
    empty: {
      dash: '-'
    }
  },
  app: {
    config: '配置',
    language: {
      label: '语言',
      english: 'English',
      chinese: '中文'
    },
    logoutSuccess: '已退出登录',
    tabs: {
      broker: 'Broker {{id}}',
      config: '配置',
      home: '首页',
      workspace: '工作区'
    },
    welcome: {
      title: '选择一个集群资源',
      description: '从左侧资源树打开 Topic、Broker、ACL、消费组或配置。'
    }
  },
  auth: {
    subtitle: {
      setup: '初始化管理员账号',
      login: '使用管理员账号登录'
    },
    fields: {
      username: '用户名',
      password: '密码'
    },
    validation: {
      usernameRequired: '请输入用户名',
      passwordRequired: '请输入密码',
      passwordMin: '密码至少需要 8 个字符'
    },
    actions: {
      initialize: '初始化',
      signIn: '登录'
    },
    success: {
      initialized: '管理员已初始化'
    },
    errors: {
      failed: '认证失败'
    }
  },
  explorer: {},
  config: {},
  topic: {},
  messages: {},
  producer: {},
  consumerGroups: {},
  schema: {},
  connect: {},
  acl: {},
  broker: {}
};

export default zhCN;
```

- [ ] **Step 4: Create i18next initialization**

Create `frontend/src/i18n/index.ts`:

```ts
import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import enUS from './resources/en-US';
import zhCN from './resources/zh-CN';
import { normalizeLanguage, supportedLanguages } from './types';

export const LANGUAGE_STORAGE_KEY = 'super-kafka-manager:language';

export const resources = {
  'en-US': enUS,
  'zh-CN': zhCN
} as const;

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en-US',
    supportedLngs: [...supportedLanguages],
    load: 'currentOnly',
    defaultNS: 'common',
    ns: Object.keys(enUS),
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ['localStorage'],
      convertDetectedLanguage: normalizeLanguage
    },
    interpolation: {
      escapeValue: false
    },
    react: {
      useSuspense: false
    }
  });

export default i18n;
```

- [ ] **Step 5: Run TypeScript build to verify resource shape**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected at this point: exit code `0`, with Vite output containing `built in`.

If the build fails because `i18next-browser-languagedetector` types are missing, install no extra type package first; the package ships its own types in current versions. Inspect the exact error before changing dependencies.

- [ ] **Step 6: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/i18n frontend/package.json frontend/package-lock.json
git commit -m "feat: add i18next infrastructure"
```

## Task 3: Wire Ant Design Locale And Language Switcher

**Files:**
- Create: `frontend/src/i18n/AntdLocaleProvider.tsx`
- Create: `frontend/src/i18n/LanguageSwitcher.tsx`
- Modify: `frontend/src/main.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Move the Ant Design theme into a locale provider**

Create `frontend/src/i18n/AntdLocaleProvider.tsx`:

```tsx
import { useEffect, type ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import enUS from 'antd/locale/en_US';
import zhCN from 'antd/locale/zh_CN';
import { useTranslation } from 'react-i18next';
import { normalizeLanguage } from './types';

type Props = {
  children: ReactNode;
};

export default function AntdLocaleProvider({ children }: Props) {
  const { i18n } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  const antdLocale = language === 'zh-CN' ? zhCN : enUS;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <ConfigProvider
      locale={antdLocale}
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
```

- [ ] **Step 2: Create the language switcher**

Create `frontend/src/i18n/LanguageSwitcher.tsx`:

```tsx
import { Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { normalizeLanguage, type SupportedLanguage } from './types';

const languageOptions: { value: SupportedLanguage; label: string }[] = [
  { value: 'zh-CN', label: '中文' },
  { value: 'en-US', label: 'English' }
];

export default function LanguageSwitcher() {
  const { i18n, t } = useTranslation('app');
  const language = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  return (
    <Select<SupportedLanguage>
      aria-label={t('language.label')}
      className="language-switcher"
      size="small"
      value={language}
      options={languageOptions}
      popupMatchSelectWidth={false}
      onChange={(nextLanguage) => {
        void i18n.changeLanguage(nextLanguage);
      }}
    />
  );
}
```

- [ ] **Step 3: Update `main.tsx` provider order**

Modify `frontend/src/main.tsx` so imports and render structure become:

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App as AntApp } from 'antd';
import { I18nextProvider } from 'react-i18next';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import AntdLocaleProvider from './i18n/AntdLocaleProvider';
import i18n from './i18n';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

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

- [ ] **Step 4: Add the switcher to `App.tsx`**

Modify `frontend/src/App.tsx` imports:

```tsx
import { App as AntApp, Button, Layout, Select, Spin, Tabs, Typography } from 'antd';
```

Remove `Select` from that import if `LanguageSwitcher` is used directly and `App.tsx` does not need Ant Design `Select`.

Add:

```tsx
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './i18n/LanguageSwitcher';
```

Inside `function App()` add:

```tsx
const { t } = useTranslation(['app']);
```

Change logout success:

```tsx
message.success(t('app:logoutSuccess'));
```

Add the switcher in the top bar between Config and username:

```tsx
<Button icon={<Settings size={16} />} onClick={() => openView({ type: 'config' })}>
  {t('app:config')}
</Button>
<LanguageSwitcher />
<span className="user-chip">{username}</span>
```

- [ ] **Step 5: Add compact switcher CSS**

Modify `frontend/src/styles.css` by adding:

```css
.language-switcher {
  min-width: 92px;
}
```

- [ ] **Step 6: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 7: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/main.tsx frontend/src/App.tsx frontend/src/styles.css frontend/src/i18n
git commit -m "feat: wire locale provider and language switcher"
```

## Task 4: Migrate App Shell And Login Page

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/LoginPage.tsx`
- Modify: `frontend/src/i18n/resources/en-US.ts`
- Modify: `frontend/src/i18n/resources/zh-CN.ts`

- [ ] **Step 1: Translate App shell helpers**

In `frontend/src/App.tsx`, keep `viewKey` unchanged. Change `renderView` to accept `t`:

```tsx
function renderView(view: OpenView, t: TFunction) {
  if (view.type === 'welcome') {
    return (
      <div className="empty-workspace">
        <Typography.Title level={3}>{t('app:welcome.title')}</Typography.Title>
        <Typography.Text type="secondary">{t('app:welcome.description')}</Typography.Text>
      </div>
    );
  }
}
```

Keep the existing non-welcome branches in `renderView` unchanged after the translated welcome branch.

Import the type:

```tsx
import type { TFunction } from 'i18next';
```

Update tab item rendering:

```tsx
children: renderView(tab, t)
```

Change `viewLabel` to accept `t`:

```tsx
function viewLabel(view: OpenView, t: TFunction) {
  if (view.type === 'welcome') {
    return t('app:tabs.home');
  }
  if (view.type === 'config') {
    return t('app:tabs.config');
  }
  if (view.type === 'broker') {
    return t('app:tabs.broker', { id: view.brokerId });
  }
  if (view.type === 'topic') {
    return view.topic;
  }
  if (view.type === 'group') {
    return view.groupId;
  }
  if (view.type === 'acl') {
    return `${view.acl.resourceType}:${view.acl.resourceName}`;
  }
  if (view.type === 'schema-subject') {
    return view.version ? `${view.subject} v${view.version}` : view.subject;
  }
  if (view.type === 'connector') {
    return view.connector;
  }
  return t('app:tabs.workspace');
}
```

Update tab labels:

```tsx
label: viewLabel(tab, t)
```

- [ ] **Step 2: Translate LoginPage**

In `frontend/src/components/LoginPage.tsx`, import:

```tsx
import { useTranslation } from 'react-i18next';
```

Inside the component:

```tsx
const { t } = useTranslation(['auth']);
```

Replace strings:

```tsx
message.success(t('auth:success.initialized'));
message.error(error instanceof Error ? error.message : t('auth:errors.failed'));
```

Use translated text in JSX:

```tsx
<Typography.Text type="secondary">
  {setupRequired ? t('auth:subtitle.setup') : t('auth:subtitle.login')}
</Typography.Text>
```

Form items:

```tsx
<Form.Item label={t('auth:fields.username')} name="username" rules={[{ required: true, message: t('auth:validation.usernameRequired') }]}>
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
```

Submit button:

```tsx
{setupRequired ? t('auth:actions.initialize') : t('auth:actions.signIn')}
```

- [ ] **Step 3: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 4: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/App.tsx frontend/src/components/LoginPage.tsx frontend/src/i18n/resources
git commit -m "feat: translate app shell and authentication"
```

## Task 5: Migrate Cluster Explorer

**Files:**
- Modify: `frontend/src/components/ClusterExplorer.tsx`
- Modify: `frontend/src/i18n/resources/en-US.ts`
- Modify: `frontend/src/i18n/resources/zh-CN.ts`

- [ ] **Step 1: Add explorer resource keys**

Extend the `explorer` namespace in `en-US.ts`:

```ts
explorer: {
  title: 'Explorer',
  searchPlaceholder: 'Search clusters and loaded resources',
  actions: {
    openConfig: 'Open Config',
    createTopic: 'Create Topic',
    createFolder: 'Create Folder',
    produce: 'Produce',
    delete: 'Delete',
    refresh: 'Refresh'
  },
  resources: {
    topics: 'Topics',
    brokers: 'Brokers',
    consumerGroups: 'Consumer Groups',
    acls: 'ACLs',
    schemaRegistry: 'Schema Registry',
    kafkaConnect: 'Kafka Connect',
    ungrouped: 'Ungrouped'
  },
  empty: {
    clusters: 'No clusters configured',
    topics: 'No topics',
    brokers: 'No brokers',
    consumerGroups: 'No consumer groups',
    acls: 'No ACLs',
    subjects: 'No subjects',
    connectors: 'No connectors',
    partitions: 'No partitions'
  },
  loading: {
    generic: 'Loading...',
    partitions: 'Loading partitions...'
  },
  topic: {
    created: 'Topic created',
    deleted: 'Topic deleted',
    createFailed: 'Failed to create topic',
    deleteFailed: 'Failed to delete topic',
    deleteTitle: 'Delete topic {{topic}}',
    deleteWarning: 'This operation is irreversible and will be written to the audit log.',
    deleteConfirmPlaceholder: 'Type the topic name to confirm'
  },
  folder: {
    created: 'Folder created',
    createFailed: 'Failed to create folder'
  },
  producer: {
    produced: 'Message produced'
  },
  fields: {
    configs: 'Configs',
    mode: 'Mode',
    name: 'Name',
    partitions: 'Partitions',
    pattern: 'Pattern',
    patternPlaceholder: 'prefix or regex',
    replicationFactor: 'Replication Factor'
  },
  partition: {
    label: 'Partition {{partition}}',
    leader: 'leader {{leader}}',
    noLeader: 'no leader'
  }
}
```

Add the matching `zh-CN.ts` values:

```ts
explorer: {
  title: '资源树',
  searchPlaceholder: '搜索集群和已加载资源',
  actions: {
    openConfig: '打开配置',
    createTopic: '创建 Topic',
    createFolder: '创建文件夹',
    produce: '生产消息',
    delete: '删除',
    refresh: '刷新'
  },
  resources: {
    topics: 'Topics',
    brokers: 'Brokers',
    consumerGroups: '消费组',
    acls: 'ACLs',
    schemaRegistry: 'Schema Registry',
    kafkaConnect: 'Kafka Connect',
    ungrouped: '未分组'
  },
  empty: {
    clusters: '尚未配置集群',
    topics: '没有 Topic',
    brokers: '没有 Broker',
    consumerGroups: '没有消费组',
    acls: '没有 ACL',
    subjects: '没有 Subject',
    connectors: '没有 Connector',
    partitions: '没有分区'
  },
  loading: {
    generic: '加载中...',
    partitions: '正在加载分区...'
  },
  topic: {
    created: 'Topic 已创建',
    deleted: 'Topic 已删除',
    createFailed: '创建 Topic 失败',
    deleteFailed: '删除 Topic 失败',
    deleteTitle: '删除 Topic {{topic}}',
    deleteWarning: '此操作不可逆，并会写入审计日志。',
    deleteConfirmPlaceholder: '输入 Topic 名称以确认'
  },
  folder: {
    created: '文件夹已创建',
    createFailed: '创建文件夹失败'
  },
  producer: {
    produced: '消息已生产'
  },
  fields: {
    configs: '配置',
    mode: '模式',
    name: '名称',
    partitions: '分区',
    pattern: '匹配规则',
    patternPlaceholder: '前缀或正则表达式',
    replicationFactor: '副本因子'
  },
  partition: {
    label: '分区 {{partition}}',
    leader: 'leader {{leader}}',
    noLeader: '无 leader'
  }
}
```

- [ ] **Step 2: Subscribe ClusterExplorer to translations**

In `frontend/src/components/ClusterExplorer.tsx`, import:

```tsx
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
```

Inside the component:

```tsx
const { t } = useTranslation(['common', 'explorer']);
```

- [ ] **Step 3: Replace component-level literals**

Replace toasts:

```tsx
message.success(t('explorer:topic.created'));
message.error(error instanceof Error ? error.message : t('explorer:topic.createFailed'));
message.success(t('explorer:folder.created'));
message.error(error instanceof Error ? error.message : t('explorer:folder.createFailed'));
message.success(t('explorer:topic.deleted'));
message.error(error instanceof Error ? error.message : t('explorer:topic.deleteFailed'));
```

Replace header and empty cluster UI:

```tsx
<Typography.Text strong>{t('explorer:title')}</Typography.Text>
<Input.Search placeholder={t('explorer:searchPlaceholder')} allowClear value={filter} onChange={(event) => setFilter(event.target.value)} />
<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('explorer:empty.clusters')} />
<Button type="primary" onClick={() => onOpen({ type: 'config' })}>
  {t('explorer:actions.openConfig')}
</Button>
```

Replace modal titles and fields:

```tsx
<Modal title={t('explorer:actions.createTopic')} open={Boolean(topicCreateCluster)} onCancel={() => setTopicCreateCluster(null)} onOk={createTopic} okText={t('common:actions.create')}>
```

Use translated labels for `Name`, `Partitions`, `Replication Factor`, `Configs`, `Mode`, and `Pattern` from `explorer:fields.*`.

- [ ] **Step 4: Pass `t` into helper functions**

Update helper signatures. Keep the existing function bodies and replace the translated literals in the following steps.

```tsx
function partitionChildren(
  cluster: ClusterProfile,
  topic: string,
  topicDetailByKey: {
    get: (clusterId: string, topic: string) => TopicDetail | undefined;
    isLoading: (clusterId: string, topic: string) => boolean;
  },
  onProduce: (partition: number) => void,
  t: TFunction
)

function resourceNode(
  prefix: ResourcePrefix,
  clusterId: string,
  title: string,
  icon: ReactNode,
  children: DataNode[] | undefined,
  onRefresh: () => void,
  t: TFunction,
  actions?: {
    onCreateTopic?: () => void;
    onCreateFolder?: () => void;
  }
): DataNode

function resourceChildren<T>({
  clusterId,
  expandedIds,
  items,
  loading,
  emptyLabel,
  getSearchText,
  render,
  needle,
  t
}: {
  clusterId: string;
  expandedIds: string[];
  items: T[];
  loading: boolean;
  emptyLabel: string;
  getSearchText: (item: T) => string;
  render: (item: T) => DataNode;
  needle: string;
  t: TFunction;
})
```

Inside `resourceChildren`, replace loading with:

```tsx
return [{ key: `loading:${clusterId}:${emptyLabel}`, title: t('explorer:loading.generic'), selectable: false }];
```

Pass translated empty labels at call sites, for example:

```tsx
emptyLabel: t('explorer:empty.topics')
```

Use translated resource node titles:

```tsx
resourceNode(
  'topics',
  cluster.id,
  t('explorer:resources.topics'),
  <Folder size={15} />,
  topics(cluster),
  () => refreshResource(queryClient, 'topics', cluster.id),
  t,
  {
    onCreateTopic: () => {
      setCreateTopicDraft({ name: '', partitions: 1, replicationFactor: 1, configs: '' });
      setTopicCreateCluster(cluster);
    },
    onCreateFolder: () => {
      setCreateFolderDraft({ name: '', mode: 'PREFIX', pattern: '' });
      setFolderCreateCluster(cluster);
    }
  }
)
```

- [ ] **Step 5: Translate context menu helper components**

Pass `t` into `PartitionTitle` and `TopicTitle`. Keep each existing component body and replace only the menu label strings.

```tsx
function PartitionTitle({ label, meta, onProduce, t }: { label: string; meta?: string; onProduce: () => void; t: TFunction })
function TopicTitle({ label, meta, onDelete, t }: { label: string; meta?: string; onDelete: () => void; t: TFunction })
```

Use translated menu labels:

```tsx
label: t('explorer:actions.produce')
label: t('explorer:actions.delete')
```

- [ ] **Step 6: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 7: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/components/ClusterExplorer.tsx frontend/src/i18n/resources
git commit -m "feat: translate cluster explorer"
```

## Task 6: Migrate Configuration Center

**Files:**
- Modify: `frontend/src/components/ConfigView.tsx`
- Modify: `frontend/src/i18n/resources/en-US.ts`
- Modify: `frontend/src/i18n/resources/zh-CN.ts`

- [ ] **Step 1: Add configuration resource sections**

Extend the `config` namespace with these sections in both resource files:

```ts
config: {
  title: 'Connection & Security Center',
  description: 'Local file backed settings for the single administrator instance.',
  tabs: {
    groups: 'Groups',
    kafkaClusters: 'Kafka Clusters',
    schemaRegistry: 'Schema Registry',
    kafkaConnect: 'Kafka Connect',
    topicFolders: 'Topic Folders'
  },
  actions: {
    exportAll: 'Export All',
    exportConnections: 'Export Connections',
    importFile: 'Import File',
    addGroup: 'Group',
    addCluster: 'Cluster',
    addRegistry: 'Registry',
    addConnect: 'Connect',
    addFolder: 'Folder'
  },
  importPreview: {
    title: 'Import Preview',
    additions: 'add {{count}}',
    replacements: 'replace {{count}}'
  },
  success: {
    saved: 'Configuration saved',
    imported: 'Configuration imported'
  },
  errors: {
    saveFailed: 'Failed to save configuration',
    exportFailed: 'Failed to export configuration',
    previewFailed: 'Failed to preview import',
    importFailed: 'Failed to import configuration',
    connectionFailed: 'Connection failed'
  },
  confirm: {
    removeGroup: 'Remove this group?',
    removeCluster: 'Remove this cluster?',
    removeRegistry: 'Remove this registry?',
    removeConnect: 'Remove this Connect profile?',
    removeFolder: 'Remove this folder?'
  },
  fields: {
    clusterId: 'clusterId',
    environment: 'environment',
    group: 'Group',
    securityTemplate: 'Security template',
    authSslTemplate: 'Auth/SSL template',
    prefixOrRegex: 'prefix or regex'
  }
}
```

For `zh-CN.ts`, use concise Chinese values:

```ts
config: {
  title: '连接与安全中心',
  description: '面向单管理员实例的本地文件配置。',
  tabs: {
    groups: '分组',
    kafkaClusters: 'Kafka 集群',
    schemaRegistry: 'Schema Registry',
    kafkaConnect: 'Kafka Connect',
    topicFolders: 'Topic 文件夹'
  },
  actions: {
    exportAll: '导出全部',
    exportConnections: '导出连接',
    importFile: '导入文件',
    addGroup: '分组',
    addCluster: '集群',
    addRegistry: 'Registry',
    addConnect: 'Connect',
    addFolder: '文件夹'
  },
  importPreview: {
    title: '导入预览',
    additions: '新增 {{count}}',
    replacements: '替换 {{count}}'
  },
  success: {
    saved: '配置已保存',
    imported: '配置已导入'
  },
  errors: {
    saveFailed: '保存配置失败',
    exportFailed: '导出配置失败',
    previewFailed: '生成导入预览失败',
    importFailed: '导入配置失败',
    connectionFailed: '连接失败'
  },
  confirm: {
    removeGroup: '移除此分组？',
    removeCluster: '移除此集群？',
    removeRegistry: '移除此 Registry？',
    removeConnect: '移除此 Connect 配置？',
    removeFolder: '移除此文件夹？'
  },
  fields: {
    clusterId: 'clusterId',
    environment: 'environment',
    group: '分组',
    securityTemplate: '安全模板',
    authSslTemplate: '认证/SSL 模板',
    prefixOrRegex: '前缀或正则表达式'
  }
}
```

- [ ] **Step 2: Translate the component**

In `ConfigView.tsx`, import:

```tsx
import { useTranslation } from 'react-i18next';
```

Inside `ConfigView`:

```tsx
const { t } = useTranslation(['common', 'config']);
```

Replace success and fallback error messages:

```tsx
message.success(t('config:success.saved'));
message.error(error instanceof Error ? error.message : t('config:errors.saveFailed'));
message.error(error instanceof Error ? error.message : t('config:errors.exportFailed'));
message.error(error instanceof Error ? error.message : t('config:errors.previewFailed'));
message.success(t('config:success.imported'));
message.error(error instanceof Error ? error.message : t('config:errors.importFailed'));
message.error(error instanceof Error ? error.message : t('config:errors.connectionFailed'));
```

Replace page title and top-level buttons:

```tsx
<Typography.Title level={4}>{t('config:title')}</Typography.Title>
<Typography.Text type="secondary">{t('config:description')}</Typography.Text>
```

Use translated labels for tabs, panel titles, add buttons, popconfirm titles, modal title, modal `okText`, and table columns.

- [ ] **Step 3: Preserve technical values**

Keep these option values and visible enum values unchanged when they are intended as exported or copied data:

```ts
['MERGE', 'REPLACE', 'CONNECTIONS', 'ALL', 'PREFIX', 'REGEX', 'MANUAL']
```

Translate only surrounding labels and explanations.

- [ ] **Step 4: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 5: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/components/ConfigView.tsx frontend/src/i18n/resources
git commit -m "feat: translate configuration center"
```

## Task 7: Migrate Topic And Topic Config Components

**Files:**
- Modify: `frontend/src/components/TopicView.tsx`
- Modify: `frontend/src/components/TopicConfigsPanel.tsx`
- Modify: `frontend/src/i18n/resources/en-US.ts`
- Modify: `frontend/src/i18n/resources/zh-CN.ts`

- [ ] **Step 1: Add topic namespace sections**

Extend `topic` in both resource files with:

```ts
topic: {
  title: 'Topic',
  metadata: 'Topic metadata, partitions, messages, producer, and configuration.',
  actions: {
    addPartitions: 'Add Partitions',
    deleteTopic: 'Delete Topic',
    addConfig: 'Add Config',
    bulkEdit: 'Bulk Edit',
    reviewChanges: 'Review {{count}} Changes',
    applyChanges: 'Apply Changes',
    copyCurrentConfigs: 'Copy Current Configs'
  },
  configs: {
    title: 'Configs',
    searchPlaceholder: 'Search configs',
    addTitle: 'Add Config',
    bulkTitle: 'Bulk Edit Configs',
    reviewTitle: 'Review {{count}} Config Changes',
    useDefault: 'Use broker/default',
    pasteProperties: 'Paste properties on the left',
    current: 'Current',
    added: 'Added',
    modified: 'Modified',
    reset: 'Reset',
    invalid: 'Invalid',
    noOp: 'No-op',
    risk: 'risk',
    copied: 'Config value copied',
    keyRequired: 'Config key is required',
    currentCopied: 'Current configs copied',
    updated: 'Topic configs updated',
    updateFailed: 'Failed to update configs'
  },
  fields: {
    leader: 'Leader',
    replicas: 'Replicas',
    isr: 'ISR',
    key: 'Key',
    currentValue: 'Current Value',
    nextValue: 'Next Value',
    source: 'Source'
  }
}
```

Use matching Chinese values in `zh-CN.ts`.

- [ ] **Step 2: Translate `TopicView.tsx`**

Import and use:

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation(['common', 'topic']);
```

Replace visible labels, buttons, table column titles, modal text, success messages, and fallback errors with `t()`. Keep topic name, partition ids, config keys, and config values raw.

- [ ] **Step 3: Translate `TopicConfigsPanel.tsx`**

Import and use:

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation(['common', 'topic']);
```

Replace status label maps:

```tsx
const meta: Record<ConfigChangeStatus, { color?: string; label: string }> = {
  UNCHANGED: { label: t('topic:configs.current') },
  ADDED: { color: 'green', label: t('topic:configs.added') },
  MODIFIED: { color: 'orange', label: t('topic:configs.modified') },
  RESET: { color: 'red', label: t('topic:configs.reset') }
};
```

For helper components such as `StatusTag` and `BulkStatusTag`, pass translated labels from the parent or call `useTranslation` inside the helper component if the helper is a React component.

- [ ] **Step 4: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 5: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/components/TopicView.tsx frontend/src/components/TopicConfigsPanel.tsx frontend/src/i18n/resources
git commit -m "feat: translate topic views"
```

## Task 8: Migrate Message Browser, Workbench, And Producer

**Files:**
- Modify: `frontend/src/components/MessageBrowser.tsx`
- Modify: `frontend/src/components/MessageWorkbench.tsx`
- Modify: `frontend/src/components/ProducerPanel.tsx`
- Modify: `frontend/src/i18n/resources/en-US.ts`
- Modify: `frontend/src/i18n/resources/zh-CN.ts`

- [ ] **Step 1: Add message and producer namespace sections**

Extend `messages` in both resource files:

```ts
messages: {
  browser: {
    filterPlaceholder: 'Filter key/value/header',
    read: 'Read',
    liveTail: 'Live Tail',
    stopTail: 'Stop Tail',
    exportJsonl: 'Export JSONL',
    encoding: 'Encoding',
    raw: 'Raw',
    decoded: 'Decoded',
    headers: 'Headers',
    readFailed: 'Failed to read messages',
    liveTailStopped: 'Live tail stopped',
    copied: '{{label}} copied'
  },
  search: {
    placeholder: 'Find in key/value/header/decoded',
    allPartitions: 'All partitions',
    start: 'Search',
    cancel: 'Cancel',
    started: 'Search started',
    startFailed: 'Failed to start search',
    refreshFailed: 'Failed to refresh search task',
    scanned: 'scanned {{count}}',
    matched: 'matched {{count}}'
  },
  import: {
    defaultPartition: 'Default partition',
    preview: 'Preview',
    execute: 'Import',
    previewFailed: 'Failed to preview import',
    executeFailed: 'Failed to import messages',
    imported: 'Imported {{count}} messages',
    successCount: 'success {{count}}',
    failureCount: 'failed {{count}}',
    totalCount: 'total {{count}}'
  },
  preferences: {
    keyType: 'Key type',
    valueType: 'Value type',
    tailLimit: 'Tail limit',
    saved: 'Preferences saved',
    saveFailed: 'Failed to save preferences'
  }
}
```

Extend `producer`:

```ts
producer: {
  title: 'Produce Message',
  fields: {
    partition: 'Partition',
    key: 'Key',
    value: 'Value',
    headers: 'Headers'
  },
  actions: {
    produce: 'Produce'
  },
  success: {
    produced: 'Message produced'
  },
  errors: {
    failed: 'Failed to produce message'
  }
}
```

Use matching concise Chinese values in `zh-CN.ts`.

- [ ] **Step 2: Translate message browser**

In `MessageBrowser.tsx`, import and use:

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation(['common', 'messages']);
```

Replace offset mode labels with `common:offsetModes.*`. Replace tabs, buttons, placeholders, table columns, copy success, and fallback errors with `t()`.

- [ ] **Step 3: Translate message workbench**

In `MessageWorkbench.tsx`, import and use:

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation(['common', 'messages']);
```

Keep import format values `JSONL`, `CSV`, and `TEXT` unchanged. Translate placeholders, buttons, table columns, progress labels, import result tags, and preference labels.

- [ ] **Step 4: Translate producer panel**

In `ProducerPanel.tsx`, import and use:

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation(['common', 'producer']);
```

Translate modal title, form labels, buttons, and fallback errors. Keep message key, value, headers, topic, and partition values raw.

- [ ] **Step 5: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 6: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/components/MessageBrowser.tsx frontend/src/components/MessageWorkbench.tsx frontend/src/components/ProducerPanel.tsx frontend/src/i18n/resources
git commit -m "feat: translate message workflows"
```

## Task 9: Migrate Remaining Resource Views

**Files:**
- Modify: `frontend/src/components/BrokerView.tsx`
- Modify: `frontend/src/components/AclView.tsx`
- Modify: `frontend/src/components/ConsumerGroupsView.tsx`
- Modify: `frontend/src/components/SchemaRegistryView.tsx`
- Modify: `frontend/src/components/ConnectView.tsx`
- Modify: `frontend/src/i18n/resources/en-US.ts`
- Modify: `frontend/src/i18n/resources/zh-CN.ts`

- [ ] **Step 1: Add remaining namespace sections**

Add `broker`, `acl`, `consumerGroups`, `schema`, and `connect` sections in both resource files.

Use this English structure:

```ts
broker: {
  title: 'Brokers',
  description: '{{cluster}} broker metadata and broker-level configuration.',
  filterPlaceholder: 'Filter configs',
  fields: {
    rack: 'Rack',
    source: 'Source',
    flags: 'Flags'
  },
  tags: {
    sensitive: 'sensitive',
    readOnly: 'read-only',
    secret: 'secret'
  }
},
acl: {
  title: 'ACLs',
  detailTitle: 'ACL',
  description: '{{cluster}} access control rules.',
  filterPlaceholder: 'Filter ACLs',
  create: 'Create ACL',
  created: 'ACL created',
  deleted: 'ACL deleted',
  createFailed: 'Failed to create ACL',
  deleteFailed: 'Failed to delete ACL',
  deleteConfirm: 'Delete this ACL?',
  fields: {
    resource: 'Resource',
    resourceType: 'Resource Type',
    resourceName: 'Resource Name',
    patternType: 'Pattern Type',
    principal: 'Principal',
    operation: 'Operation',
    permission: 'Permission'
  }
},
consumerGroups: {
  title: 'Consumer Groups',
  description: '{{cluster}} consumer group lag and offset reset.',
  filterPlaceholder: 'Filter groups',
  resetOffsets: 'Reset Offsets',
  previewReset: 'Preview Reset',
  executeReset: 'Execute Reset',
  activeMembersWarning: '{{count}} active members; stop the group before resetting offsets.',
  resetPreviewFailed: 'Failed to preview offset reset',
  resetFailed: 'Failed to reset offsets',
  resetSucceeded: 'Offsets reset',
  fields: {
    groupId: 'Group ID',
    state: 'State',
    lag: 'Lag',
    memberCount: 'Members'
  }
},
schema: {
  title: 'Schema Registry',
  description: '{{cluster}} schema subjects and versions.',
  registerSchema: 'Register Schema',
  registered: 'Schema registered',
  registerFailed: 'Failed to register schema',
  fields: {
    subject: 'Subject',
    version: 'Version',
    schemaType: 'Schema Type',
    schema: 'Schema'
  }
},
connect: {
  title: 'Kafka Connect',
  description: '{{cluster}} connectors and task status.',
  createConnector: 'Create Connector',
  created: 'Connector created',
  paused: 'Connector paused',
  resumed: 'Connector resumed',
  restarted: 'Connector restarted',
  taskRestarted: 'Task restarted',
  createFailed: 'Failed to create connector',
  actionFailed: 'Connector action failed',
  fields: {
    connector: 'Connector',
    connectorClass: 'Class',
    tasks: 'Tasks',
    workerId: 'Worker'
  }
}
```

Use matching Chinese values in `zh-CN.ts`.

- [ ] **Step 2: Translate `BrokerView.tsx`**

Import and use:

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation(['common', 'broker']);
```

Translate title, description, search placeholder, table columns, and tags. Keep broker ids, host names, ports, rack values, config names, config values, and sources raw.

- [ ] **Step 3: Translate `AclView.tsx`**

Import and use:

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation(['common', 'acl']);
```

Translate title, description, search placeholder, create modal, form labels, table columns, popconfirm title, success messages, and fallback errors. Keep ACL enum values raw in select labels unless a later pass intentionally adds explanatory translated labels.

- [ ] **Step 4: Translate consumer group, schema, and connect views**

For each file, import `useTranslation` and request its namespace plus `common`:

```tsx
const { t } = useTranslation(['common', 'consumerGroups']);
const { t } = useTranslation(['common', 'schema']);
const { t } = useTranslation(['common', 'connect']);
```

Replace static visible text, success messages, fallback errors, modal titles, button text, table columns, placeholders, and tooltip text with `t()`. Keep group ids, schema subjects, connector names, connector state values, task ids, and worker ids raw.

- [ ] **Step 5: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 6: Checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend/src/components/BrokerView.tsx frontend/src/components/AclView.tsx frontend/src/components/ConsumerGroupsView.tsx frontend/src/components/SchemaRegistryView.tsx frontend/src/components/ConnectView.tsx frontend/src/i18n/resources
git commit -m "feat: translate remaining resource views"
```

## Task 10: Final Scan And Verification

**Files:**
- Inspect: `frontend/src/**/*.tsx`
- Inspect: `frontend/src/**/*.ts`

- [ ] **Step 1: Build**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run build
```

Expected: exit code `0`, with Vite output containing `built in`.

- [ ] **Step 2: Run existing frontend test**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run test:configs
```

Expected: exit code `0`, with Node test output reporting passing tests.

- [ ] **Step 3: Scan for Chinese literals in source**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
rg -n "[\\x{4e00}-\\x{9fff}]" src -g '*.tsx' -g '*.ts'
```

Expected allowed matches: only `src/i18n/resources/zh-CN.ts` and the fixed `中文` label in `src/i18n/LanguageSwitcher.tsx`.

No other Chinese UI literals should remain outside translation resources, except fixed language option text in `LanguageSwitcher.tsx`.

- [ ] **Step 4: Scan for visible English literals in components**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
rg -n "'[A-Z][^']{2,}'|\"[A-Z][^\"]{2,}\"" src -g '*.tsx' -g '*.ts'
```

Expected allowed categories: `src/i18n/resources/en-US.ts`, enum or protocol values such as `JSONL`, `CSV`, `TEXT`, `EARLIEST`, `LATEST`, `OFFSET`, `TIMESTAMP`, `PREFIX`, `REGEX`, `MANUAL`, `MERGE`, `REPLACE`, and `ALL`, CSS class names, query keys, brand text `Super Kafka Manager`, and user data examples such as `User:alice`.

For every remaining component match that is visible static UI text, add a translation key and replace it with `t()`.

- [ ] **Step 5: Manual smoke test in browser**

Start the dev server:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager/frontend
npm run dev
```

Expected:

```text
Local:   http://localhost:5173/
```

Open the app and verify:

- Language switcher appears in the top bar.
- Switching to `中文` updates shell, login/setup, explorer, and currently loaded pages without refreshing.
- Refresh keeps the selected language.
- Ant Design empty state, modal buttons, table pagination, and confirmations follow the selected language.
- Raw backend errors still display as returned by the API.
- User data, topic names, connector names, config keys, and enum values remain unchanged.
- Chinese labels do not overlap in the top bar, dense toolbars, tables, and modals.

- [ ] **Step 6: Final checkpoint**

Run:

```bash
cd /Users/huangchao/NodeProjects/SuperKafkaManager
git rev-parse --show-toplevel
```

Expected in current workspace:

```text
fatal: not a git repository (or any of the parent directories): .git
```

Commit message if executing from a git worktree:

```bash
git add frontend
git commit -m "feat: add first-version frontend i18n"
```
