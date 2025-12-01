# Architecture Blueprint - One Page Technical Design

## Component Architecture

```mermaid
graph LR
    subgraph "Frontend (Next.js 15)"
        PAGES[Pages<br/>App Router]
        COMP[Components<br/>Server + Client]
        HOOKS[Hooks<br/>TanStack Query]
        STORE[State<br/>Zustand]
        UI[UI Library<br/>@repo/ui]
    end

    subgraph "Backend (NestJS)"
        AUTH[Auth Module<br/>JWT + OAuth]
        USERS[Users Module<br/>CRUD + Profile]
        GITHUB[GitHub Module<br/>Sync + Stats]
        SEARCH[Search Module<br/>Typesense]
        MATCH[Matching Module<br/>Hireability]
        NOTIF[Notifications<br/>Email + Push]
        GAMIF[Gamification<br/>XP + Badges]
    end

    subgraph "Workers (BullMQ)"
        SYNC[GitHub Sync<br/>Rate Limited]
        INDEX[Indexing<br/>Typesense]
        SCORE[Scoring<br/>Hireability]
        EMAIL[Email Queue<br/>Batch Send]
        ANALYTICS[Analytics<br/>Aggregation]
    end

    subgraph "Shared Packages"
        DB[Database<br/>Prisma]
        CORE[Core<br/>Business Logic]
        TYPES[Types<br/>TypeScript]
        VALID[Validators<br/>Zod]
    end

    PAGES --> COMP
    COMP --> HOOKS
    HOOKS --> STORE
    COMP --> UI

    AUTH --> DB
    USERS --> DB
    GITHUB --> DB
    SEARCH --> DB
    MATCH --> CORE

    SYNC --> DB
    INDEX --> DB
    SCORE --> CORE

    AUTH --> TYPES
    USERS --> TYPES
    GITHUB --> VALID
```

## Module Breakdown

### Backend Modules (NestJS)

| Module            | Responsibility                | Dependencies         | Endpoints                        |
| ----------------- | ----------------------------- | -------------------- | -------------------------------- |
| **Auth**          | JWT, OAuth, 2FA, Sessions     | Passport, bcrypt     | POST /auth/login, /auth/register |
| **Users**         | User CRUD, Profile, Portfolio | Prisma               | GET/PUT /users/:id               |
| **GitHub**        | OAuth, Sync, Stats            | Octokit              | POST /github/sync                |
| **LeetCode**      | Stats fetching                | Axios                | GET /leetcode/stats/:username    |
| **Projects**      | Project CRUD, Members         | Prisma               | GET/POST /projects               |
| **Events**        | Event CRUD, Registration      | Prisma               | GET/POST /events                 |
| **Search**        | Full-text + Semantic          | Typesense, Vector DB | GET /search/users?q=             |
| **Matching**      | Job matching, Scoring         | ML Service           | GET /matches?jobId=              |
| **Gamification**  | XP, Levels, Achievements      | Redis                | GET /leaderboard                 |
| **Notifications** | In-app, Email, Push           | BullMQ, Resend       | GET /notifications               |
| **Admin**         | Moderation, Analytics         | Prisma               | GET /admin/users                 |

### Worker Processors (BullMQ)

| Worker            | Trigger            | Frequency  | Concurrency | Retry          |
| ----------------- | ------------------ | ---------- | ----------- | -------------- |
| **GitHub Sync**   | Scheduled + Manual | Every 6h   | 5           | 3x exponential |
| **LeetCode Sync** | Scheduled          | Daily      | 10          | 3x exponential |
| **Indexing**      | Event-driven       | Real-time  | 20          | 3x immediate   |
| **Scoring**       | Scheduled          | Daily      | 10          | 2x exponential |
| **Email**         | Event-driven       | Real-time  | 10          | 5x exponential |
| **Analytics**     | Scheduled          | Hourly     | 5           | 2x exponential |
| **Leaderboard**   | Scheduled          | Every 5min | 1           | 1x immediate   |

### Shared Packages

| Package              | Purpose                | Exports              | Used By      |
| -------------------- | ---------------------- | -------------------- | ------------ |
| **@repo/database**   | Prisma client + schema | PrismaClient, models | API, Workers |
| **@repo/core**       | Business logic         | Scoring, validators  | API, Workers |
| **@repo/types**      | TypeScript types       | DTOs, interfaces     | All apps     |
| **@repo/utils**      | Utility functions      | String, date helpers | All apps     |
| **@repo/validators** | Zod schemas            | Input validation     | API, Web     |
| **@repo/ui**         | React components       | Button, Card, etc.   | Web, Admin   |

## Database Schema (Simplified)

```mermaid
erDiagram
    User ||--o{ Project : owns
    User ||--o{ EventAttendee : attends
    User ||--o{ Activity : creates
    User ||--o{ UserAchievement : earns
    User ||--|| GitHubStats : has
    User ||--|| LeetCodeStats : has

    Project ||--o{ ProjectMember : has
    Event ||--o{ EventAttendee : has
    Achievement ||--o{ UserAchievement : awarded

    User {
        string id PK
        string email UK
        string username UK
        string password
        enum role
        int level
        int experience
        datetime createdAt
    }

    Project {
        string id PK
        string name
        string description
        string ownerId FK
        enum status
        enum visibility
        datetime createdAt
    }

    Event {
        string id PK
        string title
        datetime startDate
        datetime endDate
        int maxAttendees
        enum status
    }

    GitHubStats {
        string userId FK
        int commits
        int pullRequests
        int repositories
        json languages
        datetime lastSynced
    }
```

## API Design Patterns

### RESTful Conventions

