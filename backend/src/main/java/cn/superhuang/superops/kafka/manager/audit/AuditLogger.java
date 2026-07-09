package cn.superhuang.superops.kafka.manager.audit;

import cn.superhuang.superops.kafka.manager.audit.persistence.OperationLogEntity;
import cn.superhuang.superops.kafka.manager.audit.persistence.OperationLogRepository;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class AuditLogger {
    private final OperationLogRepository operationLogRepository;

    public AuditLogger(OperationLogRepository operationLogRepository) {
        this.operationLogRepository = operationLogRepository;
    }

    @Transactional
    public void log(String action, String clusterId, String topic, String detail) {
        OperationLogEntity event = new OperationLogEntity();
        event.setId(UUID.randomUUID().toString());
        event.setLoggedAt(Instant.now());
        event.setUsername("admin");
        event.setAction(action == null ? "UNKNOWN" : action);
        event.setClusterId(clusterId);
        event.setTopic(topic);
        event.setDetail(detail);
        operationLogRepository.save(event);
    }
}
