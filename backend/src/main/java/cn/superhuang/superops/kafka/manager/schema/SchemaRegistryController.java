package cn.superhuang.superops.kafka.manager.schema;

import cn.superhuang.superops.kafka.manager.schema.dto.RegisterSchemaRequest;
import cn.superhuang.superops.kafka.manager.schema.dto.SchemaSubjectVersionDto;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/clusters/{clusterId}/schemas")
public class SchemaRegistryController {
    private final SchemaRegistryService schemaRegistryService;

    public SchemaRegistryController(SchemaRegistryService schemaRegistryService) {
        this.schemaRegistryService = schemaRegistryService;
    }

    @GetMapping("/subjects")
    public List<String> subjects(@PathVariable String clusterId) {
        return schemaRegistryService.subjects(clusterId);
    }

    @GetMapping("/subjects/{subject}/versions")
    public List<Integer> versions(@PathVariable String clusterId, @PathVariable String subject) {
        return schemaRegistryService.versions(clusterId, subject);
    }

    @GetMapping("/subjects/{subject}/versions/{version}")
    public SchemaSubjectVersionDto version(
            @PathVariable String clusterId,
            @PathVariable String subject,
            @PathVariable int version) {
        return schemaRegistryService.version(clusterId, subject, version);
    }

    @PostMapping("/subjects/action/register")
    public SchemaSubjectVersionDto register(
            @PathVariable String clusterId,
            @Valid @RequestBody RegisterSchemaRequest request) {
        return schemaRegistryService.register(clusterId, request);
    }
}
