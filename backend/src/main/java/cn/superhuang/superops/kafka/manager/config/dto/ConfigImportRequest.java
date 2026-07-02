package cn.superhuang.superops.kafka.manager.config.dto;

public record ConfigImportRequest(
        PublicAppConfig config,
        String mode,
        String scope) {
}
