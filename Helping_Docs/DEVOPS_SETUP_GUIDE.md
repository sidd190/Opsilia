# DevOps Setup Guide

## Docker, Testing & Observability Environment

This guide walks you through setting up a complete local development environment with Docker, testing infrastructure, and observability tools.

---

## Overview

**What you'll set up:**

- Local development environment (Docker Compose)
- Testing infrastructure (Unit, Integration, E2E)
- Observability stack (Prometheus, Grafana, Jaeger, Loki)
- CI/CD pipeline (GitHub Actions)

**Time required:** 4-6 hours
**Prerequisites:** Docker Desktop, Node.js 20+, pnpm

---

## Part 1: Docker Development Environment

### Step 1: Create Docker Compose File

Create `docker-compose.yml` in project root:

```yaml
version: "3.8"

services:
  # PostgreSQL Database
  postgres:
    image: postgres:16-alpine
    container_name: opsilia-postgres
    environment:
      POSTGRES_DB: opsilia_dev
      POSTGRES_USER: opsilia
      POSTGRES_PASSWORD: dev_password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./scripts/init-db.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U opsilia"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Redis Cache & Queue
  redis:
    image: redis:7-alpine
    container_name: opsilia-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    command: redis-server --appendonly yes
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5

  # Typesense Search
  typesense:
    image: typesense/typesense:26.0
    container_name: opsilia-typesense
    environment:
      TYPESENSE_API_KEY: dev_api_key_change_in_production
      TYPESENSE_DATA_DIR: /data
    ports:
      - "8108:8108"
    volumes:
      - typesense_data:/data
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8108/health"]
      interval: 10s
      timeout: 3s
      retries: 5

  # MailHog (Email Testing)
  mailhog:
    image: mailhog/mailhog:latest
    container_name: opsilia-mailhog
    ports:
      - "1025:1025" # SMTP
      - "8025:8025" # Web UI
    healthcheck:
      test:
        [
          "CMD",
          "wget",
          "--quiet",
          "--tries=1",
          "--spider",
          "http://localhost:8025",
        ]
      interval: 10s
      timeout: 3s
      retries: 5

  # MinIO (S3-compatible storage)
  minio:
    image: minio/minio:latest
    container_name: opsilia-minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    ports:
      - "9000:9000" # API
      - "9001:9001" # Console
    volumes:
      - minio_data:/data
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9000/minio/health/live"]
      interval: 10s
      timeout: 3s
      retries: 5

volumes:
  postgres_data:
  redis_data:
  typesense_data:
  minio_data:

networks:
  default:
    name: opsilia-network
```

### Step 2: Create Environment File

Create `.env.local`:

```bash
# Database
DATABASE_URL="postgresql://opsilia:dev_password@localhost:5432/opsilia_dev"

# Redis
REDIS_URL="redis://localhost:6379"

# Typesense
TYPESENSE_HOST="localhost"
TYPESENSE_PORT="8108"
TYPESENSE_PROTOCOL="http"
TYPESENSE_API_KEY="dev_api_key_change_in_production"

# Email (MailHog)
SMTP_HOST="localhost"
SMTP_PORT="1025"
SMTP_USER=""
SMTP_PASSWORD=""

# MinIO (S3)
S3_ENDPOINT="http://localhost:9000"
S3_ACCESS_KEY="minioadmin"
S3_SECRET_KEY="minioadmin"
S3_BUCKET="opsilia-dev"

# JWT
JWT_SECRET="dev_jwt_secret_change_in_production"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_IN="7d"

# GitHub OAuth (get from https://github.com/settings/developers)
GITHUB_CLIENT_ID="your_github_client_id"
GITHUB_CLIENT_SECRET="your_github_client_secret"
GITHUB_CALLBACK_URL="http://localhost:3000/auth/github/callback"

# App
NODE_ENV="development"
API_PORT="3000"
WEB_PORT="3001"
```

### Step 3: Start Services

```bash
# Start all services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Stop and remove volumes (clean slate)
docker-compose down -v
```

### Step 4: Initialize Database

