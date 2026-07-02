package cn.superhuang.superops.kafka.manager.kafka.dto;

public record BrokerConfigDto(
        String name,
        String value,
        String source,
        boolean readOnly,
        boolean sensitive) {
}
