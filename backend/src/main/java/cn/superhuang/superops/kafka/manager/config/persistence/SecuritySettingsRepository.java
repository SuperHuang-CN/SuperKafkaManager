package cn.superhuang.superops.kafka.manager.config.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SecuritySettingsRepository extends JpaRepository<SecuritySettingsEntity, String> {
}
