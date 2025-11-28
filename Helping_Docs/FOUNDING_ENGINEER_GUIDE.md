# Founding Engineer's Implementation Roadmap

## Overview

This is your battle plan for setting up the entire Opsilia ecosystem from scratch. Follow this sequentially - each step builds on the previous one.

**Timeline:** 24 weeks (6 months)
**Team:** 2-3 engineers
**Goal:** Production-ready platform for 100K+ users

---

## Week 0: Pre-Development Setup (2-3 days)

### Day 1: Environment & Accounts

**Create Accounts:**
```bash
# Essential services
□ GitHub Organization
□ Vercel account
□ Neon (Postgres)
□ Upstash (Redis)
□ Cloudflare account
□ Sentry account
□ Domain registration

# Optional (can add later)
□ Datadog/Grafana Cloud
□ Typesense Cloud
□ Resend (email)
□ Pusher/Ably (real-time)
```

**Local Machine Setup:**
```bash
# Install required tools
□ Node.js 20+
□ pnpm 9.0+
□ Docker Desktop
□ VS Code + extensions (ESLint, Prettier, Prisma)
□ Git
□ Postman/Insomnia (API testing)

# Verify installations
node --version    # v20.x.x
pnpm --version    # 9.x.x
docker --version  # 24.x.x
```

### Day 2: Repository & CI/CD

**Initialize Repository:**
```bash
# Create monorepo
npx create-turbo@latest opsilia
cd opsilia

# Initialize Git
git init
git add .
git commit -m "Initial commit"

# Create GitHub repo
gh repo create opsilia --private --source=. --remote=origin
git push -u origin main

# Create branches
git checkout -b develop
git push -u origin develop
```

**Setup Branch Protection:**
```
Settings → Branches → Add rule
- Branch name pattern: main
- Require pull request reviews (1)
- Require status checks to pass
- Require branches to be up to date
- Include administrators
```

**Setup GitHub Actions:**
```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  lint-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install
      - run: pnpm lint
      - run: pnpm type-check
      - run: pnpm test
```

### Day 3: Project Structure

**Create Monorepo Structure:**
```bash
# Apps
mkdir -p apps/{web,api,workers,admin,docs}

# Packages
mkdir -p packages/{ui,database,core,types,utils,validators}
mkdir -p packages/{eslint-config,typescript-config}

# Infrastructure
mkdir -p infrastructure/{docker,terraform,k8s}

# Scripts
mkdir -p scripts/{seed,migrate,deploy}

# Documentation
touch ARCHITECTURE.md BACKEND.md FRONTEND.md TESTING.md
```

**Initialize Package.json Files:**
```bash
# Root package.json
cat > package.json << 'EOF'
{
  "name": "opsilia",
  "private": true,
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "test": "turbo run test",
    "lint": "turbo run lint",
    "type-check": "turbo run type-check"
  },
  "devDependencies": {
    "turbo": "^2.6.1",
    "prettier": "^3.6.2",
    "typescript": "5.9.2"
  },
  "packageManager": "pnpm@9.0.0"
}
EOF

# Install dependencies
pnpm install
```

---

## Phase 1: Foundation (Week 1-2)

### Week 1: Database & Core Packages

**Day 1-2: Database Setup**

```bash
# Setup Prisma
cd packages/database
pnpm init
pnpm add @prisma/client
pnpm add -D prisma tsx

# Initialize Prisma
pnpm prisma init

# Create schema (copy from gameplan.md)
# Edit prisma/schema.prisma

# Setup local database
docker-compose up -d postgres

# Run first migration
pnpm prisma migrate dev --name init

# Generate client
pnpm prisma generate

# Test connection
pnpm prisma studio
```

**Day 3: Core Package**

```bash
cd packages/core
pnpm init

# Create structure
mkdir -p src/{domain,services,utils}

# Add dependencies
pnpm add zod date-fns

# Create base types and utilities
touch src/index.ts
touch src/domain/user.ts
touch src/domain/project.ts
touch src/services/hireability.ts
```

**Day 4: Shared Packages**

```bash
# Types package
cd packages/types
pnpm init
mkdir src
touch src/index.ts src/api.ts src/models.ts

# Utils package
cd packages/utils
pnpm init
mkdir src
touch src/index.ts src/string.ts src/date.ts

# Validators package
cd packages/validators
pnpm init
pnpm add zod
mkdir src
touch src/index.ts src/user.ts src/project.ts
```

