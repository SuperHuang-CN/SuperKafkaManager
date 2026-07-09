package cn.superhuang.superops.kafka.manager.system;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.flywaydb.core.Flyway;
import org.springframework.stereotype.Service;

@Service
public class SystemDatabaseService {
    private final SwitchableDataSource dataSource;
    private final SystemDatabaseProperties properties;
    private final ObjectMapper objectMapper;
    private SystemDatabaseRuntimeConfig activeConfig;

    public SystemDatabaseService(
            SwitchableDataSource dataSource,
            SystemDatabaseProperties properties,
            ObjectMapper objectMapper
    ) {
        this.dataSource = dataSource;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void initialize() throws IOException {
        Optional<SystemDatabaseRuntimeConfig> runtimeConfig = readRuntimeConfig();
        Optional<SystemDatabaseRuntimeConfig> envConfig = envRuntimeConfig();
        if (envConfig.isPresent()) {
            switchTo(envConfig.get(), true);
            return;
        }
        if (runtimeConfig.isPresent()) {
            switchTo(runtimeConfig.get(), true);
        }
    }

    public boolean configured() {
        return activeConfig != null;
    }

    public SystemDatabaseRuntimeConfig activeConfig() {
        return activeConfig;
    }

    public synchronized SystemDatabaseRuntimeConfig configure(SystemDatabaseRuntimeConfig config) throws IOException {
        switchTo(config, true);
        writeRuntimeConfig(config);
        return config;
    }

    public boolean test(SystemDatabaseRuntimeConfig config) {
        try (HikariDataSource test = hikari(config);
             Connection connection = test.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            return meta.getDatabaseProductName() != null;
        } catch (Exception ex) {
            return false;
        }
    }

    public void migrate() {
        if (activeConfig == null) {
            return;
        }
        Flyway.configure()
                .dataSource(dataSource)
                .locations(migrationLocation(activeConfig.type()))
                .baselineOnMigrate(true)
                .load()
                .migrate();
    }

    public Map<String, Object> status(boolean initialized) {
        Optional<SystemDatabaseRuntimeConfig> envConfig = envRuntimeConfig();
        Optional<SystemDatabaseRuntimeConfig> fileConfig = readRuntimeConfig();
        return Map.of(
                "storageConfigured", configured(),
                "initialized", initialized,
                "source", envConfig.isPresent() ? "ENV" : (fileConfig.isPresent() ? "CONFIG_FILE" : "UNCONFIGURED"),
                "providerInferred", envConfig.isPresent()
                        ? firstEnv("SUPER_KAFKA_MANAGER_DATABASE_PROVIDER", "DATABASE_PROVIDER") == null
                        : (fileConfig.isPresent() && fileProviderInferred()),
                "storage", mask(activeConfig == null ? defaultLocalConfig() : activeConfig),
                "capabilities", Map.of(
                        "localProviders", List.of("H2"),
                        "remoteProviders", List.of("POSTGRESQL", "MYSQL", "MARIADB", "KINGBASE", "HIGHGO", "DAMENG"),
                        "canChangeStorageBeforeInit", envConfig.isEmpty()
                )
        );
    }

    public Map<String, Object> options() {
        return Map.of(
                "localProviders", List.of("H2"),
                "remoteProviders", List.of("POSTGRESQL", "MYSQL", "MARIADB", "KINGBASE", "HIGHGO", "DAMENG"),
                "providers", List.of(
                        provider("H2", "LOCAL", "H2", null, true),
                        provider("POSTGRESQL", "REMOTE", "PostgreSQL", 5432, true),
                        provider("MYSQL", "REMOTE", "MySQL", 3306, true),
                        provider("MARIADB", "REMOTE", "MariaDB", 3306, true),
                        provider("KINGBASE", "REMOTE", "Kingbase", 54321, true),
                        provider("HIGHGO", "REMOTE", "HighGo", 5866, true),
                        provider("DAMENG", "REMOTE", "Dameng", 5236, true)
                ),
                "defaults", Map.of(
                        "local", Map.of("provider", "H2", "path", properties.getLocalPath()),
                        "remote", Map.of("provider", "POSTGRESQL", "port", 5432, "sslMode", "prefer")
                )
        );
    }

    public Map<String, Object> testSetup(SystemDatabaseSetupRequest request) {
        SystemDatabaseRuntimeConfig config = fromSetup(request);
        try (HikariDataSource test = hikari(config);
             Connection connection = test.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            return Map.of(
                    "success", true,
                    "message", "连接成功",
                    "productName", meta.getDatabaseProductName(),
                    "productVersion", meta.getDatabaseProductVersion(),
                    "normalized", mask(config)
            );
        } catch (Exception ex) {
            throw new IllegalArgumentException("连接失败：" + ex.getMessage(), ex);
        }
    }

    public synchronized SystemDatabaseRuntimeConfig configure(SystemDatabaseSetupRequest request) throws IOException {
        return configure(fromSetup(request));
    }

    private void switchTo(SystemDatabaseRuntimeConfig config, boolean migrate) {
        dataSource.switchTo(hikari(config));
        activeConfig = config;
        if (migrate) {
            migrate();
        }
    }

    private HikariDataSource hikari(SystemDatabaseRuntimeConfig config) {
        prepareLocalDatabasePath(config);
        HikariConfig hikari = new HikariConfig();
        hikari.setJdbcUrl(config.jdbcUrl());
        hikari.setUsername(config.username());
        hikari.setPassword(config.password());
        hikari.setDriverClassName(config.driverClassName());
        hikari.setPoolName("super-kafka-manager-system");
        hikari.setMaximumPoolSize(5);
        hikari.setMinimumIdle(1);
        hikari.setConnectionTimeout(10_000);
        return new HikariDataSource(hikari);
    }

    private void prepareLocalDatabasePath(SystemDatabaseRuntimeConfig config) {
        if (!isLocal(config.type())) {
            return;
        }
        String prefix = "jdbc:h2:file:";
        if (!config.jdbcUrl().startsWith(prefix)) {
            return;
        }
        String path = config.jdbcUrl().substring(prefix.length()).split(";", 2)[0];
        Path parent = Path.of(path).toAbsolutePath().getParent();
        if (parent == null) {
            return;
        }
        try {
            Files.createDirectories(parent);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to create local system database directory: " + parent, ex);
        }
    }

    private Optional<SystemDatabaseRuntimeConfig> readRuntimeConfig() {
        Path path = configPath();
        if (!Files.exists(path)) {
            return Optional.empty();
        }
        try {
            JsonNode root = objectMapper.readTree(path.toFile());
            if (root.has("provider") || root.has("url") || root.has("mode")) {
                return Optional.of(runtimeFromBootstrap(root));
            }
            return Optional.of(objectMapper.treeToValue(root, SystemDatabaseRuntimeConfig.class));
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read system database config: " + path, ex);
        }
    }

    private void writeRuntimeConfig(SystemDatabaseRuntimeConfig config) throws IOException {
        Path path = configPath();
        Files.createDirectories(path.getParent());
        objectMapper.writerWithDefaultPrettyPrinter().writeValue(path.toFile(), bootstrapConfig(config));
    }

    private Path configPath() {
        return Path.of(properties.getConfigPath());
    }

    private SystemDatabaseRuntimeConfig defaultLocalConfig() {
        String localPath = properties.getLocalPath();
        return new SystemDatabaseRuntimeConfig(
                SystemDatabaseType.H2,
                "jdbc:h2:file:" + localPath + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
                "super_kafka_manager",
                "super_kafka_manager",
                "org.h2.Driver"
        );
    }

    private Map<String, Object> bootstrapConfig(SystemDatabaseRuntimeConfig config) {
        Map<String, Object> storage = new LinkedHashMap<>();
        storage.put("version", 1);
        storage.put("mode", isLocal(config.type()) ? "LOCAL" : "REMOTE");
        storage.put("provider", publicProvider(config.type()));
        storage.put("url", config.jdbcUrl());
        if (config.username() != null) {
            storage.put("username", config.username());
        }
        if (config.password() != null) {
            storage.put("password", config.password());
        }
        storage.put("driverClassName", config.driverClassName());
        return storage;
    }

    private SystemDatabaseRuntimeConfig runtimeFromBootstrap(JsonNode root) {
        String provider = text(root, "provider");
        String url = text(root, "url");
        String candidateUrl = url == null ? text(root, "jdbcUrl") : url;
        SystemDatabaseType type = provider == null
                ? (root.has("local") ? SystemDatabaseType.H2 : typeFromUrl(candidateUrl))
                : typeFromProvider(provider);
        if (url == null || url.isBlank()) {
            url = text(root, "jdbcUrl");
        }
        if ((url == null || url.isBlank()) && isLocal(type)) {
            JsonNode local = root.get("local");
            String path = local == null ? null : text(local, "path");
            url = "jdbc:h2:file:" + (path == null || path.isBlank() ? properties.getLocalPath() : path)
                    + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH";
        }
        if (url == null || url.isBlank()) {
            JsonNode remote = root.get("remote");
            String host = remote == null ? "localhost" : Optional.ofNullable(text(remote, "host")).orElse("localhost");
            int port = remote == null || remote.get("port") == null ? defaultPort(type) : remote.get("port").asInt(defaultPort(type));
            String database = remote == null ? "" : Optional.ofNullable(text(remote, "database")).orElse("");
            url = jdbcUrl(type, host, port, database);
        }
        return new SystemDatabaseRuntimeConfig(
                isLocal(type) ? SystemDatabaseType.H2 : type,
                normalizeJdbcUrl(type, url),
                Optional.ofNullable(text(root, "username")).orElseGet(() -> nestedText(root, "remote", "username")),
                Optional.ofNullable(text(root, "password")).orElseGet(() -> nestedText(root, "remote", "password")),
                Optional.ofNullable(text(root, "driverClassName")).orElseGet(() -> driverFor(type))
        );
    }

    private boolean fileProviderInferred() {
        Path path = configPath();
        if (!Files.exists(path)) {
            return false;
        }
        try {
            JsonNode root = objectMapper.readTree(path.toFile());
            return !root.hasNonNull("provider") && (root.hasNonNull("url") || root.hasNonNull("jdbcUrl"));
        } catch (IOException ex) {
            return false;
        }
    }

    private Optional<SystemDatabaseRuntimeConfig> envRuntimeConfig() {
        String providerValue = firstEnv("SUPER_KAFKA_MANAGER_DATABASE_PROVIDER", "DATABASE_PROVIDER");
        String rawUrl = firstEnv("SUPER_KAFKA_MANAGER_DATABASE_URL", "DATABASE_URL");
        if ((providerValue == null || providerValue.isBlank()) && (rawUrl == null || rawUrl.isBlank())) {
            return Optional.empty();
        }
        SystemDatabaseType type = providerValue == null ? typeFromUrl(rawUrl) : typeFromProvider(providerValue);
        if (rawUrl == null || rawUrl.isBlank()) {
            if (!isLocal(type)) {
                throw new IllegalStateException("DATABASE_URL is required when DATABASE_PROVIDER=" + publicProvider(type));
            }
            rawUrl = defaultLocalConfig().jdbcUrl();
        }
        assertProviderUrlMatch(type, rawUrl, providerValue == null);
        String jdbcUrl = normalizeJdbcUrl(type, rawUrl);
        return Optional.of(new SystemDatabaseRuntimeConfig(
                type,
                jdbcUrl,
                firstEnv("SUPER_KAFKA_MANAGER_DATABASE_USERNAME", "DATABASE_USERNAME"),
                firstEnv("SUPER_KAFKA_MANAGER_DATABASE_PASSWORD", "DATABASE_PASSWORD"),
                driverFor(type)
        ));
    }

    private SystemDatabaseRuntimeConfig fromSetup(SystemDatabaseSetupRequest request) {
        SystemDatabaseType type = request.provider();
        if (type == null) {
            throw new IllegalArgumentException("请明确选择系统存储数据库类型");
        }
        if (isLocal(type)) {
            String path = request.local() == null || request.local().path() == null || request.local().path().isBlank()
                    ? properties.getLocalPath()
                    : request.local().path();
            return new SystemDatabaseRuntimeConfig(
                    SystemDatabaseType.H2,
                    "jdbc:h2:file:" + path + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
                    "super_kafka_manager",
                    "super_kafka_manager",
                    "org.h2.Driver"
            );
        }
        SystemDatabaseSetupRequest.Remote remote = request.remote();
        String host = remote == null || remote.host() == null || remote.host().isBlank() ? "localhost" : remote.host();
        int port = remote == null || remote.port() == null ? defaultPort(type) : remote.port();
        String database = remote == null || remote.database() == null ? "" : remote.database();
        String username = remote == null ? null : remote.username();
        String password = remote == null ? null : remote.password();
        return new SystemDatabaseRuntimeConfig(type, jdbcUrl(type, host, port, database), username, password, driverFor(type));
    }

    private String jdbcUrl(SystemDatabaseType type, String host, int port, String database) {
        return switch (type) {
            case MYSQL -> "jdbc:mysql://" + host + ":" + port + "/" + database + "?useUnicode=true&characterEncoding=utf8&useSSL=false&allowPublicKeyRetrieval=true";
            case MARIADB -> "jdbc:mariadb://" + host + ":" + port + "/" + database;
            case KINGBASE -> "jdbc:kingbase8://" + host + ":" + port + "/" + database;
            case HIGHGO -> "jdbc:highgo://" + host + ":" + port + "/" + database;
            case DAMENG -> "jdbc:dm://" + host + ":" + port + "/" + database;
            case POSTGRESQL -> "jdbc:postgresql://" + host + ":" + port + "/" + database;
            case H2, LOCAL -> throw new IllegalArgumentException("H2 does not use remote JDBC URL");
        };
    }

    private String driverFor(SystemDatabaseType type) {
        return switch (type) {
            case H2, LOCAL -> "org.h2.Driver";
            case MYSQL -> "com.mysql.cj.jdbc.Driver";
            case MARIADB -> "org.mariadb.jdbc.Driver";
            case KINGBASE -> "com.kingbase8.Driver";
            case HIGHGO -> "com.highgo.jdbc.Driver";
            case DAMENG -> "dm.jdbc.driver.DmDriver";
            case POSTGRESQL -> "org.postgresql.Driver";
        };
    }

    private int defaultPort(SystemDatabaseType type) {
        return switch (type) {
            case MYSQL, MARIADB -> 3306;
            case KINGBASE -> 54321;
            case HIGHGO -> 5866;
            case DAMENG -> 5236;
            default -> 5432;
        };
    }

    private String migrationLocation(SystemDatabaseType type) {
        return switch (type) {
            case H2, LOCAL -> "classpath:db/migration/h2";
            case MYSQL, MARIADB -> "classpath:db/migration/mysql";
            case DAMENG -> "classpath:db/migration/dameng";
            case POSTGRESQL, KINGBASE, HIGHGO -> "classpath:db/migration/postgresql";
        };
    }

    private SystemDatabaseType typeFromProvider(String provider) {
        String normalized = provider.trim().toUpperCase();
        if ("LOCAL".equals(normalized)) {
            return SystemDatabaseType.H2;
        }
        if ("POSTGRES".equals(normalized)) {
            return SystemDatabaseType.POSTGRESQL;
        }
        return SystemDatabaseType.valueOf(normalized);
    }

    private SystemDatabaseType typeFromUrl(String url) {
        if (url == null || url.isBlank()) return SystemDatabaseType.POSTGRESQL;
        if (url.startsWith("jdbc:h2:") || url.startsWith("file:")) return SystemDatabaseType.H2;
        if (url.startsWith("jdbc:mysql:") || url.startsWith("mysql:")) return SystemDatabaseType.MYSQL;
        if (url.startsWith("jdbc:mariadb:") || url.startsWith("mariadb:")) return SystemDatabaseType.MARIADB;
        if (url.startsWith("jdbc:kingbase8:") || url.startsWith("kingbase:")) return SystemDatabaseType.KINGBASE;
        if (url.startsWith("jdbc:highgo:") || url.startsWith("highgo:")) return SystemDatabaseType.HIGHGO;
        if (url.startsWith("jdbc:dm:") || url.startsWith("dm:")) return SystemDatabaseType.DAMENG;
        return SystemDatabaseType.POSTGRESQL;
    }

    private String normalizeJdbcUrl(SystemDatabaseType type, String url) {
        if (url.startsWith("jdbc:")) {
            return url;
        }
        if (isLocal(type) && url.startsWith("file:")) {
            return "jdbc:h2:" + url + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH";
        }
        if (type == SystemDatabaseType.POSTGRESQL && url.startsWith("postgres://")) {
            return "jdbc:postgresql://" + url.substring("postgres://".length());
        }
        if (type == SystemDatabaseType.POSTGRESQL && url.startsWith("postgresql://")) {
            return "jdbc:" + url;
        }
        if (type == SystemDatabaseType.MYSQL && url.startsWith("mysql://")) {
            return "jdbc:" + url;
        }
        if (type == SystemDatabaseType.MARIADB && url.startsWith("mariadb://")) {
            return "jdbc:" + url;
        }
        if (type == SystemDatabaseType.KINGBASE && url.startsWith("kingbase://")) {
            return "jdbc:kingbase8://" + url.substring("kingbase://".length());
        }
        if (type == SystemDatabaseType.HIGHGO && url.startsWith("highgo://")) {
            return "jdbc:" + url;
        }
        if (type == SystemDatabaseType.DAMENG && url.startsWith("dm://")) {
            return "jdbc:" + url;
        }
        return url;
    }

    private void assertProviderUrlMatch(SystemDatabaseType provider, String url, boolean inferred) {
        if (inferred || url == null || url.isBlank()) {
            return;
        }
        SystemDatabaseType actual = typeFromUrl(url);
        if (actual != provider && !(isLocal(actual) && isLocal(provider))) {
            throw new IllegalStateException("DATABASE_PROVIDER=" + publicProvider(provider) + " 与 DATABASE_URL 类型不一致：" + url);
        }
    }

    private boolean isLocal(SystemDatabaseType type) {
        return type == SystemDatabaseType.H2 || type == SystemDatabaseType.LOCAL;
    }

    private String publicProvider(SystemDatabaseType type) {
        return isLocal(type) ? "H2" : type.name();
    }

    private Map<String, Object> mask(SystemDatabaseRuntimeConfig config) {
        return Map.of(
                "mode", isLocal(config.type()) ? "LOCAL" : "REMOTE",
                "provider", publicProvider(config.type()),
                "displayName", isLocal(config.type()) ? "Local H2" : config.type().name(),
                "jdbcUrl", config.jdbcUrl(),
                "username", config.username() == null ? "" : config.username(),
                "passwordSet", config.password() != null && !config.password().isBlank(),
                "masked", true
        );
    }

    private Map<String, Object> provider(String provider, String mode, String label, Integer defaultPort, boolean available) {
        return Map.of(
                "provider", provider,
                "mode", mode,
                "label", label,
                "defaultPort", defaultPort == null ? "" : defaultPort,
                "available", available
        );
    }

    private String firstEnv(String... names) {
        for (String name : names) {
            String value = System.getenv(name);
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    private String text(JsonNode node, String field) {
        JsonNode value = node == null ? null : node.get(field);
        if (value == null || value.isNull()) {
            return null;
        }
        String text = value.asText();
        return text == null || text.isBlank() ? null : text;
    }

    private String nestedText(JsonNode node, String parent, String field) {
        JsonNode child = node == null ? null : node.get(parent);
        return text(child, field);
    }

    public record SystemDatabaseSetupRequest(String mode, SystemDatabaseType provider, Local local, Remote remote) {
        public record Local(String path) {}
        public record Remote(String host, Integer port, String database, String schema, String username, String password, String sslMode) {}
    }
}
