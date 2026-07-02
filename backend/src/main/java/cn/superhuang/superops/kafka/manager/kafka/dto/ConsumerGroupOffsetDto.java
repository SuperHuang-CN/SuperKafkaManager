package cn.superhuang.superops.kafka.manager.kafka.dto;

public record ConsumerGroupOffsetDto(
        String topic,
        int partition,
        long currentOffset,
        long endOffset,
        long lag) {
}

