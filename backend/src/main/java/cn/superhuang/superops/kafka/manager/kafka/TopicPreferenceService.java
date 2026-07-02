package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.model.TopicPreference;
import org.springframework.stereotype.Service;

@Service
public class TopicPreferenceService {
    private final ConfigStore configStore;
    private final AuditLogger auditLogger;

    public TopicPreferenceService(ConfigStore configStore, AuditLogger auditLogger) {
        this.configStore = configStore;
        this.auditLogger = auditLogger;
    }

    public TopicPreference getPreference(String clusterId, String topic) {
        return configStore.getConfig().getTopicPreferences().getOrDefault(key(clusterId, topic), new TopicPreference());
    }

    public TopicPreference savePreference(String clusterId, String topic, TopicPreference preference) {
        TopicPreference next = preference == null ? new TopicPreference() : preference;
        configStore.update(config -> {
            config.getTopicPreferences().put(key(clusterId, topic), next);
            return config;
        });
        auditLogger.log("TOPIC_PREFERENCE_UPDATED", clusterId, topic, "Updated topic display preferences");
        return next;
    }

    private String key(String clusterId, String topic) {
        return clusterId + "::" + topic;
    }
}
