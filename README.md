# Super Kafka Manager

Super Kafka Manager is a self-hosted Web UI for browsing and managing Kafka clusters. It uses a Spring Data JPA system database for accounts, connection profiles, preferences, and audit records.

## Current scope

- Administrator setup and account management
- Spring Data JPA system database persistence with Flyway migrations
- Kafka cluster connection test
- Broker metadata and broker config browsing
- Topic, partition, and topic config browsing
- Topic create/delete, partition expansion, and config updates
- Message browsing by partition, offset mode, timestamp, and server-side keyword filter
- Raw key/value download, JSON/XML formatting, Avro and JSON Schema wire-format decoding
- Live tail, message copy actions, and JSONL export
- Message find tasks across selected partitions
- JSONL, CSV, and text message import with preview and execution report
- Message producing
- Topic-level message display preferences
- Consumer group lag view and offset reset dry-run/execute
- Schema Registry subject/version browsing and schema registration
- Kafka Connect connector browsing, create, pause, resume, restart, and task restart
- ACL browsing, create, and delete
- Connection groups for Kafka, Schema Registry, and Kafka Connect profiles
- Topic folders by prefix, regex, or manual favorites
- SSL/SASL/SCRAM/GSSAPI/OAuth/MSK IAM connection templates
- Schema Registry and Kafka Connect basic auth, bearer token, SSL, and OAuth header templates
- Configuration JSON export/import with connection-only export, merge/replace mode, and conflict preview
- Sensitive field masking in the UI while preserving encrypted database persistence
- Connection test diagnostics with sanitized properties and setup hints
- Database-backed audit log for write operations

## Requirements

- Java 17+
- Maven 3.9+
- Node.js 20+
- npm 10+

## Development

Start the backend:

```bash
cd backend
mvn spring-boot:run
```

Start the frontend:

```bash
cd frontend
npm install
npm run dev
```

The frontend dev server runs at `http://localhost:4041/` and proxies `/api` calls to `http://localhost:4040`.

## Configuration

By default the backend uses a local H2 file system database:

```text
/data/super-kafka-manager/system/super-kafka-manager
```

The runtime system database config is stored at:

```text
/data/super-kafka-manager/config/system-storage.json
```

You can override those paths with environment variables:

```bash
SUPER_KAFKA_MANAGER_STORAGE_CONFIG=/data/super-kafka-manager/config/system-storage.json
SUPER_KAFKA_MANAGER_DATABASE_LOCAL_PATH=/data/super-kafka-manager/system/super-kafka-manager
```

To use PostgreSQL as the system database from environment variables:

```bash
SUPER_KAFKA_MANAGER_DATABASE_PROVIDER=POSTGRESQL
SUPER_KAFKA_MANAGER_DATABASE_URL=jdbc:postgresql://localhost:5432/super_kafka_manager
SUPER_KAFKA_MANAGER_DATABASE_USERNAME=postgres
SUPER_KAFKA_MANAGER_DATABASE_PASSWORD=change-me
```

Or write `system-storage.json` with an explicit provider, mode, URL, username, and password.

```json
{
  "version": 1,
  "mode": "REMOTE",
  "provider": "POSTGRESQL",
  "url": "jdbc:postgresql://localhost:5432/super_kafka_manager",
  "username": "postgres",
  "password": "change-me"
}
```

Legacy `SUPER_CONFIG_PATH` and YAML configuration files are deprecated and are not imported by the JPA-backed store.

On first launch, open the UI and initialize the administrator password.

## Docker

Build the frontend first, then the backend image:

```bash
cd frontend && npm install && npm run build
cd ../backend && mvn -DskipTests package
cd ..
docker build -t super-kafka-manager:local .
```

Run:

```bash
docker run --rm -p 4040:4040 \
  -v "$HOME/.super-kafka-manager:/data" \
  super-kafka-manager:local
```
