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
      label: 'Language'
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
  },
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
    sections: {
      connectionGroups: 'Connection Groups',
      kafkaClusters: 'Kafka Clusters',
      schemaRegistry: 'Schema Registry',
      kafkaConnect: 'Kafka Connect',
      topicFolders: 'Topic Folders'
    },
    actions: {
      exportAll: 'Export All',
      exportConnections: 'Export Connections',
      importFile: 'Import',
      addGroup: 'Group',
      addCluster: 'Cluster',
      addRegistry: 'Registry',
      addConnect: 'Connect',
      addFolder: 'Folder'
    },
    importPreview: {
      title: 'Import Preview',
      additions: 'add {{count}}',
      replacements: 'replace {{count}}',
      current: 'Current',
      incoming: 'Incoming'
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
    diagnostics: {
      connectionTest: 'Connection test: {{title}}'
    },
    fields: {
      authSslTemplate: 'Auth/SSL template',
      bootstrapServers: 'Bootstrap Servers',
      cluster: 'Cluster',
      clusterId: 'clusterId',
      dangerZone: 'Danger zone',
      description: 'Description',
      enableDangerousOperations: 'Enable destructive operations',
      environment: 'environment',
      folder: 'Folder',
      group: 'Group',
      manualTopics: 'Manual Topics',
      match: 'Match',
      prefixOrRegex: 'prefix or regex',
      profile: 'Profile',
      securityProperties: 'Security & Properties',
      securityTemplate: 'Security template',
      sessionExpireMinutes: 'Session expire minutes',
      ungrouped: 'Ungrouped',
      url: 'URL'
    }
  },
  topic: {
    title: 'Topic',
    searchPlaceholder: 'Search topics',
    allTopics: 'All Topics',
    selectTopic: 'Select a topic',
    metadata: {
      partitions: '{{count}} partitions'
    },
    tabs: {
      overview: 'Overview',
      messages: 'Messages',
      browse: 'Browse',
      find: 'Find',
      preferences: 'Preferences'
    },
    types: {
      internal: 'internal',
      user: 'user'
    },
    actions: {
      addPartitions: 'Add Partitions',
      deleteTopic: 'Delete Topic',
      addConfig: 'Add Config',
      bulkEdit: 'Bulk Edit',
      reviewChanges: 'Review Changes',
      applyChanges: 'Apply Changes',
      copyCurrentConfigs: 'Copy Current'
    },
    configs: {
      title: 'Configs',
      searchPlaceholder: 'Search configs',
      bulkPlaceholder: 'cleanup.policy=compact\nretention.ms=604800000\n-compression.type',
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
      updateFailed: 'Failed to update configs',
      resetOverride: 'Reset override',
      copyValue: 'Copy value',
      discardChange: 'Discard change',
      addToPending: 'Add to Pending',
      keyPlaceholder: 'Config key',
      preview: 'Preview',
      rows: '{{count}} rows',
      highRiskIncluded: 'High-risk topic configs are included',
      bulkMessages: {
        resetKeyEmpty: 'Reset key is empty',
        expectedFormat: 'Expected key=value or -key',
        configKeyEmpty: 'Config key is empty',
        invalidLine: 'Invalid line',
        overridesPending: 'Overrides pending',
        resetKeyNotOverridden: 'Reset key is not currently overridden',
        sameAsCurrent: 'Same as current value',
        duplicateKeyUsesLine: 'duplicate key uses line {{line}}'
      }
    },
    fields: {
      leader: 'Leader',
      replicas: 'Replicas',
      isr: 'ISR',
      key: 'Key',
      currentValue: 'Current Value',
      nextValue: 'Next Value',
      source: 'Source',
      line: 'Line'
    }
  },
  messages: {
    browser: {
      partitionLabel: 'Partition {{partition}}',
      filterPlaceholder: 'Filter key/value/header',
      encoding: 'Encoding',
      copySuccess: '{{label}} copied',
      actions: {
        read: 'Read',
        liveTail: 'Live Tail',
        stopTail: 'Stop Tail',
        export: 'Export'
      },
      columns: {
        valueSize: 'Value Size'
      },
      tabs: {
        raw: 'Raw',
        decoded: 'Decoded',
        headers: 'Headers',
        base64: 'Base64'
      },
      copyLabels: {
        decodedValue: 'Decoded value',
        base64Value: 'Base64 value'
      },
      status: {
        summary: 'start {{start}}, end {{end}}, records {{records}}',
        shown: ', shown {{shown}}'
      },
      errors: {
        readFailed: 'Failed to read messages',
        liveTailStopped: 'Live tail stopped'
      }
    },
    search: {
      queryPlaceholder: 'Find in key/value/header/decoded',
      allPartitions: 'All partitions',
      actions: {
        start: 'Start'
      },
      progress: {
        scanned: 'scanned {{count}}',
        matched: 'matched {{count}}'
      },
      success: {
        started: 'Search started'
      },
      errors: {
        refreshFailed: 'Failed to refresh search task',
        startFailed: 'Failed to start search'
      }
    },
    import: {
      defaultPartition: 'Default partition',
      actions: {
        preview: 'Preview'
      },
      placeholders: {
        jsonl: '{"key":"user-1","value":{"name":"Ada"},"partition":0,"headers":{"traceId":"abc"}}\n{"key":"user-2","value":"plain text"}',
        csv: 'key,value,partition,headers\nuser-1,"{\"name\":\"Ada\"}",0,traceId=abc;source=csv',
        text: 'one message per line\nanother message'
      },
      columns: {
        line: 'Line',
        headers: 'Headers',
        error: 'Error'
      },
      result: {
        success: 'success {{count}}',
        failed: 'failed {{count}}',
        total: 'total {{count}}'
      },
      success: {
        imported: 'Imported {{count}} messages'
      },
      errors: {
        previewFailed: 'Failed to preview import',
        importFailed: 'Failed to import messages'
      }
    },
    preferences: {
      fields: {
        keyType: 'Key type',
        valueType: 'Value type',
        tailLimit: 'Tail limit'
      },
      contentTypes: {
        auto: 'Auto',
        raw: 'Raw',
        string: 'String',
        json: 'JSON',
        xml: 'XML',
        avro: 'Avro',
        json_schema: 'JSON Schema',
        protobuf: 'Protobuf'
      },
      description: 'These preferences are stored in the local YAML configuration and will be used as defaults for this topic.',
      success: {
        saved: 'Preferences saved'
      },
      errors: {
        saveFailed: 'Failed to save preferences'
      }
    }
  },
  producer: {
    drawerTitle: 'Produce to {{topic}}',
    fields: {
      headers: 'Headers'
    },
    placeholders: {
      headers: 'traceId=abc\nsource=manual'
    },
    actions: {
      produce: 'Produce'
    },
    success: {
      produced: 'Message produced'
    },
    errors: {
      produceFailed: 'Failed to produce message'
    }
  },
  consumerGroups: {
    title: 'Consumer Groups',
    description: '{{cluster}} consumer group offsets and lag.',
    searchPlaceholder: 'Search groups',
    detailSummary: '{{state}}, {{count}} members',
    activeMembersWarning: 'State {{state}}, active members {{count}}',
    actions: {
      resetOffsets: 'Reset Offsets',
      dryRun: 'Dry Run',
      executeReset: 'Execute Reset'
    },
    resetModal: {
      title: 'Reset offsets',
      titleForGroup: 'Reset offsets for {{group}}'
    },
    fields: {
      current: 'Current',
      end: 'End',
      group: 'Group',
      lag: 'Lag',
      lagAfter: 'Lag After',
      simple: 'Simple',
      state: 'State',
      target: 'Target',
      targetOffset: 'Target offset',
      timestampMs: 'Timestamp ms',
      topic: 'Topic',
      topicFilter: 'Topic filter'
    },
    placeholders: {
      partitions: '0,1,2'
    },
    boolean: {
      yes: 'yes',
      no: 'no'
    },
    empty: {
      selectGroup: 'Select a consumer group'
    },
    success: {
      offsetsReset: 'Offsets reset'
    },
    errors: {
      dryRunFailed: 'Dry-run failed',
      resetFailed: 'Offset reset failed'
    }
  },
  schema: {
    title: 'Schema Registry',
    description: '{{cluster}} schema subjects and versions.',
    searchPlaceholder: 'Search subjects',
    actions: {
      register: 'Schema'
    },
    registerModal: {
      title: 'Register Schema'
    },
    fields: {
      schema: 'Schema',
      schemaType: 'Schema Type',
      subject: 'Subject',
      version: 'Version'
    },
    empty: {
      selectSubject: 'Select a schema subject',
      selectVersion: 'Select a version'
    },
    success: {
      registered: 'Schema registered as version {{version}}'
    },
    errors: {
      loadVersionsFailed: 'Failed to load schema versions',
      registerFailed: 'Failed to register schema'
    }
  },
  connect: {
    title: 'Kafka Connect',
    description: '{{cluster}} connector status and configuration.',
    searchPlaceholder: 'Search connectors',
    actions: {
      create: 'Connector',
      pause: 'Pause',
      resume: 'Resume',
      restart: 'Restart'
    },
    tabs: {
      tasks: 'Tasks',
      status: 'Status',
      config: 'Config',
      info: 'Info'
    },
    createModal: {
      title: 'Create Connector'
    },
    detail: {
      ready: 'Connector detail',
      loading: 'Loading detail'
    },
    fields: {
      config: 'Config',
      connector: 'Connector',
      connectorClass: 'Connector Class',
      state: 'State',
      task: 'Task',
      tasks: 'Tasks',
      worker: 'Worker'
    },
    placeholders: {
      configExample: 'tasks.max=1\ntopics=input-topic',
      installedPlugin: 'Select installed plugin'
    },
    empty: {
      selectConnector: 'Select a connector'
    },
    success: {
      created: 'Connector created',
      pauseRequested: 'Connector pause requested',
      resumeRequested: 'Connector resume requested',
      restartRequested: 'Connector restart requested',
      taskRestartRequested: 'Task {{taskId}} restart requested'
    },
    errors: {
      createFailed: 'Failed to create connector',
      pauseFailed: 'Failed to pause connector',
      resumeFailed: 'Failed to resume connector',
      restartFailed: 'Failed to restart connector',
      taskRestartFailed: 'Failed to restart task'
    }
  },
  acl: {
    title: 'ACLs',
    titleSingular: 'ACL',
    description: '{{cluster}} access control rules.',
    searchPlaceholder: 'Filter ACLs',
    actions: {
      create: 'ACL'
    },
    createModal: {
      title: 'Create ACL'
    },
    fields: {
      operation: 'Operation',
      patternType: 'Pattern Type',
      permission: 'Permission',
      principal: 'Principal',
      resource: 'Resource',
      resourceName: 'Resource Name',
      resourceType: 'Resource Type'
    },
    placeholders: {
      host: '*',
      principal: 'User:alice',
      resourceName: 'topic-name, group-id, or kafka-cluster'
    },
    confirm: {
      delete: 'Delete this ACL?'
    },
    success: {
      created: 'ACL created',
      deleted: 'ACL deleted'
    },
    errors: {
      createFailed: 'Failed to create ACL',
      deleteFailed: 'Failed to delete ACL'
    }
  },
  broker: {
    title: 'Brokers',
    description: '{{cluster}} broker metadata and broker-level configuration.',
    searchPlaceholder: 'Filter configs',
    fields: {
      flags: 'Flags',
      port: 'Port',
      rack: 'Rack',
      source: 'Source'
    },
    tags: {
      readOnly: 'read-only',
      secret: 'secret',
      sensitive: 'sensitive'
    }
  }
} as const;

export default enUS;
