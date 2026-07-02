package cn.superhuang.superops.kafka.manager.auth;

import cn.superhuang.superops.kafka.manager.auth.dto.AuthStatusResponse;
import cn.superhuang.superops.kafka.manager.auth.dto.LoginRequest;
import cn.superhuang.superops.kafka.manager.auth.dto.SetupRequest;
import cn.superhuang.superops.kafka.manager.config.ConfigStore;
import cn.superhuang.superops.kafka.manager.security.CookieAuthFilter;
import cn.superhuang.superops.kafka.manager.security.JwtService;
import cn.superhuang.superops.kafka.manager.security.PasswordService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final ConfigStore configStore;
    private final PasswordService passwordService;
    private final JwtService jwtService;

    public AuthController(ConfigStore configStore, PasswordService passwordService, JwtService jwtService) {
        this.configStore = configStore;
        this.passwordService = passwordService;
        this.jwtService = jwtService;
    }

    @GetMapping("/setup-status")
    public Map<String, Boolean> setupStatus() {
        return Map.of("setupRequired", setupRequired());
    }

    @PostMapping("/setup")
    public AuthStatusResponse setup(@Valid @RequestBody SetupRequest request, HttpServletResponse response) {
        if (!setupRequired()) {
            throw new IllegalStateException("Administrator account has already been initialized");
        }
        configStore.update(config -> {
            config.getAdmin().setUsername(request.username());
            config.getAdmin().setPasswordHash(passwordService.hash(request.password()));
            return config;
        });
        setSessionCookie(response, request.username());
        return new AuthStatusResponse(true, false, request.username());
    }

    @PostMapping("/login")
    public AuthStatusResponse login(@Valid @RequestBody LoginRequest request, HttpServletResponse response) {
        var admin = configStore.getConfig().getAdmin();
        if (setupRequired()) {
            throw new IllegalStateException("Administrator account is not initialized");
        }
        if (!admin.getUsername().equals(request.username())
                || !passwordService.matches(request.password(), admin.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid username or password");
        }
        setSessionCookie(response, admin.getUsername());
        return new AuthStatusResponse(true, false, admin.getUsername());
    }

    @PostMapping("/logout")
    public Map<String, Boolean> logout(HttpServletResponse response) {
        clearSessionCookie(response, CookieAuthFilter.COOKIE_NAME);
        clearSessionCookie(response, CookieAuthFilter.LEGACY_COOKIE_NAME);
        return Map.of("ok", true);
    }

    private void clearSessionCookie(HttpServletResponse response, String cookieName) {
        ResponseCookie cookie = ResponseCookie.from(cookieName, "")
                .httpOnly(true)
                .sameSite("Strict")
                .path("/")
                .maxAge(Duration.ZERO)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    @GetMapping("/me")
    public AuthStatusResponse me(Authentication authentication) {
        if (setupRequired()) {
            return new AuthStatusResponse(false, true, null);
        }
        if (authentication == null || !authentication.isAuthenticated()) {
            return new AuthStatusResponse(false, false, null);
        }
        return new AuthStatusResponse(true, false, authentication.getName());
    }

    private boolean setupRequired() {
        return configStore.getConfig().getAdmin().getPasswordHash().isBlank();
    }

    private void setSessionCookie(HttpServletResponse response, String username) {
        long expireMinutes = configStore.getConfig().getSecurity().getSessionExpireMinutes();
        ResponseCookie cookie = ResponseCookie.from(CookieAuthFilter.COOKIE_NAME, jwtService.issue(username))
                .httpOnly(true)
                .sameSite("Strict")
                .path("/")
                .maxAge(Duration.ofMinutes(expireMinutes))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
