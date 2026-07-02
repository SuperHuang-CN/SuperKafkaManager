package cn.superhuang.superops.kafka.manager.kafka;

import cn.superhuang.superops.kafka.manager.audit.AuditLogger;
import cn.superhuang.superops.kafka.manager.kafka.dto.AclBindingDto;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.common.acl.AccessControlEntry;
import org.apache.kafka.common.acl.AccessControlEntryFilter;
import org.apache.kafka.common.acl.AclBinding;
import org.apache.kafka.common.acl.AclBindingFilter;
import org.apache.kafka.common.acl.AclOperation;
import org.apache.kafka.common.acl.AclPermissionType;
import org.apache.kafka.common.resource.PatternType;
import org.apache.kafka.common.resource.ResourcePattern;
import org.apache.kafka.common.resource.ResourcePatternFilter;
import org.apache.kafka.common.resource.ResourceType;
import org.springframework.stereotype.Service;

@Service
public class AclService {
    private final KafkaClientFactory clientFactory;
    private final AuditLogger auditLogger;

    public AclService(KafkaClientFactory clientFactory, AuditLogger auditLogger) {
        this.clientFactory = clientFactory;
        this.auditLogger = auditLogger;
    }

    public List<AclBindingDto> listAcls(String clusterId) throws Exception {
        try (Admin admin = clientFactory.admin(clusterId)) {
            return admin.describeAcls(AclBindingFilter.ANY).values().get(15, TimeUnit.SECONDS).stream()
                    .map(this::toDto)
                    .sorted(Comparator
                            .comparing(AclBindingDto::resourceType)
                            .thenComparing(AclBindingDto::resourceName)
                            .thenComparing(AclBindingDto::principal)
                            .thenComparing(AclBindingDto::operation)
                            .thenComparing(AclBindingDto::permissionType))
                    .toList();
        }
    }

    public void createAcl(String clusterId, AclBindingDto request) throws Exception {
        AclBinding binding = toBinding(request);
        try (Admin admin = clientFactory.admin(clusterId)) {
            admin.createAcls(List.of(binding)).all().get(15, TimeUnit.SECONDS);
        }
        auditLogger.log("ACL_CREATED", clusterId, request.resourceName(), "Created ACL " + request);
    }

    public void deleteAcl(String clusterId, AclBindingDto request) throws Exception {
        AclBinding binding = toBinding(request);
        AclBindingFilter filter = new AclBindingFilter(
                new ResourcePatternFilter(
                        binding.pattern().resourceType(),
                        binding.pattern().name(),
                        binding.pattern().patternType()),
                new AccessControlEntryFilter(
                        binding.entry().principal(),
                        binding.entry().host(),
                        binding.entry().operation(),
                        binding.entry().permissionType()));
        try (Admin admin = clientFactory.admin(clusterId)) {
            admin.deleteAcls(List.of(filter)).all().get(15, TimeUnit.SECONDS);
        }
        auditLogger.log("ACL_DELETED", clusterId, request.resourceName(), "Deleted ACL " + request);
    }

    private AclBindingDto toDto(AclBinding binding) {
        return new AclBindingDto(
                binding.pattern().resourceType().name(),
                binding.pattern().name(),
                binding.pattern().patternType().name(),
                binding.entry().principal(),
                binding.entry().host(),
                binding.entry().operation().name(),
                binding.entry().permissionType().name());
    }

    private AclBinding toBinding(AclBindingDto dto) {
        ResourcePattern pattern = new ResourcePattern(
                parseEnum(ResourceType.class, dto.resourceType(), "resourceType"),
                requireText(dto.resourceName(), "resourceName"),
                parseEnum(PatternType.class, dto.patternType(), "patternType"));
        AccessControlEntry entry = new AccessControlEntry(
                requireText(dto.principal(), "principal"),
                normalizeHost(dto.host()),
                parseEnum(AclOperation.class, dto.operation(), "operation"),
                parseEnum(AclPermissionType.class, dto.permissionType(), "permissionType"));
        return new AclBinding(pattern, entry);
    }

    private String normalizeHost(String host) {
        String value = host == null ? "" : host.trim();
        return value.isEmpty() ? "*" : value;
    }

    private String requireText(String value, String field) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException(field + " is required");
        }
        return value.trim();
    }

    private <T extends Enum<T>> T parseEnum(Class<T> type, String value, String field) {
        try {
            return Enum.valueOf(type, requireText(value, field).toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Unsupported " + field + ": " + value);
        }
    }
}
