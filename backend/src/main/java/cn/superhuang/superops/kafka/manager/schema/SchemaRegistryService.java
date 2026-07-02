package cn.superhuang.superops.kafka.manager.schema;

import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.SecretCryptoService;
import cn.superhuang.superops.kafka.manager.config.model.SchemaRegistryProfile;
import cn.superhuang.superops.kafka.manager.schema.dto.RegisterSchemaRequest;
import cn.superhuang.superops.kafka.manager.schema.dto.SchemaSubjectVersionDto;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

@Service
public class SchemaRegistryService {
    private final ConfigStore configStore;
    private final SecretCryptoService cryptoService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final Map<String, SchemaSubjectVersionDto> schemaIdCache = new ConcurrentHashMap<>();

    public SchemaRegistryService(ConfigStore configStore, SecretCryptoService cryptoService, ObjectMapper objectMapper) {
        this.configStore = configStore;
        this.cryptoService = cryptoService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public List<String> subjects(String clusterId) {
        String body = get(clusterId, "/subjects");
        try {
            return objectMapper.readValue(body, new TypeReference<List<String>>() {
            });
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to parse Schema Registry subjects", ex);
        }
    }

    public List<Integer> versions(String clusterId, String subject) {
        String body = get(clusterId, "/subjects/" + encode(subject) + "/versions");
        try {
            return objectMapper.readValue(body, new TypeReference<List<Integer>>() {
            });
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to parse Schema Registry versions", ex);
        }
    }

    public SchemaSubjectVersionDto version(String clusterId, String subject, int version) {
        return parseVersion(get(clusterId, "/subjects/" + encode(subject) + "/versions/" + version));
    }

    public SchemaSubjectVersionDto schemaById(String clusterId, int schemaId) {
        String key = clusterId + ":" + schemaId;
        return schemaIdCache.computeIfAbsent(key, ignored -> parseVersion(get(clusterId, "/schemas/ids/" + schemaId)));
    }

    public SchemaSubjectVersionDto register(String clusterId, RegisterSchemaRequest request) {
        try {
            String schemaType = request.schemaType() == null || request.schemaType().isBlank()
                    ? "AVRO"
                    : request.schemaType().toUpperCase();
            String body = objectMapper.writeValueAsString(Map.of(
                    "schemaType", schemaType,
                    "schema", request.schema()));
            return parseVersion(post(clusterId, "/subjects/" + encode(request.subject()) + "/versions", body));
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to register schema", ex);
        }
    }

    private SchemaSubjectVersionDto parseVersion(String body) {
        try {
            JsonNode node = objectMapper.readTree(body);
            return new SchemaSubjectVersionDto(
                    node.path("subject").asText(null),
                    node.path("version").asInt(-1),
                    node.path("id").asInt(),
                    node.path("schemaType").asText("AVRO"),
                    node.path("schema").asText());
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to parse Schema Registry response", ex);
        }
    }

    private String get(String clusterId, String path) {
        return request(clusterId, "GET", path, null);
    }

    private String post(String clusterId, String path, String body) {
        return request(clusterId, "POST", path, body);
    }

    private String request(String clusterId, String method, String path, String body) {
        SchemaRegistryProfile profile = configStore.findSchemaRegistry(clusterId)
                .orElseThrow(() -> new IllegalArgumentException("No Schema Registry configured for cluster " + clusterId));
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder()
                    .uri(URI.create(trimRight(profile.getUrl()) + path))
                    .timeout(Duration.ofSeconds(20));
            applyHeaders(builder, profile);
            if ("POST".equals(method)) {
                builder.header("Content-Type", "application/vnd.schemaregistry.v1+json")
                        .POST(HttpRequest.BodyPublishers.ofString(body == null ? "" : body, StandardCharsets.UTF_8));
            } else {
                builder.GET();
            }
            HttpResponse<String> response = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() >= 400) {
                throw new IllegalStateException("Schema Registry request failed with HTTP " + response.statusCode() + ": " + response.body());
            }
            return response.body();
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Schema Registry request failed: " + ex.getMessage(), ex);
        }
    }

    private void applyHeaders(HttpRequest.Builder builder, SchemaRegistryProfile profile) {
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
