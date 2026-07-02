package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;

public record MessageRecordDto(
        int partition,
        long offset,
        long timestamp,
        String timestampType,
        String key,
        String keyEncoding,
        String keyBase64,
        String value,
        String valueEncoding,
        String valueBase64,
        String decodedValue,
        String decodedEncoding,
        int valueSize,
        List<MessageHeaderDto> headers) {
}
