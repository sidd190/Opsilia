# Visual Guide - Copy-Paste Diagrams

## 1. Complete System Architecture (Mermaid)

```mermaid
graph TB
    subgraph "Users"
        U1[Web Browser]
        U2[Mobile App]
        U3[Admin Panel]
    end

    subgraph "Edge & CDN"
        CF[Cloudflare CDN<br/>+ WAF + DDoS]
    end

    subgraph "Frontend Layer"
        WEB[Next.js 15<br/>React 19<br/>Port 3000]
        ADMIN[Admin Dashboard<br/>Next.js]
    end

    subgraph "API Layer"
        LB[Load Balancer]
        API1[NestJS API<br/>Instance 1]
        API2[NestJS API<br/>Instance 2]
        API3[NestJS API<br/>Instance N]
        WS[WebSocket<br/>Gateway]
    end

    subgraph "Worker Layer"
        W1[GitHub Sync<br/>Worker]
        W2[Indexing<br/>Worker]
        W3[Email<br/>Worker]
        W4[Analytics<br/>Worker]
    end

    subgraph "Data Stores"
        PG[(PostgreSQL<br/>Neon/RDS<br/>Primary)]
        PG_R[(PostgreSQL<br/>Read Replica)]
        REDIS[(Redis<br/>Upstash<br/>Cache+Queue)]
        TS[(Typesense<br/>Search)]
        VDB[(Vector DB<br/>Embeddings)]
        S3[(S3/R2<br/>Storage)]
    end

    subgraph "External APIs"
        GH[GitHub API]
        LC[LeetCode API]
        EMAIL[Resend Email]
        PUSH[Pusher/Ably]
    end

    subgraph "Monitoring"
        PROM[Prometheus]
        GRAF[Grafana]
        JAEGER[Jaeger]
        SENTRY[Sentry]
    end

    U1 --> CF
    U2 --> CF
    U3 --> CF
    CF --> WEB
    CF --> ADMIN
    WEB --> LB
    ADMIN --> LB
    LB --> API1
    LB --> API2
    LB --> API3
    WEB -.WebSocket.-> WS

    API1 --> PG
    API2 --> PG_R
    API3 --> PG_R
    API1 --> REDIS
    API2 --> REDIS
    API3 --> REDIS
    API1 --> TS
    API1 --> VDB
    API1 --> S3

    W1 --> PG
    W2 --> PG
    W3 --> PG
    W4 --> PG
    W1 --> REDIS
    W2 --> REDIS
    W3 --> REDIS
    W4 --> REDIS

    API1 --> GH
    API1 --> LC
    W3 --> EMAIL
    WS --> PUSH

    API1 --> PROM
    API1 --> SENTRY
    W1 --> PROM
    PROM --> GRAF
    API1 --> JAEGER

    style CF fill:#f96,stroke:#333,stroke-width:2px
    style WEB fill:#9cf,stroke:#333,stroke-width:2px
    style API1 fill:#9f9,stroke:#333,stroke-width:2px
    style PG fill:#fcf,stroke:#333,stroke-width:2px
    style REDIS fill:#fcc,stroke:#333,stroke-width:2px
```

---

## 2. Data Flow Diagram (Mermaid)

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web App
    participant CDN as Cloudflare
    participant API as NestJS API
    participant R as Redis
    participant DB as PostgreSQL
    participant TS as Typesense
    participant GH as GitHub API
    participant Q as Queue (BullMQ)
    participant WK as Worker

    Note over U,WK: User Registration & GitHub Sync Flow

    U->>W: Sign up with GitHub
    W->>API: POST /auth/github
    API->>GH: OAuth Request
    GH->>U: Authorization Page
    U->>GH: Approve
    GH->>API: Access Token
    API->>DB: Create User
    API->>R: Store Session
    API->>Q: Enqueue GitHub Sync
    API->>W: JWT Token
    W->>U: Redirect to Dashboard

    Note over Q,WK: Background Processing

    Q->>WK: Trigger Sync Job
    WK->>GH: Fetch User Stats
    GH->>WK: Stats Data
    WK->>DB: Update Stats
    WK->>TS: Index User
    WK->>R: Cache Stats

    Note over U,TS: Search Flow

    U->>W: Search "TypeScript developers"
    W->>CDN: GET /search
    CDN->>API: Forward Request
    API->>R: Check Cache
    alt Cache Hit
        R->>API: Cached Results
    else Cache Miss
        API->>TS: Search Query
        TS->>API: Results
        API->>R: Cache Results
    end
    API->>W: Search Results
    W->>U: Display Results
