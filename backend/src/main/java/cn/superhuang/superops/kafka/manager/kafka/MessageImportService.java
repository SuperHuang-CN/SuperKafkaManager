package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportExecuteRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportItemResultDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportPreviewRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportPreviewResponse;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportRecordDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.MessageImportResultDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.stereotype.Service;

@Service
public class MessageImportService {
    private static final int MAX_PREVIEW = 200;
    private static final int MAX_IMPORT_RECORDS = 10_000;

    private final KafkaClientFactory clientFactory;
    private final ObjectMapper objectMapper;
    private final AuditLogger auditLogger;

    public MessageImportService(KafkaClientFactory clientFactory, ObjectMapper objectMapper, AuditLogger auditLogger) {
        this.clientFactory = clientFactory;
        this.objectMapper = objectMapper;
        this.auditLogger = auditLogger;
    }

    public MessageImportPreviewResponse preview(MessageImportPreviewRequest request) {
        int maxPreview = Math.min(Math.max(request.maxPreview(), 1), MAX_PREVIEW);
        ParsedImport parsed = parse(request.format(), request.content(), request.defaultPartition(), maxPreview);
        return new MessageImportPreviewResponse(
                parsed.format,
                parsed.totalRecords,
                parsed.records.size() > maxPreview ? parsed.records.subList(0, maxPreview) : parsed.records,
                parsed.errors);
    }

    public MessageImportResultDto execute(String clusterId, String topic, MessageImportExecuteRequest request) {
        int maxRecords = Math.min(Math.max(request.maxRecords(), 1), MAX_IMPORT_RECORDS);
        ParsedImport parsed = parse(request.format(), request.content(), request.defaultPartition(), maxRecords);
        List<MessageImportItemResultDto> items = new ArrayList<>();

        for (String error : parsed.errors) {
            items.add(new MessageImportItemResultDto(0, null, null, null, error));
        }

        int success = 0;
        try (KafkaProducer<byte[], byte[]> producer = clientFactory.producer(clusterId)) {
            for (MessageImportRecordDto record : parsed.records) {
                try {
                    ProducerRecord<byte[], byte[]> producerRecord = new ProducerRecord<>(
                            topic,
                            record.partition(),
                            null,
                            EncodingSupport.textBytes(record.key()),
                            EncodingSupport.textBytes(record.value()));
                    if (record.headers() != null) {
                        record.headers().forEach((key, value) ->
                                producerRecord.headers().add(key, value == null ? null : value.getBytes(StandardCharsets.UTF_8)));
                    }
                    var metadata = producer.send(producerRecord).get(20, TimeUnit.SECONDS);
                    items.add(new MessageImportItemResultDto(
                            record.line(),
                            metadata.partition(),
                            metadata.offset(),
                            metadata.timestamp(),
                            null));
                    success++;
                } catch (Exception ex) {
                    items.add(new MessageImportItemResultDto(record.line(), record.partition(), null, null, ex.getMessage()));
                }
            }
        }

        int failures = items.size() - success;
        auditLogger.log("MESSAGES_IMPORTED", clusterId, topic, "success=" + success + ", failed=" + failures);
        return new MessageImportResultDto(parsed.records.size() + parsed.errors.size(), success, failures, items);
    }

    private ParsedImport parse(String rawFormat, String content, Integer defaultPartition, int limit) {
        String format = normalizeFormat(rawFormat);
        String safeContent = content == null ? "" : content;
        return switch (format) {
            case "JSONL" -> parseJsonl(format, safeContent, defaultPartition, limit);
            case "CSV" -> parseCsv(format, safeContent, defaultPartition, limit);
            case "TEXT" -> parseText(format, safeContent, defaultPartition, limit);
            default -> throw new IllegalArgumentException("Unsupported import format: " + rawFormat);
        };
    }

    private ParsedImport parseJsonl(String format, String content, Integer defaultPartition, int limit) {
        ParsedImport parsed = new ParsedImport(format);
        String[] lines = content.split("\\R", -1);
        for (int index = 0; index < lines.length && parsed.records.size() < limit; index++) {
            String line = lines[index].trim();
            if (line.isEmpty()) {
                continue;
            }
            try {
                JsonNode node = objectMapper.readTree(line);
                parsed.records.add(jsonRecord(index + 1, node, defaultPartition, line));
                parsed.totalRecords++;
            } catch (Exception ex) {
                parsed.errors.add("Line " + (index + 1) + ": " + ex.getMessage());
            }
        }
        return parsed;
    }

