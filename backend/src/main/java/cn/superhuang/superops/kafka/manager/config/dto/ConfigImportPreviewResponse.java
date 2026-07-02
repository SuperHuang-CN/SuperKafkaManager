package cn.superhuang.superops.kafka.manager.config.dto;

import java.util.List;

public record ConfigImportPreviewResponse(
        String mode,
        String scope,
        int additions,
        int replacements,
        List<ConfigImportChangeDto> changes) {
}
