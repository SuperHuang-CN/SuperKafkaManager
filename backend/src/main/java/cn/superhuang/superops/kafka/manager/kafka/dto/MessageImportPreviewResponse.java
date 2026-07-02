package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record MessageImportPreviewResponse(
        String format,
        int totalRecords,
        List<MessageImportRecordDto> previewRecords,
        List<String> errors) {
}
