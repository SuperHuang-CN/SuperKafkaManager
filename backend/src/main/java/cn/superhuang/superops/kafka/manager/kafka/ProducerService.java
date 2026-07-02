package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.kafka.dto.ProduceRequest;
import cn.superhuang.superops.kafka.manager.kafka.dto.ProduceResponse;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.stereotype.Service;

@Service
public class ProducerService {
    private final KafkaClientFactory clientFactory;
    private final AuditLogger auditLogger;

    public ProducerService(KafkaClientFactory clientFactory, AuditLogger auditLogger) {
        this.clientFactory = clientFactory;
        this.auditLogger = auditLogger;
    }

    public ProduceResponse produce(String clusterId, ProduceRequest request) throws Exception {
        try (KafkaProducer<byte[], byte[]> producer = clientFactory.producer(clusterId)) {
            ProducerRecord<byte[], byte[]> record = new ProducerRecord<>(
                    request.topic(),
                    request.partition(),
                    null,
                    EncodingSupport.textBytes(request.key()),
                    EncodingSupport.textBytes(request.value()));
            if (request.headers() != null) {
                request.headers().forEach((key, value) -> record.headers().add(key, value.getBytes(StandardCharsets.UTF_8)));
            }
            var metadata = producer.send(record).get(20, TimeUnit.SECONDS);
            auditLogger.log("MESSAGE_PRODUCED", clusterId, request.topic(),
                    "partition=" + metadata.partition() + ", offset=" + metadata.offset());
            return new ProduceResponse(metadata.topic(), metadata.partition(), metadata.offset(), metadata.timestamp());
        }
    }
}

