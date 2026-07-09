package cn.superhuang.superops.kafka.manager.system;

public record SystemDatabaseRuntimeConfig(
        SystemDatabaseType type,
        String jdbcUrl,
        String username,
        String password,
        String driverClassName
) {
}
