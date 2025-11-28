# Backend Development Guide

## Overview

NestJS-based REST API with background workers, designed for 100K+ concurrent users. Modular architecture with clear separation of concerns, optimized for developer velocity and production scalability.

**Stack:** NestJS + Prisma + BullMQ + Redis + Typesense + Vector DB

---

## Architecture Principles

### Core Design Rules

1. **Modular Boundaries** - Each module is a bounded context that can be extracted to a microservice
2. **Stateless API** - All state in DB/Redis, enables horizontal scaling
3. **Event-Driven** - Domain events for cross-module communication
4. **Cache-First** - Aggressive caching with Redis, short TTLs
5. **Queue Everything Heavy** - GitHub sync, emails, indexing all via BullMQ
6. **Idempotent Workers** - All background jobs safe to retry
7. **Contract-First** - OpenAPI specs generate client SDKs

### Project Structure

```
apps/api/src/
├── modules/
│   ├── auth/              # JWT, OAuth, 2FA, sessions
│   ├── users/             # User CRUD, profiles, portfolio
│   ├── projects/          # Project management, imports
│   ├── events/            # Event CRUD, registration, attendance
│   ├── github/            # GitHub integration & sync
│   ├── leetcode/          # LeetCode stats fetching
│   ├── gamification/      # XP, badges, achievements, levels
│   ├── bootcamp/          # Bootcamp competitions & leaderboards
│   ├── community/         # Posts, comments, reactions, follows
│   ├── notifications/     # In-app + email notifications
│   ├── search/            # Typesense text search
│   ├── matching/          # Job matching & hireability scoring
│   └── admin/             # Moderation, analytics, system health
├── common/
│   ├── decorators/        # @CurrentUser, @Public, @Roles
│   ├── filters/           # Exception filters
│   ├── guards/            # JwtAuthGuard, RolesGuard, ThrottlerGuard
│   ├── interceptors/      # LoggingInterceptor, TransformInterceptor
│   ├── pipes/             # ValidationPipe, ParseIntPipe
│   └── middleware/        # Request logging, correlation IDs
├── config/                # Configuration modules
├── database/              # Prisma service wrapper
└── main.ts
```

---

## Module Implementation Guide

### 1. Auth Module

**Responsibilities:**
- JWT access tokens (15min) + refresh tokens (7 days)
- OAuth flows (GitHub, Discord, Google, LinkedIn)
- Session management with Redis
- 2FA (TOTP)
- Rate limiting per IP and per user
- Password reset flow

**Key Endpoints:**
```typescript
POST   /auth/register
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
POST   /auth/forgot-password
POST   /auth/reset-password
GET    /auth/oauth/:provider
GET    /auth/oauth/:provider/callback
POST   /auth/2fa/enable
POST   /auth/2fa/verify
```

**Implementation Details:**

```typescript
// Token strategy
- Access token: JWT, 15min expiry, contains userId + role
- Refresh token: Random string, stored in Redis with 7d TTL
- Session store: Redis hash with user metadata
- Token rotation: New refresh token on each refresh

// Rate limiting
- Login: 5 attempts per 15min per IP
- Password reset: 3 attempts per hour per email
- API calls: 100 req/min per user, 1000 req/min for paid tier

// Security
- bcrypt for password hashing (cost factor 12)
- CSRF protection for OAuth callbacks
- Refresh token rotation on use
- Revocation list in Redis for compromised tokens
```

**Dependencies:**
- @nestjs/jwt
- @nestjs/passport
- passport-jwt
- passport-github2
- passport-google-oauth20
- bcryptjs
- speakeasy (2FA)

**Testing Requirements:**
- Unit tests for token generation/validation
- Integration tests for full auth flows
- Security tests for rate limiting
- E2E tests for OAuth flows

---

### 2. Users Module

**Responsibilities:**
- User CRUD operations
- Profile management (bio, avatar, banner, links)
- Portfolio builder (custom domains, themes)
- User search and discovery
- Profile visibility controls
- ETag caching for profiles

