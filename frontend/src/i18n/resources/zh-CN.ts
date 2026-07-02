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
      label: '语言'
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
  explorer: {
    title: '资源浏览器',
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
      clusters: '未配置集群',
      topics: '无 Topic',
      brokers: '无 Broker',
      consumerGroups: '无消费组',
      acls: '无 ACL',
      subjects: '无 Subject',
      connectors: '无 Connector',
      partitions: '无分区'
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
      deleteWarning: '此操作不可撤销，并会写入审计日志。',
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
      partitions: '分区数',
      pattern: '匹配规则',
      patternPlaceholder: '前缀或正则',
      replicationFactor: '副本因子'
    },
    partition: {
      label: '分区 {{partition}}',
      leader: 'leader {{leader}}',
      noLeader: '无 leader'
    }
  },
  config: {
    title: '连接与安全中心',
    description: '为单管理员实例提供本地文件存储的设置。',
    tabs: {
      groups: '分组',
      kafkaClusters: 'Kafka 集群',
      schemaRegistry: 'Schema Registry',
      kafkaConnect: 'Kafka Connect',
      topicFolders: 'Topic 文件夹'
    },
    sections: {
      connectionGroups: '连接分组',
      kafkaClusters: 'Kafka 集群',
      schemaRegistry: 'Schema Registry',
      kafkaConnect: 'Kafka Connect',
      topicFolders: 'Topic 文件夹'
    },
    actions: {
      exportAll: '导出全部',
      exportConnections: '导出连接',
      importFile: '导入',
      addGroup: '分组',
      addCluster: '集群',
      addRegistry: 'Registry',
      addConnect: 'Connect',
      addFolder: '文件夹'
    },
    importPreview: {
      title: '导入预览',
      additions: '新增 {{count}}',
      replacements: '替换 {{count}}',
      current: '当前',
      incoming: '导入内容'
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
    diagnostics: {
      connectionTest: '连接测试：{{title}}'
    },
    fields: {
      authSslTemplate: '认证/SSL 模板',
      bootstrapServers: 'Bootstrap Servers',
      cluster: '集群',
      clusterId: 'clusterId',
      dangerZone: '危险操作区',
      description: '描述',
      enableDangerousOperations: '启用破坏性操作',
      environment: 'environment',
      folder: '文件夹',
      group: '分组',
      manualTopics: '手动 Topics',
      match: '匹配',
      prefixOrRegex: '前缀或正则',
      profile: '配置档案',
      securityProperties: '安全与属性',
      securityTemplate: '安全模板',
      sessionExpireMinutes: '会话过期分钟数',
      ungrouped: '未分组',
      url: 'URL'
    }
  },
  topic: {
    title: 'Topic',
    searchPlaceholder: '搜索 Topic',
    allTopics: '全部 Topic',
    selectTopic: '选择一个 Topic',
    metadata: {
      partitions: '{{count}} 个分区'
    },
    tabs: {
      overview: '概览',
      messages: '消息',
      browse: '浏览',
      find: '查找',
      preferences: '偏好设置'
    },
    types: {
      internal: '内部',
      user: '用户'
    },
    actions: {
      addPartitions: '添加分区',
      deleteTopic: '删除 Topic',
      addConfig: '添加配置',
      bulkEdit: '批量编辑',
      reviewChanges: '复核变更',
      applyChanges: '应用变更',
      copyCurrentConfigs: '复制当前配置'
    },
    configs: {
      title: '配置',
      searchPlaceholder: '搜索配置',
      bulkPlaceholder: 'cleanup.policy=compact\nretention.ms=604800000\n-compression.type',
      addTitle: '添加配置',
      bulkTitle: '批量编辑配置',
      reviewTitle: '复核 {{count}} 项配置变更',
      useDefault: '使用 broker/default',
      pasteProperties: '在左侧粘贴 properties',
      current: '当前',
      added: '新增',
      modified: '已修改',
      reset: '重置',
      invalid: '无效',
      noOp: '无变更',
      risk: '风险',
      copied: '配置值已复制',
      keyRequired: '配置键必填',
      currentCopied: '当前配置已复制',
      updated: 'Topic 配置已更新',
      updateFailed: '更新配置失败',
      resetOverride: '重置覆盖配置',
      copyValue: '复制值',
      discardChange: '放弃变更',
      addToPending: '加入待应用',
      keyPlaceholder: '配置键',
      preview: '预览',
      rows: '{{count}} 行',
      highRiskIncluded: '包含高风险 Topic 配置',
      bulkMessages: {
        resetKeyEmpty: '重置键为空',
        expectedFormat: '应为 key=value 或 -key',
        configKeyEmpty: '配置键为空',
        invalidLine: '无效行',
        overridesPending: '将覆盖待应用变更',
        resetKeyNotOverridden: '该键当前没有覆盖配置',
        sameAsCurrent: '与当前值相同',
        duplicateKeyUsesLine: '重复键使用第 {{line}} 行'
      }
    },
    fields: {
      leader: 'Leader',
      replicas: '副本',
      isr: 'ISR',
      key: '键',
      currentValue: '当前值',
      nextValue: '新值',
      source: '来源',
      line: '行'
    }
  },
  messages: {
    browser: {
      partitionLabel: '分区 {{partition}}',
      filterPlaceholder: '过滤键/值/Header',
      encoding: '编码',
      copySuccess: '{{label}}已复制',
      actions: {
        read: '读取',
        liveTail: '实时追踪',
        stopTail: '停止追踪',
        export: '导出'
      },
      columns: {
        valueSize: '值大小'
      },
      tabs: {
        raw: '原始',
        decoded: '解码',
        headers: 'Headers',
        base64: 'Base64'
      },
      copyLabels: {
        decodedValue: '解码值',
        base64Value: 'Base64 值'
      },
      status: {
        summary: '起始 {{start}}，结束 {{end}}，记录 {{records}}',
        shown: '，显示 {{shown}}'
      },
      errors: {
        readFailed: '读取消息失败',
        liveTailStopped: '实时追踪已停止'
      }
    },
    search: {
      queryPlaceholder: '在键/值/Header/解码内容中查找',
      allPartitions: '全部分区',
      actions: {
        start: '开始'
      },
      progress: {
        scanned: '已扫描 {{count}}',
        matched: '已匹配 {{count}}'
      },
      success: {
        started: '搜索已开始'
      },
      errors: {
        refreshFailed: '刷新搜索任务失败',
        startFailed: '启动搜索失败'
      }
    },
    import: {
      defaultPartition: '默认分区',
      actions: {
        preview: '预览'
      },
      placeholders: {
        jsonl: '{"key":"user-1","value":{"name":"Ada"},"partition":0,"headers":{"traceId":"abc"}}\n{"key":"user-2","value":"plain text"}',
        csv: 'key,value,partition,headers\nuser-1,"{\"name\":\"Ada\"}",0,traceId=abc;source=csv',
        text: '每行一条消息\n另一条消息'
      },
      columns: {
        line: '行',
        headers: 'Headers',
        error: '错误'
      },
      result: {
        success: '成功 {{count}}',
        failed: '失败 {{count}}',
        total: '总数 {{count}}'
      },
      success: {
        imported: '已导入 {{count}} 条消息'
      },
      errors: {
        previewFailed: '生成导入预览失败',
        importFailed: '导入消息失败'
      }
    },
    preferences: {
      fields: {
        keyType: '键类型',
        valueType: '值类型',
        tailLimit: '追踪上限'
      },
      contentTypes: {
        auto: '自动',
        raw: '原始',
        string: '字符串',
        json: 'JSON',
        xml: 'XML',
        avro: 'Avro',
        json_schema: 'JSON Schema',
        protobuf: 'Protobuf'
      },
      description: '这些偏好设置会保存在本地 YAML 配置中，并作为此 Topic 的默认值使用。',
      success: {
        saved: '偏好设置已保存'
      },
      errors: {
        saveFailed: '保存偏好设置失败'
      }
    }
  },
  producer: {
    drawerTitle: '生产到 {{topic}}',
    fields: {
      headers: 'Headers'
    },
    placeholders: {
      headers: 'traceId=abc\nsource=manual'
    },
    actions: {
      produce: '生产'
    },
    success: {
      produced: '消息已生产'
    },
    errors: {
      produceFailed: '生产消息失败'
    }
  },
  consumerGroups: {
    title: '消费组',
    description: '{{cluster}} 的消费组位移与延迟。',
    searchPlaceholder: '搜索消费组',
    detailSummary: '{{state}}，{{count}} 个成员',
    activeMembersWarning: '状态 {{state}}，活跃成员 {{count}}',
    actions: {
      resetOffsets: '重置位移',
      dryRun: '预演',
      executeReset: '执行重置'
    },
    resetModal: {
      title: '重置位移',
      titleForGroup: '重置 {{group}} 的位移'
    },
    fields: {
      current: '当前',
      end: '结束',
      group: '消费组',
      lag: '延迟',
      lagAfter: '重置后延迟',
      simple: 'Simple',
      state: '状态',
      target: '目标',
      targetOffset: '目标位移',
      timestampMs: '时间戳 ms',
      topic: 'Topic',
      topicFilter: 'Topic 过滤'
    },
    placeholders: {
      partitions: '0,1,2'
    },
    boolean: {
      yes: '是',
      no: '否'
    },
    empty: {
      selectGroup: '选择一个消费组'
    },
    success: {
      offsetsReset: '位移已重置'
    },
    errors: {
      dryRunFailed: '预演失败',
      resetFailed: '重置位移失败'
    }
  },
  schema: {
    title: 'Schema Registry',
    description: '{{cluster}} 的 Schema subjects 与版本。',
    searchPlaceholder: '搜索 Subject',
    actions: {
      register: 'Schema'
    },
    registerModal: {
      title: '注册 Schema'
    },
    fields: {
      schema: 'Schema',
      schemaType: 'Schema 类型',
      subject: 'Subject',
      version: '版本'
    },
    empty: {
      selectSubject: '选择一个 Schema subject',
      selectVersion: '选择版本'
    },
    success: {
      registered: 'Schema 已注册为版本 {{version}}'
    },
    errors: {
      loadVersionsFailed: '加载 Schema 版本失败',
      registerFailed: '注册 Schema 失败'
    }
  },
  connect: {
    title: 'Kafka Connect',
    description: '{{cluster}} 的 Connector 状态与配置。',
    searchPlaceholder: '搜索 Connector',
    actions: {
      create: 'Connector',
      pause: '暂停',
      resume: '恢复',
      restart: '重启'
    },
    tabs: {
      tasks: '任务',
      status: '状态',
      config: '配置',
      info: '信息'
    },
    createModal: {
      title: '创建 Connector'
    },
    detail: {
      ready: 'Connector 详情',
      loading: '正在加载详情'
    },
    fields: {
      config: '配置',
      connector: 'Connector',
      connectorClass: 'Connector Class',
      state: '状态',
      task: '任务',
      tasks: '任务',
      worker: 'Worker'
    },
    placeholders: {
      configExample: 'tasks.max=1\ntopics=input-topic',
      installedPlugin: '选择已安装插件'
    },
    empty: {
      selectConnector: '选择一个 Connector'
    },
    success: {
      created: 'Connector 已创建',
      pauseRequested: 'Connector 暂停请求已提交',
      resumeRequested: 'Connector 恢复请求已提交',
      restartRequested: 'Connector 重启请求已提交',
      taskRestartRequested: '任务 {{taskId}} 重启请求已提交'
    },
    errors: {
      createFailed: '创建 Connector 失败',
      pauseFailed: '暂停 Connector 失败',
      resumeFailed: '恢复 Connector 失败',
      restartFailed: '重启 Connector 失败',
      taskRestartFailed: '重启任务失败'
    }
  },
  acl: {
    title: 'ACLs',
    titleSingular: 'ACL',
    description: '{{cluster}} 的访问控制规则。',
    searchPlaceholder: '过滤 ACL',
    actions: {
      create: 'ACL'
    },
    createModal: {
      title: '创建 ACL'
    },
    fields: {
      operation: '操作',
      patternType: '匹配类型',
      permission: '权限',
      principal: 'Principal',
      resource: '资源',
      resourceName: '资源名称',
      resourceType: '资源类型'
    },
    placeholders: {
      host: '*',
      principal: 'User:alice',
      resourceName: 'topic-name、group-id 或 kafka-cluster'
    },
    confirm: {
      delete: '删除此 ACL？'
    },
    success: {
      created: 'ACL 已创建',
      deleted: 'ACL 已删除'
    },
    errors: {
      createFailed: '创建 ACL 失败',
      deleteFailed: '删除 ACL 失败'
    }
  },
  broker: {
    title: 'Brokers',
    description: '{{cluster}} 的 Broker 元数据与 Broker 级配置。',
    searchPlaceholder: '过滤配置',
    fields: {
      flags: '标记',
      port: '端口',
      rack: 'Rack',
      source: '来源'
    },
    tags: {
      readOnly: '只读',
      secret: '密钥',
      sensitive: '敏感'
    }
  }
};

export default zhCN;
