package cn.superhuang.superops.kafka.manager.config.dto;

public record ConfigImportChangeDto(
        String type,
        String id,
        String action,
        String currentName,
        String incomingName) {
}
