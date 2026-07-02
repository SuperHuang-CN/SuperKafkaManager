package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.SecretCryptoService;
import cn.superhuang.superops.kafka.manager.config.model.ClusterProfile;
import java.time.Duration;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import org.apache.kafka.clients.CommonClientConfigs;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.common.serialization.ByteArrayDeserializer;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.springframework.stereotype.Component;

@Component
public class KafkaClientFactory {
    private final ConfigStore configStore;
    private final SecretCryptoService cryptoService;

    public KafkaClientFactory(ConfigStore configStore, SecretCryptoService cryptoService) {
        this.configStore = configStore;
        this.cryptoService = cryptoService;
    }

    public ClusterProfile requireCluster(String clusterId) {
        return configStore.findCluster(clusterId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown cluster: " + clusterId));
    }

    public Admin admin(String clusterId) {
        ClusterProfile cluster = requireCluster(clusterId);
        Properties props = baseProperties(cluster);
        props.put(AdminClientConfig.REQUEST_TIMEOUT_MS_CONFIG, "10000");
        props.put(AdminClientConfig.DEFAULT_API_TIMEOUT_MS_CONFIG, "15000");
        return Admin.create(props);
    }

    public KafkaConsumer<byte[], byte[]> consumer(String clusterId) {
        ClusterProfile cluster = requireCluster(clusterId);
        Properties props = baseProperties(cluster);
        props.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, ByteArrayDeserializer.class.getName());
        props.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, ByteArrayDeserializer.class.getName());
        props.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, "false");
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "none");
        props.put(ConsumerConfig.GROUP_ID_CONFIG, "super-reader-" + UUID.randomUUID());
        props.put(ConsumerConfig.CLIENT_ID_CONFIG, "super-reader-" + UUID.randomUUID());
        props.put(ConsumerConfig.MAX_POLL_RECORDS_CONFIG, "500");
        props.put(ConsumerConfig.DEFAULT_API_TIMEOUT_MS_CONFIG, "10000");
        return new KafkaConsumer<>(props);
    }

    public KafkaProducer<byte[], byte[]> producer(String clusterId) {
        ClusterProfile cluster = requireCluster(clusterId);
        Properties props = baseProperties(cluster);
        props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class.getName());
        props.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class.getName());
        props.put(ProducerConfig.ACKS_CONFIG, "all");
        props.put(ProducerConfig.CLIENT_ID_CONFIG, "super-producer-" + UUID.randomUUID());
        props.put(ProducerConfig.DELIVERY_TIMEOUT_MS_CONFIG, "15000");
        return new KafkaProducer<>(props);
    }

    private Properties baseProperties(ClusterProfile cluster) {
        Properties props = new Properties();
        props.put(CommonClientConfigs.BOOTSTRAP_SERVERS_CONFIG, cluster.getBootstrapServers());
        Map<String, String> resolvedProperties = cryptoService.decryptMap(
                cluster.getProperties(),
                configStore.getConfig().getSecurity().getSecretKey());
        for (Map.Entry<String, String> entry : resolvedProperties.entrySet()) {
            if (entry.getValue() != null && !entry.getValue().isBlank()) {
                props.put(entry.getKey(), entry.getValue());
            }
        }
        return props;
    }
}
