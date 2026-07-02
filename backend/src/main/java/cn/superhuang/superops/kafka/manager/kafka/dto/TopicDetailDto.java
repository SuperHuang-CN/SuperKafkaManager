package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;
import java.util.Map;

public record TopicDetailDto(
        String name,
        boolean internal,
        List<PartitionDto> partitions,
        Map<String, String> configs) {
}

