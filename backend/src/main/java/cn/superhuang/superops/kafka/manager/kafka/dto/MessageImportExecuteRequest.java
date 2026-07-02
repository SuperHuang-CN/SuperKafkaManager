package cn.superhuang.superops.kafka.manager.kafka.dto;

public record MessageImportExecuteRequest(
        String format,
        String content,
        Integer defaultPartition,
        int maxRecords) {
}
