package cn.superhuang.superops.kafka.manager.auth;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.auth.dto.SetupRequest;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.security.PasswordService;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final ConfigStore configStore;
    private final PasswordService passwordService;
    private final AuditLogger auditLogger;

    public AdminController(ConfigStore configStore, PasswordService passwordService, AuditLogger auditLogger) {
        this.configStore = configStore;
        this.passwordService = passwordService;
        this.auditLogger = auditLogger;
    }

    @PostMapping("/password")
    public Map<String, Boolean> updatePassword(@Valid @RequestBody SetupRequest request) {
        configStore.update(config -> {
            config.getAdmin().setUsername(request.username());
            config.getAdmin().setPasswordHash(passwordService.hash(request.password()));
            return config;
        });
        auditLogger.log("ADMIN_PASSWORD_UPDATED", null, null, "Admin credentials updated");
        return Map.of("ok", true);
    }
}

