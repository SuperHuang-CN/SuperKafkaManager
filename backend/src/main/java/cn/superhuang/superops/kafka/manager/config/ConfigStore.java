package cn.superhuang.superops.kafka.manager.config;

import cn.superhuang.superops.kafka.manager.config.model.AdminConfig;
import cn.superhuang.superops.kafka.manager.config.model.AppConfig;
import cn.superhuang.superops.kafka.manager.config.model.AppUserConfig;
import cn.superhuang.superops.kafka.manager.config.model.ClusterProfile;
import cn.superhuang.superops.kafka.manager.config.model.ConnectProfile;
import cn.superhuang.superops.kafka.manager.config.model.ConnectionGroup;
import cn.superhuang.superops.kafka.manager.config.model.SchemaRegistryProfile;
import cn.superhuang.superops.kafka.manager.config.model.SecuritySettings;
import cn.superhuang.superops.kafka.manager.config.model.TopicFolder;
import cn.superhuang.superops.kafka.manager.config.model.TopicPreference;
import cn.superhuang.superops.kafka.manager.config.persistence.AppUserEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.AppUserRepository;
import cn.superhuang.superops.kafka.manager.config.persistence.ClusterProfileEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.ClusterProfileRepository;
import cn.superhuang.superops.kafka.manager.config.persistence.ConnectProfileEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.ConnectProfileRepository;
import cn.superhuang.superops.kafka.manager.config.persistence.ConnectionGroupEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.ConnectionGroupRepository;
import cn.superhuang.superops.kafka.manager.config.persistence.SchemaRegistryProfileEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.SchemaRegistryProfileRepository;
import cn.superhuang.superops.kafka.manager.config.persistence.SecuritySettingsEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.SecuritySettingsRepository;
import cn.superhuang.superops.kafka.manager.config.persistence.TopicFolderEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.TopicFolderRepository;
import cn.superhuang.superops.kafka.manager.config.persistence.TopicPreferenceEntity;
import cn.superhuang.superops.kafka.manager.config.persistence.TopicPreferenceRepository;
import cn.superhuang.superops.kafka.manager.system.SystemDatabaseService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.UnaryOperator;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.context.annotation.DependsOn;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Component
@DependsOn("systemDatabaseService")
public class ConfigStore {
    private static final String SECURITY_ID = "default";
    private static final String SUPER_ADMIN = "SUPER_ADMIN";
    private static final TypeReference<LinkedHashMap<String, String>> STRING_MAP_TYPE = new TypeReference<>() {
    };
    private static final TypeReference<ArrayList<String>> STRING_LIST_TYPE = new TypeReference<>() {
    };

    private final SecretCryptoService cryptoService;
    private final SystemDatabaseService systemDatabaseService;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;
    @PersistenceContext
    private EntityManager entityManager;
    private final SecuritySettingsRepository securityRepository;
    private final AppUserRepository userRepository;
    private final ConnectionGroupRepository groupRepository;
    private final ClusterProfileRepository clusterRepository;
    private final SchemaRegistryProfileRepository schemaRegistryRepository;
    private final ConnectProfileRepository connectRepository;
    private final TopicFolderRepository topicFolderRepository;
    private final TopicPreferenceRepository topicPreferenceRepository;

    public ConfigStore(
            SecretCryptoService cryptoService,
            SystemDatabaseService systemDatabaseService,
            ObjectMapper objectMapper,
            TransactionTemplate transactionTemplate,
            SecuritySettingsRepository securityRepository,
            AppUserRepository userRepository,
            ConnectionGroupRepository groupRepository,
            ClusterProfileRepository clusterRepository,
            SchemaRegistryProfileRepository schemaRegistryRepository,
            ConnectProfileRepository connectRepository,
            TopicFolderRepository topicFolderRepository,
            TopicPreferenceRepository topicPreferenceRepository
    ) {
        this.cryptoService = cryptoService;
        this.systemDatabaseService = systemDatabaseService;
        this.objectMapper = objectMapper;
        this.transactionTemplate = transactionTemplate;
        this.securityRepository = securityRepository;
        this.userRepository = userRepository;
        this.groupRepository = groupRepository;
        this.clusterRepository = clusterRepository;
        this.schemaRegistryRepository = schemaRegistryRepository;
        this.connectRepository = connectRepository;
        this.topicFolderRepository = topicFolderRepository;
        this.topicPreferenceRepository = topicPreferenceRepository;
    }