**Key Endpoints:**
```typescript
GET    /users/me
GET    /users/:id
PUT    /users/:id
DELETE /users/:id
GET    /users/:id/stats
GET    /users/:id/activities
GET    /users/:id/projects
GET    /users/:id/achievements
POST   /users/:id/follow
DELETE /users/:id/follow
GET    /users/:id/followers
GET    /users/:id/following
PUT    /users/portfolio
POST   /users/portfolio/publish
```

**Caching Strategy:**
```typescript
// Profile cache
Key: user:profile:{userId}
TTL: 5 minutes
Invalidate: On profile update

// Stats cache
Key: user:stats:{userId}
TTL: 10 minutes
Invalidate: On GitHub/LeetCode sync

// Followers count
Key: user:followers:{userId}
TTL: 1 minute
Invalidate: On follow/unfollow
```

**Performance Optimizations:**
- ETag support for GET /users/:id
- Cursor-based pagination for lists
- Selective field loading (exclude sensitive data)
- Batch loading for user lists (DataLoader pattern)

---

### 3. GitHub Integration Module

**Responsibilities:**
- OAuth connection
- Stats fetching (commits, PRs, issues, repos)
- Activity feed generation
- Rate limit handling with token rotation
- Background sync via workers

**Sync Strategy:**

```typescript
// Token rotation (5 GitHub tokens)
- Round-robin selection
- Track rate limit per token
- Automatic backoff on 403

// Sync frequency
- New users: Immediate sync
- Active users: Every 6 hours
- Inactive users: Daily
- Premium users: Hourly

// Batch processing
- Process 100 users per batch
- 5 second delay between batches
- Exponential backoff on errors

// Data stored
- User profile (name, avatar, bio)
- Repository list (name, language, stars, forks)
- Contribution stats (commits, PRs, issues)
- Language breakdown
- Activity timeline (last 90 days)
```

**Worker Implementation:**

```typescript
// Queue: github-sync
// Concurrency: 5 workers
// Retry: 3 attempts with exponential backoff

@Processor('github-sync')
export class GitHubSyncProcessor {
  @Process('sync-user')
  async syncUser(job: Job<{ userId: string }>) {
    // 1. Get user's GitHub token
    // 2. Fetch data from GitHub API
    // 3. Transform and store in DB
    // 4. Update cache
    // 5. Emit domain event
    // 6. Update last sync timestamp
  }
}
```

**Rate Limit Handling:**

```typescript
// GitHub API limits: 5000 req/hour per token
// With 5 tokens: 25,000 req/hour = 416 req/min

// Strategy:
- Check X-RateLimit-Remaining header
- If < 100, switch to next token
- If all tokens exhausted, pause queue
- Resume when rate limit resets
```

---

### 4. Search Module (Typesense)

**Responsibilities:**
- Full-text search across users, projects, events, posts
- Faceted filtering
- Typo tolerance
- Real-time index updates

**Index Schemas:**

```typescript
// Users collection
{
  name: 'users',
  fields: [
    { name: 'id', type: 'string' },
    { name: 'username', type: 'string', facet: false },
    { name: 'name', type: 'string' },
    { name: 'bio', type: 'string' },
    { name: 'skills', type: 'string[]', facet: true },
    { name: 'languages', type: 'string[]', facet: true },
    { name: 'level', type: 'int32', facet: true },
    { name: 'location', type: 'string', facet: true },
    { name: 'githubUsername', type: 'string' },
    { name: 'totalCommits', type: 'int32' },
    { name: 'totalPRs', type: 'int32' },
    { name: 'leetcodeSolved', type: 'int32' },
    { name: 'createdAt', type: 'int64' },
  ],
  default_sorting_field: 'totalCommits'
}

// Projects collection
{
  name: 'projects',
  fields: [
    { name: 'id', type: 'string' },
    { name: 'name', type: 'string' },
    { name: 'description', type: 'string' },
    { name: 'tags', type: 'string[]', facet: true },
    { name: 'language', type: 'string', facet: true },
    { name: 'status', type: 'string', facet: true },
    { name: 'stars', type: 'int32' },
    { name: 'memberCount', type: 'int32' },
    { name: 'createdAt', type: 'int64' },
  ],
  default_sorting_field: 'stars'
}
```

