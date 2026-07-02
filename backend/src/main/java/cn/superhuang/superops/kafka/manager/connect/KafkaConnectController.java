package cn.superhuang.superops.kafka.manager.connect;

import cn.superhuang.superops.kafka.manager.connect.dto.ConnectConnectorDetailDto;
import cn.superhuang.superops.kafka.manager.connect.dto.ConnectConnectorSummaryDto;
import cn.superhuang.superops.kafka.manager.connect.dto.CreateConnectorRequest;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/clusters/{clusterId}/connect")
public class KafkaConnectController {
    private final KafkaConnectService kafkaConnectService;

    public KafkaConnectController(KafkaConnectService kafkaConnectService) {
        this.kafkaConnectService = kafkaConnectService;
    }

    @GetMapping("/connectors")
    public List<ConnectConnectorSummaryDto> connectors(@PathVariable String clusterId) {
        return kafkaConnectService.connectors(clusterId);
    }

    @GetMapping("/connectors/{name}")
    public ConnectConnectorDetailDto connector(@PathVariable String clusterId, @PathVariable String name) {
        return kafkaConnectService.connector(clusterId, name);
    }

    @GetMapping("/connector-plugins")
    public JsonNode plugins(@PathVariable String clusterId) {
        return kafkaConnectService.plugins(clusterId);
    }

    @PostMapping("/connectors/action/create")
    public ConnectConnectorDetailDto create(
            @PathVariable String clusterId,
            @Valid @RequestBody CreateConnectorRequest request) {
        return kafkaConnectService.create(clusterId, request);
    }

    @PostMapping("/connectors/{name}/action/pause")
    public Map<String, Boolean> pause(@PathVariable String clusterId, @PathVariable String name) {
        kafkaConnectService.pause(clusterId, name);
        return Map.of("ok", true);
    }

    @PostMapping("/connectors/{name}/action/resume")
    public Map<String, Boolean> resume(@PathVariable String clusterId, @PathVariable String name) {
        kafkaConnectService.resume(clusterId, name);
        return Map.of("ok", true);
    }

    @PostMapping("/connectors/{name}/action/restart")
    public Map<String, Boolean> restart(@PathVariable String clusterId, @PathVariable String name) {
        kafkaConnectService.restart(clusterId, name);
        return Map.of("ok", true);
    }

    @PostMapping("/connectors/{name}/tasks/{taskId}/action/restart")
    public Map<String, Boolean> restartTask(
            @PathVariable String clusterId,
            @PathVariable String name,
            @PathVariable int taskId) {
        kafkaConnectService.restartTask(clusterId, name, taskId);
        return Map.of("ok", true);
    }
}