    @PostConstruct
    public void init() {
        if (!systemDatabaseService.configured()) {
            return;
        }
        AppConfig config = readConfig();
        if (normalize(config)) {
            transactionTemplate.executeWithoutResult(status -> saveConfig(config));
        }
    }

    @Transactional(readOnly = true)
    public AppConfig getConfig() {
        return readConfig();
    }

    @Transactional
    public synchronized AppConfig update(UnaryOperator<AppConfig> updater) {
        AppConfig current = readConfig();
        AppConfig next = updater.apply(current);
        if (next == null) {
            next = current;
        }
        normalize(next);
        saveConfig(next);
        return next;
    }

    @Transactional(readOnly = true)
    public Optional<ClusterProfile> findCluster(String clusterId) {
        return getConfig().getClusters().stream()
                .filter(cluster -> cluster.getId().equals(clusterId))
                .findFirst();
    }

    @Transactional(readOnly = true)
    public Optional<SchemaRegistryProfile> findSchemaRegistry(String clusterId) {
        return getConfig().getSchemaRegistries().stream()
                .filter(profile -> clusterId.equals(profile.getClusterId()))
                .findFirst();
    }

    @Transactional(readOnly = true)
    public Optional<ConnectProfile> findConnect(String clusterId) {
        return getConfig().getConnectClusters().stream()
                .filter(profile -> clusterId.equals(profile.getClusterId()))
                .findFirst();
    }