**Day 5: Config Packages**

```bash
# ESLint config
cd packages/eslint-config
pnpm init
pnpm add -D eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin

# TypeScript config
cd packages/typescript-config
pnpm init
touch base.json nextjs.json react-library.json
```

### Week 2: API Foundation

**Day 1-2: NestJS Setup**

```bash
cd apps/api
pnpm init

# Install NestJS
pnpm add @nestjs/common @nestjs/core @nestjs/platform-express
pnpm add @nestjs/config @nestjs/jwt @nestjs/passport
pnpm add reflect-metadata rxjs

# Install dev dependencies
pnpm add -D @nestjs/cli @nestjs/testing
pnpm add -D @types/node typescript ts-node

# Create structure
mkdir -p src/{modules,common,config}
mkdir -p src/modules/{auth,users}
mkdir -p src/common/{decorators,guards,interceptors,filters}

# Create main files
touch src/main.ts src/app.module.ts
```

**Day 3: Auth Module**

```bash
cd apps/api/src/modules/auth

# Create files
touch auth.module.ts
touch auth.controller.ts
touch auth.service.ts
touch strategies/jwt.strategy.ts
touch strategies/github.strategy.ts
touch dto/login.dto.ts
touch dto/register.dto.ts

# Install dependencies
pnpm add bcryptjs passport passport-jwt passport-github2
pnpm add -D @types/bcryptjs @types/passport-jwt
```

**Day 4: Users Module**

```bash
cd apps/api/src/modules/users

# Create files
touch users.module.ts
touch users.controller.ts
touch users.service.ts
touch dto/create-user.dto.ts
touch dto/update-user.dto.ts

# Write tests
touch users.service.spec.ts
touch users.controller.spec.ts
```

**Day 5: Testing Setup**

```bash
cd apps/api

# Install testing dependencies
pnpm add -D jest @types/jest ts-jest
pnpm add -D supertest @types/supertest

# Create test config
touch jest.config.js
touch test/setup.ts

# Create first integration test
mkdir test
touch test/auth.e2e.spec.ts
```

---

## Phase 2: Core Features (Week 3-6)

### Week 3: GitHub Integration

**Day 1: GitHub OAuth**
```bash
# Register GitHub OAuth App
# https://github.com/settings/developers

# Add to .env
GITHUB_CLIENT_ID=xxx
GITHUB_CLIENT_SECRET=xxx
GITHUB_CALLBACK_URL=http://localhost:3000/auth/github/callback

# Implement OAuth flow
cd apps/api/src/modules/github
touch github.module.ts
touch github.controller.ts
touch github.service.ts
```

**Day 2-3: GitHub Sync Worker**
```bash
cd apps/workers
pnpm init

# Install BullMQ
pnpm add bullmq ioredis
pnpm add -D @types/node tsx

# Create worker structure
mkdir -p src/{processors,jobs}
touch src/index.ts
touch src/processors/github-sync.processor.ts
touch src/jobs/sync-user.job.ts
```

**Day 4-5: Rate Limiting & Caching**
```bash
# Add Redis caching
cd apps/api
pnpm add @nestjs/cache-manager cache-manager
pnpm add cache-manager-redis-store

# Implement caching service
touch src/common/cache/cache.service.ts
touch src/common/cache/cache.module.ts
```

### Week 4: Search & Indexing

**Day 1-2: Typesense Setup**
```bash
# Start Typesense locally
docker run -p 8108:8108 -v/tmp/data:/data typesense/typesense:26.0 \
  --data-dir /data --api-key=xyz

# Install client
cd apps/api
pnpm add typesense

# Create search module
mkdir src/modules/search
touch src/modules/search/search.module.ts
touch src/modules/search/search.service.ts
touch src/modules/search/schemas/user.schema.ts
```

**Day 3-4: Indexing Worker**
```bash
cd apps/workers
touch src/processors/indexing.processor.ts

# Implement indexing logic
# - Listen to user/project updates
# - Transform data
# - Upsert to Typesense
```

**Day 5: Search API**
```bash
cd apps/api/src/modules/search
touch search.controller.ts
touch dto/search-users.dto.ts
touch dto/search-projects.dto.ts

# Implement search endpoints
# GET /search/users?q=john&skills=typescript
# GET /search/projects?q=api&language=typescript
```

