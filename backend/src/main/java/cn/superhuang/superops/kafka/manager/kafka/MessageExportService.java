package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.kafka.dto.ReadMessagesResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@Service
public class MessageExportService {
    private static final int MAX_EXPORT_LIMIT = 10_000;

    private final MessageBrowserService messageBrowserService;
    private final ObjectMapper objectMapper;

    public MessageExportService(MessageBrowserService messageBrowserService, ObjectMapper objectMapper) {
        this.messageBrowserService = messageBrowserService;
        this.objectMapper = objectMapper;
    }

    public StreamingResponseBody exportJsonl(
            String clusterId,
            String topic,
            int partition,
            String startMode,
            Long offset,
            Long timestamp,
            int limit,
            String filter) {
        int safeLimit = Math.min(Math.max(limit, 1), MAX_EXPORT_LIMIT);
        return outputStream -> {
            ReadMessagesResponse response = messageBrowserService.read(
                    clusterId,
                    topic,
                    partition,
                    startMode,
                    offset,
                    timestamp,
                    safeLimit,
                    30_000,
                    filter);
            try (OutputStreamWriter writer = new OutputStreamWriter(outputStream, StandardCharsets.UTF_8)) {
                for (var record : response.records()) {
                    writer.write(objectMapper.writeValueAsString(record));
                    writer.write('\n');
                }
            }
        };
    }
}
