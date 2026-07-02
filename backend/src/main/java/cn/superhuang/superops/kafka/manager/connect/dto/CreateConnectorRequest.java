package cn.superhuang.superops.kafka.manager.connect.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.Map;

public record CreateConnectorRequest(
        @NotBlank String name,
        Map<String, String> config) {
}

