# System Design - One Page Overview

## High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[Next.js Web App<br/>Port 3000]
        ADMIN[Admin Dashboard<br/>Next.js]
        MOBILE[Mobile App<br/>Future]
    end

    subgraph "Edge Layer"
        CDN[Cloudflare CDN<br/>Static Assets + Cache]
        WAF[Web Application Firewall<br/>DDoS Protection]
    end

    subgraph "Application Layer"
        API[NestJS API<br/>Port 3001<br/>Stateless Pods]
        WORKERS[BullMQ Workers<br/>Background Jobs]
        WS[WebSocket Gateway<br/>Real-time Events]
    end

    subgraph "Data Layer"
        PG[(PostgreSQL<br/>Neon/RDS<br/>Primary + Replicas)]
        REDIS[(Redis<br/>Upstash<br/>Cache + Queue + Session)]
        SEARCH[(Typesense<br/>Full-text Search)]
        VECTOR[(Vector DB<br/>Embeddings)]
        S3[(S3/R2<br/>File Storage)]
    end

    subgraph "External Services"
        GITHUB[GitHub API<br/>OAuth + Sync]
        LEETCODE[LeetCode API<br/>Stats Sync]
        EMAIL[Resend<br/>Email Service]
        PUSHER[Pusher/Ably<br/>Real-time]
    end

    subgraph "Observability"
        PROM[Prometheus<br/>Metrics]
        GRAF[Grafana<br/>Dashboards]
        JAEGER[Jaeger<br/>Tracing]
        SENTRY[Sentry<br/>Errors]
    end

    WEB --> CDN
    ADMIN --> CDN
    CDN --> WAF
    WAF --> API
    WEB -.WebSocket.-> WS

    API --> PG
    API --> REDIS
    API --> SEARCH
    API --> VECTOR
    API --> S3

    WORKERS --> PG
    WORKERS --> REDIS
    WORKERS --> SEARCH

    API --> GITHUB
    API --> LEETCODE
    API --> EMAIL
    WS --> PUSHER

    API --> PROM
    API --> SENTRY
    WORKERS --> PROM
```

## Data Flow Patterns

### 1. User Authentication Flow

```
User → Web App → API (JWT) → Redis (Session) → PostgreSQL (User Data)
                ↓
            GitHub OAuth → Store Token → Background Sync
```

### 2. GitHub Sync Flow

```
Scheduler → Queue (Redis) → Worker → GitHub API → Transform → PostgreSQL
                                                            ↓
                                                      Typesense Index
```

### 3. Search Flow

```
User Query → API → Typesense (Text Search) → Vector DB (Semantic) → Rank → Cache (Redis) → Response
```

### 4. Real-time Updates

```
Event → API → Pusher/WebSocket → Connected Clients
        ↓
    PostgreSQL (Persist)
```

## Scaling Strategy

| Users        | Architecture                           | Infrastructure             | Cost/Month |
| ------------ | -------------------------------------- | -------------------------- | ---------- |
| **0-10K**    | Single API instance, Managed services  | Vercel + Neon + Upstash    | $50-200    |
| **10K-50K**  | 2-3 API instances, Read replicas       | + Redis cluster            | $300-500   |
| **50K-100K** | 5-10 API instances, Horizontal scaling | + Load balancer + CDN      | $600-800   |
| **100K+**    | Auto-scaling, Multi-region             | + Microservices (optional) | $2000-3000 |

## Key Design Decisions

### 1. Monorepo (Turborepo)

- **Why:** Code sharing, consistent tooling, faster builds
- **Trade-off:** Initial complexity vs long-term velocity

### 2. Server Components (Next.js 15)

- **Why:** Better performance, SEO, reduced bundle size
- **Trade-off:** Learning curve vs performance gains

### 3. BullMQ for Background Jobs

- **Why:** Redis-backed reliability, job scheduling, retries
- **Trade-off:** Redis dependency vs job reliability

### 4. Typesense for Search

- **Why:** Fast, typo-tolerant, easy to use
- **Trade-off:** Additional service vs search quality

### 5. Managed Services First

- **Why:** Reduce ops burden, faster iteration
- **Trade-off:** Higher cost at scale vs team velocity

## Performance Targets

| Metric                    | Target  | Measurement    |
| ------------------------- | ------- | -------------- |
| API Response Time (p95)   | < 500ms | Prometheus     |
| Page Load Time            | < 2s    | Lighthouse     |
| Time to Interactive       | < 3s    | Web Vitals     |
| Database Query Time (p95) | < 100ms | Prisma Metrics |
| Cache Hit Rate            | > 70%   | Redis Stats    |
| Uptime                    | > 99.9% | Uptime Monitor |

## Security Layers

```
1. Edge: Cloudflare WAF + DDoS Protection
2. Network: VPC + Security Groups
3. Application: Rate Limiting + Input Validation
4. Authentication: JWT + Refresh Tokens + 2FA
5. Authorization: RBAC + Resource-level Permissions
6. Data: Encryption at Rest + TLS in Transit
7. Monitoring: Audit Logs + Anomaly Detection
```

## Disaster Recovery

| Scenario         | RTO     | RPO    | Strategy                         |
| ---------------- | ------- | ------ | -------------------------------- |
| API Failure      | 5 min   | 0      | Auto-scaling + Health checks     |
| Database Failure | 15 min  | 5 min  | Automated failover to replica    |
| Redis Failure    | 1 min   | 0      | Redis cluster with replication   |
| Region Failure   | 1 hour  | 15 min | Multi-region deployment (future) |
| Data Corruption  | 4 hours | 1 hour | Point-in-time recovery + backups |

## Technology Choices Summary

**Frontend:** Next.js 15 + React 19 + TanStack Query + Zustand + Tailwind  
**Backend:** NestJS + Prisma + BullMQ + Redis  
**Database:** PostgreSQL (Neon) + Redis (Upstash)  
**Search:** Typesense + Vector DB (Pinecone/Weaviate)  
**Storage:** Cloudflare R2 / S3  
**Monitoring:** Prometheus + Grafana + Jaeger + Sentry  
**Hosting:** Vercel (Frontend) + Fly.io (Backend)  
**CI/CD:** GitHub Actions + Turborepo

## Critical Paths

1. **User Registration:** Web → API → PostgreSQL → Email → GitHub OAuth
2. **Profile View:** Web → CDN → API → Redis Cache → PostgreSQL
3. **Search:** Web → API → Typesense → Vector DB → Redis Cache
4. **GitHub Sync:** Scheduler → Queue → Worker → GitHub API → PostgreSQL → Typesense
5. **Real-time Feed:** Event → API → Pusher → WebSocket → Client

---

**Next Steps:** See [ARCHITECTURE_BLUEPRINT.md](./ARCHITECTURE_BLUEPRINT.md) for detailed component design