**Indexing Pipeline:**

```typescript
// On user/project update:
1. Emit domain event (UserUpdated, ProjectCreated)
2. Event listener enqueues indexing job
3. Worker transforms data to Typesense format
4. Upsert to Typesense
5. Update index timestamp in DB

// Reindexing strategy:
- Full reindex: Weekly (off-peak hours)
- Incremental: Real-time via events
- Index versioning: users_v1, users_v2 (zero-downtime)
```

---

### 5. Matching & Hireability Module

**Responsibilities:**
- Hireability score calculation
- Job-to-candidate matching
- Ranking and filtering
- Explainability (score breakdown)

**Scoring Components:**

```typescript
// Deterministic scoring (fast, explainable)
interface HireabilityScore {
  total: number;           // 0-100
  breakdown: {
    github: number;        // 0-30 (commits, PRs, repos quality)
    leetcode: number;      // 0-20 (problems solved, difficulty)
    projects: number;      // 0-20 (completeness, demos, CI)
    social: number;        // 0-10 (followers, contributions)
    profile: number;       // 0-10 (bio, portfolio, links)
    activity: number;      // 0-10 (recency, streak)
  };
  level: 'Junior' | 'Mid' | 'Senior' | 'Staff';
  confidence: number;      // 0-1
  lastUpdated: Date;
}

// GitHub scoring (0-30)
- Commits/week: 0-10 (log scale)
- PR quality: 0-10 (merged PRs, review participation)
- Repo quality: 0-10 (stars, forks, README quality)

// LeetCode scoring (0-20)
- Easy: 1 point each (max 5)
- Medium: 2 points each (max 10)
- Hard: 3 points each (max 15)
- Contest rank: Bonus 0-5

// Projects scoring (0-20)
- Project count: 0-5
- Demo availability: 0-5
- Documentation: 0-5
- CI/CD setup: 0-5
```

**ML Model Integration:**

```typescript
// ML scoring service (separate microservice)
POST /ml/score
{
  userId: string;
  features: {
    github: GitHubFeatures;
    leetcode: LeetCodeFeatures;
    projects: ProjectFeatures;
    embeddings: number[];  // From vector DB
  }
}

Response:
{
  score: number;           // 0-100
  confidence: number;      // 0-1
  features: {
    importance: Record<string, number>;
  }
}
```

**Matching Pipeline:**

```typescript
// Job matching flow
1. Parse job requirements (skills, seniority, location)
2. Quick filter via Typesense (tech stack, level, location)
3. Fetch top 1000 candidates
4. Calculate hireability scores (cached)
5. Vector similarity search (job description ↔ portfolio)
6. Re-rank with business rules (sponsored, diversity)
7. Return paginated results with explainability

// Caching
- Job matches: 5min TTL
- Hireability scores: 1 hour TTL
- Vector embeddings: Permanent (invalidate on profile update)
```

---

### 6. Background Workers

**Queue Architecture:**

```typescript
// Queues and priorities
queues = {
  'github-sync': { concurrency: 5, priority: 2 },
  'leetcode-sync': { concurrency: 10, priority: 2 },
  'indexing': { concurrency: 20, priority: 1 },
  'notifications': { concurrency: 50, priority: 1 },
  'emails': { concurrency: 10, priority: 3 },
  'analytics': { concurrency: 5, priority: 4 },
  'scoring': { concurrency: 10, priority: 2 },
}

// Retry strategy
{
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 5000,  // 5s, 25s, 125s
  }
}
```

**Critical Workers:**

