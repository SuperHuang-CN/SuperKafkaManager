package cn.superhuang.superops.kafka.manager.kafka.dto;

public record TopicSummaryDto(String name, boolean internal, int partitions) {
}

