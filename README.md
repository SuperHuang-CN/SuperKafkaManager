# Super Kafka Manager

Super Kafka Manager is a self-hosted Web UI for browsing and managing Kafka clusters. It is designed as a single-admin internal tool with file-based persistence.

## Current scope

- Single administrator login
- YAML configuration file persistence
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
- Sensitive field masking in the UI while preserving encrypted YAML persistence
- Connection test diagnostics with sanitized properties and setup hints
- JSONL audit log for write operations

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

The frontend dev server proxies `/api` calls to `http://localhost:4040`.

## Configuration

By default the backend stores configuration at:

```text
~/.super-kafka-manager/config.yaml
```

You can override it:

```bash
java -jar backend/target/super-kafka-manager-backend-0.1.0.jar \
  --super.config-path=/data/config.yaml
```

Legacy `--awalon.config-path` and `AWALON_CONFIG_PATH` values are still accepted for existing deployments. If the old default `~/.awalon-kafka-manager/config.yaml` exists and the new default file does not, Super Kafka Manager copies it to `~/.super-kafka-manager/config.yaml` on first launch.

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
