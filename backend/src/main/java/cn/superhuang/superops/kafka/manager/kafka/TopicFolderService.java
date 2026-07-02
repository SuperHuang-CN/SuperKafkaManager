package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.model.TopicFolder;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class TopicFolderService {
    private final ConfigStore configStore;
    private final AuditLogger auditLogger;

    public TopicFolderService(ConfigStore configStore, AuditLogger auditLogger) {
        this.configStore = configStore;
        this.auditLogger = auditLogger;
    }

    public List<TopicFolder> list(String clusterId) {
        return configStore.getConfig().getTopicFolders().stream()
                .filter(folder -> clusterId.equals(folder.getClusterId()))
                .sorted(Comparator.comparing(TopicFolder::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public List<TopicFolder> toggleFavorite(String clusterId, String topic) {
        configStore.update(config -> {
            TopicFolder folder = config.getTopicFolders().stream()
                    .filter(item -> clusterId.equals(item.getClusterId()))
                    .filter(item -> "MANUAL".equalsIgnoreCase(item.getMode()))
                    .filter(item -> "Favorites".equalsIgnoreCase(item.getName()))
                    .findFirst()
                    .orElseGet(() -> {
                        TopicFolder created = new TopicFolder();
                        created.setId("favorites-" + UUID.randomUUID());
                        created.setClusterId(clusterId);
                        created.setName("Favorites");
                        created.setMode("MANUAL");
                        config.getTopicFolders().add(created);
                        return created;
                    });
            if (folder.getTopics().contains(topic)) {
                folder.getTopics().remove(topic);
            } else {
                folder.getTopics().add(topic);
                folder.getTopics().sort(String.CASE_INSENSITIVE_ORDER);
            }
            return config;
        });
        auditLogger.log("TOPIC_FOLDER_TOGGLED", clusterId, topic, "Toggled topic favorite");
        return list(clusterId);
    }
}
