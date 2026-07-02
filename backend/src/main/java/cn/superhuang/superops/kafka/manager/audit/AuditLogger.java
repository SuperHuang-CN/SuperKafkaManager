package cn.superhuang.superops.kafka.manager.audit;

import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class AuditLogger {
    private final ConfigStore configStore;
    private final ObjectMapper objectMapper;

    public AuditLogger(ConfigStore configStore, ObjectMapper objectMapper) {
        this.configStore = configStore;
        this.objectMapper = objectMapper;
    }

    public synchronized void log(String action, String clusterId, String topic, String detail) {
        try {
            Path auditPath = configStore.getConfigPath().getParent().resolve("audit.log");
            Files.createDirectories(auditPath.getParent());
            Map<String, Object> event = new LinkedHashMap<>();
            event.put("time", OffsetDateTime.now().toString());
            event.put("user", "admin");
            event.put("action", action);
            event.put("clusterId", clusterId);
            event.put("topic", topic);
            event.put("detail", detail);
            String line = objectMapper.writeValueAsString(event) + System.lineSeparator();
            Files.writeString(auditPath, line, StandardCharsets.UTF_8,
                    StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to write audit log", ex);
        }
    }
}

