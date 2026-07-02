package cn.superhuang.superops.kafka.manager.kafka.dto;

import cn.superhuang.superops.kafka.manager.config.model.ClusterProfile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record TestClusterRequest(@NotNull @Valid ClusterProfile cluster) {
}

