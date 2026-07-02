package cn.superhuang.superops.kafka.manager.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SetupRequest(
        @NotBlank String username,
        @NotBlank @Size(min = 8) String password) {
}

