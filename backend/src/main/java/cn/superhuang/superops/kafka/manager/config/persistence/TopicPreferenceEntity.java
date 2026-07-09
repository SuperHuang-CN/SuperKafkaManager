package cn.superhuang.superops.kafka.manager.config.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "topic_preference")
public class TopicPreferenceEntity {
    @Id
    @Column(name = "pref_key", length = 600)
    private String prefKey;

    @Column(name = "cluster_id", nullable = false, length = 80)
    private String clusterId;

    @Column(name = "topic_name", nullable = false, length = 500)
    private String topicName;

    @Column(name = "key_content_type", nullable = false, length = 40)
    private String keyContentType;

    @Column(name = "value_content_type", nullable = false, length = 40)
    private String valueContentType;

    @Column(name = "live_tail_limit", nullable = false)
    private int liveTailLimit;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public String getPrefKey() { return prefKey; }
    public void setPrefKey(String prefKey) { this.prefKey = prefKey; }
    public String getClusterId() { return clusterId; }
    public void setClusterId(String clusterId) { this.clusterId = clusterId; }
    public String getTopicName() { return topicName; }
    public void setTopicName(String topicName) { this.topicName = topicName; }
    public String getKeyContentType() { return keyContentType; }
    public void setKeyContentType(String keyContentType) { this.keyContentType = keyContentType; }
    public String getValueContentType() { return valueContentType; }
    public void setValueContentType(String valueContentType) { this.valueContentType = valueContentType; }
    public int getLiveTailLimit() { return liveTailLimit; }
    public void setLiveTailLimit(int liveTailLimit) { this.liveTailLimit = liveTailLimit; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
