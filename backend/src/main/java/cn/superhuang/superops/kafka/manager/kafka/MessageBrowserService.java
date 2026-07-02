package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.kafka.EncodingSupport.EncodedBytes;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageHeaderDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageRecordDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.ReadMessagesResponse;
import cn.superhuang.superops.kafka.manager.schema.AvroDecoderService;
import cn.superhuang.superops.kafka.manager.schema.dto.DecodedMessageValue;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.consumer.OffsetAndTimestamp;
import org.apache.kafka.common.TopicPartition;
import org.springframework.stereotype.Service;

@Service
public class MessageBrowserService {
    private static final int MAX_LIMIT = 500;

    private final KafkaClientFactory clientFactory;
    private final AvroDecoderService avroDecoderService;

    public MessageBrowserService(KafkaClientFactory clientFactory, AvroDecoderService avroDecoderService) {
        this.clientFactory = clientFactory;
        this.avroDecoderService = avroDecoderService;
    }

    public ReadMessagesResponse read(
            String clusterId,
            String topic,
            int partition,
            String startMode,
            Long offset,
            Long timestamp,
            int limit,
            long timeoutMs,
            String filter) {
        int safeLimit = Math.min(Math.max(limit, 1), MAX_LIMIT);
        long safeTimeoutMs = Math.min(Math.max(timeoutMs, 500), 15000);
        String normalizedFilter = filter == null ? "" : filter.trim().toLowerCase();
        TopicPartition topicPartition = new TopicPartition(topic, partition);

        try (KafkaConsumer<byte[], byte[]> consumer = clientFactory.consumer(clusterId)) {
            consumer.assign(List.of(topicPartition));
            long beginning = consumer.beginningOffsets(List.of(topicPartition)).get(topicPartition);
            long end = consumer.endOffsets(List.of(topicPartition)).get(topicPartition);
            long startOffset = resolveStartOffset(
                    consumer,
                    topicPartition,
                    beginning,
                    end,
                    startMode,
                    offset,
                    timestamp,
                    safeLimit);
            consumer.seek(topicPartition, startOffset);

            long deadline = System.currentTimeMillis() + safeTimeoutMs;
            long nextOffset = startOffset;
            List<MessageRecordDto> records = new ArrayList<>();
            while (records.size() < safeLimit && System.currentTimeMillis() < deadline) {
                var polled = consumer.poll(Duration.ofMillis(250));
                for (ConsumerRecord<byte[], byte[]> record : polled.records(topicPartition)) {
                    nextOffset = record.offset() + 1;
                    if (records.size() >= safeLimit) {
                        break;
                    }
                    MessageRecordDto dto = toDto(clusterId, record);
                    if (matches(dto, normalizedFilter)) {
                        records.add(dto);
                    }
                }
                if (polled.isEmpty() && nextOffset >= end) {
                    break;
                }
            }
            return new ReadMessagesResponse(topic, partition, startOffset, end, records);
        }
    }

    long resolveStartOffset(
            KafkaConsumer<byte[], byte[]> consumer,
            TopicPartition topicPartition,
            long beginning,
            long end,
            String startMode,
            Long offset,
            Long timestamp,
            int limit) {
        String mode = startMode == null ? "LATEST" : startMode.toUpperCase();
        return switch (mode) {
            case "EARLIEST" -> beginning;
            case "OFFSET" -> {
                if (offset == null) {
                    throw new IllegalArgumentException("offset is required for OFFSET mode");
                }
                yield Math.max(beginning, Math.min(offset, end));
            }
            case "TIMESTAMP" -> {
                if (timestamp == null) {
                    throw new IllegalArgumentException("timestamp is required for TIMESTAMP mode");
                }
                OffsetAndTimestamp result = consumer.offsetsForTimes(Map.of(topicPartition, timestamp)).get(topicPartition);
                yield result == null ? end : Math.max(beginning, Math.min(result.offset(), end));
            }
            case "LATEST" -> Math.max(beginning, end - limit);
            default -> throw new IllegalArgumentException("Unsupported start mode: " + startMode);
        };
    }

    MessageRecordDto toDto(String clusterId, ConsumerRecord<byte[], byte[]> record) {
        EncodedBytes key = EncodingSupport.encode(record.key());
        EncodedBytes value = EncodingSupport.encode(record.value());
        DecodedMessageValue decoded = avroDecoderService.tryDecode(clusterId, record.value());
        List<MessageHeaderDto> headers = new ArrayList<>();
        record.headers().forEach(header -> {
            EncodedBytes encodedHeader = EncodingSupport.encode(header.value());
            headers.add(new MessageHeaderDto(header.key(), encodedHeader.value(), encodedHeader.encoding()));
        });
        return new MessageRecordDto(
                record.partition(),
                record.offset(),
                record.timestamp(),
                record.timestampType().name,
                key.value(),
                key.encoding(),
                toBase64(record.key()),
                value.value(),
                value.encoding(),
                toBase64(record.value()),
                decoded == null ? null : decoded.value(),
                decoded == null ? null : decoded.encoding(),
                value.size(),
                headers);
    }

    private String toBase64(byte[] bytes) {
        return bytes == null ? null : Base64.getEncoder().encodeToString(bytes);
    }

    boolean matches(MessageRecordDto record, String filter) {
        if (filter.isEmpty()) {
            return true;
        }
        if (contains(record.key(), filter)
                || contains(record.value(), filter)
                || contains(record.decodedValue(), filter)
                || contains(String.valueOf(record.offset()), filter)
                || contains(String.valueOf(record.timestamp()), filter)) {
            return true;
        }
        for (MessageHeaderDto header : record.headers()) {
            if (contains(header.key(), filter) || contains(header.value(), filter)) {
                return true;
            }
        }
        return false;
    }

    private boolean contains(String value, String filter) {
        return value != null && value.toLowerCase().contains(filter);
    }
}
