package cn.superhuang.superops.kafka.manager.audit.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "operation_log")
public class OperationLogEntity {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "logged_at", nullable = false)
    private Instant loggedAt;

    @Column(nullable = false, length = 80)
    private String username;

    @Column(nullable = false, length = 80)
    private String action;

    @Column(name = "cluster_id", length = 80)
    private String clusterId;

    @Column(length = 500)
    private String topic;

    @Column
    private String detail;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Instant getLoggedAt() { return loggedAt; }
    public void setLoggedAt(Instant loggedAt) { this.loggedAt = loggedAt; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public String getClusterId() { return clusterId; }
    public void setClusterId(String clusterId) { this.clusterId = clusterId; }
    public String getTopic() { return topic; }
    public void setTopic(String topic) { this.topic = topic; }
    public String getDetail() { return detail; }
    public void setDetail(String detail) { this.detail = detail; }
}