```typescript
// 1. GitHub Sync Worker
- Frequency: Every 6 hours per user
- Batch size: 100 users
- Rate limit: 416 req/min (5 tokens)
- Failure handling: Exponential backoff, alert on 3 failures

// 2. Indexing Worker
- Triggered by: Domain events
- Batch size: 50 documents
- Retry: 3 attempts
- Monitoring: Index lag metric

// 3. Scoring Worker
- Frequency: Daily for all users
- Batch size: 500 users
- Cache: Store in Redis + DB
- Monitoring: Scoring drift alerts

// 4. Notification Worker
- Triggered by: Events
- Batch emails: 100 per batch
- Rate limit: Resend limits
- Failure: Dead letter queue

// 5. Leaderboard Worker
- Frequency: Every 5 minutes
- Uses: Redis sorted sets
- Atomic updates: ZADD with scores
- Monitoring: Update lag
```

---

## API Design Standards

### REST Conventions

```typescript
// Resource naming
GET    /users              # List users
GET    /users/:id          # Get user
POST   /users              # Create user
PUT    /users/:id          # Update user (full)
PATCH  /users/:id          # Update user (partial)
DELETE /users/:id          # Delete user

// Nested resources
GET    /users/:id/projects
POST   /users/:id/projects
GET    /projects/:id/members

// Actions (non-CRUD)
POST   /users/:id/follow
POST   /projects/:id/star
POST   /sync/github
```

### Pagination

```typescript
// Cursor-based (preferred for feeds)
GET /activities?cursor=eyJpZCI6MTIzfQ&limit=20

Response:
{
  data: Activity[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
  }
}

// Offset-based (for stable lists)
GET /users?page=2&limit=50

Response:
{
  data: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  }
}
```

### Error Responses

```typescript
// Standard error format
{
  statusCode: number;
  message: string;
  error: string;
  timestamp: string;
  path: string;
  requestId: string;
  details?: any;  // Validation errors, etc.
}

// Validation errors
{
  statusCode: 400,
  message: 'Validation failed',
  error: 'Bad Request',
  details: [
    {
      field: 'email',
      message: 'Invalid email format'
    }
  ]
}
```

### Rate Limiting

```typescript
// Headers
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640000000

// Tiers
- Anonymous: 10 req/min
- Authenticated: 100 req/min
- Premium: 1000 req/min
- Recruiter: 5000 req/min

// Per-endpoint overrides
POST /sync/github: 1 req/hour
POST /auth/login: 5 req/15min
```

---

## Database Strategy

### Connection Management

```typescript
// Prisma configuration
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Connection pooling (Neon/RDS)
- Pool size: 20 connections per API instance
- Use PgBouncer in transaction mode
- Timeout: 30 seconds
- Idle timeout: 10 minutes

// Read replicas
- Route heavy reads to replicas
- Use Prisma read replicas feature
- Eventual consistency acceptable for:
  - Leaderboards
  - Activity feeds
  - Search results
```

### Query Optimization

```typescript
// Always use indexes
@@index([userId, createdAt(sort: Desc)])
@@index([status, visibility])
@@index([tags])  // GIN index for arrays

// Avoid N+1 queries
// Bad
const users = await prisma.user.findMany();
for (const user of users) {
  user.projects = await prisma.project.findMany({ where: { userId: user.id } });
}

// Good
const users = await prisma.user.findMany({
  include: { projects: true }
});

// Use select for large objects
const users = await prisma.user.findMany({
  select: { id: true, username: true, avatar: true }
});

// Batch operations
await prisma.user.updateMany({
  where: { id: { in: userIds } },
  data: { lastSyncedAt: new Date() }
});
```

### Migrations

```bash
# Development
pnpm prisma migrate dev --name add_user_level

# Production
pnpm prisma migrate deploy

# Zero-downtime migrations
1. Add new column (nullable)
2. Deploy code that writes to both old and new
3. Backfill data
4. Deploy code that reads from new
5. Remove old column
```

---

## Caching Strategy

### Cache Layers

```typescript
// L1: In-memory (Node.js Map)
- Duration: Request lifecycle
- Use for: Deduplication within single request

// L2: Redis
- Duration: Minutes to hours
- Use for: API responses, computed data

// L3: CDN (Cloudflare)
- Duration: Hours to days
- Use for: Static assets, public profiles
```

