package cn.superhuang.superops.kafka.manager.connect.dto;

import com.fasterxml.jackson.databind.JsonNode;

public record ConnectConnectorDetailDto(
        String name,
        JsonNode info,
        JsonNode status,
        JsonNode config) {
}

