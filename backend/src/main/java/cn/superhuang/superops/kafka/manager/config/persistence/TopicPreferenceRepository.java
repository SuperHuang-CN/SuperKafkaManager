package cn.superhuang.superops.kafka.manager.config.persistence;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TopicPreferenceRepository extends JpaRepository<TopicPreferenceEntity, String> {
    List<TopicPreferenceEntity> findAllByOrderByPrefKeyAsc();
}