```
GET    /users              # List (paginated)
GET    /users/:id          # Get one
POST   /users              # Create
PUT    /users/:id          # Update (full)
PATCH  /users/:id          # Update (partial)
DELETE /users/:id          # Delete

GET    /users/:id/projects # Nested resources
POST   /users/:id/follow   # Actions
```

### Response Format

```typescript
// Success
{
  data: T | T[],
  pagination?: {
    page: number,
    limit: number,
    total: number,
    hasMore: boolean,
    nextCursor?: string
  }
}

// Error
{
  statusCode: number,
  message: string,
  error: string,
  timestamp: string,
  path: string,
  details?: any
}
```

## Caching Strategy

| Resource       | Cache Location | TTL    | Invalidation    |
| -------------- | -------------- | ------ | --------------- |
| User Profile   | Redis          | 5 min  | On update       |
| GitHub Stats   | Redis          | 10 min | On sync         |
| LeetCode Stats | Redis          | 10 min | On sync         |
| Search Results | Redis          | 5 min  | On index update |
| Leaderboard    | Redis          | 5 min  | On score update |
| Static Assets  | CDN            | 1 year | On deploy       |
| API Responses  | CDN            | 1 min  | On mutation     |

## Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web App
    participant A as API
    participant R as Redis
    participant D as Database
    participant G as GitHub

    U->>W: Click "Login with GitHub"
    W->>A: GET /auth/github
    A->>G: OAuth Request
    G->>U: Authorization Page
    U->>G: Approve
    G->>A: Callback with code
    A->>G: Exchange code for token
    G->>A: Access token
    A->>D: Create/Update user
    A->>R: Store session
    A->>W: JWT + Refresh Token
    W->>U: Redirect to dashboard
```

## Real-time Architecture

```mermaid
graph LR
    EVENT[Domain Event] --> API[API Server]
    API --> PUSHER[Pusher/WebSocket]
    API --> DB[(Database)]
    PUSHER --> CLIENT1[Client 1]
    PUSHER --> CLIENT2[Client 2]
    PUSHER --> CLIENT3[Client N]

    CLIENT1 -.Subscribe.-> PUSHER
    CLIENT2 -.Subscribe.-> PUSHER
    CLIENT3 -.Subscribe.-> PUSHER
```

## Monitoring Stack

```mermaid
graph TB
    APP[Application] --> METRICS[Metrics<br/>Prometheus]
    APP --> LOGS[Logs<br/>Loki]
    APP --> TRACES[Traces<br/>Jaeger]
    APP --> ERRORS[Errors<br/>Sentry]

    METRICS --> GRAFANA[Grafana<br/>Dashboards]
    LOGS --> GRAFANA
    TRACES --> GRAFANA

    GRAFANA --> ALERTS[AlertManager]
    ALERTS --> PAGERDUTY[PagerDuty]
    ALERTS --> SLACK[Slack]
```

## Deployment Architecture

```mermaid
graph TB
    subgraph "Production"
        LB[Load Balancer<br/>ALB/Nginx]
        API1[API Pod 1]
        API2[API Pod 2]
        API3[API Pod N]
        WORKER1[Worker 1]
        WORKER2[Worker 2]
    end

    subgraph "Data Tier"
        PG_PRIMARY[(PostgreSQL<br/>Primary)]
        PG_REPLICA[(PostgreSQL<br/>Replica)]
        REDIS_CLUSTER[(Redis<br/>Cluster)]
    end

    LB --> API1
    LB --> API2
    LB --> API3

    API1 --> PG_PRIMARY
    API2 --> PG_REPLICA
    API3 --> PG_REPLICA

    API1 --> REDIS_CLUSTER
    API2 --> REDIS_CLUSTER
    API3 --> REDIS_CLUSTER

    WORKER1 --> PG_PRIMARY
    WORKER2 --> PG_PRIMARY
    WORKER1 --> REDIS_CLUSTER
    WORKER2 --> REDIS_CLUSTER
```

## Security Architecture

| Layer              | Implementation                  | Tools                |
| ------------------ | ------------------------------- | -------------------- |
| **Edge**           | WAF, DDoS protection            | Cloudflare           |
| **Network**        | VPC, Security groups            | Cloud provider       |
| **Application**    | Rate limiting, Input validation | NestJS Guards, Zod   |
| **Authentication** | JWT, OAuth, 2FA                 | Passport, Speakeasy  |
| **Authorization**  | RBAC, Resource permissions      | Custom guards        |
| **Data**           | Encryption at rest, TLS         | Database, SSL certs  |
| **Secrets**        | Environment variables           | Vault, Cloud secrets |
| **Monitoring**     | Audit logs, Anomaly detection   | Custom + Sentry      |

## File Structure (Detailed)

```
OpsiliaMain/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   ├── (dashboard)/
│   │   │   └── (public)/
│   │   ├── components/
│   │   ├── lib/
│   │   └── styles/
│   ├── api/
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── users/
│   │   │   │   ├── github/
│   │   │   │   └── ...
│   │   │   ├── common/
│   │   │   └── config/
│   │   └── test/
│   └── workers/
│       └── src/
│           └── processors/
├── packages/
│   ├── database/
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   └── src/
│   ├── ui/
│   │   ├── src/
│   │   │   └── components/
│   │   └── .storybook/
│   └── core/
│       └── src/
│           ├── domain/
│           ├── services/
│           └── utils/
└── infrastructure/
    ├── docker/
    │   ├── docker-compose.yml
    │   └── docker-compose.monitoring.yml
    └── monitoring/
        ├── prometheus/
        ├── grafana/
        └── loki/
```

---

**Next Steps:** See [IMPLEMENTATION_CHECKLIST.md](./IMPLEMENTATION_CHECKLIST.md) for execution plan
