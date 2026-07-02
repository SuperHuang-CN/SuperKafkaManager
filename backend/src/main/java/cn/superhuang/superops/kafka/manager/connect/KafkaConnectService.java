package cn.superhuang.superops.kafka.manager.connect;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.SecretCryptoService;
import cn.superhuang.superops.kafka.manager.config.model.ConnectProfile;
import cn.superhuang.superops.kafka.manager.connect.dto.ConnectConnectorDetailDto;
import cn.superhuang.superops.kafka.manager.connect.dto.ConnectConnectorSummaryDto;
import cn.superhuang.superops.kafka.manager.connect.dto.CreateConnectorRequest;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class KafkaConnectService {
    private final ConfigStore configStore;
    private final SecretCryptoService cryptoService;
    private final ObjectMapper objectMapper;
    private final AuditLogger auditLogger;
    private final HttpClient httpClient;

    public KafkaConnectService(
            ConfigStore configStore,
            SecretCryptoService cryptoService,
            ObjectMapper objectMapper,
            AuditLogger auditLogger) {
        this.configStore = configStore;
        this.cryptoService = cryptoService;
        this.objectMapper = objectMapper;
        this.auditLogger = auditLogger;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public List<ConnectConnectorSummaryDto> connectors(String clusterId) {
        JsonNode root = requestJson(clusterId, "GET", "/connectors?expand=info&expand=status");
        List<ConnectConnectorSummaryDto> connectors = new ArrayList<>();
        root.fields().forEachRemaining(entry -> {
            String name = entry.getKey();
            JsonNode wrapper = entry.getValue();
            JsonNode info = wrapper.path("info");
            JsonNode status = wrapper.path("status");
            JsonNode connectorStatus = status.path("connector");
            int failedTasks = 0;
            int totalTasks = 0;
            for (JsonNode task : status.path("tasks")) {
                totalTasks++;
                if ("FAILED".equalsIgnoreCase(task.path("state").asText())) {
                    failedTasks++;
                }
            }
            connectors.add(new ConnectConnectorSummaryDto(
                    name,
                    info.path("config").path("connector.class").asText("-"),
                    info.path("type").asText("-"),
                    connectorStatus.path("state").asText("-"),
                    connectorStatus.path("worker_id").asText("-"),
                    totalTasks,
                    failedTasks));
        });
        connectors.sort(Comparator.comparing(ConnectConnectorSummaryDto::name, String.CASE_INSENSITIVE_ORDER));
        return connectors;
    }

    public ConnectConnectorDetailDto connector(String clusterId, String name) {
        JsonNode info = requestJson(clusterId, "GET", "/connectors/" + encode(name));
        JsonNode status = requestJson(clusterId, "GET", "/connectors/" + encode(name) + "/status");
        JsonNode config = requestJson(clusterId, "GET", "/connectors/" + encode(name) + "/config");
        return new ConnectConnectorDetailDto(name, info, status, config);
    }

    public JsonNode plugins(String clusterId) {
        return requestJson(clusterId, "GET", "/connector-plugins");
    }

    public ConnectConnectorDetailDto create(String clusterId, CreateConnectorRequest request) {
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "name", request.name(),
                    "config", request.config() == null ? Map.of() : request.config()));
            request(clusterId, "POST", "/connectors", body);
            auditLogger.log("CONNECTOR_CREATED", clusterId, null, "connector=" + request.name());
            return connector(clusterId, request.name());
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to create connector", ex);
        }
    }

    public void pause(String clusterId, String name) {
        request(clusterId, "PUT", "/connectors/" + encode(name) + "/pause");
        auditLogger.log("CONNECTOR_PAUSED", clusterId, null, "connector=" + name);
    }

    public void resume(String clusterId, String name) {
        request(clusterId, "PUT", "/connectors/" + encode(name) + "/resume");
        auditLogger.log("CONNECTOR_RESUMED", clusterId, null, "connector=" + name);
    }

    public void restart(String clusterId, String name) {
        request(clusterId, "POST", "/connectors/" + encode(name) + "/restart?includeTasks=true&onlyFailed=false");
        auditLogger.log("CONNECTOR_RESTARTED", clusterId, null, "connector=" + name);
    }

    public void restartTask(String clusterId, String name, int taskId) {
        request(clusterId, "POST", "/connectors/" + encode(name) + "/tasks/" + taskId + "/restart");
        auditLogger.log("CONNECTOR_TASK_RESTARTED", clusterId, null, "connector=" + name + ", taskId=" + taskId);
    }

    private JsonNode requestJson(String clusterId, String method, String path) {
        try {
            String body = request(clusterId, method, path);
            return body == null || body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
        } catch (Exception ex) {
            throw new IllegalStateException("Kafka Connect response parsing failed", ex);
        }
    }

    private String request(String clusterId, String method, String path) {
        return request(clusterId, method, path, null);
    }

    private String request(String clusterId, String method, String path, String body) {
        ConnectProfile profile = configStore.findConnect(clusterId)
                .orElseThrow(() -> new IllegalArgumentException("No Kafka Connect cluster configured for cluster " + clusterId));
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder()
                    .uri(URI.create(trimRight(profile.getUrl()) + path))
                    .timeout(Duration.ofSeconds(20));
            applyHeaders(builder, profile);
            switch (method) {
                case "GET" -> builder.GET();
                case "PUT" -> builder.PUT(HttpRequest.BodyPublishers.noBody());
                case "POST" -> {
                    if (body == null) {
                        builder.POST(HttpRequest.BodyPublishers.noBody());
                    } else {
                        builder.header("Content-Type", "application/json")
                                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
                    }
                }
                default -> throw new IllegalArgumentException("Unsupported HTTP method " + method);
            }
            HttpResponse<String> response = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() >= 400) {
                throw new IllegalStateException("Kafka Connect request failed with HTTP " + response.statusCode() + ": " + response.body());
            }
            return response.body();
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Kafka Connect request failed: " + ex.getMessage(), ex);
        }
    }

    private void applyHeaders(HttpRequest.Builder builder, ConnectProfile profile) {
        Map<String, String> properties = cryptoService.decryptMap(
                profile.getProperties(),
                configStore.getConfig().getSecurity().getSecretKey());
        properties.forEach((key, value) -> {
            if (key != null && key.startsWith("header.") && value != null) {
                builder.header(key.substring("header.".length()), value);
            }
        });
        String authHeader = properties.get("authorization");
        if (authHeader != null && !authHeader.isBlank()) {
            builder.header("Authorization", authHeader);
        }
        String basic = properties.getOrDefault("basic.auth.userinfo", properties.get("basic.auth.user.info"));
        if (basic != null && !basic.isBlank()) {
            builder.header("Authorization", "Basic " + Base64.getEncoder().encodeToString(basic.getBytes(StandardCharsets.UTF_8)));
        }
    }

    private String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private String trimRight(String value) {
        return value == null ? "" : value.replaceAll("/+$", "");
    }
}