    private MessageImportRecordDto jsonRecord(int line, JsonNode node, Integer defaultPartition, String rawLine) throws Exception {
        if (!node.isObject()) {
            return new MessageImportRecordDto(line, defaultPartition, null, rawLine, Map.of());
        }
        Integer partition = node.hasNonNull("partition") ? node.get("partition").asInt() : defaultPartition;
        String key = textOrJson(node.get("key"));
        String value = node.has("value") ? textOrJson(node.get("value")) : rawLine;
        Map<String, String> headers = new LinkedHashMap<>();
        JsonNode headersNode = node.get("headers");
        if (headersNode != null && headersNode.isObject()) {
            headersNode.fields().forEachRemaining(entry -> headers.put(entry.getKey(), entry.getValue().asText()));
        }
        return new MessageImportRecordDto(line, partition, key, value == null ? "" : value, headers);
    }

    private String textOrJson(JsonNode node) throws Exception {
        if (node == null || node.isNull()) {
            return null;
        }
        return node.isTextual() ? node.asText() : objectMapper.writeValueAsString(node);
    }

    private ParsedImport parseCsv(String format, String content, Integer defaultPartition, int limit) {
        ParsedImport parsed = new ParsedImport(format);
        String[] lines = content.split("\\R", -1);
        List<String> header = null;
        Map<String, Integer> columns = new HashMap<>();
        for (int index = 0; index < lines.length && parsed.records.size() < limit; index++) {
            String line = lines[index];
            if (line.trim().isEmpty()) {
                continue;
            }
            try {
                List<String> values = parseCsvLine(line);
                if (header == null) {
                    header = values;
                    for (int column = 0; column < header.size(); column++) {
                        columns.put(header.get(column).trim().toLowerCase(), column);
                    }
                    if (!columns.containsKey("value")) {
                        parsed.errors.add("CSV header must include a value column");
                        return parsed;
                    }
                    continue;
                }
                Integer partition = csvInteger(values, columns.get("partition"), defaultPartition);
                String key = csvValue(values, columns.get("key"));
                String value = csvValue(values, columns.get("value"));
                Map<String, String> headers = parseHeaderPairs(csvValue(values, columns.get("headers")));
                parsed.records.add(new MessageImportRecordDto(index + 1, partition, key, value == null ? "" : value, headers));
                parsed.totalRecords++;
            } catch (Exception ex) {
                parsed.errors.add("Line " + (index + 1) + ": " + ex.getMessage());
            }
        }
        return parsed;
    }

    private ParsedImport parseText(String format, String content, Integer defaultPartition, int limit) {
        ParsedImport parsed = new ParsedImport(format);
        String[] lines = content.split("\\R", -1);
        for (int index = 0; index < lines.length && parsed.records.size() < limit; index++) {
            if (lines[index].isEmpty()) {
                continue;
            }
            parsed.records.add(new MessageImportRecordDto(index + 1, defaultPartition, null, lines[index], Map.of()));
            parsed.totalRecords++;
        }
        return parsed;
    }

    private List<String> parseCsvLine(String line) {
        List<String> values = new ArrayList<>();
        StringBuilder value = new StringBuilder();
        boolean quoted = false;
        for (int index = 0; index < line.length(); index++) {
            char ch = line.charAt(index);
            if (ch == '"') {
                if (quoted && index + 1 < line.length() && line.charAt(index + 1) == '"') {
                    value.append('"');
                    index++;
                } else {
                    quoted = !quoted;
                }
            } else if (ch == ',' && !quoted) {
                values.add(value.toString());
                value.setLength(0);
            } else {
                value.append(ch);
            }
        }
        values.add(value.toString());
        return values;
    }

    private Integer csvInteger(List<String> values, Integer index, Integer fallback) {
        String value = csvValue(values, index);
        return value == null || value.isBlank() ? fallback : Integer.parseInt(value.trim());
    }

    private String csvValue(List<String> values, Integer index) {
        if (index == null || index < 0 || index >= values.size()) {
            return null;
        }
        return values.get(index);
    }

    private Map<String, String> parseHeaderPairs(String raw) {
        if (raw == null || raw.isBlank()) {
            return Map.of();
        }
        Map<String, String> headers = new LinkedHashMap<>();
        for (String part : raw.split("[;,]")) {
            String trimmed = part.trim();
            int separator = trimmed.indexOf('=');
            if (separator > 0) {
                headers.put(trimmed.substring(0, separator).trim(), trimmed.substring(separator + 1).trim());
            }
        }
        return headers;
    }

    private String normalizeFormat(String format) {
        if (format == null || format.isBlank()) {
            return "JSONL";
        }
        String normalized = format.trim().toUpperCase();
        return "JSON".equals(normalized) ? "JSONL" : normalized;
    }

    private static class ParsedImport {
        private final String format;
        private final List<MessageImportRecordDto> records = new ArrayList<>();
        private final List<String> errors = new ArrayList<>();
        private int totalRecords;

        private ParsedImport(String format) {
            this.format = format;
        }
    }
}