### Cache Keys

```typescript
// Naming convention
{namespace}:{resource}:{id}:{variant}

Examples:
user:profile:123
user:stats:123:github
project:list:page:1:filter:active
leaderboard:global:week:2024-W01
search:users:query:john:page:1
```

### Cache Invalidation

```typescript
// Event-driven invalidation
@OnEvent('user.updated')
async handleUserUpdated(event: UserUpdatedEvent) {
  await this.cache.del(`user:profile:${event.userId}`);
  await this.cache.del(`user:stats:${event.userId}:*`);
  await this.searchService.reindex(event.userId);
}

// TTL-based invalidation
- Profiles: 5 minutes
- Stats: 10 minutes
- Leaderboards: 5 minutes
- Search results: 5 minutes
- Activity feeds: 1 minute

// Manual invalidation
POST /admin/cache/invalidate
{
  pattern: 'user:profile:*'
}
```

---

## Testing Strategy

### Unit Tests (80% coverage target)

```typescript
// Test structure
describe('HireabilityService', () => {
  describe('calculateScore', () => {
    it('should calculate correct score for GitHub activity', () => {
      // Arrange
      const user = createMockUser({ commits: 100 });
      
      // Act
      const score = service.calculateScore(user);
      
      // Assert
      expect(score.breakdown.github).toBe(25);
    });
  });
});

// Mock external services
const mockGitHubService = {
  fetchUserStats: jest.fn().mockResolvedValue(mockStats)
};
```

### Integration Tests

```typescript
// Test with real DB (test container)
describe('UsersController (Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  it('GET /users/:id should return user', async () => {
    const user = await prisma.user.create({ data: mockUser });
    
    const response = await request(app.getHttpServer())
      .get(`/users/${user.id}`)
      .expect(200);
    
    expect(response.body.username).toBe(mockUser.username);
  });
});
```

### Load Testing (k6)

```javascript
// load-test.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Ramp up
    { duration: '5m', target: 100 },   // Stay at 100 users
    { duration: '2m', target: 1000 },  // Ramp to 1000
    { duration: '5m', target: 1000 },  // Stay at 1000
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],  // 95% under 500ms
    http_req_failed: ['rate<0.01'],    // <1% errors
  },
};

export default function () {
  const res = http.get('https://api.example.com/users/me', {
    headers: { Authorization: `Bearer ${__ENV.TOKEN}` },
  });
  
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
}
```

---

## Monitoring & Observability

### Metrics to Track

```typescript
// Application metrics
- API response times (p50, p95, p99) per endpoint
- Error rates by endpoint and status code
- Request throughput (req/sec)
- Active connections
- Cache hit rates
- Database query times
- Queue lengths and processing times
- Worker job success/failure rates

// Business metrics
- User registrations per day
- Active users (DAU/MAU)
- GitHub syncs completed
- Matches generated
- Hireability scores calculated
- Notifications sent

// Infrastructure metrics
- CPU and memory usage
- Database connections
- Redis memory usage
- Disk I/O
- Network throughput
```

### Logging Standards

```typescript
// Structured logging
logger.info('User logged in', {
  userId: user.id,
  ip: req.ip,
  userAgent: req.headers['user-agent'],
  timestamp: new Date().toISOString(),
  requestId: req.id,
});

// Log levels
- ERROR: Unhandled exceptions, critical failures
- WARN: Handled errors, degraded performance
- INFO: Important business events
- DEBUG: Detailed diagnostic info (dev only)

// Correlation IDs
- Generate UUID per request
- Pass through all services
- Include in all logs
- Return in response headers
```

### Alerting Rules

```yaml
# Critical alerts (PagerDuty)
- API error rate > 5% for 5 minutes
- Database CPU > 80% for 10 minutes
- Redis memory > 90%
- Queue backlog > 10,000 jobs
- Worker failure rate > 10%

# Warning alerts (Slack)
- API p95 latency > 1s for 10 minutes
- Cache hit rate < 70%
- GitHub sync lag > 12 hours
- Disk usage > 80%
```

