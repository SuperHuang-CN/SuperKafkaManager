package cn.superhuang.superops.kafka.manager.system;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "super.kafka-manager.system-database")
public class SystemDatabaseProperties {
    private String configPath = "/data/super-kafka-manager/config/system-storage.json";
    private String localPath = "/data/super-kafka-manager/system/super-kafka-manager";

    public String getConfigPath() {
        return configPath;
    }

    public void setConfigPath(String configPath) {
        this.configPath = configPath;
    }

    public String getLocalPath() {
        return localPath;
    }

    public void setLocalPath(String localPath) {
        this.localPath = localPath;
    }
}
