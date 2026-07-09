package cn.superhuang.superops.kafka.manager.system;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(SystemDatabaseProperties.class)
public class SystemDatabaseConfig {
    @Bean(name = "dataSource")
    public SwitchableDataSource systemDataSource() {
        return new SwitchableDataSource();
    }
}
