package cn.superhuang.superops.kafka.manager.audit.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OperationLogRepository extends JpaRepository<OperationLogEntity, String> {
}
