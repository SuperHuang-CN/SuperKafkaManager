package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record MessageSearchRequest(
        List<Integer> partitions,
        String query,
        String startMode,
        Long offset,
        Long timestamp,
        int maxResults,
        long maxScanned,
        long timeoutMs) {
}
