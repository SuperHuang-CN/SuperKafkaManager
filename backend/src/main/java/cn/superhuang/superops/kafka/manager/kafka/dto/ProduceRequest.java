package cn.superhuang.superops.kafka.manager.kafka.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.Map;

public record ProduceRequest(
        @NotBlank String topic,
        Integer partition,
        String key,
        @NotBlank String value,
        Map<String, String> headers) {
}