---

## Security Checklist

### Authentication & Authorization

- [x] JWT tokens with short expiry
- [x] Refresh token rotation
- [x] Session revocation support
- [x] 2FA for sensitive operations
- [x] OAuth state parameter validation
- [x] Rate limiting on auth endpoints
- [x] Password strength requirements
- [x] Account lockout after failed attempts

### Input Validation

- [x] Zod schemas for all inputs
- [x] SQL injection prevention (Prisma)
- [x] XSS prevention (sanitize HTML)
- [x] CSRF tokens for state-changing operations
- [x] File upload validation (type, size)
- [x] URL validation for external links

### Data Protection

- [x] TLS for all connections
- [x] Encrypted database at rest
- [x] Secrets in environment variables
- [x] PII encryption in database
- [x] Secure session storage
- [x] GDPR compliance (data export/delete)

### API Security

- [x] CORS configuration
- [x] Helmet.js security headers
- [x] Rate limiting per IP and user
- [x] Request size limits
- [x] API versioning
- [x] Audit logging for sensitive operations

---

## Deployment Checklist

### Pre-deployment

- [ ] All tests passing (unit, integration, E2E)
- [ ] Load testing completed
- [ ] Security scan passed
- [ ] Database migrations tested
- [ ] Environment variables configured
- [ ] Monitoring dashboards ready
- [ ] Rollback plan documented

### Deployment Steps

```bash
# 1. Database migration
pnpm prisma migrate deploy

# 2. Build application
pnpm build

# 3. Deploy to staging
fly deploy --config fly.staging.toml

# 4. Smoke tests
pnpm test:e2e:staging

# 5. Deploy to production (canary)
fly deploy --config fly.production.toml --strategy canary

# 6. Monitor metrics for 15 minutes
# 7. Promote canary to 100%
fly deploy --config fly.production.toml --strategy immediate

# 8. Verify production
pnpm test:e2e:production
```

### Post-deployment

- [ ] Monitor error rates
- [ ] Check performance metrics
- [ ] Verify critical flows
- [ ] Update documentation
- [ ] Notify team

---

## Development Workflow

### Local Development

```bash
# Start dependencies
docker-compose up -d

# Run migrations
cd packages/database
pnpm prisma migrate dev

# Start API in watch mode
cd apps/api
pnpm dev

# Start workers
cd apps/workers
pnpm dev

# Run tests
pnpm test
pnpm test:watch
pnpm test:e2e
```

### Code Review Checklist

- [ ] Tests added/updated
- [ ] No console.logs
- [ ] Error handling implemented
- [ ] Input validation added
- [ ] Documentation updated
- [ ] Performance considered
- [ ] Security reviewed
- [ ] Breaking changes noted

### Git Workflow

```bash
# Feature branch
git checkout -b feature/user-portfolio

# Commit with conventional commits
git commit -m "feat(users): add portfolio builder"

# Push and create PR
git push origin feature/user-portfolio

# After approval, squash and merge
```

---

## Performance Optimization Guide

### Database Optimization

```typescript
// Use indexes
@@index([userId, createdAt(sort: Desc)])

// Limit result sets
take: 50

// Use select to reduce payload
select: { id: true, username: true }

// Batch queries
const users = await prisma.user.findMany({
  where: { id: { in: userIds } }
});

// Use transactions for consistency
await prisma.$transaction([
  prisma.user.update(...),
  prisma.activity.create(...),
]);
```

### API Optimization

```typescript
// Enable compression
app.use(compression());

// Set cache headers
@Header('Cache-Control', 'public, max-age=300')

// Use ETags
@Header('ETag', generateETag(data))

// Implement pagination
@Query('limit') limit: number = 20

// Use streaming for large responses
return new StreamableFile(buffer);
```

### Worker Optimization

