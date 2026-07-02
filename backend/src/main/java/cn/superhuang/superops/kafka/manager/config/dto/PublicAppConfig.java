package cn.superhuang.superops.kafka.manager.config.dto;

import cn.superhuang.superops.kafka.manager.config.model.ClusterProfile;
import cn.superhuang.superops.kafka.manager.config.model.ConnectionGroup;
import cn.superhuang.superops.kafka.manager.config.model.ConnectProfile;
import cn.superhuang.superops.kafka.manager.config.model.SchemaRegistryProfile;
import cn.superhuang.superops.kafka.manager.config.model.TopicFolder;
import cn.superhuang.superops.kafka.manager.config.model.TopicPreference;
import java.util.List;
import java.util.Map;

public record PublicAppConfig(
        String adminUsername,
        long sessionExpireMinutes,
        boolean allowDangerousOperations,
        List<ConnectionGroup> connectionGroups,
        List<ClusterProfile> clusters,
        List<SchemaRegistryProfile> schemaRegistries,
        List<ConnectProfile> connectClusters,
        List<TopicFolder> topicFolders,
        Map<String, TopicPreference> topicPreferences) {
}
