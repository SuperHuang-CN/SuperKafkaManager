package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record OffsetResetPreviewResponse(
        String groupId,
        String state,
        int activeMembers,
        List<OffsetResetPreviewItem> items) {
}