```typescript
// Batch processing
const users = await getNextBatch(100);
await Promise.all(users.map(syncUser));

// Concurrency control
const queue = new PQueue({ concurrency: 5 });

// Exponential backoff
backoff: {
  type: 'exponential',
  delay: 5000
}
```

---

## Troubleshooting Guide

### High API Latency

1. Check database slow queries
2. Verify cache hit rates
3. Check external API response times
4. Review N+1 query patterns
5. Scale API instances

### Database Connection Exhaustion

1. Enable connection pooling
2. Reduce pool size per instance
3. Fix connection leaks
4. Scale database
5. Add read replicas

### Queue Backlog

1. Increase worker concurrency
2. Scale worker instances
3. Optimize job processing
4. Add job priorities
5. Remove stuck jobs

### Memory Leaks

1. Profile with Node.js inspector
2. Check for event listener leaks
3. Review cache eviction policies
4. Monitor heap snapshots
5. Restart instances

---

## Milestones & Timeline

### Week 1-2: Foundation
- [x] Monorepo setup
- [x] Database schema
- [x] Auth module
- [x] Users module

### Week 3-4: Integrations
- [ ] GitHub sync
- [ ] LeetCode sync
- [ ] Search integration
- [ ] Caching layer

### Week 5-6: Features
- [ ] Projects module
- [ ] Events module
- [ ] Gamification
- [ ] Notifications

### Week 7-8: Advanced
- [ ] Matching engine
- [ ] Hireability scoring
- [ ] Bootcamp system
- [ ] Admin tools

### Week 9-10: Optimization
- [ ] Load testing
- [ ] Performance tuning
- [ ] Security audit
- [ ] Documentation

### Week 11-12: Launch
- [ ] Staging deployment
- [ ] Production deployment
- [ ] Monitoring setup
- [ ] Go live

---

## Observability Integration

### Quick Setup

```typescript
// Install monitoring packages
pnpm add @willsoto/nestjs-prometheus prom-client
pnpm add @sentry/node @sentry/profiling-node
pnpm add dd-trace winston winston-loki

// main.ts
import * as Sentry from '@sentry/node';
import tracer from './tracer';

// Initialize Sentry
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
});

// Initialize Datadog (if using)
tracer.init({
  service: 'api',
  env: process.env.NODE_ENV,
});

// Add metrics endpoint
app.use('/metrics', metricsMiddleware);
```

### Key Metrics to Expose

```typescript
// API metrics
- http_requests_total (counter)
- http_request_duration_seconds (histogram)
- http_requests_in_flight (gauge)

// Database metrics
- db_query_duration_seconds (histogram)
- db_connections_active (gauge)
- db_connections_idle (gauge)

// Cache metrics
- cache_hits_total (counter)
- cache_misses_total (counter)
- cache_size_bytes (gauge)

// Queue metrics
- queue_jobs_waiting (gauge)
- queue_jobs_active (gauge)
- queue_jobs_completed_total (counter)
- queue_jobs_failed_total (counter)

// Business metrics
- user_registrations_total (counter)
- github_syncs_total (counter)
- matches_generated_total (counter)
```

### Logging Standards

```typescript
// Use structured logging
logger.info('User action', {
  userId: user.id,
  action: 'login',
  method: 'oauth',
  provider: 'github',
  duration: 123,
  ip: request.ip,
  userAgent: request.headers['user-agent'],
});

// Include correlation IDs
logger.info('Processing request', {
  requestId: request.id,
  traceId: request.headers['x-trace-id'],
});
```

See [TESTING.md](./TESTING.md#observability--monitoring) for complete observability setup.

---

## Resources

- [NestJS Documentation](https://docs.nestjs.com)
- [Prisma Documentation](https://www.prisma.io/docs)
- [BullMQ Documentation](https://docs.bullmq.io)
- [Typesense Documentation](https://typesense.org/docs)
- [Redis Best Practices](https://redis.io/docs/manual/patterns)
- [Prometheus Best Practices](https://prometheus.io/docs/practices)
- [OpenTelemetry Documentation](https://opentelemetry.io/docs)
