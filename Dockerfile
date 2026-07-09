FROM node:24-bookworm-slim AS frontend-build

WORKDIR /workspace/frontend

ARG VITE_PUBLIC_BASE=/
ENV VITE_PUBLIC_BASE=${VITE_PUBLIC_BASE}

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM maven:3.9-eclipse-temurin-17 AS backend-build

WORKDIR /workspace

COPY backend/pom.xml backend/pom.xml
RUN cd backend && mvn -DskipTests dependency:go-offline
COPY backend/ backend/
COPY --from=frontend-build /workspace/frontend/dist frontend/dist
RUN cd backend && mvn -DskipTests package

FROM eclipse-temurin:17-jre

WORKDIR /app
COPY --from=backend-build /workspace/backend/target/super-kafka-manager-backend-0.1.0.jar /app/app.jar

ENV SUPER_CONFIG_PATH=/data/config.yaml
EXPOSE 4040

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
