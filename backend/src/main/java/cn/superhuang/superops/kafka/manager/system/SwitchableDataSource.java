package cn.superhuang.superops.kafka.manager.system;

import com.zaxxer.hikari.HikariDataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.concurrent.atomic.AtomicReference;
import javax.sql.DataSource;
import org.springframework.jdbc.datasource.AbstractDataSource;

public class SwitchableDataSource extends AbstractDataSource {
    private final AtomicReference<DataSource> delegate = new AtomicReference<>();

    public void switchTo(DataSource next) {
        DataSource previous = delegate.getAndSet(next);
        if (previous instanceof HikariDataSource hikari) {
            hikari.close();
        }
    }

    @Override
    public Connection getConnection() throws SQLException {
        return current().getConnection();
    }

    @Override
    public Connection getConnection(String username, String password) throws SQLException {
        return current().getConnection(username, password);
    }

    private DataSource current() {
        DataSource dataSource = delegate.get();
        if (dataSource == null) {
            throw new IllegalStateException("System database has not been configured");
        }
        return dataSource;
    }
}