```bash
# Run Prisma migrations
cd packages/database
pnpm prisma migrate dev

# Seed database
pnpm prisma db seed

# Open Prisma Studio
pnpm prisma studio
```

### Step 5: Verify Services

```bash
# PostgreSQL
psql postgresql://opsilia:dev_password@localhost:5432/opsilia_dev

# Redis
redis-cli ping

# Typesense
curl http://localhost:8108/health

# MailHog UI
open http://localhost:8025

# MinIO Console
open http://localhost:9001
```

---

## Part 2: Observability Stack

### Step 1: Create Monitoring Docker Compose

Create `docker-compose.monitoring.yml`:

```yaml
version: "3.8"

services:
  # Prometheus (Metrics)
  prometheus:
    image: prom/prometheus:latest
    container_name: opsilia-prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
      - ./monitoring/prometheus/alerts.yml:/etc/prometheus/alerts.yml
      - prometheus_data:/prometheus
    command:
      - "--config.file=/etc/prometheus/prometheus.yml"
      - "--storage.tsdb.path=/prometheus"
      - "--web.console.libraries=/usr/share/prometheus/console_libraries"
      - "--web.console.templates=/usr/share/prometheus/consoles"
    networks:
      - opsilia-network

  # Grafana (Dashboards)
  grafana:
    image: grafana/grafana:latest
    container_name: opsilia-grafana
    ports:
      - "3002:3000"
    environment:
      - GF_SECURITY_ADMIN_USER=admin
      - GF_SECURITY_ADMIN_PASSWORD=admin
      - GF_USERS_ALLOW_SIGN_UP=false
    volumes:
      - ./monitoring/grafana/provisioning:/etc/grafana/provisioning
      - ./monitoring/grafana/dashboards:/var/lib/grafana/dashboards
      - grafana_data:/var/lib/grafana
    depends_on:
      - prometheus
    networks:
      - opsilia-network

  # Jaeger (Distributed Tracing)
  jaeger:
    image: jaegertracing/all-in-one:latest
    container_name: opsilia-jaeger
    ports:
      - "5775:5775/udp"
      - "6831:6831/udp"
      - "6832:6832/udp"
      - "5778:5778"
      - "16686:16686" # UI
      - "14268:14268" # Collector
      - "14250:14250"
      - "9411:9411"
    environment:
      - COLLECTOR_ZIPKIN_HOST_PORT=:9411
    networks:
      - opsilia-network

  # Loki (Log Aggregation)
  loki:
    image: grafana/loki:latest
    container_name: opsilia-loki
    ports:
      - "3100:3100"
    volumes:
      - ./monitoring/loki/loki-config.yml:/etc/loki/local-config.yaml
      - loki_data:/loki
    command: -config.file=/etc/loki/local-config.yaml
    networks:
      - opsilia-network

  # Promtail (Log Shipper)
  promtail:
    image: grafana/promtail:latest
    container_name: opsilia-promtail
    volumes:
      - ./monitoring/promtail/promtail-config.yml:/etc/promtail/config.yml
      - /var/log:/var/log
      - ./logs:/app/logs
    command: -config.file=/etc/promtail/config.yml
    depends_on:
      - loki
    networks:
      - opsilia-network

  # AlertManager (Alerting)
  alertmanager:
    image: prom/alertmanager:latest
    container_name: opsilia-alertmanager
    ports:
      - "9093:9093"
    volumes:
      - ./monitoring/alertmanager/alertmanager.yml:/etc/alertmanager/alertmanager.yml
      - alertmanager_data:/alertmanager
    command:
      - "--config.file=/etc/alertmanager/alertmanager.yml"
      - "--storage.path=/alertmanager"
    networks:
      - opsilia-network

  # Node Exporter (System Metrics)
  node-exporter:
    image: prom/node-exporter:latest
    container_name: opsilia-node-exporter
    ports:
      - "9100:9100"
    command:
      - "--path.procfs=/host/proc"
      - "--path.sysfs=/host/sys"
      - "--collector.filesystem.mount-points-exclude=^/(sys|proc|dev|host|etc)($$|/)"
    volumes:
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /:/rootfs:ro
    networks:
      - opsilia-network

  # Postgres Exporter
  postgres-exporter:
    image: prometheuscommunity/postgres-exporter:latest
    container_name: opsilia-postgres-exporter
    ports:
      - "9187:9187"
    environment:
      DATA_SOURCE_NAME: "postgresql://opsilia:dev_password@postgres:5432/opsilia_dev?sslmode=disable"
    depends_on:
      - postgres
    networks:
      - opsilia-network

  # Redis Exporter
  redis-exporter:
    image: oliver006/redis_exporter:latest
    container_name: opsilia-redis-exporter
    ports:
      - "9121:9121"
    environment:
      REDIS_ADDR: "redis:6379"
    depends_on:
      - redis
    networks:
      - opsilia-network

volumes:
  prometheus_data:
  grafana_data:
  loki_data:
  alertmanager_data:

networks:
  opsilia-network:
    external: true
```

