package cn.superhuang.superops.kafka.manager.config.model;

public class AdminConfig {
    private String username = "admin";
    private String passwordHash = "";

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username == null || username.isBlank() ? "admin" : username;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash == null ? "" : passwordHash;
    }
}

