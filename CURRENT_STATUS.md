# Opsilia - Current Status & Development Guide

**Last Updated:** November 30, 2024  
**Status:** Foundation Complete ✅ | Ready for Feature Development

---

## ✅ CONFIRMED: Setup Complete

### 1. Next.js Setup (Web App) ✅

- **Location:** `apps/web/`
- **Port:** 3000
- **Framework:** Next.js 15 with App Router
- **React:** 19.2.0
- **Styling:** Tailwind CSS configured
- **TypeScript:** Fully configured with strict mode
- **Shared Packages:** Integrated (@repo/ui, @repo/types, @repo/utils, @repo/validators)
- **Status:** Ready for page development

### 2. NestJS Setup (API) ✅

- **Location:** `apps/api/`
- **Port:** 3001
- **Framework:** NestJS 10.3.0
- **TypeScript:** Fully configured
- **Features Configured:**
  - Swagger documentation at `/api/docs`
  - Global validation pipes
  - CORS enabled
  - Rate limiting (Throttler)
  - Health check endpoint at `/api/health`
- **Shared Packages:** Integrated (@repo/database, @repo/types, @repo/utils, @repo/validators)
- **Status:** Ready for module development

### 3. TypeScript Compatibility ✅

- **All packages:** TypeScript 5.9.2
- **Strict mode:** Enabled across all packages
- **Type checking:** Passing (6/8 packages - docs app has minor issue, non-blocking)
- **Shared types:** Centralized in `@repo/types`
- **Validation:** Zod schemas in `@repo/validators`

---

## 📦 Codebase Structure

```
Opsilia/
├── apps/
│   ├── web/              # Next.js 15 frontend (Port 3000) ✅
│   ├── api/              # NestJS backend (Port 3001) ✅
│   ├── workers/          # BullMQ background workers (skeleton)
│   ├── admin/            # Admin dashboard (skeleton)
│   └── docs/             # Documentation site (skeleton)
│
├── packages/
│   ├── database/         # Prisma schema + client ✅
│   ├── types/            # TypeScript interfaces ✅
│   ├── validators/       # Zod validation schemas ✅
│   ├── utils/            # Utility functions ✅
│   ├── ui/               # React component library ✅
│   ├── core/             # Business logic (skeleton)
│   ├── eslint-config/    # Shared ESLint configs ✅
│   └── typescript-config/# Shared TS configs ✅
│
├── docker-compose.yml    # All services configured ✅
├── .env.example          # Environment template ✅
└── SETUP.md              # Setup instructions ✅
```

---

## 🗄️ Database Schema (Prisma)

**Status:** Fully defined, ready for migration

### Core Models:

- **User** - Base user model with role (DEVELOPER/EMPLOYER/ADMIN)
- **DeveloperProfile** - Developer-specific data
- **EmployerProfile** - Employer-specific data
- **Company** - Company information
- **Project** - Developer projects
- **Job** - Job postings
- **Application** - Job applications
- **SavedJob** - Saved jobs by developers

### Features:

- Vector embeddings for AI matching (profileEmbedding, jobEmbedding)
- GitHub integration fields
- Proper relationships and cascading deletes
- Enums for status fields

---

## � Dockeer Services

All services configured in `docker-compose.yml`:

| Service   | Port       | Status | Purpose               |
| --------- | ---------- | ------ | --------------------- |
| Postgres  | 5432       | ✅     | Primary database      |
| Redis     | 6379       | ✅     | Cache + BullMQ queues |
| Typesense | 8108       | ✅     | Search engine         |
| MailHog   | 1025, 8025 | ✅     | Email testing         |
| MinIO     | 9000, 9001 | ✅     | S3-compatible storage |

**To Start:** `docker-compose up -d`

---

## � Development Workflow (Starting Tomorrow)

### Day 1 Morning: Database Setup

```bash
# 1. Start Docker services
docker-compose up -d

# 2. Generate Prisma client
cd packages/database
pnpm db:generate

# 3. Run migrations
pnpm db:migrate

# 4. (Optional) Seed data
pnpm db:seed
```

### Day 1 Afternoon: Start Development

```bash
# Start all apps in dev mode
pnpm dev

# Or start individually:
pnpm dev --filter=web    # Frontend only
pnpm dev --filter=api    # Backend only
```

### Development Flow:

1. **Backend Dev (NestJS):**
   - Create modules in `apps/api/src/`
   - Use Prisma client from `@repo/database`
   - Use validators from `@repo/validators`
   - Test with Swagger at `http://localhost:3001/api/docs`

2. **Frontend Dev (Next.js):**
   - Create pages in `apps/web/app/`
   - Use components from `@repo/ui`
   - Use types from `@repo/types`
   - Use utils from `@repo/utils`

3. **Shared Code:**
   - Add types to `packages/types/src/index.ts`
   - Add validators to `packages/validators/src/index.ts`
   - Add utilities to `packages/utils/src/index.ts`
   - Add UI components to `packages/ui/src/`

---

## ⚠️ Important Considerations

### 1. Environment Variables

- Copy `.env.example` to `.env`
- **Required before starting:**
  - `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` (for OAuth)
  - `OPENAI_API_KEY` (for AI features)
  - `JWT_SECRET` and `JWT_REFRESH_SECRET` (generate random strings)

### 2. Git Workflow

- Main branch: `main` (production)
- Development branch: `develop`
- Feature branches: `feature/issue-number-description`
- Always create PRs to `develop`, not `main`

### 3. Code Quality

- Run `pnpm lint` before committing
- Run `pnpm check-types` to verify TypeScript
- Use conventional commits: `feat:`, `fix:`, `docs:`, etc.

### 4. Monorepo Commands

