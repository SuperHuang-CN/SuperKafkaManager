package cn.superhuang.superops.kafka.manager.kafka.dto;

public record ProduceResponse(String topic, int partition, long offset, long timestamp) {
}

