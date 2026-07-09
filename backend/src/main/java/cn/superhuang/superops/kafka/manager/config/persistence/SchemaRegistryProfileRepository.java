package cn.superhuang.superops.kafka.manager.config.persistence;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SchemaRegistryProfileRepository extends JpaRepository<SchemaRegistryProfileEntity, String> {
    List<SchemaRegistryProfileEntity> findAllByOrderBySortOrderAscNameAsc();
}