### Step 2: Create Monitoring Configs

Create directory structure:

```bash
mkdir -p monitoring/{prometheus,grafana,loki,promtail,alertmanager}
mkdir -p monitoring/grafana/{provisioning/datasources,provisioning/dashboards,dashboards}
```

**monitoring/prometheus/prometheus.yml:**

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
  external_labels:
    cluster: "opsilia-dev"
    environment: "development"

alerting:
  alertmanagers:
    - static_configs:
        - targets: ["alertmanager:9093"]

rule_files:
  - "alerts.yml"

scrape_configs:
  # API metrics
  - job_name: "api"
    static_configs:
      - targets: ["host.docker.internal:3000"]
    metrics_path: "/metrics"

  # Workers metrics
  - job_name: "workers"
    static_configs:
      - targets: ["host.docker.internal:3001"]
    metrics_path: "/metrics"

  # Prometheus itself
  - job_name: "prometheus"
    static_configs:
      - targets: ["localhost:9090"]

  # Node Exporter
  - job_name: "node"
    static_configs:
      - targets: ["node-exporter:9100"]

  # Postgres Exporter
  - job_name: "postgres"
    static_configs:
      - targets: ["postgres-exporter:9187"]

  # Redis Exporter
  - job_name: "redis"
    static_configs:
      - targets: ["redis-exporter:9121"]
```

**monitoring/prometheus/alerts.yml:**

```yaml
groups:
  - name: api_alerts
    interval: 30s
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status_code=~"5.."}[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value }}%"

      - alert: HighResponseTime
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "High API response time"
          description: "P95 response time is {{ $value }}s"
```

**monitoring/grafana/provisioning/datasources/datasources.yml:**

```yaml
apiVersion: 1

datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: true

  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
    editable: true

  - name: Jaeger
    type: jaeger
    access: proxy
    url: http://jaeger:16686
    editable: true
```

**monitoring/loki/loki-config.yml:**

```yaml
auth_enabled: false

server:
  http_listen_port: 3100

ingester:
  lifecycler:
    address: 127.0.0.1
    ring:
      kvstore:
        store: inmemory
      replication_factor: 1
  chunk_idle_period: 5m
  chunk_retain_period: 30s

schema_config:
  configs:
    - from: 2020-05-15
      store: boltdb
      object_store: filesystem
      schema: v11
      index:
        prefix: index_
        period: 168h

storage_config:
  boltdb:
    directory: /loki/index
  filesystem:
    directory: /loki/chunks

limits_config:
  enforce_metric_name: false
  reject_old_samples: true
  reject_old_samples_max_age: 168h

chunk_store_config:
  max_look_back_period: 0s

table_manager:
  retention_deletes_enabled: false
  retention_period: 0s
```

### Step 3: Start Monitoring Stack

```bash
# Start monitoring services
docker-compose -f docker-compose.monitoring.yml up -d

# Check status
docker-compose -f docker-compose.monitoring.yml ps

