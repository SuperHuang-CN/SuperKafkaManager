package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.kafka.dto.BrokerDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.AddPartitionsRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.CreateTopicRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.PartitionDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.TopicDetailDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.TopicSummaryDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.UpdateTopicConfigsRequest;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AlterConfigOp;
import org.apache.kafka.clients.admin.Config;
import org.apache.kafka.clients.admin.ConfigEntry;
import org.apache.kafka.clients.admin.CreateTopicsOptions;
import org.apache.kafka.clients.admin.DeleteTopicsOptions;
import org.apache.kafka.clients.admin.DescribeTopicsOptions;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.clients.admin.NewPartitions;
import org.apache.kafka.common.Node;
import org.apache.kafka.common.config.ConfigResource.Type;
import org.apache.kafka.common.config.ConfigResource;
import org.springframework.stereotype.Service;

@Service
public class TopicService {
    private final KafkaClientFactory clientFactory;
    private final AuditLogger auditLogger;
    private final ConfigStore configStore;

    public TopicService(KafkaClientFactory clientFactory, AuditLogger auditLogger, ConfigStore configStore) {
        this.clientFactory = clientFactory;
        this.auditLogger = auditLogger;
        this.configStore = configStore;
    }

    public List<TopicSummaryDto> listTopics(String clusterId) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            Collection<String> names = admin.listTopics().names().get(15, TimeUnit.SECONDS);
            if (names.isEmpty()) {
                return List.of();
            }
            Map<String, org.apache.kafka.clients.admin.TopicDescription> descriptions =
                    admin.describeTopics(names, new DescribeTopicsOptions().includeAuthorizedOperations(false))
                            .allTopicNames()
                            .get(15, TimeUnit.SECONDS);
            return descriptions.values().stream()
                    .sorted(Comparator.comparing(org.apache.kafka.clients.admin.TopicDescription::name))
                    .map(description -> new TopicSummaryDto(
                            description.name(),
                            description.isInternal(),
                            description.partitions().size()))
                    .toList();
        }
    }

    public TopicDetailDto getTopic(String clusterId, String topic) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            var description = admin.describeTopics(List.of(topic)).allTopicNames().get(15, TimeUnit.SECONDS).get(topic);
            Map<String, String> configs = readTopicConfigs(admin, topic);
            List<PartitionDto> partitions = description.partitions().stream()
                    .map(partition -> new PartitionDto(
                            partition.partition(),
                            toBroker(partition.leader()),
                            partition.replicas().stream().map(this::toBroker).toList(),
                            partition.isr().stream().map(this::toBroker).toList()))
                    .toList();
            return new TopicDetailDto(description.name(), description.isInternal(), partitions, configs);
        }
    }

    public void createTopic(String clusterId, CreateTopicRequest request) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            NewTopic topic = new NewTopic(request.name(), request.partitions(), request.replicationFactor());
            if (request.configs() != null) {
                topic.configs(request.configs());
            }
            admin.createTopics(List.of(topic), new CreateTopicsOptions().timeoutMs(15000))
                    .all()
                    .get(20, TimeUnit.SECONDS);
            auditLogger.log("TOPIC_CREATED", clusterId, request.name(), "partitions=" + request.partitions());
        }
    }

    public void deleteTopic(String clusterId, String topic) throws Exception {
        if (!configStore.getConfig().getSecurity().isAllowDangerousOperations()) {
            throw new IllegalStateException("Dangerous operations are disabled in configuration");
        }
        try (Admin admin = clientFactory.admin(clusterId)) {
            admin.deleteTopics(List.of(topic), new DeleteTopicsOptions().timeoutMs(15000))
                    .all()
                    .get(20, TimeUnit.SECONDS);
            auditLogger.log("TOPIC_DELETED", clusterId, topic, "Topic deleted");
        }
    }

    public void addPartitions(String clusterId, String topic, AddPartitionsRequest request) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            admin.createPartitions(Map.of(topic, NewPartitions.increaseTo(request.totalPartitions())))
                    .all()
                    .get(20, TimeUnit.SECONDS);
            auditLogger.log("TOPIC_PARTITIONS_INCREASED", clusterId, topic,
                    "totalPartitions=" + request.totalPartitions());
        }
    }

    public void updateTopicConfigs(String clusterId, String topic, UpdateTopicConfigsRequest request) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            ConfigResource resource = new ConfigResource(Type.TOPIC, topic);
            List<AlterConfigOp> operations = new ArrayList<>();
            if (request.set() != null) {
                request.set().forEach((key, value) ->
                        operations.add(new AlterConfigOp(new ConfigEntry(key, value), AlterConfigOp.OpType.SET)));
            }
            if (request.delete() != null) {
                request.delete().forEach(key ->
                        operations.add(new AlterConfigOp(new ConfigEntry(key, null), AlterConfigOp.OpType.DELETE)));
            }
            if (operations.isEmpty()) {
                return;
            }
            admin.incrementalAlterConfigs(Map.of(resource, operations))
                    .all()
                    .get(20, TimeUnit.SECONDS);
            auditLogger.log("TOPIC_CONFIGS_UPDATED", clusterId, topic,
                    "set=" + (request.set() == null ? 0 : request.set().size())
                            + ", delete=" + (request.delete() == null ? 0 : request.delete().size()));
        }
    }

    private Map<String, String> readTopicConfigs(Admin admin, String topic) throws Exception {
        ConfigResource resource = new ConfigResource(Type.TOPIC, topic);
        Config config = admin.describeConfigs(List.of(resource)).all().get(15, TimeUnit.SECONDS).get(resource);
        Map<String, String> values = new LinkedHashMap<>();
        List<ConfigEntry> entries = new ArrayList<>(config.entries());
        entries.sort(Comparator.comparing(ConfigEntry::name));
        for (ConfigEntry entry : entries) {
            if (!entry.isSensitive()) {
                values.put(entry.name(), entry.value());
            }
        }
        return values;
    }

    private BrokerDto toBroker(Node node) {
        if (node == null) {
            return null;
        }
        return new BrokerDto(node.id(), node.host(), node.port(), node.rack());
    }
}
