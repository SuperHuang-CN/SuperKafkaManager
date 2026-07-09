package cn.superhuang.superops.kafka.manager.auth;

import cn.superhuang.superops.kafka.manager.config.model.AppUserConfig;
import java.time.Instant;

public class AccountDtos {
    public record SetupStatusResponse(boolean initialized) {}
    public record SetupSuperAdminRequest(String username, String displayName, String password) {}
    public record LoginRequest(String username, String password) {}
    public record ChangePasswordRequest(String currentPassword, String newPassword) {}
    public record UpdatePreferencesRequest(String locale) {}
    public record CreateAccountRequest(String username, String displayName, String password) {}
    public record UpdateAccountRequest(String displayName) {}
    public record ResetPasswordRequest(String password) {}
    public record AccountResponse(
            String id,
            String username,
            String displayName,
            String locale,
            String role,
            boolean enabled,
            boolean builtIn,
            Instant lockedUntil,
            Instant lastLoginAt,
            Instant createdAt
    ) {
        public static AccountResponse from(AppUserConfig user) {
            return new AccountResponse(
                    user.getId(),
                    user.getUsername(),
                    user.getDisplayName(),
                    user.getLocale(),
                    user.getRole(),
                    user.isEnabled(),
                    user.isBuiltIn(),
                    user.getLockedUntil(),
                    user.getLastLoginAt(),
                    user.getCreatedAt()
            );
        }
    }
}