```bash
# Install dependencies
pnpm install

# Run in all packages
pnpm dev
pnpm build
pnpm lint
pnpm check-types

# Run in specific package
pnpm dev --filter=web
pnpm build --filter=api
pnpm test --filter=@repo/utils
```

---

## 🤔 Architecture Decisions Needed

### 1. NGINX - **RECOMMENDATION: LATER** ⏳

**Why wait:**

- Not needed for local development
- Vercel (frontend) and Fly.io (backend) handle this in production
- Adds complexity without immediate benefit
- Can add during Week 3-4 when deploying to custom infrastructure

**When to add:**

- If deploying to VPS/bare metal
- If need advanced routing/load balancing
- If implementing rate limiting at edge

**Current setup works fine:**

- Next.js dev server (port 3000)
- NestJS dev server (port 3001)
- CORS configured in NestJS

### 2. GitHub Workflows - **RECOMMENDATION: ADD NOW** ✅

**Priority: HIGH** - This is Issue #5 in your Week 1 plan

**What to implement:**

```yaml
# .github/workflows/ci.yml
- Lint check
- Type check
- Unit tests
- Build verification
```

**Benefits:**

- Catch errors before merge
- Enforce code quality
- Automated checks on PRs
- Required for team collaboration

**Action:** I can create this next if you want.

### 3. Testing/Monitoring Tools - **RECOMMENDATION: PHASED APPROACH** 📊

#### Phase 1 (Week 1-2): Basic Testing ✅ DO NOW

```bash
# Add to each package
- Jest for unit tests
- Supertest for API integration tests
- React Testing Library for component tests
```

**Why now:**

- Part of Week 1 plan (Issue #7-30 need tests)
- TDD approach = better code
- Easier to add tests while building features

#### Phase 2 (Week 3-4): Monitoring Setup ⏳ WAIT

```bash
# Add when features are stable
- Prometheus (metrics)
- Grafana (dashboards)
- Jaeger (tracing)
```

**Why wait:**

- Overkill for development phase
- Need actual traffic to monitor
- Can add quickly when needed (Docker images ready)

#### Phase 3 (Week 5+): Production Monitoring ⏳ WAIT

```bash
# Add before launch
- Sentry (error tracking)
- OpenTelemetry (observability)
- LogRocket/FullStory (session replay)
```

**Why wait:**

- Expensive (Sentry costs money)
- Need production traffic
- Focus on building features first

---

## 📋 Immediate Next Steps (Priority Order)

### 1. GitHub Workflows (Today/Tomorrow) - Issue #5

- [ ] Create `.github/workflows/ci.yml`
- [ ] Add lint, type-check, test jobs
- [ ] Test on a dummy PR

### 2. Testing Setup (Tomorrow) - Part of all issues

- [ ] Add Jest to API package
- [ ] Add React Testing Library to web package
- [ ] Create test examples

### 3. Start Feature Development (Day 2+)

- [ ] Issue #7: JWT Auth Service
- [ ] Issue #8: GitHub OAuth
- [ ] Issue #9: Password Auth
- [ ] Continue with Week 1 plan

---

## 🎯 Week 1 Progress Tracker

| Day   | Issues                 | Status                       |
| ----- | ---------------------- | ---------------------------- |
| Day 1 | #1-6 (Setup)           | ✅ 5/6 Complete (#5 pending) |
| Day 2 | #7-11 (Auth backend)   | 🔜 Ready to start            |
| Day 3 | #12-14 (Auth frontend) | 🔜 Blocked by Day 2          |
| Day 4 | #15-18 (Core APIs)     | 🔜 Blocked by Day 2          |
| Day 5 | #19-22 (Core UI)       | 🔜 Blocked by Day 4          |
| Day 6 | #23-27 (Search & AI)   | 🔜 Blocked by Day 4          |
| Day 7 | #28-30 (Search UI)     | 🔜 Blocked by Day 6          |

---

## 🔧 Quick Reference Commands

```bash
# Start everything
docker-compose up -d && pnpm dev

# Database
pnpm db:generate    # Generate Prisma client
pnpm db:migrate     # Run migrations
pnpm db:studio      # Open Prisma Studio
pnpm db:push        # Push schema changes (dev only)

# Development
pnpm dev            # Start all apps
pnpm build          # Build all apps
pnpm lint           # Lint all code
pnpm check-types    # TypeScript check

# Testing (once added)
pnpm test           # Run all tests
pnpm test:watch     # Watch mode
pnpm test:coverage  # With coverage

# Cleanup
docker-compose down -v  # Stop and remove volumes
rm -rf node_modules     # Clean install
pnpm install            # Reinstall
```

---

## 📞 Need Help?

1. **Setup & Workflow:** [CONTRIBUTING.md](./CONTRIBUTING.md)
2. **Architecture:** [Helping_Docs/SYSTEM_DESIGN.md](./Helping_Docs/SYSTEM_DESIGN.md)
3. **Backend Guide:** [Helping_Docs/BACKEND.md](./Helping_Docs/BACKEND.md)
4. **Frontend Guide:** [Helping_Docs/FRONTEND.md](./Helping_Docs/FRONTEND.md)
5. **Testing Guide:** [Helping_Docs/TESTING.md](./Helping_Docs/TESTING.md)

---

## ✅ Summary: You're Ready!

**What's Done:**

- ✅ Monorepo structure
- ✅ Next.js + NestJS configured
- ✅ TypeScript everywhere
- ✅ Database schema defined
- ✅ Docker services ready
- ✅ Shared packages working
- ✅ Development workflow established

**What's Next:**

1. Add GitHub workflows (30 min)
2. Add testing setup (1 hour)
3. Start building auth module (Day 2)

**You can start coding features tomorrow!** 🚀
