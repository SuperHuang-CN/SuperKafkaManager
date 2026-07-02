package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;
import java.util.Map;

public record TestClusterResponse(
        boolean ok,
        String message,
        ClusterMetadataDto metadata,
        List<String> diagnostics,
        Map<String, String> sanitizedProperties) {
    public TestClusterResponse(boolean ok, String message, ClusterMetadataDto metadata) {
        this(ok, message, metadata, List.of(), Map.of());
    }
}
