package cn.superhuang.superops.kafka.manager.connect.dto;

public record ConnectConnectorSummaryDto(
        String name,
        String connectorClass,
        String type,
        String state,
        String workerId,
        int totalTasks,
        int failedTasks) {
}