```

---

## 3. Module Architecture (Mermaid)

```mermaid
graph LR
    subgraph "Frontend (Next.js)"
        P[Pages<br/>App Router]
        C[Components]
        H[Hooks<br/>TanStack Query]
        S[State<br/>Zustand]
    end

    subgraph "Backend (NestJS)"
        AUTH[Auth Module]
        USERS[Users Module]
        PROJ[Projects Module]
        EVENTS[Events Module]
        GITHUB[GitHub Module]
        SEARCH[Search Module]
        MATCH[Matching Module]
        NOTIF[Notifications]
        GAMIF[Gamification]
    end

    subgraph "Workers (BullMQ)"
        SYNC[GitHub Sync]
        INDEX[Indexing]
        SCORE[Scoring]
        EMAIL[Email Queue]
    end

    subgraph "Shared"
        DB[Database<br/>Prisma]
        CORE[Core Logic]
        TYPES[Types]
        VALID[Validators]
    end

    P --> C
    C --> H
    H --> S

    AUTH --> DB
    USERS --> DB
    PROJ --> DB
    EVENTS --> DB
    GITHUB --> DB
    SEARCH --> DB
    MATCH --> CORE
    NOTIF --> DB
    GAMIF --> DB

    SYNC --> DB
    INDEX --> DB
    SCORE --> CORE
    EMAIL --> DB

    AUTH --> TYPES
    USERS --> TYPES
    PROJ --> VALID
