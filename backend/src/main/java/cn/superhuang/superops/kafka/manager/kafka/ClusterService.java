package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.config.SecretCryptoService;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.model.ClusterProfile;
import cn.superhuang.superops.kafka.manager.kafka.dto.BrokerConfigDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.BrokerDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.ClusterMetadataDto;
import cn.superhuang.superops.kafka.manager.kafka.dto.TestClusterResponse;
import java.util.Comparator;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.CommonClientConfigs;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.DescribeClusterResult;
import org.apache.kafka.common.Node;
import org.apache.kafka.common.config.ConfigResource;
import org.springframework.stereotype.Service;

@Service
public class ClusterService {
    private final KafkaClientFactory clientFactory;
    private final ConfigStore configStore;
    private final SecretCryptoService cryptoService;

    public ClusterService(KafkaClientFactory clientFactory, ConfigStore configStore, SecretCryptoService cryptoService) {
        this.clientFactory = clientFactory;
        this.configStore = configStore;
        this.cryptoService = cryptoService;
    }

    public ClusterMetadataDto metadata(String clusterId) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            return describe(admin);
        }
    }

    public TestClusterResponse test(ClusterProfile profile) {
        Properties props = new Properties();
        props.put(CommonClientConfigs.BOOTSTRAP_SERVERS_CONFIG, profile.getBootstrapServers());
        props.put(AdminClientConfig.REQUEST_TIMEOUT_MS_CONFIG, "8000");
        props.put(AdminClientConfig.DEFAULT_API_TIMEOUT_MS_CONFIG, "10000");
        Map<String, String> resolvedProperties = cryptoService.decryptMap(profile.getProperties(), configStore.getConfig().getSecurity().getSecretKey());
        resolvedProperties.forEach(props::put);
        Map<String, String> sanitized = cryptoService.maskSensitiveMap(profile.getProperties());
        try (Admin admin = Admin.create(props)) {
            ClusterMetadataDto metadata = describe(admin);
            return new TestClusterResponse(true, "Connection succeeded", metadata, buildDiagnostics(profile, resolvedProperties, null), sanitized);
        } catch (Exception ex) {
            return new TestClusterResponse(false, ex.getMessage(), null, buildDiagnostics(profile, resolvedProperties, ex), sanitized);
        }
    }

    public List<BrokerConfigDto> brokerConfigs(String clusterId, int brokerId) throws Exception {
        ConfigResource resource = new ConfigResource(ConfigResource.Type.BROKER, String.valueOf(brokerId));
        try (Admin admin = clientFactory.admin(clusterId)) {
            return admin.describeConfigs(List.of(resource)).all().get(15, TimeUnit.SECONDS).get(resource).entries().stream()
                    .map(entry -> new BrokerConfigDto(
                            entry.name(),
                            entry.value(),
                            entry.source().name(),
                            entry.isReadOnly(),
                            entry.isSensitive()))
                    .sorted(Comparator.comparing(BrokerConfigDto::name))
                    .toList();
        }
    }

    private ClusterMetadataDto describe(Admin admin) throws Exception {
        DescribeClusterResult result = admin.describeCluster();
        String clusterId = result.clusterId().get(10, TimeUnit.SECONDS);
        List<BrokerDto> brokers = result.nodes().get(10, TimeUnit.SECONDS).stream()
                .sorted(Comparator.comparingInt(Node::id))
                .map(this::toBroker)
                .toList();
        Node controller = result.controller().get(10, TimeUnit.SECONDS);
        return new ClusterMetadataDto(clusterId, controller == null ? null : toBroker(controller), brokers);
    }

    private BrokerDto toBroker(Node node) {
        return new BrokerDto(node.id(), node.host(), node.port(), node.rack());
    }

    private List<String> buildDiagnostics(ClusterProfile profile, Map<String, String> properties, Exception error) {
        List<String> diagnostics = new ArrayList<>();
        String securityProtocol = properties.getOrDefault("security.protocol", "PLAINTEXT");
        String mechanism = properties.getOrDefault("sasl.mechanism", "");
        if (profile.getBootstrapServers() == null || profile.getBootstrapServers().isBlank()) {
            diagnostics.add("Bootstrap servers are empty.");
        }
        if (securityProtocol.contains("SSL")) {
            if (!properties.containsKey("ssl.truststore.location")
                    && !properties.containsKey("ssl.truststore.certificates")
                    && !properties.containsKey("ssl.keystore.location")) {
                diagnostics.add("SSL is enabled; verify truststore or PEM certificate settings if the broker uses a private CA.");
            }
        }
        if (securityProtocol.startsWith("SASL")) {
            if (mechanism.isBlank()) {
                diagnostics.add("SASL is enabled but sasl.mechanism is missing.");
            }
            if (!properties.containsKey("sasl.jaas.config")) {
                diagnostics.add("SASL is enabled but sasl.jaas.config is missing.");
            }
        }
        if ("AWS_MSK_IAM".equalsIgnoreCase(mechanism)
                && !properties.containsKey("sasl.client.callback.handler.class")) {
            diagnostics.add("AWS MSK IAM requires sasl.client.callback.handler.class=software.amazon.msk.auth.iam.IAMClientCallbackHandler.");
        }
        if ("OAUTHBEARER".equalsIgnoreCase(mechanism)
                && !properties.containsKey("sasl.oauthbearer.token.endpoint.url")) {
            diagnostics.add("OAUTHBEARER usually requires sasl.oauthbearer.token.endpoint.url.");
        }
        if (error != null) {
            String message = error.getMessage() == null ? "" : error.getMessage().toLowerCase();
            if (message.contains("timed out") || message.contains("timeout")) {
                diagnostics.add("Connection timed out; check network reachability, advertised listeners, and firewall rules.");
            }
            if (message.contains("sasl") || message.contains("login")) {
                diagnostics.add("Authentication failed or could not initialize; verify SASL mechanism, JAAS config, and client callback handler.");
            }
            if (message.contains("ssl") || message.contains("handshake")) {
                diagnostics.add("SSL handshake failed; verify protocol, truststore, hostname verification, and certificate chain.");
            }
            if (message.contains("classnotfound")) {
                diagnostics.add("A configured callback/login class is missing from the application classpath.");
            }
        }
        if (diagnostics.isEmpty()) {
            diagnostics.add("No obvious configuration issues detected.");
        }
        return diagnostics;
    }
}
