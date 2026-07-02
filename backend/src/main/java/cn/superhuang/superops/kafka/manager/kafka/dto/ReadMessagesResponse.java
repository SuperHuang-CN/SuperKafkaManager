package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record ReadMessagesResponse(
        String topic,
        int partition,
        long startOffset,
        long endOffset,
        List<MessageRecordDto> records) {
}

