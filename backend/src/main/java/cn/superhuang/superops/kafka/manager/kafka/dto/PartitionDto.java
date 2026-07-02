package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record PartitionDto(
        int partition,
        BrokerDto leader,
        List<BrokerDto> replicas,
        List<BrokerDto> isr) {
}

