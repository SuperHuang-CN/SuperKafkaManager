package cn.superhuang.superops.kafka.manager.kafka.dto;

public record ConsumerGroupSummaryDto(String groupId, String state, boolean simple) {
}