```

---

## 4. Database Schema (Mermaid ERD)

```mermaid
erDiagram
    User ||--o{ Project : owns
    User ||--o{ ProjectMember : participates
    User ||--o{ EventAttendee : attends
    User ||--o{ Activity : creates
    User ||--o{ Post : writes
    User ||--o{ Comment : writes
    User ||--o{ UserAchievement : earns
    User ||--|| GitHubStats : has
    User ||--|| LeetCodeStats : has
    User ||--o{ Follow : follows
    User ||--o{ Follow : followed_by

    Project ||--o{ ProjectMember : has
    Event ||--o{ EventAttendee : has
    Achievement ||--o{ UserAchievement : awarded_to
    Post ||--o{ Comment : has
    Bootcamp ||--o{ BootcampParticipant : has

    User {
        string id PK
        string email UK
        string username UK
        string password
        enum role
        int level
        int experience
        int coins
        datetime createdAt
    }

    Project {
        string id PK
        string name
        string description
        string ownerId FK
        string repoUrl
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
        enum type
        enum status
    }

    GitHubStats {
        string userId FK
        int commits
        int pullRequests
        int issues
        int repositories
        json languages
        datetime lastSynced
    }

    LeetCodeStats {
        string userId FK
        int totalSolved
        int easySolved
        int mediumSolved
        int hardSolved
        int ranking
        datetime lastSynced
    }
```

---

## 5. Deployment Architecture (ASCII)

```
┌─────────────────────────────────────────────────────────────┐
│                     PRODUCTION ENVIRONMENT                   │
└─────────────────────────────────────────────────────────────┘

                        ┌──────────────┐
                        │  Cloudflare  │
                        │  CDN + WAF   │
                        └──────┬───────┘
                               │
                    ┌──────────┴──────────┐
                    │                     │
            ┌───────▼────────┐    ┌──────▼──────┐
            │  Vercel        │    │  Fly.io     │
            │  (Frontend)    │    │  (Backend)  │
            │                │    │             │
            │  Next.js App   │    │  NestJS API │
            │  Auto-scaling  │    │  + Workers  │
            └────────────────┘    └──────┬──────┘
                                         │
                    ┌────────────────────┴────────────────────┐
                    │                                          │
            ┌───────▼────────┐                        ┌───────▼────────┐
            │  Neon Postgres │                        │ Upstash Redis  │
            │  ┌──────────┐  │                        │  ┌──────────┐  │
            │  │ Primary  │  │                        │  │  Cache   │  │
            │  └────┬─────┘  │                        │  │  Queue   │  │
            │       │        │                        │  │ Session  │  │
            │  ┌────▼─────┐  │                        │  └──────────┘  │
            │  │ Replica  │  │                        └────────────────┘
            │  └──────────┘  │
            └────────────────┘

            ┌────────────────┐    ┌────────────────┐    ┌────────────────┐
            │  Typesense     │    │  Cloudflare R2 │    │  Pusher/Ably   │
            │  (Search)      │    │  (Storage)     │    │  (Real-time)   │
            └────────────────┘    └────────────────┘    └────────────────┘

            ┌────────────────────────────────────────────────────────────┐
            │                    MONITORING STACK                         │
            │  Prometheus → Grafana → AlertManager → PagerDuty/Slack    │
            │  Jaeger (Tracing) | Loki (Logs) | Sentry (Errors)         │
            └────────────────────────────────────────────────────────────┘
```

---

## 6. Request Flow (ASCII)

```
USER REQUEST FLOW
═════════════════

1. User visits https://opsilia.com/projects
   │
   ▼
2. DNS → Cloudflare CDN
   │
   ├─ Static assets (cached) → Return immediately
   │
   └─ Dynamic content
      │
      ▼
3. Cloudflare → Vercel (Next.js)
   │
   ├─ Server Component → Fetch data from API
   │  │
   │  ▼
   │  API Request → Fly.io (NestJS)
   │  │
   │  ├─ Check Redis Cache
   │  │  │
   │  │  ├─ Cache HIT → Return cached data
   │  │  │
   │  │  └─ Cache MISS
   │  │     │
   │  │     ▼
   │  │     Query PostgreSQL
   │  │     │
   │  │     ▼
   │  │     Store in Redis (5min TTL)
   │  │     │
   │  │     ▼
   │  │     Return data
   │  │
   │  ▼
   │  Render HTML
   │
   └─ Return to user (< 2s)


BACKGROUND JOB FLOW
═══════════════════

1. User connects GitHub
   │
   ▼
2. API enqueues job → Redis Queue (BullMQ)
   │
   ▼
3. Worker picks up job
   │
   ├─ Fetch from GitHub API (rate limited)
   │
   ├─ Transform data
   │
   ├─ Store in PostgreSQL
   │
   ├─ Update Typesense index
   │
   ├─ Cache in Redis
   │
   └─ Emit real-time event → Pusher → User's browser
```

---

## 7. Monitoring Dashboard Layout (ASCII)

```
╔═══════════════════════════════════════════════════════════════╗
║                    GRAFANA DASHBOARD                           ║
╠═══════════════════════════════════════════════════════════════╣
║                                                                ║
║  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────┐ ║
║  │ Request Rate    │  │ Error Rate      │  │ Response Time│ ║
║  │                 │  │                 │  │              │ ║
║  │  1,234 req/s    │  │    0.12%        │  │   245ms p95  │ ║
║  │  ▲ 12% vs 1h    │  │  ▼ 0.05% vs 1h  │  │  ▼ 15ms vs 1h│ ║
║  └─────────────────┘  └─────────────────┘  └──────────────┘ ║
║                                                                ║
║  ┌──────────────────────────────────────────────────────────┐ ║
║  │ API Response Time (p95)                                  │ ║
║  │                                                          │ ║
║  │  500ms ┤                                                │ ║
║  │        │     ╱╲                                         │ ║
║  │  400ms ┤    ╱  ╲    ╱╲                                  │ ║
║  │        │   ╱    ╲  ╱  ╲                                 │ ║
║  │  300ms ┤  ╱      ╲╱    ╲╱╲                              │ ║
║  │        │ ╱                ╲                             │ ║
║  │  200ms ┤╱                  ╲╱╲╱╲                        │ ║
║  │        └────────────────────────────────────────────    │ ║
║  │         12:00  13:00  14:00  15:00  16:00  17:00       │ ║
║  └──────────────────────────────────────────────────────────┘ ║
║                                                                ║
║  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────┐ ║
║  │ Database        │  │ Redis           │  │ Queue        │ ║
║  │ Connections     │  │ Memory          │  │ Backlog      │ ║
║  │                 │  │                 │  │              │ ║
║  │  45 / 100       │  │  2.1GB / 4GB    │  │  12 jobs     │ ║
║  │  [████░░░░░░]   │  │  [████████░░]   │  │  [█░░░░░░░]  │ ║
║  └─────────────────┘  └─────────────────┘  └──────────────┘ ║
║                                                                ║
╚═══════════════════════════════════════════════════════════════╝
```

---

## 8. File Structure Tree (ASCII)

```
OpsiliaMain/
│
├── apps/
│   ├── web/                    # Next.js 15 Frontend
│   │   ├── app/
│   │   │   ├── (auth)/        # Auth pages
│   │   │   ├── (dashboard)/   # Protected pages
│   │   │   └── (public)/      # Public pages
│   │   ├── components/
│   │   ├── lib/
│   │   └── styles/
│   │
│   ├── api/                    # NestJS Backend
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── users/
│   │   │   │   ├── github/
│   │   │   │   └── ...
│   │   │   ├── common/
│   │   │   └── config/
│   │   └── test/
│   │
│   ├── workers/                # BullMQ Workers
│   │   └── src/
│   │       └── processors/
│   │
│   └── admin/                  # Admin Dashboard
│
├── packages/
│   ├── database/               # Prisma
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   └── src/
│   │
│   ├── ui/                     # Component Library
│   │   ├── src/
│   │   │   └── components/
│   │   └── .storybook/
│   │
│   ├── core/                   # Business Logic
│   ├── types/                  # TypeScript Types
│   ├── utils/                  # Utilities
│   └── validators/             # Zod Schemas
│
├── infrastructure/
│   ├── docker/
│   │   ├── docker-compose.yml
│   │   └── docker-compose.monitoring.yml
│   └── monitoring/
│       ├── prometheus/
│       ├── grafana/
│       └── loki/
│
├── SYSTEM_DESIGN.md            ← You are here
├── ARCHITECTURE_BLUEPRINT.md
├── IMPLEMENTATION_CHECKLIST.md
└── README.md
```

---

## 9. Technology Stack (Visual)

```
┌─────────────────────────────────────────────────────────────┐
│                        TECH STACK                            │
└─────────────────────────────────────────────────────────────┘

FRONTEND                    BACKEND                    DATA
────────                    ───────                    ────
Next.js 15                  NestJS                     PostgreSQL
React 19                    Prisma ORM                 Redis
TanStack Query              BullMQ                     Typesense
Zustand                     Passport.js                Vector DB
Tailwind CSS                JWT                        S3/R2
Radix UI                    Zod
Framer Motion               Winston

DEVOPS                      MONITORING                 EXTERNAL
──────                      ──────────                 ────────
Turborepo                   Prometheus                 GitHub API
pnpm                        Grafana                    LeetCode API
Docker                      Jaeger                     Resend
GitHub Actions              Loki                       Pusher/Ably
Vercel                      Sentry                     Cloudflare
Fly.io                      AlertManager
```

---

## 10. Quick Reference Card

```
╔═══════════════════════════════════════════════════════════════╗
║                    QUICK REFERENCE CARD                        ║
╠═══════════════════════════════════════════════════════════════╣
║                                                                ║
║  PORTS                          URLS                          ║
║  ─────                          ────                          ║
║  3000  Web App                  localhost:3000                ║
║  3001  API                      localhost:3001                ║
║  5432  PostgreSQL               localhost:5432                ║
║  6379  Redis                    localhost:6379                ║
║  8108  Typesense                localhost:8108                ║
║  9090  Prometheus               localhost:9090                ║
║  3002  Grafana                  localhost:3002                ║
║  16686 Jaeger                   localhost:16686               ║
║                                                                ║
║  COMMANDS                                                      ║
║  ────────                                                      ║
║  pnpm dev                       Start all apps                ║
║  pnpm test                      Run all tests                 ║
║  pnpm build                     Build all apps                ║
║  docker-compose up -d           Start services                ║
║  pnpm prisma studio             Open DB GUI                   ║
║                                                                ║
║  CREDENTIALS (Local Dev)                                       ║
║  ───────────────────                                           ║
║  PostgreSQL: opsilia / dev_password                           ║
║  Redis: (no auth)                                             ║
║  Grafana: admin / admin                                       ║
║  MinIO: minioadmin / minioadmin                               ║
║                                                                ║
╚═══════════════════════════════════════════════════════════════╝
```

---

**Copy any of these diagrams into your documentation, presentations, or planning tools!**

For interactive versions, paste the Mermaid code into:

- GitHub Markdown files (renders automatically)
- [Mermaid Live Editor](https://mermaid.live)
- VS Code with Mermaid extension
- Notion, Confluence, or other tools with Mermaid support
