package cn.superhuang.superops.kafka.manager.kafka.dto;

public record AclBindingDto(
        String resourceType,
        String resourceName,
        String patternType,
        String principal,
        String host,
        String operation,
        String permissionType) {
}
