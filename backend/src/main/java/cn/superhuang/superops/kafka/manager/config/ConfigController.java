package cn.superhuang.superops.kafka.manager.config;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.config.dto.ConfigImportChangeDto;
import cn.superhuang.superops.kafka.manager.config.dto.ConfigImportPreviewResponse;
import cn.superhuang.superops.kafka.manager.config.dto.ConfigImportRequest;
import cn.superhuang.superops.kafka.manager.config.dto.PublicAppConfig;
import cn.superhuang.superops.kafka.manager.config.dto.UpdateConfigRequest;
import cn.superhuang.superops.kafka.manager.config.model.AppConfig;
import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/config")
public class ConfigController {
    private final ConfigStore configStore;
    private final AuditLogger auditLogger;

    public ConfigController(ConfigStore configStore, AuditLogger auditLogger) {
        this.configStore = configStore;
        this.auditLogger = auditLogger;
    }

    @GetMapping
    public PublicAppConfig getConfig() {
        return toPublic(configStore.getConfig());
    }

    @GetMapping("/export")
    public PublicAppConfig exportConfig(@RequestParam(required = false) String scope) {
        PublicAppConfig config = getConfig();
        if (!"CONNECTIONS".equalsIgnoreCase(scope)) {
            return config;
        }
        return new PublicAppConfig(
                config.adminUsername(),
                config.sessionExpireMinutes(),
                config.allowDangerousOperations(),
                config.connectionGroups(),
                config.clusters(),
                config.schemaRegistries(),
                config.connectClusters(),
                config.topicFolders(),
                java.util.Map.of());
    }

    @PostMapping("/action/save")
    public PublicAppConfig updateConfig(@Valid @RequestBody UpdateConfigRequest request) {
        return saveConfig(request, "CONFIG_UPDATED", "Updated application configuration");
    }

    @PostMapping("/action/import")
    public PublicAppConfig importConfig(@Valid @RequestBody UpdateConfigRequest request) {
        return saveConfig(request, "CONFIG_IMPORTED", "Imported application configuration");
    }

    @PostMapping("/import/action/preview")
    public ConfigImportPreviewResponse previewImport(@RequestBody ConfigImportRequest request) {
        return buildPreview(request);
    }

    @PostMapping("/import/action/execute")
    public PublicAppConfig executeImport(@RequestBody ConfigImportRequest request) {
        String mode = normalize(request.mode(), "REPLACE");
        String scope = normalize(request.scope(), "ALL");
        PublicAppConfig incoming = request.config();
        if (incoming == null) {
            throw new IllegalArgumentException("config is required");
        }
        AppConfig updated = configStore.update(config -> {
            if ("REPLACE".equals(mode)) {
                if ("ALL".equals(scope)) {
                    config.getSecurity().setSessionExpireMinutes(incoming.sessionExpireMinutes());
                    config.getSecurity().setAllowDangerousOperations(incoming.allowDangerousOperations());
                    config.setTopicPreferences(incoming.topicPreferences());
                }
                config.setConnectionGroups(incoming.connectionGroups());
                config.setClusters(incoming.clusters());
                config.setSchemaRegistries(incoming.schemaRegistries());
                config.setConnectClusters(incoming.connectClusters());
                config.setTopicFolders(incoming.topicFolders());
                return config;
            }
            config.setConnectionGroups(mergeById(config.getConnectionGroups(), incoming.connectionGroups(), item -> item.getId()));
            config.setClusters(mergeById(config.getClusters(), incoming.clusters(), item -> item.getId()));
            config.setSchemaRegistries(mergeById(config.getSchemaRegistries(), incoming.schemaRegistries(), item -> item.getId()));
            config.setConnectClusters(mergeById(config.getConnectClusters(), incoming.connectClusters(), item -> item.getId()));
            config.setTopicFolders(mergeById(config.getTopicFolders(), incoming.topicFolders(), item -> item.getId()));
            if ("ALL".equals(scope) && incoming.topicPreferences() != null) {
                config.getTopicPreferences().putAll(incoming.topicPreferences());
            }
            return config;
        });
        auditLogger.log("CONFIG_IMPORTED", null, null, "Imported configuration mode=" + mode + ", scope=" + scope);
        return toPublic(updated);
    }

