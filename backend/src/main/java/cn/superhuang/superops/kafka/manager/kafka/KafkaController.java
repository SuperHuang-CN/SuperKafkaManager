package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.model.ClusterProfile;
import cn.superhuang.superops.kafka.manager.config.model.TopicPreference;
import cn.superhuang.superops.kafka.manager.config.model.TopicFolder;
import cn.superhuang.superops.kafka.manager.kafka.dto.AddPartitionsRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.AclBindingDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.BrokerConfigDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.BrokerDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.ClusterMetadataDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.ConsumerGroupDetailDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.ConsumerGroupSummaryDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.CreateTopicRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportExecuteRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportPreviewRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportPreviewResponse;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportResultDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageSearchRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageSearchTaskDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.OffsetResetPreviewResponse;
import cn.superhuang.superops.kafka.manager.kafka.dto.OffsetResetRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.ProduceRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.ProduceResponse;
import cn.superhuang.superops.kafka.manager.kafka.dto.ReadMessagesResponse;
import cn.superhuang.superops.kafka.manager.kafka.dto.TestClusterRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.TestClusterResponse;
import cn.superhuang.superops.kafka.manager.kafka.dto.TopicDetailDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.TopicSummaryDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.UpdateTopicConfigsRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@RestController
@RequestMapping("/api")
public class KafkaController {
    private final ConfigStore configStore;
    private final ClusterService clusterService;
    private final TopicService topicService;
    private final MessageBrowserService messageBrowserService;
    private final MessageExportService messageExportService;
    private final ConsumerGroupService consumerGroupService;
    private final ProducerService producerService;
    private final AclService aclService;
    private final MessageSearchService messageSearchService;
    private final MessageImportService messageImportService;
    private final TopicPreferenceService topicPreferenceService;
    private final TopicFolderService topicFolderService;

    public KafkaController(
            ConfigStore configStore,
            ClusterService clusterService,
            TopicService topicService,
            MessageBrowserService messageBrowserService,
            MessageExportService messageExportService,
            ConsumerGroupService consumerGroupService,
            ProducerService producerService,
            AclService aclService,
            MessageSearchService messageSearchService,
            MessageImportService messageImportService,
            TopicPreferenceService topicPreferenceService,
            TopicFolderService topicFolderService) {
        this.configStore = configStore;
        this.clusterService = clusterService;
        this.topicService = topicService;
        this.messageBrowserService = messageBrowserService;
        this.messageExportService = messageExportService;
        this.consumerGroupService = consumerGroupService;
        this.producerService = producerService;
        this.aclService = aclService;
        this.messageSearchService = messageSearchService;
        this.messageImportService = messageImportService;
        this.topicPreferenceService = topicPreferenceService;
        this.topicFolderService = topicFolderService;
    }

    @GetMapping("/clusters")
    public List<ClusterProfile> clusters() {
        return configStore.listClusters();
    }

    @PostMapping("/clusters/action/test")
    public TestClusterResponse testCluster(@Valid @RequestBody TestClusterRequest request) {
        return clusterService.test(request.cluster());
    }

    @GetMapping("/clusters/{clusterId}/metadata")
    public ClusterMetadataDto metadata(@PathVariable String clusterId) throws Exception {
        return clusterService.metadata(clusterId);
    }

    @GetMapping("/clusters/{clusterId}/brokers")
    public List<BrokerDto> brokers(@PathVariable String clusterId) throws Exception {
        return clusterService.metadata(clusterId).brokers();
    }

    @GetMapping("/clusters/{clusterId}/brokers/{brokerId}/configs")
    public List<BrokerConfigDto> brokerConfigs(@PathVariable String clusterId, @PathVariable int brokerId) throws Exception {
        return clusterService.brokerConfigs(clusterId, brokerId);
    }

    @GetMapping("/clusters/{clusterId}/acls")
    public List<AclBindingDto> acls(@PathVariable String clusterId) throws Exception {
        return aclService.listAcls(clusterId);
    }

    @PostMapping("/clusters/{clusterId}/acls/action/create")
    public Map<String, Boolean> createAcl(
            @PathVariable String clusterId,
            @RequestBody AclBindingDto request) throws Exception {
        aclService.createAcl(clusterId, request);
        return Map.of("ok", true);
    }

    @PostMapping("/clusters/{clusterId}/acls/action/delete")
    public Map<String, Boolean> deleteAcl(
            @PathVariable String clusterId,
            @RequestBody AclBindingDto request) throws Exception {
        aclService.deleteAcl(clusterId, request);
        return Map.of("ok", true);
    }

    @GetMapping("/clusters/{clusterId}/topics")
    public List<TopicSummaryDto> topics(@PathVariable String clusterId) throws Exception {
        return topicService.listTopics(clusterId);
    }

    @GetMapping("/clusters/{clusterId}/topic-folders")
    public List<TopicFolder> topicFolders(@PathVariable String clusterId) {
        return topicFolderService.list(clusterId);
    }

