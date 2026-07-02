FROM eclipse-temurin:17-jre

WORKDIR /app
COPY backend/target/super-kafka-manager-backend-0.1.0.jar /app/app.jar

ENV SUPER_CONFIG_PATH=/data/config.yaml
EXPOSE 4040

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
