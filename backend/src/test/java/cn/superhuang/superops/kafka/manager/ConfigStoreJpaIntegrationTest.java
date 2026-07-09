package cn.superhuang.superops.kafka.manager;

import static org.assertj.core.api.Assertions.assertThat;

import cn.superhuang.superops.kafka.manager.audit.persistence.OperationLogRepository;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.model.AppConfig;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ConfigStoreJpaIntegrationTest {
    private static final Path TEST_DIR = createTempDir();
    private final HttpClient httpClient = HttpClient.newHttpClient();

    @LocalServerPort
    private int port;

    @Autowired
    private ConfigStore configStore;

    @Autowired
    private OperationLogRepository operationLogRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @DynamicPropertySource
    static void systemDatabaseProperties(DynamicPropertyRegistry registry) {
        registry.add("super.kafka-manager.system-database.config-path",
                () -> TEST_DIR.resolve("system-storage.json").toString());
        registry.add("super.kafka-manager.system-database.local-path",
                () -> TEST_DIR.resolve("system").resolve("super-kafka-manager").toString());
        registry.add("server.error.include-message", () -> "always");
        registry.add("server.error.include-stacktrace", () -> "always");
    }

    @Test
    void setupLoginAndConfigArePersistedInJpaStore() throws Exception {
        HttpResponse<String> setupStatus = get("/api/setup/status", null);
        assertThat(setupStatus.statusCode()).isEqualTo(200);
        assertThat(objectMapper.readTree(setupStatus.body()).path("initialized").asBoolean()).isFalse();
        assertThat(objectMapper.readTree(setupStatus.body()).path("storageConfigured").asBoolean()).isFalse();

        HttpResponse<String> setup = postJson("/api/setup/initialize", null, """
                {
                  "storage": {
                    "mode": "LOCAL",
                    "provider": "H2",
                    "local": {
                      "path": "%s"
                    }
                  },
                  "admin": {
                    "username": "admin",
                    "displayName": "Admin",
                    "password": "Admin1234"
                  }
                }
                """.formatted(TEST_DIR.resolve("system").resolve("super-kafka-manager").toString().replace("\\", "\\\\")));
        assertThat(setup.statusCode()).as(setup.body()).isEqualTo(200);
        assertThat(objectMapper.readTree(setup.body()).path("username").asText()).isEqualTo("admin");
        String session = setup.headers().firstValue("Set-Cookie")
                .orElseThrow(() -> new AssertionError("SUPER_SESSION cookie missing"))
                .split(";", 2)[0];
        assertThat(session).startsWith("SUPER_SESSION=");

        HttpResponse<String> me = get("/api/auth/me", session);
        assertThat(me.statusCode()).as(me.body()).isEqualTo(200);
        assertThat(objectMapper.readTree(me.body()).path("role").asText()).isEqualTo("SUPER_ADMIN");

        HttpResponse<String> saveConfig = postJson("/api/config/action/save", session, """
                {
                  "sessionExpireMinutes": 360,
                  "allowDangerousOperations": true,
                  "connectionGroups": [
                    {"id": "local", "name": "Local", "description": "Local resources"}
                  ],
                  "clusters": [
                    {
                      "id": "local-kafka",
                      "name": "Local Kafka",
                      "environment": "dev",
                      "groupId": "local",
                      "bootstrapServers": "localhost:9092",
                      "properties": {
                        "security.protocol": "PLAINTEXT",
                        "sasl.jaas.config": "password-secret"
                      }
                    }
                  ],
                  "schemaRegistries": [
                    {
                      "id": "local-schema",
                      "clusterId": "local-kafka",
                      "name": "Local Schema Registry",
                      "groupId": "local",
                      "url": "http://localhost:8081",
                      "properties": {"basic.auth.userinfo": "user:pass"}
                    }
                  ],
                  "connectClusters": [
                    {
                      "id": "local-connect",
                      "clusterId": "local-kafka",
                      "name": "Local Connect",
                      "groupId": "local",
                      "url": "http://localhost:8083",
                      "properties": {"authorization": "Bearer secret-token"}
                    }
                  ],
                  "topicFolders": [
                    {
                      "id": "orders-folder",
                      "clusterId": "local-kafka",
                      "name": "Orders",
                      "mode": "PREFIX",
                      "pattern": "orders.",
                      "topics": ["orders.created"]
                    }
                  ],
                  "topicPreferences": {
                    "local-kafka::orders.created": {
                      "keyContentType": "json",
                      "valueContentType": "json",
                      "liveTailLimit": 50
                    }
                  }
                }
                """);
        assertThat(saveConfig.statusCode()).as(saveConfig.body()).isEqualTo(200);
        JsonNode configResponse = objectMapper.readTree(saveConfig.body());
        assertThat(configResponse.path("clusters").get(0).path("id").asText()).isEqualTo("local-kafka");
        assertThat(configResponse.path("schemaRegistries").get(0).path("id").asText()).isEqualTo("local-schema");
        assertThat(configResponse.path("connectClusters").get(0).path("id").asText()).isEqualTo("local-connect");
        assertThat(configResponse.path("topicFolders").get(0).path("topics").get(0).asText()).isEqualTo("orders.created");
        assertThat(configResponse.path("topicPreferences").path("local-kafka::orders.created").path("liveTailLimit").asInt()).isEqualTo(50);

        AppConfig stored = configStore.getConfig();
        assertThat(stored.getSecurity().isAllowDangerousOperations()).isTrue();
        assertThat(stored.getClusters()).hasSize(1);
        assertThat(stored.getSchemaRegistries()).hasSize(1);
        assertThat(stored.getConnectClusters()).hasSize(1);
        assertThat(stored.getTopicFolders()).hasSize(1);
        assertThat(stored.getTopicPreferences()).containsKey("local-kafka::orders.created");
        assertThat(stored.getClusters().get(0).getProperties().get("sasl.jaas.config")).startsWith("ENC(");
        assertThat(stored.getSchemaRegistries().get(0).getProperties().get("basic.auth.userinfo")).startsWith("ENC(");
        assertThat(stored.getConnectClusters().get(0).getProperties().get("authorization")).startsWith("ENC(");
        assertThat(operationLogRepository.count()).isGreaterThan(0);
    }

    private HttpResponse<String> get(String path, String cookie) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(uri(path)).GET();
        if (cookie != null) {
            builder.header("Cookie", cookie);
        }
        return httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> postJson(String path, String cookie, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(uri(path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        if (cookie != null) {
            builder.header("Cookie", cookie);
        }
        return httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }

    private static Path createTempDir() {
        try {
            return Files.createTempDirectory("super-kafka-manager-test-");
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to create temp test directory", ex);
        }
    }
}