### Week 5: Projects & Events

**Day 1-2: Projects Module**
```bash
cd apps/api/src/modules/projects
touch projects.module.ts
touch projects.controller.ts
touch projects.service.ts
touch dto/create-project.dto.ts

# Implement CRUD
# POST /projects
# GET /projects
# GET /projects/:id
# PUT /projects/:id
# DELETE /projects/:id
```

**Day 3-4: Events Module**
```bash
cd apps/api/src/modules/events
touch events.module.ts
touch events.controller.ts
touch events.service.ts
touch dto/create-event.dto.ts

# Implement registration flow
touch events-registration.service.ts
```

**Day 5: File Upload**
```bash
# Install multer
pnpm add @nestjs/platform-express multer
pnpm add -D @types/multer

# Setup S3/R2 client
pnpm add @aws-sdk/client-s3

# Create upload module
mkdir src/modules/upload
touch src/modules/upload/upload.module.ts
touch src/modules/upload/upload.service.ts
```

### Week 6: Gamification & Notifications

**Day 1-3: Gamification**
```bash
cd apps/api/src/modules/gamification
touch gamification.module.ts
touch services/xp.service.ts
touch services/achievements.service.ts
touch services/leaderboard.service.ts

# Implement XP calculation
# Implement achievement checking
# Implement leaderboard (Redis sorted sets)
```

**Day 4-5: Notifications**
```bash
cd apps/api/src/modules/notifications
touch notifications.module.ts
touch notifications.service.ts
touch notifications.gateway.ts

# Install email service
pnpm add @nestjs-modules/mailer nodemailer
pnpm add -D @types/nodemailer

# Setup email templates
mkdir templates
touch templates/welcome.hbs
touch templates/verification.hbs
```

---

## Phase 3: Frontend (Week 7-14)

### Week 7-8: Next.js Setup & Design System

**Day 1: Next.js App**
```bash
cd apps/web
npx create-next-app@latest . --typescript --tailwind --app

# Install dependencies
pnpm add @tanstack/react-query zustand
pnpm add @radix-ui/themes framer-motion
pnpm add zod react-hook-form @hookform/resolvers

# Setup structure
mkdir -p app/{(auth),(dashboard),(public)}
mkdir -p components/{layout,features,ui}
mkdir -p lib/{api,hooks,stores,utils}
```

**Day 2-5: Design System**
```bash
cd packages/ui
pnpm init

# Install dependencies
pnpm add react react-dom
pnpm add @radix-ui/react-* (all needed components)
pnpm add class-variance-authority clsx tailwind-merge

# Setup Storybook
pnpm dlx storybook@latest init

# Create components
mkdir -p src/components/{button,card,input,modal}
touch src/components/button/Button.tsx
touch src/components/button/Button.stories.tsx
touch src/components/button/Button.test.tsx
```

**Day 6-7: API Client**
```bash
cd apps/web/lib/api

# Create API client
touch client.ts
touch auth.ts
touch users.ts
touch projects.ts

# Setup React Query
touch query-client.ts
touch hooks/useUser.ts
touch hooks/useProjects.ts
```

### Week 9-10: Public Pages

**Day 1-2: Landing Page**
```bash
cd apps/web/app/(public)
touch page.tsx
touch components/Hero.tsx
touch components/Features.tsx
touch components/Stats.tsx
```

**Day 3: Projects Page**
```bash
mkdir projects
touch projects/page.tsx
touch projects/[id]/page.tsx
touch projects/components/ProjectCard.tsx
touch projects/components/ProjectFilters.tsx
```

**Day 4: Events Page**
```bash
mkdir events
touch events/page.tsx
touch events/[slug]/page.tsx
touch events/components/EventCard.tsx
touch events/components/EventCalendar.tsx
```

**Day 5: Leaderboard**
```bash
mkdir leaderboard
touch leaderboard/page.tsx
touch leaderboard/components/LeaderboardTable.tsx
touch leaderboard/components/UserCard.tsx
```

### Week 11-12: Dashboard & Auth

**Day 1-2: Authentication**
```bash
cd apps/web/app/(auth)
touch login/page.tsx
touch signup/page.tsx
touch reset-password/page.tsx

# Create auth context
touch lib/contexts/AuthContext.tsx
touch lib/hooks/useAuth.ts
```

