package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record ConsumerGroupDetailDto(
        String groupId,
        String state,
        String partitionAssignor,
        int memberCount,
        List<ConsumerGroupOffsetDto> offsets) {
}
