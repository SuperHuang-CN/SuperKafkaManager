package cn.superhuang.superops.kafka.manager.kafka.dto;

import java.util.List;
import java.util.Map;

public record UpdateTopicConfigsRequest(
        Map<String, String> set,
        List<String> delete) {
}

