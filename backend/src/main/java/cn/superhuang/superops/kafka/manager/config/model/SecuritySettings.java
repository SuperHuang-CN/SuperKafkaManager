package cn.superhuang.superops.kafka.manager.config.model;

public class SecuritySettings {
    private String jwtSecret = "";
    private String secretKey = "";
    private long sessionExpireMinutes = 720;
    private boolean allowDangerousOperations = false;

    public String getJwtSecret() {
        return jwtSecret;
    }

    public void setJwtSecret(String jwtSecret) {
        this.jwtSecret = jwtSecret == null ? "" : jwtSecret;
    }

    public String getSecretKey() {
        return secretKey;
    }

    public void setSecretKey(String secretKey) {
        this.secretKey = secretKey == null ? "" : secretKey;
    }

    public long getSessionExpireMinutes() {
        return sessionExpireMinutes;
    }

    public void setSessionExpireMinutes(long sessionExpireMinutes) {
        this.sessionExpireMinutes = sessionExpireMinutes <= 0 ? 720 : sessionExpireMinutes;
    }

    public boolean isAllowDangerousOperations() {
        return allowDangerousOperations;
    }

    public void setAllowDangerousOperations(boolean allowDangerousOperations) {
        this.allowDangerousOperations = allowDangerousOperations;
    }
}

