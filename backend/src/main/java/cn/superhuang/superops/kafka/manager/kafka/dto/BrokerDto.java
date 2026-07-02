package cn.superhuang.superops.kafka.manager.kafka.dto;

public record BrokerDto(int id, String host, int port, String rack) {
}

