package cn.superhuang.superops.kafka.manager.kafka.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.Map;

public record CreateTopicRequest(
        @NotBlank String name,
        @Min(1) int partitions,
        @Min(1) short replicationFactor,
        Map<String, String> configs) {
}

