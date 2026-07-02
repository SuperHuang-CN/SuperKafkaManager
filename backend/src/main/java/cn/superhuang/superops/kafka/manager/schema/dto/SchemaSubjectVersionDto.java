package cn.superhuang.superops.kafka.manager.schema.dto;

public record SchemaSubjectVersionDto(
        String subject,
        int version,
        int id,
        String schemaType,
        String schema) {
}

