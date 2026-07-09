package cn.superhuang.superops.kafka.manager.auth;

import cn.superhuang.superops.kafka.manager.auth.AccountDtos.AccountResponse;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.CreateAccountRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.ResetPasswordRequest;
import cn.superhuang.superops.kafka.manager.auth.AccountDtos.UpdateAccountRequest;
import cn.superhuang.superops.kafka.manager.config.model.AppUserConfig;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts")
public class AccountController {
    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping
    public List<AccountResponse> list(Authentication authentication) {
        requireSuperAdmin(authentication);
        return accountService.listUsers().stream().map(AccountResponse::from).toList();
    }

    @PostMapping
    public AccountResponse create(@RequestBody CreateAccountRequest request, Authentication authentication) {
        return AccountResponse.from(accountService.createAccount(request, requireSuperAdmin(authentication)));
    }

    @PostMapping("/{id}/actions/update-profile")
    public AccountResponse updateProfile(@PathVariable String id, @RequestBody UpdateAccountRequest request, Authentication authentication) {
        return AccountResponse.from(accountService.updateAccount(id, request, requireSuperAdmin(authentication)));
    }

    @PostMapping("/{id}/actions/enable")
    public Map<String, Boolean> enable(@PathVariable String id, Authentication authentication) {
        accountService.enableAccount(id, requireSuperAdmin(authentication));
        return Map.of("ok", true);
    }

    @PostMapping("/{id}/actions/disable")
    public Map<String, Boolean> disable(@PathVariable String id, Authentication authentication) {
        accountService.disableAccount(id, requireSuperAdmin(authentication));
        return Map.of("ok", true);
    }

    @PostMapping("/{id}/actions/reset-password")
    public Map<String, Boolean> resetPassword(@PathVariable String id, @RequestBody ResetPasswordRequest request, Authentication authentication) {
        accountService.resetPassword(id, request, requireSuperAdmin(authentication));
        return Map.of("ok", true);
    }

    private AppUserConfig requireSuperAdmin(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || !(authentication.getPrincipal() instanceof AppUserConfig user)) {
            throw new org.springframework.security.authentication.AuthenticationCredentialsNotFoundException("请先登录");
        }
        if (!AccountService.SUPER_ADMIN.equals(user.getRole())) {
            throw new org.springframework.security.access.AccessDeniedException("需要超管权限");
        }
        return user;
    }
}
