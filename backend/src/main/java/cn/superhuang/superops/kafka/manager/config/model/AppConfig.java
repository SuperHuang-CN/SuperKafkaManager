package cn.superhuang.superops.kafka.manager.config.model;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class AppConfig {
    private AdminConfig admin = new AdminConfig();
    private List<AppUserConfig> users = new ArrayList<>();
    private SecuritySettings security = new SecuritySettings();
    private List<ConnectionGroup> connectionGroups = new ArrayList<>();
    private List<ClusterProfile> clusters = new ArrayList<>();
    private List<SchemaRegistryProfile> schemaRegistries = new ArrayList<>();
    private List<ConnectProfile> connectClusters = new ArrayList<>();
    private List<TopicFolder> topicFolders = new ArrayList<>();
    private Map<String, TopicPreference> topicPreferences = new HashMap<>();

    public AdminConfig getAdmin() {
        return admin;
    }

    public void setAdmin(AdminConfig admin) {
        this.admin = admin == null ? new AdminConfig() : admin;
    }

    public List<AppUserConfig> getUsers() {
        return users;
    }

    public void setUsers(List<AppUserConfig> users) {
        this.users = users == null ? new ArrayList<>() : users;
    }

    public SecuritySettings getSecurity() {
        return security;
    }

    public void setSecurity(SecuritySettings security) {
        this.security = security == null ? new SecuritySettings() : security;
    }

    public List<ConnectionGroup> getConnectionGroups() {
        return connectionGroups;
    }

    public void setConnectionGroups(List<ConnectionGroup> connectionGroups) {
        this.connectionGroups = connectionGroups == null ? new ArrayList<>() : connectionGroups;
    }

    public List<ClusterProfile> getClusters() {
        return clusters;
    }

    public void setClusters(List<ClusterProfile> clusters) {
        this.clusters = clusters == null ? new ArrayList<>() : clusters;
    }

    public List<SchemaRegistryProfile> getSchemaRegistries() {
        return schemaRegistries;
    }

    public void setSchemaRegistries(List<SchemaRegistryProfile> schemaRegistries) {
        this.schemaRegistries = schemaRegistries == null ? new ArrayList<>() : schemaRegistries;
    }

    public List<ConnectProfile> getConnectClusters() {
        return connectClusters;
    }

    public void setConnectClusters(List<ConnectProfile> connectClusters) {
        this.connectClusters = connectClusters == null ? new ArrayList<>() : connectClusters;
    }

    public List<TopicFolder> getTopicFolders() {
        return topicFolders;
    }

    public void setTopicFolders(List<TopicFolder> topicFolders) {
        this.topicFolders = topicFolders == null ? new ArrayList<>() : topicFolders;
    }

    public Map<String, TopicPreference> getTopicPreferences() {
        return topicPreferences;
    }

    public void setTopicPreferences(Map<String, TopicPreference> topicPreferences) {
        this.topicPreferences = topicPreferences == null ? new HashMap<>() : topicPreferences;
    }
}