    @Transactional(readOnly = true)
    public List<ClusterProfile> listClusters() {
        return getConfig().getClusters().stream()
                .sorted(Comparator.comparing(ClusterProfile::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private AppConfig readConfig() {
        AppConfig config = new AppConfig();
        config.setSecurity(securityRepository.findById(SECURITY_ID)
                .map(this::toModel)
                .orElseGet(SecuritySettings::new));
        config.setUsers(new ArrayList<>(userRepository.findAllByOrderByCreatedAtAsc().stream().map(this::toModel).toList()));
        config.setConnectionGroups(new ArrayList<>(groupRepository.findAllByOrderBySortOrderAscNameAsc().stream().map(this::toModel).toList()));
        config.setClusters(new ArrayList<>(clusterRepository.findAllByOrderBySortOrderAscNameAsc().stream().map(this::toModel).toList()));
        config.setSchemaRegistries(new ArrayList<>(schemaRegistryRepository.findAllByOrderBySortOrderAscNameAsc().stream().map(this::toModel).toList()));
        config.setConnectClusters(new ArrayList<>(connectRepository.findAllByOrderBySortOrderAscNameAsc().stream().map(this::toModel).toList()));
        config.setTopicFolders(new ArrayList<>(topicFolderRepository.findAllByOrderBySortOrderAscNameAsc().stream().map(this::toModel).toList()));
        config.setTopicPreferences(readTopicPreferences());
        config.setAdmin(adminFromUsers(config.getUsers()));
        return config;
    }

    private Map<String, TopicPreference> readTopicPreferences() {
        LinkedHashMap<String, TopicPreference> preferences = new LinkedHashMap<>();
        topicPreferenceRepository.findAllByOrderByPrefKeyAsc()
                .forEach(entity -> preferences.put(entity.getPrefKey(), toModel(entity)));
        return preferences;
    }

    private void saveConfig(AppConfig config) {
        Instant now = Instant.now();
        saveSecurity(config.getSecurity(), now);
        replaceUsers(config.getUsers(), now);
        replaceGroups(config.getConnectionGroups(), now);
        replaceClusters(config.getClusters(), now);
        replaceSchemaRegistries(config.getSchemaRegistries(), now);
        replaceConnectProfiles(config.getConnectClusters(), now);
        replaceTopicFolders(config.getTopicFolders(), now);
        replaceTopicPreferences(config.getTopicPreferences(), now);
    }

    private void saveSecurity(SecuritySettings settings, Instant now) {
        SecuritySettingsEntity entity = new SecuritySettingsEntity();
        entity.setId(SECURITY_ID);
        entity.setJwtSecret(settings.getJwtSecret());
        entity.setSecretKey(settings.getSecretKey());
        entity.setSessionExpireMinutes(settings.getSessionExpireMinutes());
        entity.setAllowDangerousOperations(settings.isAllowDangerousOperations());
        entity.setUpdatedAt(now);
        securityRepository.save(entity);
    }

    private void replaceUsers(List<AppUserConfig> users, Instant now) {
        replaceRows(userRepository, indexed(users, (user, index) -> toEntity(user, now)));
    }

    private void replaceGroups(List<ConnectionGroup> groups, Instant now) {
        replaceRows(groupRepository, indexed(groups, (group, index) -> toEntity(group, index, now)));
    }

    private void replaceClusters(List<ClusterProfile> clusters, Instant now) {
        replaceRows(clusterRepository, indexed(clusters, (cluster, index) -> toEntity(cluster, index, now)));
    }

    private void replaceSchemaRegistries(List<SchemaRegistryProfile> registries, Instant now) {
        replaceRows(schemaRegistryRepository, indexed(registries, (profile, index) -> toEntity(profile, index, now)));
    }

    private void replaceConnectProfiles(List<ConnectProfile> profiles, Instant now) {
        replaceRows(connectRepository, indexed(profiles, (profile, index) -> toEntity(profile, index, now)));
    }

    private void replaceTopicFolders(List<TopicFolder> folders, Instant now) {
        replaceRows(topicFolderRepository, indexed(folders, (folder, index) -> toEntity(folder, index, now)));
    }

    private void replaceTopicPreferences(Map<String, TopicPreference> preferences, Instant now) {
        List<TopicPreferenceEntity> entities = new ArrayList<>();
        (preferences == null ? Map.<String, TopicPreference>of() : preferences).forEach((key, preference) ->
                entities.add(toEntity(key, preference, now)));
        replaceRows(topicPreferenceRepository, entities);
    }

    private <T> void replaceRows(JpaRepository<T, ?> repository, List<T> entities) {
        repository.deleteAllInBatch();
        entityManager.flush();
        entityManager.clear();
        entities.forEach(entityManager::persist);
    }

    private SecuritySettings toModel(SecuritySettingsEntity entity) {
        SecuritySettings settings = new SecuritySettings();
        settings.setJwtSecret(entity.getJwtSecret());
        settings.setSecretKey(entity.getSecretKey());
        settings.setSessionExpireMinutes(entity.getSessionExpireMinutes());
        settings.setAllowDangerousOperations(entity.isAllowDangerousOperations());
        return settings;
    }

    private AppUserConfig toModel(AppUserEntity entity) {
        AppUserConfig user = new AppUserConfig();
        user.setId(entity.getId());
        user.setUsername(entity.getUsername());
        user.setDisplayName(entity.getDisplayName());
        user.setLocale(entity.getLocale());
        user.setPasswordHash(entity.getPasswordHash());
        user.setRole(entity.getRole());
        user.setEnabled(entity.isEnabled());
        user.setBuiltIn(entity.isBuiltIn());
        user.setFailedLoginCount(entity.getFailedLoginCount());
        user.setLockedUntil(entity.getLockedUntil());
        user.setPasswordChangedAt(entity.getPasswordChangedAt());
        user.setLastLoginAt(entity.getLastLoginAt());
        user.setCreatedAt(entity.getCreatedAt());
        user.setCreatedBy(entity.getCreatedBy());
        user.setUpdatedAt(entity.getUpdatedAt());
        user.setUpdatedBy(entity.getUpdatedBy());
        return user;
    }

    private ConnectionGroup toModel(ConnectionGroupEntity entity) {
        ConnectionGroup group = new ConnectionGroup();
        group.setId(entity.getId());
        group.setName(entity.getName());
        group.setDescription(entity.getDescription());
        return group;
    }

    private ClusterProfile toModel(ClusterProfileEntity entity) {
        ClusterProfile profile = new ClusterProfile();
        profile.setId(entity.getId());
        profile.setName(entity.getName());
        profile.setEnvironment(entity.getEnvironment());
        profile.setGroupId(entity.getGroupId());
        profile.setBootstrapServers(entity.getBootstrapServers());
        profile.setProperties(readMap(entity.getPropertiesJson()));
        return profile;
    }

    private SchemaRegistryProfile toModel(SchemaRegistryProfileEntity entity) {
        SchemaRegistryProfile profile = new SchemaRegistryProfile();
        profile.setId(entity.getId());
        profile.setClusterId(entity.getClusterId());
        profile.setName(entity.getName());
        profile.setGroupId(entity.getGroupId());
        profile.setUrl(entity.getUrl());
        profile.setProperties(readMap(entity.getPropertiesJson()));
        return profile;
    }

    private ConnectProfile toModel(ConnectProfileEntity entity) {
        ConnectProfile profile = new ConnectProfile();
        profile.setId(entity.getId());
        profile.setClusterId(entity.getClusterId());
        profile.setName(entity.getName());
        profile.setGroupId(entity.getGroupId());
        profile.setUrl(entity.getUrl());
        profile.setProperties(readMap(entity.getPropertiesJson()));
        return profile;
    }

    private TopicFolder toModel(TopicFolderEntity entity) {
        TopicFolder folder = new TopicFolder();
        folder.setId(entity.getId());
        folder.setClusterId(entity.getClusterId());
        folder.setName(entity.getName());
        folder.setMode(entity.getMode());
        folder.setPattern(entity.getPattern());
        folder.setTopics(readList(entity.getTopicsJson()));
        return folder;
    }

    private TopicPreference toModel(TopicPreferenceEntity entity) {
        TopicPreference preference = new TopicPreference();
        preference.setKeyContentType(entity.getKeyContentType());
        preference.setValueContentType(entity.getValueContentType());
        preference.setLiveTailLimit(entity.getLiveTailLimit());
        return preference;
    }

    private AppUserEntity toEntity(AppUserConfig user, Instant now) {
        AppUserEntity entity = new AppUserEntity();
        entity.setId(user.getId());
        entity.setUsername(user.getUsername());
        entity.setDisplayName(blankToDefault(user.getDisplayName(), user.getUsername()));
        entity.setLocale(blankToDefault(user.getLocale(), "zh-CN"));
        entity.setPasswordHash(user.getPasswordHash());
        entity.setRole(blankToDefault(user.getRole(), "USER"));
        entity.setEnabled(user.isEnabled());
        entity.setBuiltIn(user.isBuiltIn());
        entity.setFailedLoginCount(user.getFailedLoginCount());
        entity.setLockedUntil(user.getLockedUntil());
        entity.setPasswordChangedAt(user.getPasswordChangedAt());
        entity.setLastLoginAt(user.getLastLoginAt());
        entity.setCreatedAt(user.getCreatedAt() == null ? now : user.getCreatedAt());
        entity.setCreatedBy(user.getCreatedBy());
        entity.setUpdatedAt(user.getUpdatedAt());
        entity.setUpdatedBy(user.getUpdatedBy());
        return entity;
    }

    private ConnectionGroupEntity toEntity(ConnectionGroup group, int index, Instant now) {
        ConnectionGroupEntity entity = new ConnectionGroupEntity();
        entity.setId(group.getId());
        entity.setName(blankToDefault(group.getName(), group.getId()));
        entity.setDescription(group.getDescription());
        entity.setSortOrder(index);
        entity.setCreatedAt(now);
        entity.setUpdatedAt(now);
        return entity;
    }

    private ClusterProfileEntity toEntity(ClusterProfile profile, int index, Instant now) {
        ClusterProfileEntity entity = new ClusterProfileEntity();
        entity.setId(profile.getId());
        entity.setName(blankToDefault(profile.getName(), profile.getId()));
        entity.setEnvironment(blankToDefault(profile.getEnvironment(), "dev"));
        entity.setGroupId(profile.getGroupId());
        entity.setBootstrapServers(blankToDefault(profile.getBootstrapServers(), ""));
        entity.setPropertiesJson(writeJson(profile.getProperties()));
        entity.setSortOrder(index);
        entity.setCreatedAt(now);
        entity.setUpdatedAt(now);
        return entity;
    }

    private SchemaRegistryProfileEntity toEntity(SchemaRegistryProfile profile, int index, Instant now) {
        SchemaRegistryProfileEntity entity = new SchemaRegistryProfileEntity();
        entity.setId(profile.getId());
        entity.setClusterId(blankToDefault(profile.getClusterId(), ""));
        entity.setName(blankToDefault(profile.getName(), profile.getId()));
        entity.setGroupId(profile.getGroupId());
        entity.setUrl(blankToDefault(profile.getUrl(), ""));
        entity.setPropertiesJson(writeJson(profile.getProperties()));
        entity.setSortOrder(index);
        entity.setCreatedAt(now);
        entity.setUpdatedAt(now);
        return entity;
    }

    private ConnectProfileEntity toEntity(ConnectProfile profile, int index, Instant now) {
        ConnectProfileEntity entity = new ConnectProfileEntity();
        entity.setId(profile.getId());
        entity.setClusterId(blankToDefault(profile.getClusterId(), ""));
        entity.setName(blankToDefault(profile.getName(), profile.getId()));
        entity.setGroupId(profile.getGroupId());
        entity.setUrl(blankToDefault(profile.getUrl(), ""));
        entity.setPropertiesJson(writeJson(profile.getProperties()));
        entity.setSortOrder(index);
        entity.setCreatedAt(now);
        entity.setUpdatedAt(now);
        return entity;
    }

    private TopicFolderEntity toEntity(TopicFolder folder, int index, Instant now) {
        TopicFolderEntity entity = new TopicFolderEntity();
        entity.setId(folder.getId());
        entity.setClusterId(blankToDefault(folder.getClusterId(), ""));
        entity.setName(blankToDefault(folder.getName(), folder.getId()));
        entity.setMode(blankToDefault(folder.getMode(), "PREFIX"));
        entity.setPattern(blankToDefault(folder.getPattern(), ""));
        entity.setTopicsJson(writeJson(folder.getTopics()));
        entity.setSortOrder(index);
        entity.setCreatedAt(now);
        entity.setUpdatedAt(now);
        return entity;
    }

    private TopicPreferenceEntity toEntity(String key, TopicPreference preference, Instant now) {
        TopicPreference next = preference == null ? new TopicPreference() : preference;
        TopicPreferenceEntity entity = new TopicPreferenceEntity();
        String[] parts = splitTopicPreferenceKey(key);
        entity.setPrefKey(key);
        entity.setClusterId(parts[0]);
        entity.setTopicName(parts[1]);
        entity.setKeyContentType(next.getKeyContentType());
        entity.setValueContentType(next.getValueContentType());
        entity.setLiveTailLimit(next.getLiveTailLimit());
        entity.setUpdatedAt(now);
        return entity;
    }

    private AdminConfig adminFromUsers(List<AppUserConfig> users) {
        AdminConfig admin = new AdminConfig();
        users.stream()
                .filter(user -> SUPER_ADMIN.equals(user.getRole()))
                .findFirst()
                .ifPresent(user -> admin.setUsername(user.getUsername()));
        return admin;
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
        if (config.getUsers() == null) {
            config.setUsers(null);
            changed = true;
        }
        for (var user : config.getUsers()) {
            if (user.getLocale() == null || user.getLocale().isBlank()) {
                user.setLocale("zh-CN");
                changed = true;
            }
            if (user.getCreatedAt() == null) {
                user.setCreatedAt(Instant.now());
                changed = true;
            }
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

    private LinkedHashMap<String, String> readMap(String json) {
        if (json == null || json.isBlank()) {
            return new LinkedHashMap<>();
        }
        try {
            return objectMapper.readValue(json, STRING_MAP_TYPE);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to read JSON map", ex);
        }
    }

    private ArrayList<String> readList(String json) {
        if (json == null || json.isBlank()) {
            return new ArrayList<>();
        }
        try {
            return objectMapper.readValue(json, STRING_LIST_TYPE);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to read JSON list", ex);
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? Map.of() : value);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to write JSON", ex);
        }
    }

    private String[] splitTopicPreferenceKey(String key) {
        String safeKey = key == null ? "" : key;
        int separator = safeKey.indexOf("::");
        if (separator < 0) {
            return new String[]{"", safeKey};
        }
        return new String[]{safeKey.substring(0, separator), safeKey.substring(separator + 2)};
    }

    private <T, R> List<R> indexed(List<T> values, IndexedMapper<T, R> mapper) {
        List<T> safeValues = values == null ? List.of() : values;
        List<R> result = new ArrayList<>(safeValues.size());
        for (int i = 0; i < safeValues.size(); i++) {
            result.add(mapper.map(safeValues.get(i), i));
        }
        return result;
    }

    private String blankToDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private String randomSecret(int bytes) {
        byte[] random = new byte[bytes];
        new SecureRandom().nextBytes(random);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(random);
    }

    private interface IndexedMapper<T, R> {
        R map(T value, int index);
    }
}
