package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record MessageImportResultDto(
        int totalRecords,
        int successCount,
        int failureCount,
        List<MessageImportItemResultDto> items) {
}
