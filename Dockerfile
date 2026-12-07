# syntax=docker/dockerfile:1.7
# ---------- Stage 1: build static Next.js UI ----------
FROM node:20-alpine AS ui-build
WORKDIR /ui
COPY paynexus_ui/package.json paynexus_ui/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

ARG NEXT_PUBLIC_DUMMY_DATA=false
ARG NEXT_PUBLIC_API_BASE_URL=/api/v1
ARG NEXT_PUBLIC_PAYMENT_API_BASE_URL=/gateway/v1
ARG NEXT_PUBLIC_DEMO_PASSWORD=
ENV NEXT_OUTPUT=export \
    NEXT_PUBLIC_DUMMY_DATA=$NEXT_PUBLIC_DUMMY_DATA \
    NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_PAYMENT_API_BASE_URL=$NEXT_PUBLIC_PAYMENT_API_BASE_URL \
    NEXT_PUBLIC_DEMO_PASSWORD=$NEXT_PUBLIC_DEMO_PASSWORD \
    NEXT_TELEMETRY_DISABLED=1
COPY paynexus_ui/ ./
RUN npm run build

# ---------- Stage 2: build Spring Boot application ----------
FROM eclipse-temurin:25-jdk-noble AS build
WORKDIR /workspace

# Resolve dependencies first so they stay cached until pom.xml changes.
COPY paynexus-api/mvnw paynexus-api/pom.xml ./
COPY paynexus-api/.mvn .mvn
RUN chmod +x mvnw
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q dependency:go-offline

COPY paynexus-api/src src
COPY --from=ui-build /ui/out/ src/main/resources/static/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q package -DskipTests \
 && java -Djarmode=tools -jar target/paynexus-api.jar extract --layers --launcher --destination target/extracted

# ---------- Stage 3: runtime (JRE only, non-root) ----------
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
