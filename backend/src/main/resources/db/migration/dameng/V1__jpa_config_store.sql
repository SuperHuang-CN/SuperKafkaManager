CREATE TABLE security_settings (
    id VARCHAR(40) PRIMARY KEY,
    jwt_secret CLOB NOT NULL,
    secret_key CLOB NOT NULL,
    session_expire_minutes BIGINT NOT NULL DEFAULT 720,
    allow_dangerous_operations BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE app_user (
    id VARCHAR(80) PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    display_name VARCHAR(160) NOT NULL,
    locale VARCHAR(20) NOT NULL DEFAULT 'zh-CN',
    password_hash CLOB NOT NULL,
    role VARCHAR(40) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    built_in BOOLEAN NOT NULL DEFAULT FALSE,
    failed_login_count INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMP,
    password_changed_at TIMESTAMP,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(80),
    updated_at TIMESTAMP,
    updated_by VARCHAR(80)
);

CREATE TABLE connection_group (
    id VARCHAR(80) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    description CLOB,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE kafka_cluster (
    id VARCHAR(80) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    environment VARCHAR(40) NOT NULL DEFAULT 'dev',
    group_id VARCHAR(80),
    bootstrap_servers VARCHAR(1000) NOT NULL,
    properties_json CLOB NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE schema_registry_profile (
    id VARCHAR(80) PRIMARY KEY,
    cluster_id VARCHAR(80) NOT NULL,
    name VARCHAR(160) NOT NULL,
    group_id VARCHAR(80),
    url VARCHAR(1000) NOT NULL,
    properties_json CLOB NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE kafka_connect_profile (
    id VARCHAR(80) PRIMARY KEY,
    cluster_id VARCHAR(80) NOT NULL,
    name VARCHAR(160) NOT NULL,
    group_id VARCHAR(80),
    url VARCHAR(1000) NOT NULL,
    properties_json CLOB NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE topic_folder (
    id VARCHAR(80) PRIMARY KEY,
    cluster_id VARCHAR(80) NOT NULL,
    name VARCHAR(160) NOT NULL,
    mode VARCHAR(40) NOT NULL DEFAULT 'PREFIX',
    pattern CLOB NOT NULL,
    topics_json CLOB NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE topic_preference (
    pref_key VARCHAR(600) PRIMARY KEY,
    cluster_id VARCHAR(80) NOT NULL,
    topic_name VARCHAR(500) NOT NULL,
    key_content_type VARCHAR(40) NOT NULL DEFAULT 'auto',
    value_content_type VARCHAR(40) NOT NULL DEFAULT 'auto',
    live_tail_limit INTEGER NOT NULL DEFAULT 100,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE operation_log (
    id VARCHAR(36) PRIMARY KEY,
    logged_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    username VARCHAR(80) NOT NULL,
    action VARCHAR(80) NOT NULL,
    cluster_id VARCHAR(80),
    topic VARCHAR(500),
    detail CLOB
);
