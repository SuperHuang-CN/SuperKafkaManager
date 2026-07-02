package cn.superhuang.superops.kafka.manager.config;

import cn.superhuang.superops.kafka.manager.config.model.AppConfig;
import cn.superhuang.superops.kafka.manager.config.model.ClusterProfile;
import cn.superhuang.superops.kafka.manager.config.model.ConnectProfile;
import cn.superhuang.superops.kafka.manager.config.model.SchemaRegistryProfile;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.function.UnaryOperator;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
public class ConfigStore {
    private final Path configPath;
    private final Path legacyDefaultConfigPath;
    private final boolean migrateLegacyDefaultConfig;
    private final ObjectMapper mapper;
    private final SecretCryptoService cryptoService;
    private volatile AppConfig currentConfig;

    public ConfigStore(Environment environment, SecretCryptoService cryptoService) {
        Path defaultConfigPath = Path.of(System.getProperty("user.home"), ".super-kafka-manager", "config.yaml");
        String configuredPath = firstText(
                environment.getProperty("super.config-path"),
                environment.getProperty("awalon.config-path"));
        this.configPath = Path.of(configuredPath != null ? configuredPath : defaultConfigPath.toString()).toAbsolutePath();
        this.legacyDefaultConfigPath = Path.of(System.getProperty("user.home"), ".awalon-kafka-manager", "config.yaml")
                .toAbsolutePath();
        this.migrateLegacyDefaultConfig = configuredPath == null;
        this.mapper = new ObjectMapper(new YAMLFactory()).findAndRegisterModules();
        this.cryptoService = cryptoService;
    }

    @PostConstruct
    public void init() throws IOException {
        migrateLegacyDefaultConfigIfNeeded();
        Files.createDirectories(configPath.getParent());
        if (Files.exists(configPath)) {
            currentConfig = mapper.readValue(configPath.toFile(), AppConfig.class);
            if (normalize(currentConfig)) {
                save(currentConfig);
            }
        } else {
            currentConfig = createDefaultConfig();
            save(currentConfig);
        }
    }

    public Path getConfigPath() {
        return configPath;
    }

    public AppConfig getConfig() {
        return currentConfig;
    }

    public synchronized AppConfig update(UnaryOperator<AppConfig> updater) {
        AppConfig next = updater.apply(currentConfig);
        normalize(next);
        save(next);
        currentConfig = next;
        return currentConfig;
    }

    public Optional<ClusterProfile> findCluster(String clusterId) {
        return currentConfig.getClusters().stream()
                .filter(cluster -> cluster.getId().equals(clusterId))
                .findFirst();
    }

    public Optional<SchemaRegistryProfile> findSchemaRegistry(String clusterId) {
        return currentConfig.getSchemaRegistries().stream()
                .filter(profile -> clusterId.equals(profile.getClusterId()))
                .findFirst();
    }

    public Optional<ConnectProfile> findConnect(String clusterId) {
        return currentConfig.getConnectClusters().stream()
                .filter(profile -> clusterId.equals(profile.getClusterId()))
                .findFirst();
    }

    public List<ClusterProfile> listClusters() {
        return currentConfig.getClusters().stream()
                .sorted(Comparator.comparing(ClusterProfile::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private AppConfig createDefaultConfig() {
        AppConfig config = new AppConfig();
        normalize(config);
        return config;
    }

    private void migrateLegacyDefaultConfigIfNeeded() throws IOException {
        if (!migrateLegacyDefaultConfig || Files.exists(configPath) || !Files.exists(legacyDefaultConfigPath)) {
            return;
        }
        Files.createDirectories(configPath.getParent());
        Files.copy(legacyDefaultConfigPath, configPath, StandardCopyOption.COPY_ATTRIBUTES);
    }

    private String firstText(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    private boolean normalize(AppConfig config) {
        boolean changed = false;
        if (config.getConnectionGroups() == null) {
            config.setConnectionGroups(null);
            changed = true;
        }
        if (config.getTopicFolders() == null) {
            config.setTopicFolders(null);
            changed = true;
        }
        if (config.getTopicPreferences() == null) {
            config.setTopicPreferences(null);
            changed = true;
        }
        if (config.getSecurity().getJwtSecret().isBlank()) {
            config.getSecurity().setJwtSecret(randomSecret(48));
            changed = true;
        }
        if (config.getSecurity().getSecretKey().isBlank()) {
            config.getSecurity().setSecretKey(randomSecret(32));
            changed = true;
        }
        changed = encryptSensitiveProperties(config) || changed;
        return changed;
    }

    private boolean encryptSensitiveProperties(AppConfig config) {
        String secretKey = config.getSecurity().getSecretKey();
        boolean changed = false;
        for (var cluster : config.getClusters()) {
            var encrypted = cryptoService.encryptSensitiveMap(cluster.getProperties(), secretKey);
            if (!encrypted.equals(cluster.getProperties())) {
                cluster.setProperties(encrypted);
                changed = true;
            }
        }
        for (var registry : config.getSchemaRegistries()) {
            var encrypted = cryptoService.encryptSensitiveMap(registry.getProperties(), secretKey);
            if (!encrypted.equals(registry.getProperties())) {
                registry.setProperties(encrypted);
                changed = true;
            }
        }
        for (var connect : config.getConnectClusters()) {
            var encrypted = cryptoService.encryptSensitiveMap(connect.getProperties(), secretKey);
            if (!encrypted.equals(connect.getProperties())) {
                connect.setProperties(encrypted);
                changed = true;
            }
        }
        return changed;
    }

    private void save(AppConfig config) {
        try {
            Files.createDirectories(configPath.getParent());
            if (Files.exists(configPath)) {
                Files.copy(configPath, configPath.resolveSibling(configPath.getFileName() + ".bak"),
                        StandardCopyOption.REPLACE_EXISTING);
            }
            Path temp = Files.createTempFile(configPath.getParent(), "config", ".tmp");
            mapper.writerWithDefaultPrettyPrinter().writeValue(temp.toFile(), config);
            Files.move(temp, configPath, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to write config file " + configPath, ex);
        }
    }

    private String randomSecret(int bytes) {
        byte[] random = new byte[bytes];
        new SecureRandom().nextBytes(random);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(random);
    }
}