    private PublicAppConfig saveConfig(UpdateConfigRequest request, String action, String detail) {
        validateUniqueClusterIds(request);
        AppConfig updated = configStore.update(config -> {
            config.getSecurity().setSessionExpireMinutes(request.sessionExpireMinutes());
            config.getSecurity().setAllowDangerousOperations(request.allowDangerousOperations());
            config.setConnectionGroups(request.connectionGroups());
            config.setClusters(request.clusters());
            config.setSchemaRegistries(request.schemaRegistries());
            config.setConnectClusters(request.connectClusters());
            config.setTopicFolders(request.topicFolders());
            config.setTopicPreferences(request.topicPreferences());
            return config;
        });
        auditLogger.log(action, null, null, detail);
        return toPublic(updated);
    }

    private ConfigImportPreviewResponse buildPreview(ConfigImportRequest request) {
        PublicAppConfig incoming = request.config();
        if (incoming == null) {
            throw new IllegalArgumentException("config is required");
        }
        String mode = normalize(request.mode(), "REPLACE");
        String scope = normalize(request.scope(), "ALL");
        List<ConfigImportChangeDto> changes = new ArrayList<>();
        AppConfig current = configStore.getConfig();
        addChanges(changes, "GROUP", current.getConnectionGroups(), incoming.connectionGroups(), item -> item.getId(), item -> item.getName(), mode);
        addChanges(changes, "CLUSTER", current.getClusters(), incoming.clusters(), item -> item.getId(), item -> item.getName(), mode);
        addChanges(changes, "SCHEMA_REGISTRY", current.getSchemaRegistries(), incoming.schemaRegistries(), item -> item.getId(), item -> item.getName(), mode);
        addChanges(changes, "CONNECT", current.getConnectClusters(), incoming.connectClusters(), item -> item.getId(), item -> item.getName(), mode);
        addChanges(changes, "TOPIC_FOLDER", current.getTopicFolders(), incoming.topicFolders(), item -> item.getId(), item -> item.getName(), mode);
        int additions = (int) changes.stream().filter(change -> "ADD".equals(change.action())).count();
        int replacements = (int) changes.stream().filter(change -> "REPLACE".equals(change.action())).count();
        return new ConfigImportPreviewResponse(mode, scope, additions, replacements, changes);
    }

    private <T> List<T> mergeById(List<T> current, List<T> incoming, Function<T, String> idExtractor) {
        java.util.LinkedHashMap<String, T> merged = new java.util.LinkedHashMap<>();
        for (T item : current == null ? List.<T>of() : current) {
            merged.put(idExtractor.apply(item), item);
        }
        for (T item : incoming == null ? List.<T>of() : incoming) {
            merged.put(idExtractor.apply(item), item);
        }
        return new ArrayList<>(merged.values());
    }

    private <T> void addChanges(
            List<ConfigImportChangeDto> changes,
            String type,
            List<T> current,
            List<T> incoming,
            Function<T, String> idExtractor,
            Function<T, String> nameExtractor,
            String mode) {
        java.util.Map<String, T> currentById = (current == null ? List.<T>of() : current).stream()
                .filter(item -> idExtractor.apply(item) != null)
                .collect(Collectors.toMap(idExtractor, Function.identity(), (left, right) -> left));
        for (T item : incoming == null ? List.<T>of() : incoming) {
            String id = idExtractor.apply(item);
            T existing = currentById.get(id);
            String action = existing == null ? "ADD" : ("MERGE".equals(mode) ? "REPLACE" : "REPLACE");
            changes.add(new ConfigImportChangeDto(
                    type,
                    id,
                    action,
                    existing == null ? null : nameExtractor.apply(existing),
                    nameExtractor.apply(item)));
        }
    }

    private String normalize(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim().toUpperCase(Locale.ROOT);
    }

    private void validateUniqueClusterIds(UpdateConfigRequest request) {
        HashSet<String> ids = new HashSet<>();
        for (var cluster : request.clusters()) {
            if (!ids.add(cluster.getId())) {
                throw new IllegalArgumentException("Duplicate cluster id: " + cluster.getId());
            }
        }
    }

    private PublicAppConfig toPublic(AppConfig config) {
        return new PublicAppConfig(
                config.getAdmin().getUsername(),
                config.getSecurity().getSessionExpireMinutes(),
                config.getSecurity().isAllowDangerousOperations(),
                config.getConnectionGroups(),
                config.getClusters(),
                config.getSchemaRegistries(),
                config.getConnectClusters(),
                config.getTopicFolders(),
                config.getTopicPreferences());
    }
}