    @PostMapping("/clusters/{clusterId}/topics/action/create")
    public Map<String, Boolean> createTopic(
            @PathVariable String clusterId,
            @Valid @RequestBody CreateTopicRequest request) throws Exception {
        topicService.createTopic(clusterId, request);
        return Map.of("ok", true);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/action/delete")
    public Map<String, Boolean> deleteTopic(@PathVariable String clusterId, @PathVariable String topic) throws Exception {
        topicService.deleteTopic(clusterId, topic);
        return Map.of("ok", true);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/action/add-partitions")
    public Map<String, Boolean> addPartitions(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @Valid @RequestBody AddPartitionsRequest request) throws Exception {
        topicService.addPartitions(clusterId, topic, request);
        return Map.of("ok", true);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/action/update-configs")
    public Map<String, Boolean> updateTopicConfigs(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @RequestBody UpdateTopicConfigsRequest request) throws Exception {
        topicService.updateTopicConfigs(clusterId, topic, request);
        return Map.of("ok", true);
    }

    @GetMapping("/clusters/{clusterId}/topics/{topic}")
    public TopicDetailDto topic(@PathVariable String clusterId, @PathVariable String topic) throws Exception {
        return topicService.getTopic(clusterId, topic);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/topic-folders/action/toggle-favorite")
    public List<TopicFolder> toggleTopicFavorite(@PathVariable String clusterId, @PathVariable String topic) {
        return topicFolderService.toggleFavorite(clusterId, topic);
    }

    @GetMapping("/clusters/{clusterId}/topics/{topic}/preferences")
    public TopicPreference topicPreference(@PathVariable String clusterId, @PathVariable String topic) {
        return topicPreferenceService.getPreference(clusterId, topic);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/preferences/action/save")
    public TopicPreference saveTopicPreference(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @RequestBody TopicPreference preference) {
        return topicPreferenceService.savePreference(clusterId, topic, preference);
    }

    @GetMapping("/clusters/{clusterId}/topics/{topic}/messages")
    public ReadMessagesResponse messages(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @RequestParam int partition,
            @RequestParam(defaultValue = "LATEST") String startMode,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) Long timestamp,
            @RequestParam(defaultValue = "100") int limit,
            @RequestParam(defaultValue = "5000") long timeoutMs,
            @RequestParam(required = false) String filter) {
        return messageBrowserService.read(clusterId, topic, partition, startMode, offset, timestamp, limit, timeoutMs, filter);
    }

    @GetMapping("/clusters/{clusterId}/topics/{topic}/export")
    public ResponseEntity<StreamingResponseBody> exportMessages(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @RequestParam int partition,
            @RequestParam(defaultValue = "LATEST") String startMode,
            @RequestParam(required = false) Long offset,
            @RequestParam(required = false) Long timestamp,
            @RequestParam(defaultValue = "1000") int limit,
            @RequestParam(required = false) String filter) {
        StreamingResponseBody body = messageExportService.exportJsonl(clusterId, topic, partition, startMode, offset, timestamp, limit, filter);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + topic + "-" + partition + ".jsonl\"")
                .contentType(MediaType.APPLICATION_NDJSON)
                .body(body);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/messages/search/action/start")
    public MessageSearchTaskDto startMessageSearch(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @RequestBody MessageSearchRequest request) throws Exception {
        return messageSearchService.start(clusterId, topic, request);
    }

    @GetMapping("/clusters/{clusterId}/topics/{topic}/messages/search/{taskId}")
    public MessageSearchTaskDto messageSearchTask(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @PathVariable String taskId) {
        return messageSearchService.get(taskId);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/messages/search/{taskId}/action/cancel")
    public MessageSearchTaskDto cancelMessageSearch(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @PathVariable String taskId) {
        return messageSearchService.cancel(taskId);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/messages/import/action/preview")
    public MessageImportPreviewResponse previewMessageImport(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @RequestBody MessageImportPreviewRequest request) {
        return messageImportService.preview(request);
    }

    @PostMapping("/clusters/{clusterId}/topics/{topic}/messages/import/action/execute")
    public MessageImportResultDto executeMessageImport(
            @PathVariable String clusterId,
            @PathVariable String topic,
            @RequestBody MessageImportExecuteRequest request) {
        return messageImportService.execute(clusterId, topic, request);
    }

    @GetMapping("/clusters/{clusterId}/consumer-groups")
    public List<ConsumerGroupSummaryDto> consumerGroups(@PathVariable String clusterId) throws Exception {
        return consumerGroupService.listGroups(clusterId);
    }

    @GetMapping("/clusters/{clusterId}/consumer-groups/{groupId}")
    public ConsumerGroupDetailDto consumerGroup(@PathVariable String clusterId, @PathVariable String groupId) throws Exception {
        return consumerGroupService.detail(clusterId, groupId);
    }

    @PostMapping("/clusters/{clusterId}/consumer-groups/{groupId}/offsets/action/reset-dry-run")
    public OffsetResetPreviewResponse resetOffsetsDryRun(
            @PathVariable String clusterId,
            @PathVariable String groupId,
            @RequestBody OffsetResetRequest request) throws Exception {
        return consumerGroupService.resetDryRun(clusterId, groupId, request);
    }

    @PostMapping("/clusters/{clusterId}/consumer-groups/{groupId}/offsets/action/reset")
    public OffsetResetPreviewResponse resetOffsets(
            @PathVariable String clusterId,
            @PathVariable String groupId,
            @RequestBody OffsetResetRequest request) throws Exception {
        return consumerGroupService.resetOffsets(clusterId, groupId, request);
    }

    @PostMapping("/clusters/{clusterId}/action/produce")
    public ProduceResponse produce(
            @PathVariable String clusterId,
            @Valid @RequestBody ProduceRequest request) throws Exception {
        return producerService.produce(clusterId, request);
    }
}
