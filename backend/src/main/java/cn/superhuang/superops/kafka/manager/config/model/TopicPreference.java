package cn.superhuang.superops.kafka.manager.config.model;

public class TopicPreference {
    private String keyContentType = "auto";
    private String valueContentType = "auto";
    private int liveTailLimit = 100;

    public String getKeyContentType() {
        return keyContentType;
    }

    public void setKeyContentType(String keyContentType) {
        this.keyContentType = normalize(keyContentType, "auto");
    }

    public String getValueContentType() {
        return valueContentType;
    }

    public void setValueContentType(String valueContentType) {
        this.valueContentType = normalize(valueContentType, "auto");
    }

    public int getLiveTailLimit() {
        return liveTailLimit;
    }

    public void setLiveTailLimit(int liveTailLimit) {
        this.liveTailLimit = Math.max(1, Math.min(liveTailLimit, 500));
    }

    private String normalize(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim().toLowerCase();
    }
}
