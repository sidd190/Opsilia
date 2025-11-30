# Opsilia Platform

Developer community and hiring platform built with modern web technologies. Designed to scale to 100K+ concurrent users.

**Status:** 🚧 In Development (Week 1-2: Foundation Phase)

---

## 📚 Documentation

### ⚡ Quick Start (2 Developers)

- **[TWO_DEVELOPER_PLAN.md](./Helping_Docs/TWO_DEVELOPER_PLAN.md)** - Work division & 10-week plan

### 🎯 One-Page Overviews

- **[SYSTEM_DESIGN.md](./Helping_Docs/SYSTEM_DESIGN.md)** - High-level architecture with diagrams
- **[ARCHITECTURE_BLUEPRINT.md](./Helping_Docs/ARCHITECTURE_BLUEPRINT.md)** - Technical component design
- **[IMPLEMENTATION_CHECKLIST.md](./Helping_Docs/IMPLEMENTATION_CHECKLIST.md)** - Phase-by-phase execution plan
- **[VISUAL_GUIDE.md](./Helping_Docs/VISUAL_GUIDE.md)** - Copy-paste diagrams (Mermaid + ASCII)

### 👨‍💻 Implementation Guides

- **[BACKEND.md](./Helping_Docs/BACKEND.md)** - Backend development (NestJS, Prisma, BullMQ)
- **[FRONTEND.md](./Helping_Docs/FRONTEND.md)** - Frontend development (Next.js 15, React 19)
- **[TESTING.md](./Helping_Docs/TESTING.md)** - Testing strategy (Unit, Integration, E2E, Performance)
- **[DEVOPS_SETUP_GUIDE.md](./Helping_Docs/DEVOPS_SETUP_GUIDE.md)** - Docker, monitoring & observability setup

### 📦 Archive

- **[gameplan.md](./Helping_Docs/archive/gameplan.md)** - Original 24-week detailed specification

---

## 🚀 Quick Start

### Prerequisites

```bash
Node.js 20+
pnpm 9.0+
Docker Desktop
```

### Installation

```bash
# Clone repository
git clone <repo-url>
cd OpsiliaMain

# Install dependencies
pnpm install

# Start Docker services
docker-compose up -d

# Run database migrations
cd packages/database
pnpm prisma migrate dev

# Start development
pnpm dev
```

### Access Points

- **Web App:** http://localhost:3000
- **API:** http://localhost:3001
- **Prisma Studio:** http://localhost:5555
- **MailHog:** http://localhost:8025
- **MinIO Console:** http://localhost:9001

---

## 🏗️ Project Structure

```
OpsiliaMain/
├── apps/
│   ├── web/              # Next.js 15 frontend
│   ├── api/              # NestJS backend
│   ├── workers/          # BullMQ background workers
│   ├── admin/            # Admin dashboard
│   └── docs/             # Documentation site
├── packages/
│   ├── ui/               # React component library
│   ├── database/         # Prisma schema & client
│   ├── core/             # Shared business logic
│   ├── types/            # TypeScript types
│   ├── utils/            # Utility functions
│   └── validators/       # Zod validation schemas
└── infrastructure/
    ├── docker/           # Docker configs
    └── monitoring/       # Observability configs
```

---

## 🛠️ Tech Stack

### Frontend

- **Framework:** Next.js 15 (App Router)
- **UI Library:** React 19
- **Styling:** Tailwind CSS + Radix UI
- **State:** TanStack Query + Zustand
- **Forms:** React Hook Form + Zod

### Backend

- **Framework:** NestJS
- **Database:** PostgreSQL (Prisma ORM)
- **Cache/Queue:** Redis + BullMQ
- **Search:** Typesense
- **Storage:** S3/R2 compatible

### DevOps

- **Monorepo:** Turborepo
- **Package Manager:** pnpm
- **CI/CD:** GitHub Actions
- **Monitoring:** Prometheus + Grafana + Jaeger
- **Hosting:** Vercel (Frontend) + Fly.io (Backend)

---

## 📋 Development Commands

```bash
# Development
pnpm dev                    # Start all apps
pnpm dev --filter=web       # Start web only
pnpm dev --filter=api       # Start API only

# Building
pnpm build                  # Build all
pnpm build --filter=api     # Build API only

# Testing
pnpm test                   # Run all tests
pnpm test:unit              # Unit tests
pnpm test:integration       # Integration tests
pnpm test:e2e               # E2E tests
pnpm test:coverage          # With coverage

# Database
pnpm prisma migrate dev     # Create migration
pnpm prisma generate        # Generate client
pnpm prisma studio          # Open GUI
pnpm prisma db seed         # Seed database

# Code Quality
pnpm lint                   # Lint all
pnpm lint:fix               # Auto-fix
pnpm type-check             # TypeScript check
pnpm format                 # Format code
```

---

## 🎯 Current Status

### ✅ Completed

- Monorepo setup with Turborepo
- Database schema defined (Prisma)
- Shared package structure
- CI/CD pipeline configured
- Documentation complete

### 🚧 In Progress (Week 1-2)

- Auth module implementation
- Users module implementation
- Design system components
- Testing infrastructure

### 📋 Next Up (Week 3-4)

- GitHub integration
- Search with Typesense
- Background workers
- API documentation

---

## 🤝 Contributing

1. Read [FOUNDING_ENGINEER_GUIDE.md](./FOUNDING_ENGINEER_GUIDE.md)
2. Pick a task from [CHANGELOG.md](./CHANGELOG.md)
3. Create feature branch: `git checkout -b feature/your-feature`
4. Write tests first (TDD)
5. Implement feature
6. Commit: `git commit -m "feat(module): description"`
7. Push and create PR

### Commit Convention

```
feat(scope): add new feature
fix(scope): fix bug
test(scope): add tests
docs(scope): update docs
refactor(scope): refactor code
chore(scope): update dependencies
```

---

## 📊 Milestones

- **Week 1-2:** Foundation (Database, Auth, Users)
- **Week 3-6:** Core Features (GitHub, Search, Projects)
- **Week 7-14:** Frontend (UI, Pages, Dashboard)
- **Week 15-20:** Testing & Optimization
- **Week 21-24:** Launch Preparation
- **Week 24:** 🚀 Public Launch

---

## 📖 Resources

### Documentation

- [Turborepo Docs](https://turborepo.com/docs)
- [Next.js Docs](https://nextjs.org/docs)
- [NestJS Docs](https://docs.nestjs.com)
- [Prisma Docs](https://www.prisma.io/docs)

### Tools

- [Prisma Studio](https://www.prisma.io/studio)
- [Storybook](https://storybook.js.org)
- [Playwright](https://playwright.dev)

---

## 📝 License

Private - All Rights Reserved

---

## 🆘 Need Help?

1. Check [IMPLEMENTATION_GUIDE.md](./IMPLEMENTATION_GUIDE.md) for navigation
2. Search relevant guide (Backend, Frontend, Testing)
3. Check [gameplan.md](./gameplan.md) for detailed specs
4. Create GitHub issue for bugs
5. Use GitHub Discussions for questions
