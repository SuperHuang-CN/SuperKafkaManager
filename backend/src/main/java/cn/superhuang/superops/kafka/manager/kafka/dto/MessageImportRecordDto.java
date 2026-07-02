package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.Map;

public record MessageImportRecordDto(
        int line,
        Integer partition,
        String key,
        String value,
        Map<String, String> headers) {
}
