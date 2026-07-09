package cn.superhuang.superops.kafka.manager.auth;

import cn.superhuang.superops.kafka.manager.auth.AccountDtos.AccountResponse;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.ChangePasswordRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.LoginRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.SetupStatusResponse;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.SetupSuperAdminRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.UpdatePreferencesRequest;
import cn.superhuang.superops.kafka.manager.config.model.AppUserConfig;
import cn.superhuang.superops.kafka.manager.security.CookieAuthFilter;
import cn.superhuang.superops.kafka.manager.security.JwtService;
import cn.superhuang.superops.kafka.manager.system.SystemDatabaseService;
import cn.superhuang.superops.kafka.manager.system.SystemDatabaseService.SystemDatabaseSetupRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {
    private final AccountService accountService;
    private final JwtService jwtService;
    private final SystemDatabaseService systemDatabaseService;

    public AuthController(AccountService accountService, JwtService jwtService, SystemDatabaseService systemDatabaseService) {
        this.accountService = accountService;
        this.jwtService = jwtService;
        this.systemDatabaseService = systemDatabaseService;
    }

    @GetMapping("/api/setup/status")
    public Map<String, Object> setupStatus() {
        return systemDatabaseService.status(systemDatabaseService.configured() && accountService.initialized());
    }

    @GetMapping("/api/setup/storage/options")
    public Map<String, Object> setupStorageOptions() {
        return systemDatabaseService.options();
    }

    @PostMapping("/api/setup/storage/test")
    public Map<String, Object> testStorage(@RequestBody SystemDatabaseSetupRequest request) {
        return systemDatabaseService.testSetup(request);
    }

    @PostMapping("/api/setup/initialize")
    public AccountResponse initialize(@RequestBody SetupInitializeRequest request, HttpServletResponse response) throws IOException {
        if (!systemDatabaseService.configured()) {
            if (request.storage() == null) {
                throw new IllegalStateException("请先配置系统存储数据库");
            }
            systemDatabaseService.configure(request.storage());
        }
        AppUserConfig user = accountService.setupSuperAdmin(request.admin() == null ? new SetupSuperAdminRequest(null, null, null) : request.admin());
        setSessionCookie(response, user.getId());
        return AccountResponse.from(user);
    }

    @PostMapping("/api/setup/super-admin")
    public AccountResponse setupSuperAdmin(@RequestBody SetupSuperAdminRequest request, HttpServletResponse response) {
        if (!systemDatabaseService.configured()) {
            throw new IllegalStateException("请先配置系统存储数据库");
        }
        AppUserConfig user = accountService.setupSuperAdmin(request);
        setSessionCookie(response, user.getId());
        return AccountResponse.from(user);
    }

    @PostMapping("/api/auth/login")
    public AccountResponse login(@RequestBody LoginRequest request, HttpServletResponse response) {
        AppUserConfig user = accountService.login(request);
        setSessionCookie(response, user.getId());
        return AccountResponse.from(user);
    }

    @PostMapping("/api/auth/logout")
    public Map<String, Boolean> logout(HttpServletResponse response) {
        clearSessionCookie(response);
        return Map.of("ok", true);
    }

    @GetMapping("/api/auth/me")
    public AccountResponse me(Authentication authentication) {
        return AccountResponse.from(requireAuthenticatedUser(authentication));
    }

    @PostMapping("/api/auth/change-password")
    public Map<String, Boolean> changePassword(@RequestBody ChangePasswordRequest request, Authentication authentication) {
        accountService.changePassword(request, requireAuthenticatedUser(authentication));
        return Map.of("ok", true);
    }

    @PostMapping("/api/auth/preferences")
    public AccountResponse updatePreferences(@RequestBody UpdatePreferencesRequest request, Authentication authentication) {
        return AccountResponse.from(accountService.updatePreferences(request, requireAuthenticatedUser(authentication)));
    }

    private AppUserConfig requireAuthenticatedUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || !(authentication.getPrincipal() instanceof AppUserConfig user)) {
            throw new org.springframework.security.authentication.AuthenticationCredentialsNotFoundException("请先登录");
        }
        return user;
    }

    private void setSessionCookie(HttpServletResponse response, String userId) {
        ResponseCookie cookie = ResponseCookie.from(CookieAuthFilter.COOKIE_NAME, jwtService.issue(userId))
                .httpOnly(true)
                .sameSite("Strict")
                .path("/")
                .maxAge(Duration.ofMinutes(60 * 24 * 7))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearSessionCookie(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from(CookieAuthFilter.COOKIE_NAME, "")
                .httpOnly(true)
                .sameSite("Strict")
                .path("/")
                .maxAge(Duration.ZERO)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    public record SetupInitializeRequest(SystemDatabaseSetupRequest storage, SetupSuperAdminRequest admin) {}
}
