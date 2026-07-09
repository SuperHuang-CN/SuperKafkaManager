package cn.superhuang.superops.kafka.manager.auth;

import cn.superhuang.superops.kafka.manager.auth.AccountDtos.ChangePasswordRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.CreateAccountRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.LoginRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.ResetPasswordRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.SetupSuperAdminRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.UpdateAccountRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.UpdatePreferencesRequest;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.config.model.AppUserConfig;
import cn.superhuang.superops.kafka.manager.security.PasswordService;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class AccountService {
    private static final int MAX_FAILED_LOGIN = 5;
    private static final Duration LOCK_DURATION = Duration.ofMinutes(15);
    public static final String SUPER_ADMIN = "SUPER_ADMIN";
    public static final String USER = "USER";

    private final ConfigStore configStore;
    private final PasswordService passwordService;

    public AccountService(ConfigStore configStore, PasswordService passwordService) {
        this.configStore = configStore;
        this.passwordService = passwordService;
    }

    public boolean initialized() {
        return configStore.getConfig().getUsers().stream().anyMatch(user -> SUPER_ADMIN.equals(user.getRole()));
    }

    public AppUserConfig setupSuperAdmin(SetupSuperAdminRequest request) {
        if (initialized()) {
            throw new IllegalStateException("系统已经初始化，不能重复创建超管账号");
        }
        String username = validateUsername(request.username());
        String password = validatePassword(request.password());
        Instant now = Instant.now();
        AppUserConfig user = new AppUserConfig();
        user.setId(UUID.randomUUID().toString());
        user.setUsername(username);
        user.setDisplayName(blankToDefault(request.displayName(), username));
        user.setLocale("zh-CN");
        user.setPasswordHash(passwordService.hash(password));
        user.setRole(SUPER_ADMIN);
        user.setEnabled(true);
        user.setBuiltIn(true);
        user.setPasswordChangedAt(now);
        user.setCreatedAt(now);
        configStore.update(config -> {
            config.getUsers().add(user);
            return config;
        });
        return user;
    }

    public AppUserConfig login(LoginRequest request) {
        AppUserConfig user = findByUsername(request.username() == null ? "" : request.username().trim());
        Instant now = Instant.now();
        if (user == null) {
            throw new IllegalArgumentException("用户名或密码错误");
        }
        if (!user.isEnabled()) {
            throw new IllegalArgumentException("账号已被禁用，请联系管理员");
        }
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            throw new IllegalArgumentException("账号已锁定，请稍后再试");
        }
        if (!passwordService.matches(request.password() == null ? "" : request.password(), user.getPasswordHash())) {
            configStore.update(config -> {
                AppUserConfig target = findMutable(config.getUsers(), user.getId());
                target.setFailedLoginCount(target.getFailedLoginCount() + 1);
                if (target.getFailedLoginCount() >= MAX_FAILED_LOGIN) {
                    target.setLockedUntil(now.plus(LOCK_DURATION));
                }
                return config;
            });
            throw new IllegalArgumentException("用户名或密码错误");
        }
        configStore.update(config -> {
            AppUserConfig target = findMutable(config.getUsers(), user.getId());
            target.setFailedLoginCount(0);
            target.setLockedUntil(null);
            target.setLastLoginAt(now);
            return config;
        });
        return requireById(user.getId());
    }

    public AppUserConfig requireById(String id) {
        return configStore.getConfig().getUsers().stream()
                .filter(user -> user.getId().equals(id))
                .findFirst()
                .orElseThrow(() -> new NoSuchElementException("Account not found: " + id));
    }

    public AppUserConfig findById(String id) {
        return configStore.getConfig().getUsers().stream()
                .filter(user -> user.getId().equals(id))
                .findFirst()
                .orElse(null);
    }

    public List<AppUserConfig> listUsers() {
        return configStore.getConfig().getUsers().stream()
                .sorted(Comparator.comparing(AppUserConfig::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    public AppUserConfig createAccount(CreateAccountRequest request, AppUserConfig actor) {
        requireSuperAdmin(actor);
        String username = validateUsername(request.username());
        String password = validatePassword(request.password());
        if (findByUsername(username) != null) {
            throw new IllegalArgumentException("用户名已存在");
        }
        Instant now = Instant.now();
        AppUserConfig user = new AppUserConfig();
        user.setId(UUID.randomUUID().toString());
        user.setUsername(username);
        user.setDisplayName(blankToDefault(request.displayName(), username));
        user.setLocale("zh-CN");
        user.setPasswordHash(passwordService.hash(password));
        user.setRole(USER);
        user.setEnabled(true);
        user.setBuiltIn(false);
        user.setPasswordChangedAt(now);
        user.setCreatedAt(now);
        user.setCreatedBy(actor.getId());
        configStore.update(config -> {
            config.getUsers().add(user);
            return config;
        });
        return user;
    }

    public AppUserConfig updateAccount(String id, UpdateAccountRequest request, AppUserConfig actor) {
        requireSuperAdmin(actor);
        Instant now = Instant.now();
        return updateAndReturn(id, user -> {
            if (SUPER_ADMIN.equals(user.getRole()) || user.isBuiltIn()) {
                throw new IllegalArgumentException("超管账号资料不能修改，只能修改密码");
            }
            user.setDisplayName(blankToDefault(request.displayName(), user.getUsername()));
            user.setUpdatedAt(now);
            user.setUpdatedBy(actor.getId());
        });
    }

    public void enableAccount(String id, AppUserConfig actor) {
        requireSuperAdmin(actor);
        Instant now = Instant.now();
        updateAndReturn(id, user -> {
            user.setEnabled(true);
            user.setUpdatedAt(now);
            user.setUpdatedBy(actor.getId());
        });
    }

    public void disableAccount(String id, AppUserConfig actor) {
        requireSuperAdmin(actor);
        Instant now = Instant.now();
        updateAndReturn(id, user -> {
            if (SUPER_ADMIN.equals(user.getRole()) || user.isBuiltIn()) {
                throw new IllegalArgumentException("超管账号不能禁用");
            }
            user.setEnabled(false);
            user.setUpdatedAt(now);
            user.setUpdatedBy(actor.getId());
        });
    }

    public void resetPassword(String id, ResetPasswordRequest request, AppUserConfig actor) {
        requireSuperAdmin(actor);
        String password = validatePassword(request.password());
        Instant now = Instant.now();
        updateAndReturn(id, user -> {
            if (SUPER_ADMIN.equals(user.getRole()) && !actor.getId().equals(user.getId())) {
                throw new IllegalArgumentException("超管密码只能由超管本人修改");
            }
            user.setPasswordHash(passwordService.hash(password));
            user.setPasswordChangedAt(now);
            user.setFailedLoginCount(0);
            user.setLockedUntil(null);
            user.setUpdatedAt(now);
            user.setUpdatedBy(actor.getId());
        });
    }

    public void changePassword(ChangePasswordRequest request, AppUserConfig actor) {
        String password = validatePassword(request.newPassword());
        AppUserConfig current = requireById(actor.getId());
        if (!passwordService.matches(request.currentPassword() == null ? "" : request.currentPassword(), current.getPasswordHash())) {
            throw new IllegalArgumentException("当前密码不正确");
        }
        Instant now = Instant.now();
        updateAndReturn(actor.getId(), user -> {
            user.setPasswordHash(passwordService.hash(password));
            user.setPasswordChangedAt(now);
            user.setUpdatedAt(now);
            user.setUpdatedBy(actor.getId());
        });
    }

    public AppUserConfig updatePreferences(UpdatePreferencesRequest request, AppUserConfig actor) {
        String locale = normalizeLocale(request.locale());
        Instant now = Instant.now();
        return updateAndReturn(actor.getId(), user -> {
            user.setLocale(locale);
            user.setUpdatedAt(now);
            user.setUpdatedBy(actor.getId());
        });
    }

    private AppUserConfig findByUsername(String username) {
        String normalized = username.toLowerCase(Locale.ROOT);
        return configStore.getConfig().getUsers().stream()
                .filter(user -> user.getUsername().toLowerCase(Locale.ROOT).equals(normalized))
                .findFirst()
                .orElse(null);
    }

    private AppUserConfig updateAndReturn(String id, java.util.function.Consumer<AppUserConfig> updater) {
        configStore.update(config -> {
            updater.accept(findMutable(config.getUsers(), id));
            return config;
        });
        return requireById(id);
    }

    private AppUserConfig findMutable(List<AppUserConfig> users, String id) {
        return users.stream()
                .filter(user -> user.getId().equals(id))
                .findFirst()
                .orElseThrow(() -> new NoSuchElementException("Account not found: " + id));
    }

    private void requireSuperAdmin(AppUserConfig actor) {
        if (actor == null || !SUPER_ADMIN.equals(actor.getRole())) {
            throw new org.springframework.security.access.AccessDeniedException("需要超管权限");
        }
    }

    private String validateUsername(String username) {
        String value = username == null ? "" : username.trim();
        if (!value.matches("[A-Za-z0-9_.-]{3,40}")) {
            throw new IllegalArgumentException("用户名需为 3-40 位字母、数字、下划线、点或横线");
        }
        return value;
    }

    private String validatePassword(String password) {
        String value = password == null ? "" : password;
        if (value.length() < 8 || value.length() > 128) {
            throw new IllegalArgumentException("密码长度需为 8-128 位");
        }
        if (!value.matches(".*[A-Za-z].*") || !value.matches(".*\\d.*")) {
            throw new IllegalArgumentException("密码需同时包含字母和数字");
        }
        return value;
    }

    private String normalizeLocale(String locale) {
        if ("zh-CN".equals(locale) || "en-US".equals(locale)) {
            return locale;
        }
        throw new IllegalArgumentException("Unsupported locale: " + locale);
    }

    private String blankToDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }
}
