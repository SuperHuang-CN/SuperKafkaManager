package cn.superhuang.superops.kafka.manager.schema.dto;

import jakarta.validation.constraints.NotBlank;

public record RegisterSchemaRequest(
        @NotBlank String subject,
        String schemaType,
        @NotBlank String schema) {
}

