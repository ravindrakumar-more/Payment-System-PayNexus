# syntax=docker/dockerfile:1.7
# ---------- Stage 1: build (JDK + Maven wrapper) ----------
FROM eclipse-temurin:25-jdk-noble AS build
WORKDIR /workspace

# Resolve dependencies first so they stay cached until pom.xml changes.
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN chmod +x mvnw
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q dependency:go-offline

COPY src src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q package -DskipTests \
 && java -Djarmode=tools -jar target/paynexus-api.jar extract --layers --launcher --destination target/extracted

# ---------- Stage 2: runtime (JRE only, non-root) ----------
FROM eclipse-temurin:25-jre-noble AS runtime
WORKDIR /app
RUN groupadd --system paynexus && useradd --system --gid paynexus --no-create-home paynexus

# Spring Boot layers, least -> most frequently changing, for small image updates.
COPY --from=build /workspace/target/extracted/dependencies/ ./
COPY --from=build /workspace/target/extracted/spring-boot-loader/ ./
COPY --from=build /workspace/target/extracted/snapshot-dependencies/ ./
COPY --from=build /workspace/target/extracted/application/ ./

USER paynexus
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
HEALTHCHECK --interval=15s --timeout=3s --start-period=60s --retries=5 \
  CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/8080 && printf "GET /actuator/health/readiness HTTP/1.0\r\n\r\n" >&3 && grep -q UP <&3'
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
