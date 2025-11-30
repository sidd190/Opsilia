# Opsilia Platform

Developer community and hiring platform built with modern web technologies. Designed to scale to 100K+ concurrent users.

**Status:** 🚧 In Development (Week 1-2: Foundation Phase)

---

## 📚 Documentation

### ⚡ Quick Start (2 Developers - 2 Week Sprint)

- **[THIS_WEEK.md](./THIS_WEEK.md)** - Week 1 tasks (30 issues) - START HERE
- **[ASYNC_COLLABORATION_GUIDE.md](./Helping_Docs/ASYNC_COLLABORATION_GUIDE.md)** - How to work together async

### 🎯 One-Page Overviews

- **[SYSTEM_DESIGN.md](./Helping_Docs/SYSTEM_DESIGN.md)** - High-level architecture with diagrams
- **[ARCHITECTURE_BLUEPRINT.md](./Helping_Docs/ARCHITECTURE_BLUEPRINT.md)** - Technical component design
- **[IMPLEMENTATION_CHECKLIST.md](./Helping_Docs/IMPLEMENTATION_CHECKLIST.md)** - Phase-by-phase execution plan
- **[VISUAL_GUIDE.md](./Helping_Docs/VISUAL_GUIDE.md)** - Copy-paste diagrams (Mermaid + ASCII)
- **[ASYNC_COLLABORATION_GUIDE.md](./Helping_Docs/ASYNC_COLLABORATION_GUIDE.md)** - ⭐ **Start here if working in a team!** Async collaboration workflow for Vikram & Siddharth
- **[FOUNDING_ENGINEER_GUIDE.md](./Helping_Docs/FOUNDING_ENGINEER_GUIDE.md)** - Week-by-week implementation roadmap
- **[BACKEND.md](./Helping_Docs/BACKEND.md)** - Backend development guide (NestJS, Prisma, BullMQ)
- **[FRONTEND.md](./Helping_Docs/FRONTEND.md)** - Frontend development guide (Next.js 15, React 19)
- **[TESTING.md](./Helping_Docs/TESTING.md)** - Testing strategy and observability setup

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
git clone https://github.com/sidd190/Opsilia.git
cd Opsilia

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
Opsilia/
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

**See [CONTRIBUTING.md](./CONTRIBUTING.md) for detailed setup and workflow instructions.**

### Quick Start for Contributors

1. Read [CONTRIBUTING.md](./CONTRIBUTING.md) - Complete setup guide
2. Check [THIS_WEEK.md](./THIS_WEEK.md) - Current sprint tasks
3. Pick an issue and create feature branch
4. Write code and tests
5. Submit PR to `develop` branch

### For Team Members

- **Async Workflow:** [ASYNC_COLLABORATION_GUIDE.md](./Helping_Docs/ASYNC_COLLABORATION_GUIDE.md)
- **Current Tasks:** [THIS_WEEK.md](./THIS_WEEK.md)
- Review PRs daily and follow conventional commits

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

1. **Setup Issues:** Check [CONTRIBUTING.md](./CONTRIBUTING.md)
2. **Current Status:** Check [CURRENT_STATUS.md](./CURRENT_STATUS.md)
3. **Architecture:** Check [Helping_Docs/SYSTEM_DESIGN.md](./Helping_Docs/SYSTEM_DESIGN.md)
4. **Specific Guides:** Check `Helping_Docs/` folder
5. **Bugs:** Create GitHub issue