# Access UIs
open http://localhost:9090  # Prometheus
open http://localhost:3002  # Grafana (admin/admin)
open http://localhost:16686 # Jaeger
```

---

## Part 3: Testing Infrastructure

### Step 1: Backend Testing Setup

**Install dependencies:**

```bash
cd apps/api
pnpm add -D jest @types/jest ts-jest
pnpm add -D supertest @types/supertest
pnpm add -D @nestjs/testing
```

**Create jest.config.js:**

```javascript
module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: "src",
  testRegex: ".*\\.spec\\.ts$",
  transform: {
    "^.+\\.(t|j)s$": "ts-jest",
  },
  collectCoverageFrom: ["**/*.(t|j)s", "!**/*.spec.ts", "!**/node_modules/**"],
  coverageDirectory: "../coverage",
  testEnvironment: "node",
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};
```

**Create test/setup.ts:**

```typescript
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import { PrismaService } from "../src/database/prisma.service";

export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  await app.init();
  return app;
}

export async function cleanupDatabase(prisma: PrismaService) {
  const tables = ["User", "Project", "Event"];

  for (const table of tables) {
    await prisma[table.toLowerCase()].deleteMany();
  }
}

beforeAll(async () => {
  // Setup test database
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
});

afterAll(async () => {
  // Cleanup
});
```

### Step 2: Frontend Testing Setup

**Install dependencies:**

```bash
cd apps/web
pnpm add -D vitest @vitest/ui
pnpm add -D @testing-library/react @testing-library/jest-dom
pnpm add -D @testing-library/user-event
pnpm add -D jsdom
```

**Create vitest.config.ts:**

```typescript
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", "test/", "**/*.spec.ts", "**/*.test.ts"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

### Step 3: E2E Testing Setup

**Install Playwright:**

```bash
cd apps/web
pnpm add -D @playwright/test
pnpm exec playwright install
```

**Create playwright.config.ts:**

```typescript
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: "http://localhost:3001",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
  ],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3001",
    reuseExistingServer: !process.env.CI,
  },
});
```

---

## Part 4: CI/CD Pipeline

### Create .github/workflows/ci.yml:

```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: "pnpm"
      - run: pnpm install
      - run: pnpm lint
      - run: pnpm type-check

  test-backend:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: "pnpm"
      - run: pnpm install
      - run: pnpm prisma migrate deploy
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test
      - run: pnpm test --filter=api
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test
          REDIS_URL: redis://localhost:6379
      - uses: codecov/codecov-action@v3
        with:
          files: ./apps/api/coverage/lcov.info

  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
      - run: pnpm install
      - run: pnpm test --filter=web
      - uses: codecov/codecov-action@v3
        with:
          files: ./apps/web/coverage/lcov.info

  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
      - run: pnpm install
      - run: pnpm exec playwright install --with-deps
      - run: pnpm test:e2e
      - uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
```

---

## Quick Start Commands

```bash
# Start everything
docker-compose up -d
docker-compose -f docker-compose.monitoring.yml up -d

# Run tests
pnpm test                    # All tests
pnpm test:unit               # Unit tests
pnpm test:integration        # Integration tests
pnpm test:e2e                # E2E tests

# View monitoring
open http://localhost:9090   # Prometheus
open http://localhost:3002   # Grafana
open http://localhost:16686  # Jaeger

# Stop everything
docker-compose down
docker-compose -f docker-compose.monitoring.yml down
```

---

## Troubleshooting

**Services won't start:**

```bash
# Check logs
docker-compose logs <service-name>

# Restart service
docker-compose restart <service-name>

# Clean slate
docker-compose down -v
docker-compose up -d
```

**Tests failing:**

```bash
# Check test database
psql postgresql://postgres:postgres@localhost:5432/test

# Reset test database
pnpm prisma migrate reset --force

# Clear test cache
pnpm test --clearCache
```

**Monitoring not showing data:**

```bash
# Check if metrics endpoint is working
curl http://localhost:3000/metrics

# Check Prometheus targets
open http://localhost:9090/targets

# Check Grafana datasources
open http://localhost:3002/datasources
```

---

## Next Steps

1. ✅ Start Docker services
2. ✅ Verify all services are healthy
3. ✅ Run database migrations
4. ✅ Run test suite
5. ✅ Access monitoring dashboards
6. ✅ Start development

See [FOUNDING_ENGINEER_GUIDE.md](./FOUNDING_ENGINEER_GUIDE.md) for implementation roadmap.
