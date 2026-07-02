package cn.superhuang.superops.kafka.manager.kafka.dto;

public record OffsetResetPreviewItem(
        String topic,
        int partition,
        long currentOffset,
        long targetOffset,
        long endOffset,
        long lagAfterReset) {
}