**Day 3-4: Dashboard**
```bash
cd apps/web/app/(dashboard)
touch dashboard/page.tsx
touch dashboard/components/Overview.tsx
touch dashboard/components/ActivityFeed.tsx
touch dashboard/components/QuickActions.tsx
```

**Day 5: Profile**
```bash
touch profile/page.tsx
touch profile/components/ProfileHeader.tsx
touch profile/components/StatsGrid.tsx
touch profile/components/ActivityTimeline.tsx
```

### Week 13-14: Advanced Features

**Day 1-3: Portfolio Builder**
```bash
mkdir portfolio
touch portfolio/page.tsx
touch portfolio/components/Editor.tsx
touch portfolio/components/Preview.tsx
touch portfolio/components/ThemeSelector.tsx
```

**Day 4-5: Real-time Features**
```bash
# Install Pusher
pnpm add pusher-js

# Setup real-time hooks
touch lib/hooks/useRealtime.ts
touch lib/hooks/useActivityFeed.ts
```

---

## Phase 4: Testing & Optimization (Week 15-20)

### Week 15-16: Testing Infrastructure

**Day 1-2: Unit Tests**
```bash
# Backend
cd apps/api
pnpm test -- --coverage

# Frontend
cd apps/web
pnpm add -D vitest @testing-library/react @testing-library/jest-dom
pnpm test
```

**Day 3-4: Integration Tests**
```bash
cd apps/api
mkdir test/integration
touch test/integration/auth.spec.ts
touch test/integration/users.spec.ts
```

**Day 5: E2E Tests**
```bash
cd apps/web
pnpm add -D @playwright/test
pnpm exec playwright install

mkdir e2e
touch e2e/auth.spec.ts
touch e2e/projects.spec.ts
```

### Week 17-18: Performance & Monitoring

**Day 1-2: Monitoring Setup**
```bash
# Install monitoring tools
cd apps/api
pnpm add @willsoto/nestjs-prometheus prom-client
pnpm add @sentry/node dd-trace

# Setup Prometheus
touch src/monitoring/metrics.service.ts

# Setup Sentry
touch src/monitoring/sentry.ts
```

**Day 3-4: Load Testing**
```bash
# Install k6
brew install k6  # or download from k6.io

# Create load tests
mkdir load-tests
touch load-tests/api-load.js
touch load-tests/auth-flow.js

# Run tests
k6 run load-tests/api-load.js
```

**Day 5: Optimization**
```bash
# Database optimization
- Add missing indexes
- Optimize slow queries
- Setup read replicas

# API optimization
- Enable compression
- Add caching headers
- Implement rate limiting

# Frontend optimization
- Code splitting
- Image optimization
- Lazy loading
```

### Week 19-20: Security & Compliance

**Day 1-2: Security Audit**
```bash
# Run security scans
pnpm audit
snyk test

# OWASP ZAP scan
docker run -t owasp/zap2docker-stable zap-baseline.py \
  -t http://localhost:3000

# Fix vulnerabilities
pnpm audit fix
```

**Day 3-4: Compliance**
```bash
# Implement GDPR features
- Data export endpoint
- Data deletion endpoint
- Cookie consent
- Privacy policy
- Terms of service
```

**Day 5: Documentation**
```bash
# API documentation
cd apps/api
pnpm add @nestjs/swagger

# Generate OpenAPI spec
touch src/swagger.ts

# Update all documentation
- README.md
- ARCHITECTURE.md
- API.md
```

---

## Phase 5: Launch (Week 21-24)

### Week 21: Staging Deployment

**Day 1: Infrastructure Setup**
```bash
# Setup Vercel
vercel login
vercel link

# Setup Fly.io for API
fly auth login
fly launch --name opsilia-api

# Setup databases
- Neon Postgres (production)
- Upstash Redis (production)
```

**Day 2: Environment Variables**
```bash
# Staging .env
DATABASE_URL=
REDIS_URL=
JWT_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
SENTRY_DSN=
TYPESENSE_API_KEY=

# Set in Vercel
vercel env add DATABASE_URL

# Set in Fly.io
fly secrets set DATABASE_URL=xxx
```

**Day 3: Deploy to Staging**
```bash
# Deploy API
fly deploy --config fly.staging.toml

# Deploy Frontend
vercel --prod

# Run migrations
fly ssh console -a opsilia-api
pnpm prisma migrate deploy
```

