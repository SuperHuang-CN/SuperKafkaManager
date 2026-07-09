package cn.superhuang.superops.kafka.manager.config.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "security_settings")
public class SecuritySettingsEntity {
    @Id
    @Column(length = 40)
    private String id;

    @Column(name = "jwt_secret", nullable = false)
    private String jwtSecret;

    @Column(name = "secret_key", nullable = false)
    private String secretKey;

    @Column(name = "session_expire_minutes", nullable = false)
    private long sessionExpireMinutes;

    @Column(name = "allow_dangerous_operations", nullable = false)
    private boolean allowDangerousOperations;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getJwtSecret() {
        return jwtSecret;
    }

    public void setJwtSecret(String jwtSecret) {
        this.jwtSecret = jwtSecret;
    }

    public String getSecretKey() {
        return secretKey;
    }

    public void setSecretKey(String secretKey) {
        this.secretKey = secretKey;
    }

    public long getSessionExpireMinutes() {
        return sessionExpireMinutes;
    }

    public void setSessionExpireMinutes(long sessionExpireMinutes) {
        this.sessionExpireMinutes = sessionExpireMinutes;
    }

    public boolean isAllowDangerousOperations() {
        return allowDangerousOperations;
    }

    public void setAllowDangerousOperations(boolean allowDangerousOperations) {
        this.allowDangerousOperations = allowDangerousOperations;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
