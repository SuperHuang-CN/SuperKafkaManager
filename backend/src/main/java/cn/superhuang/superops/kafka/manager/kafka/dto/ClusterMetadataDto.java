package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record ClusterMetadataDto(String clusterId, BrokerDto controller, List<BrokerDto> brokers) {
}

