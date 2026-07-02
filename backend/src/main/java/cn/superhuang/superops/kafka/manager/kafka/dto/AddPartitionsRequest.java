package cn.superhuang.superops.kafka.manager.kafka.dto;

import jakarta.validation.constraints.Min;

public record AddPartitionsRequest(@Min(1) int totalPartitions) {
}

