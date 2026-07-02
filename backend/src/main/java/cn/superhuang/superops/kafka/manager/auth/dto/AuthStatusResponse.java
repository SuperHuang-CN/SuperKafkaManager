package cn.superhuang.superops.kafka.manager.auth.dto;

public record AuthStatusResponse(boolean authenticated, boolean setupRequired, String username) {
}