**Day 4-5: Staging Tests**
```bash
# Run E2E tests against staging
PLAYWRIGHT_BASE_URL=https://staging.opsilia.com pnpm test:e2e

# Load testing
k6 run --vus 100 --duration 10m load-tests/api-load.js

# Manual QA
- Test all critical flows
- Check monitoring dashboards
- Verify alerts working
```

### Week 22: Production Preparation

**Day 1-2: Production Infrastructure**
```bash
# Setup production databases
- Neon: Scale plan
- Upstash: Pro plan
- Typesense: Production cluster

# Setup CDN
- Cloudflare: Add domain
- Configure caching rules
- Setup WAF rules
```

**Day 3: Monitoring & Alerts**
```bash
# Setup Grafana dashboards
- API performance
- Database metrics
- Queue metrics
- Business metrics

# Configure alerts
- PagerDuty for critical
- Slack for warnings
- Email for info
```

**Day 4-5: Runbooks**
```bash
# Create runbooks
touch docs/runbooks/high-error-rate.md
touch docs/runbooks/database-issues.md
touch docs/runbooks/queue-backlog.md
touch docs/runbooks/deployment.md
```

### Week 23: Beta Launch

**Day 1: Deploy to Production**
```bash
# Final checks
□ All tests passing
□ Security scan clean
□ Performance benchmarks met
□ Monitoring configured
□ Backups enabled

# Deploy
fly deploy --config fly.production.toml
vercel --prod

# Smoke tests
pnpm test:smoke:production
```

**Day 2-3: Beta Users**
```bash
# Invite beta users (50-100)
- Send invitations
- Monitor closely
- Collect feedback
- Fix critical issues
```

**Day 4-5: Iterate**
```bash
# Based on feedback
- Fix bugs
- Improve UX
- Optimize performance
- Update documentation
```

### Week 24: Public Launch

**Day 1: Final Preparation**
```bash
□ All beta feedback addressed
□ Marketing materials ready
□ Support channels setup
□ Monitoring dashboards ready
□ On-call schedule set
```

**Day 2: Launch**
```bash
# Go live
- Remove beta restrictions
- Announce on social media
- Post on Product Hunt
- Send to mailing list
```

**Day 3-5: Post-Launch**
```bash
# Monitor everything
- Error rates
- Performance
- User feedback
- Support tickets

# Quick iterations
- Fix critical bugs
- Deploy hotfixes
- Improve onboarding
```

---

## Daily Workflow

### Morning Routine
```bash
# Pull latest changes
git pull origin develop

# Install dependencies
pnpm install

# Start services
docker-compose up -d
pnpm dev

# Check CI/CD
# Check monitoring dashboards
```

### Development Cycle
```bash
# Create feature branch
git checkout -b feature/user-authentication

# Write tests first (TDD)
# Implement feature
# Run tests
pnpm test

# Commit with conventional commits
git commit -m "feat(auth): add JWT authentication"

# Push and create PR
git push origin feature/user-authentication
gh pr create
```

### End of Day
```bash
# Commit work
git add .
git commit -m "wip: progress on feature"
git push

# Update task board
# Document blockers
# Plan tomorrow
```

---

## Key Principles

### 1. Ship Fast, Iterate Faster
- Don't aim for perfection
- Get feedback early
- Iterate based on data

### 2. Test Everything
- Write tests before code
- Automate testing
- Monitor in production

### 3. Document as You Go
- Update docs with code
- Write clear commit messages
- Keep runbooks updated

### 4. Monitor Everything
- Metrics, logs, traces
- Set up alerts
- Review dashboards daily

### 5. Security First
- Never commit secrets
- Use environment variables
- Regular security audits

---

## Emergency Contacts

```
Production Issues: #incidents (Slack)
Security Issues: security@opsilia.com
On-Call: PagerDuty rotation
```

---

## Success Metrics

Track these weekly:
- [ ] Deployment frequency
- [ ] Lead time for changes
- [ ] Mean time to recovery
- [ ] Change failure rate
- [ ] Test coverage
- [ ] API uptime
- [ ] User growth

---

## Resources

- [Project Documentation](./ARCHITECTURE.md)
- [Backend Guide](./BACKEND.md)
- [Frontend Guide](./FRONTEND.md)
- [Testing Guide](./TESTING.md)
- [Detailed Roadmap](./gameplan.md)
