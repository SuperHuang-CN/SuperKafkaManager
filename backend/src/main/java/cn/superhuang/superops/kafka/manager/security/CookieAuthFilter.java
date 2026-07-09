package cn.superhuang.superops.kafka.manager.security;

import cn.superhuang.superops.kafka.manager.auth.AccountService;
import cn.superhuang.superops.kafka.manager.config.model.AppUserConfig;
import cn.superhuang.superops.kafka.manager.system.SystemDatabaseService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class CookieAuthFilter extends OncePerRequestFilter {
    public static final String COOKIE_NAME = "SUPER_SESSION";
    private final JwtService jwtService;
    private final AccountService accountService;
    private final SystemDatabaseService systemDatabaseService;

    public CookieAuthFilter(JwtService jwtService, AccountService accountService, SystemDatabaseService systemDatabaseService) {
        this.jwtService = jwtService;
        this.accountService = accountService;
        this.systemDatabaseService = systemDatabaseService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        if (!systemDatabaseService.configured() && request.getRequestURI().startsWith("/api/")
                && !request.getRequestURI().equals("/api/health")
                && !request.getRequestURI().equals("/api/setup/status")
                && !request.getRequestURI().equals("/api/setup/storage/options")
                && !request.getRequestURI().equals("/api/setup/storage/test")
                && !request.getRequestURI().equals("/api/setup/initialize")) {
            response.setStatus(428);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"status\":428,\"error\":\"Precondition Required\",\"code\":\"STORAGE_NOT_CONFIGURED\",\"message\":\"请先配置系统存储数据库\"}");
            return;
        }
        if (systemDatabaseService.configured() && !accountService.initialized() && request.getRequestURI().startsWith("/api/")
                && !request.getRequestURI().equals("/api/health")
                && !request.getRequestURI().equals("/api/setup/status")
                && !request.getRequestURI().equals("/api/setup/storage/options")
                && !request.getRequestURI().equals("/api/setup/storage/test")
                && !request.getRequestURI().equals("/api/setup/initialize")
                && !request.getRequestURI().equals("/api/setup/super-admin")) {
            response.setStatus(428);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"status\":428,\"error\":\"Precondition Required\",\"message\":\"系统尚未初始化，请先创建超管账号\"}");
            return;
        }
        String token = findCookie(request);
        if (token != null) {
            String subject = jwtService.validateAndGetSubject(token);
            if (subject != null) {
                AppUserConfig user = accountService.findById(subject);
                if (user == null || !user.isEnabled()) {
                    filterChain.doFilter(request, response);
                    return;
                }
                var auth = new UsernamePasswordAuthenticationToken(
                        user,
                        null,
                        AccountService.SUPER_ADMIN.equals(user.getRole())
                                ? List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                                : List.of(new SimpleGrantedAuthority("ROLE_USER")));
                SecurityContextHolder.getContext().setAuthentication(auth);
            }
        }
        filterChain.doFilter(request, response);
    }

    private String findCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (COOKIE_NAME.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }
}
