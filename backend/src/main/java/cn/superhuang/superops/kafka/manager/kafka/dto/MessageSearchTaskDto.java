package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.time.Instant;
import java.util.List;

public record MessageSearchTaskDto(
        String id,
        String status,
        String clusterId,
        String topic,
        String query,
        Instant createdAt,
        Instant startedAt,
        Instant finishedAt,
        long totalScanned,
        long totalMatched,
        String error,
        List<MessageRecordDto> results) {
}
