package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.kafka.dto.ConsumerGroupDetailDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.ConsumerGroupOffsetDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.ConsumerGroupSummaryDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.OffsetResetPreviewItem;
import cn.superhuang.superops.kafka.manager.kafka.dto.OffsetResetPreviewResponse;
import cn.superhuang.superops.kafka.manager.kafka.dto.OffsetResetRequest;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.ListOffsetsResult.ListOffsetsResultInfo;
import org.apache.kafka.clients.admin.OffsetSpec;
import org.apache.kafka.clients.consumer.OffsetAndMetadata;
import org.apache.kafka.common.TopicPartition;
import org.springframework.stereotype.Service;

@Service
public class ConsumerGroupService {
    private final KafkaClientFactory clientFactory;
    private final AuditLogger auditLogger;

    public ConsumerGroupService(KafkaClientFactory clientFactory, AuditLogger auditLogger) {
        this.clientFactory = clientFactory;
        this.auditLogger = auditLogger;
    }

    public List<ConsumerGroupSummaryDto> listGroups(String clusterId) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            var listings = admin.listConsumerGroups().all().get(15, TimeUnit.SECONDS);
            return listings.stream()
                    .sorted(Comparator.comparing(group -> group.groupId().toLowerCase()))
                    .map(group -> new ConsumerGroupSummaryDto(
                            group.groupId(),
                            group.state().map(Enum::name).orElse("UNKNOWN"),
                            group.isSimpleConsumerGroup()))
                    .toList();
        }
    }

    public ConsumerGroupDetailDto detail(String clusterId, String groupId) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            var description = admin.describeConsumerGroups(List.of(groupId))
                    .all()
                    .get(15, TimeUnit.SECONDS)
                    .get(groupId);
            var offsets = admin.listConsumerGroupOffsets(groupId)
                    .partitionsToOffsetAndMetadata()
                    .get(15, TimeUnit.SECONDS);
            Map<TopicPartition, OffsetSpec> latestSpecs = offsets.keySet().stream()
                    .collect(java.util.stream.Collectors.toMap(tp -> tp, tp -> OffsetSpec.latest()));
            Map<TopicPartition, ListOffsetsResultInfo> latestOffsets = latestSpecs.isEmpty()
                    ? Map.of()
                    : admin.listOffsets(latestSpecs).all().get(15, TimeUnit.SECONDS);

            List<ConsumerGroupOffsetDto> offsetDtos = new ArrayList<>();
            for (Map.Entry<TopicPartition, org.apache.kafka.clients.consumer.OffsetAndMetadata> entry : offsets.entrySet()) {
                TopicPartition tp = entry.getKey();
                long currentOffset = entry.getValue().offset();
                long endOffset = latestOffsets.containsKey(tp) ? latestOffsets.get(tp).offset() : -1;
                long lag = endOffset >= 0 ? Math.max(endOffset - currentOffset, 0) : -1;
                offsetDtos.add(new ConsumerGroupOffsetDto(tp.topic(), tp.partition(), currentOffset, endOffset, lag));
            }
            offsetDtos.sort(Comparator
                    .comparing(ConsumerGroupOffsetDto::topic)
                    .thenComparingInt(ConsumerGroupOffsetDto::partition));

            return new ConsumerGroupDetailDto(
                    groupId,
                    description.state().name(),
                    description.partitionAssignor(),
                    description.members().size(),
                    offsetDtos);
        }
    }

    public OffsetResetPreviewResponse resetDryRun(String clusterId, String groupId, OffsetResetRequest request) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            return buildResetPreview(admin, groupId, request);
        }
    }

    public OffsetResetPreviewResponse resetOffsets(String clusterId, String groupId, OffsetResetRequest request) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            OffsetResetPreviewResponse preview = buildResetPreview(admin, groupId, request);
            if (preview.activeMembers() > 0) {
                throw new IllegalStateException("Consumer group has active members; stop the group before resetting offsets");
            }
            Map<TopicPartition, OffsetAndMetadata> newOffsets = preview.items().stream()
                    .collect(java.util.stream.Collectors.toMap(
                            item -> new TopicPartition(item.topic(), item.partition()),
                            item -> new OffsetAndMetadata(item.targetOffset())));
            if (!newOffsets.isEmpty()) {
                admin.alterConsumerGroupOffsets(groupId, newOffsets).all().get(20, TimeUnit.SECONDS);
                auditLogger.log("CONSUMER_GROUP_OFFSETS_RESET", clusterId, null,
                        "groupId=" + groupId + ", partitions=" + newOffsets.size());
            }
            return preview;
        }
    }

    private OffsetResetPreviewResponse buildResetPreview(Admin admin, String groupId, OffsetResetRequest request) throws Exception {
        var description = admin.describeConsumerGroups(List.of(groupId))
                .all()
                .get(15, TimeUnit.SECONDS)
                .get(groupId);
        var offsets = admin.listConsumerGroupOffsets(groupId)
                .partitionsToOffsetAndMetadata()
                .get(15, TimeUnit.SECONDS);
        Set<Integer> requestedPartitions = request.partitions() == null ? null : new HashSet<>(request.partitions());
        List<TopicPartition> partitions = offsets.keySet().stream()
                .filter(tp -> request.topic() == null || request.topic().isBlank() || request.topic().equals(tp.topic()))
                .filter(tp -> requestedPartitions == null || requestedPartitions.contains(tp.partition()))
                .sorted(Comparator.comparing(TopicPartition::topic).thenComparingInt(TopicPartition::partition))
                .toList();
        boolean specifiedOffset = "OFFSET".equalsIgnoreCase(request.mode());
        if (specifiedOffset && request.offset() == null) {
            throw new IllegalArgumentException("offset is required for OFFSET reset mode");
        }
        Map<TopicPartition, OffsetSpec> targetSpecs = specifiedOffset
                ? Map.of()
                : partitions.stream().collect(java.util.stream.Collectors.toMap(tp -> tp, tp -> targetSpec(request)));
        Map<TopicPartition, OffsetSpec> latestSpecs = partitions.stream()
                .collect(java.util.stream.Collectors.toMap(tp -> tp, tp -> OffsetSpec.latest()));
        Map<TopicPartition, ListOffsetsResultInfo> targetOffsets = targetSpecs.isEmpty()
                ? Map.of()
                : admin.listOffsets(targetSpecs).all().get(15, TimeUnit.SECONDS);
        Map<TopicPartition, ListOffsetsResultInfo> endOffsets = latestSpecs.isEmpty()
                ? Map.of()
                : admin.listOffsets(latestSpecs).all().get(15, TimeUnit.SECONDS);
        List<OffsetResetPreviewItem> items = new ArrayList<>();
        for (TopicPartition tp : partitions) {
            long currentOffset = offsets.get(tp).offset();
            long targetOffset = specifiedOffset ? request.offset() : targetOffsets.get(tp).offset();
            long endOffset = endOffsets.get(tp).offset();
            items.add(new OffsetResetPreviewItem(
                    tp.topic(),
                    tp.partition(),
                    currentOffset,
                    targetOffset,
                    endOffset,
                    Math.max(endOffset - targetOffset, 0)));
        }
        return new OffsetResetPreviewResponse(
                groupId,
                description.state().name(),
                description.members().size(),
                items);
    }

    private OffsetSpec targetSpec(OffsetResetRequest request) {
        String mode = request.mode() == null ? "LATEST" : request.mode().toUpperCase();
        return switch (mode) {
            case "EARLIEST" -> OffsetSpec.earliest();
            case "LATEST" -> OffsetSpec.latest();
            case "TIMESTAMP" -> {
                if (request.timestamp() == null) {
                    throw new IllegalArgumentException("timestamp is required for TIMESTAMP reset mode");
                }
                yield OffsetSpec.forTimestamp(request.timestamp());
            }
            case "OFFSET" -> {
                if (request.offset() == null) {
                    throw new IllegalArgumentException("offset is required for OFFSET reset mode");
                }
                yield OffsetSpec.latest();
            }
            default -> throw new IllegalArgumentException("Unsupported reset mode: " + request.mode());
        };
    }
}
