package cn.superhuang.superops.kafka.manager.kafka.dto;

public record MessageImportItemResultDto(
        int line,
        Integer partition,
        Long offset,
        Long timestamp,
        String error) {
}
