package cn.superhuang.superops.kafka.manager.kafka.dto;

public record MessageImportPreviewRequest(
        String format,
        String content,
        Integer defaultPartition,
        int maxPreview) {
}
