package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record OffsetResetRequest(
        String topic,
        List<Integer> partitions,
        String mode,
        Long offset,
        Long timestamp) {
}

