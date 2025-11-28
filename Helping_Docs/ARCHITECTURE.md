# Opsilia Architecture Documentation

## Project Overview

Opsilia is a monorepo-based application built with Turborepo, pnpm workspaces, and TypeScript. The architecture follows a modular design with shared packages and multiple applications.

**Tech Stack:**
- Monorepo: Turborepo + pnpm workspaces
- Language: TypeScript 5.9.2
- Package Manager: pnpm 9.0.0
- Node: >=18

---

## Current Implementation Status

### ✅ Implemented

#### Infrastructure
- Turborepo monorepo setup with build caching
- pnpm workspace configuration
- Shared TypeScript and ESLint configurations
- Prettier code formatting
- Type checking pipeline

#### Applications

**1. web** (Port 3000)
- Next.js 16 application
- React 19.2.0
- Main user-facing application
- Status: Scaffolded, basic setup complete

**2. docs** (Port 3001)
- Next.js 16 application
- Documentation site
- Status: Scaffolded, basic setup complete

**3. api**
- NestJS REST API
- Authentication ready (JWT, Passport, GitHub OAuth)
- Swagger documentation setup
- Rate limiting configured
- Status: Dependencies installed, no implementation yet

**4. workers**
- Background job processor
- BullMQ for queue management
- Redis (ioredis) for queue backend
- Status: Dependencies installed, no implementation yet

**5. admin**
- Admin dashboard application
- Status: Folder created, no package.json yet

#### Shared Packages

**@repo/ui**
- React component library with Radix UI primitives
- Tailwind CSS styling
- Storybook for component development (Port 6006)
- Components: Button, Card, Code
- Status: Basic components implemented

**@repo/database**
- Prisma ORM setup
- Centralized database client
- Status: Package configured, no schema yet

**@repo/eslint-config**
- Shared ESLint configurations
- Configs: base, next-js, react-internal
- Status: Fully configured

**@repo/typescript-config**
- Shared TypeScript configurations
- Configs: base, nextjs, react-library
- Status: Fully configured

**@repo/core**
- Shared business logic and utilities
- Status: Package.json created, empty implementation

### 🚧 Partially Implemented

**packages/types** - Empty folder, no package.json
**packages/utils** - Has src folder, no package.json
**packages/validators** - Has src folder, no package.json

---

## Architecture Deep Dive

### Monorepo Structure

```
OpsiliaMain/
├── apps/
│   ├── web/          # Main Next.js app (port 3000)
│   ├── docs/         # Documentation site (port 3001)
│   ├── api/          # NestJS REST API
│   ├── workers/      # Background job processor
│   └── admin/        # Admin dashboard
├── packages/
│   ├── core/         # Shared business logic
│   ├── database/     # Prisma client & schemas
│   ├── ui/           # React component library
│   ├── types/        # Shared TypeScript types
│   ├── utils/        # Utility functions
│   ├── validators/   # Validation schemas
│   ├── eslint-config/
│   └── typescript-config/
└── [config files]
```

### Package Purposes

#### @repo/core
**Purpose:** Centralized business logic and domain models shared across all applications.

**Will Contain:**
- Domain entities and business rules
- Service interfaces and contracts
- Constants and enums
- Core utilities that implement business logic
- Error classes and error handling utilities
- Event definitions for inter-service communication

**Why It Exists:**
- Prevents code duplication across apps
- Ensures consistent business logic
- Single source of truth for domain models
- Enables type-safe communication between services

**Example Use Cases:**
- User domain models used by both API and workers
- Order processing logic shared between web and API
- Authentication utilities used across all apps

#### @repo/database
**Purpose:** Single Prisma client instance and database schema management.

**Contains:**
- Prisma schema definitions
- Database client exports
- Migration files
- Seed scripts

**Why It Exists:**
- Single database schema for entire monorepo
- Prevents schema drift between services
- Centralized migration management
- Type-safe database access across all apps

#### @repo/ui
**Purpose:** Reusable React components with consistent styling.

**Contains:**
- Radix UI-based components
- Tailwind CSS styling
- Storybook documentation
- Component variants and compositions

**Why It Exists:**
- Consistent UI across web, docs, and admin apps
- Design system enforcement
- Faster development with pre-built components
- Isolated component testing with Storybook

#### @repo/types
**Purpose:** Shared TypeScript type definitions and interfaces.

**Will Contain:**
- API request/response types
- Shared data transfer objects (DTOs)
- Common interfaces
- Type utilities and helpers

**Why It Exists:**
- Type safety across frontend and backend
- Contract definitions between services
- Prevents type duplication

#### @repo/utils
**Purpose:** Generic utility functions without business logic.

**Will Contain:**
- String manipulation helpers
- Date/time utilities
- Array/object helpers
- Format functions
- Generic algorithms

**Why It Exists:**
- DRY principle for common operations
- Tested, reliable utility functions
- No business logic (pure functions)

#### @repo/validators
**Purpose:** Data validation schemas and validators.

**Will Contain:**
- Zod/Yup validation schemas
- Custom validators
- Validation utilities
- Form validation helpers

**Why It Exists:**
- Consistent validation across frontend and backend
- Type-safe validation with TypeScript
- Reusable validation logic

---

## Application Details

### web (Main Application)
**Technology:** Next.js 16 + React 19
**Port:** 3000
**Purpose:** Primary user-facing application

**Dependencies:**
- @repo/ui for components
- Next.js App Router
- React Server Components

**Planned Features:**
- User authentication UI
- Dashboard
- Main application features

### api (Backend API)
**Technology:** NestJS
**Purpose:** REST API backend

**Key Dependencies:**
- @nestjs/core, @nestjs/common
- @nestjs/jwt, @nestjs/passport (auth)
- @nestjs/swagger (API docs)
- @nestjs/throttler (rate limiting)
- @prisma/client (database)
- bcryptjs (password hashing)
- passport-jwt, passport-github2 (OAuth)

**Planned Features:**
- RESTful API endpoints
- JWT authentication
- GitHub OAuth integration
- API documentation (Swagger)
- Rate limiting
- Database integration via @repo/database

### workers (Background Jobs)
**Technology:** Node.js + BullMQ
**Purpose:** Asynchronous job processing

**Key Dependencies:**
- bullmq (job queue)
- ioredis (Redis client)
- @repo/database (data access)
- @repo/core (business logic)

**Planned Features:**
- Email sending
- Data processing
- Scheduled tasks
- Long-running operations
- Webhook processing

**Infrastructure Requirements:**
- Redis server for BullMQ

### docs (Documentation)
**Technology:** Next.js 16
**Port:** 3001
**Purpose:** Project documentation and guides

**Planned Features:**
- API documentation
- User guides
- Developer documentation
- Component documentation

### admin (Admin Dashboard)
**Technology:** TBD (likely Next.js)
**Purpose:** Administrative interface

**Planned Features:**
- User management
- System monitoring
- Configuration management
- Analytics dashboard

---

## Development Workflow

### Installation
```bash
# Install all dependencies
pnpm install

# Generate Prisma client (once database schema exists)
cd packages/database
pnpm db:generate
```

### Development
```bash
# Run all apps in development mode
pnpm dev

# Run specific app
pnpm dev --filter=web
pnpm dev --filter=api
pnpm dev --filter=workers
pnpm dev --filter=docs

# Run UI component library with Storybook
cd packages/ui
pnpm dev
```

### Building
```bash
# Build all apps and packages
pnpm build

# Build specific app
pnpm build --filter=web
```

### Type Checking
```bash
# Check types across all packages
pnpm check-types

# Check specific package
pnpm check-types --filter=api
```

### Linting & Formatting
```bash
# Lint all packages
pnpm lint

# Format all files
pnpm format
```

### Database Operations
```bash
cd packages/database

# Generate Prisma client
pnpm db:generate

# Push schema to database (dev)
pnpm db:push

# Create and run migrations
pnpm db:migrate

# Open Prisma Studio
pnpm db:studio

# Seed database
pnpm db:seed
```

---

## Roadmap

### Phase 1: Foundation (Current)
- [x] Monorepo setup
- [x] Shared configurations
- [x] Basic package structure
- [ ] Complete @repo/core package.json and structure
- [ ] Complete @repo/types package.json
- [ ] Complete @repo/utils package.json
- [ ] Complete @repo/validators package.json
- [ ] Define Prisma schema in @repo/database
- [ ] Set up database (PostgreSQL/MySQL)

### Phase 2: Core Infrastructure
- [ ] Implement authentication in API
- [ ] Create database migrations
- [ ] Set up Redis for workers
- [ ] Implement core business logic in @repo/core
- [ ] Create shared types in @repo/types
- [ ] Build utility functions in @repo/utils
- [ ] Define validation schemas in @repo/validators

### Phase 3: API Development
- [ ] User management endpoints
- [ ] Authentication endpoints (JWT + GitHub OAuth)
- [ ] Core business endpoints
- [ ] API documentation with Swagger
- [ ] Rate limiting implementation
- [ ] Error handling middleware

### Phase 4: Frontend Development
- [ ] Authentication UI in web app
- [ ] Main dashboard
- [ ] Core features implementation
- [ ] Integrate with API
- [ ] Build UI component library
- [ ] Responsive design

### Phase 5: Background Jobs
- [ ] Email worker implementation
- [ ] Data processing workers
- [ ] Scheduled job setup
- [ ] Worker monitoring
- [ ] Error handling and retries

### Phase 6: Admin & Monitoring
- [ ] Admin dashboard setup
- [ ] User management UI
- [ ] System monitoring
- [ ] Analytics integration
- [ ] Logging and observability

### Phase 7: Testing & Quality
- [ ] Unit tests for all packages
- [ ] Integration tests for API
- [ ] E2E tests for web app
- [ ] Performance testing
- [ ] Security audit

### Phase 8: Deployment
- [ ] CI/CD pipeline setup
- [ ] Docker containerization
- [ ] Environment configuration
- [ ] Production database setup
- [ ] Redis cluster setup
- [ ] Monitoring and alerting
- [ ] Documentation completion

---

## Testing Strategy

### Unit Tests
- All packages should have unit tests
- Use Jest for testing
- Aim for >80% code coverage

### Integration Tests
- API endpoint testing
- Database integration tests
- Worker job testing

### E2E Tests
- Critical user flows in web app
- Use Playwright or Cypress

### Component Tests
- Storybook for UI components
- Visual regression testing

---

## Infrastructure Requirements

### Development
- Node.js >=18
- pnpm 9.0.0
- PostgreSQL or MySQL (for database)
- Redis (for workers)

### Production
- Node.js runtime
- Database server (PostgreSQL/MySQL)
- Redis server
- Reverse proxy (Nginx/Caddy)
- SSL certificates
- Monitoring tools (optional: Sentry, DataDog)

---

## Environment Variables

### API (.env)
```
DATABASE_URL=
JWT_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
REDIS_URL=
```

### Workers (.env)
```
DATABASE_URL=
REDIS_URL=
```

### Web (.env)
```
NEXT_PUBLIC_API_URL=
```

---

## Resources

### Documentation
- [Turborepo Docs](https://turborepo.com/docs)
- [pnpm Workspaces](https://pnpm.io/workspaces)
- [Next.js Docs](https://nextjs.org/docs)
- [NestJS Docs](https://docs.nestjs.com)
- [Prisma Docs](https://www.prisma.io/docs)
- [BullMQ Docs](https://docs.bullmq.io)
- [Radix UI](https://www.radix-ui.com)

### Tools
- [Prisma Studio](https://www.prisma.io/studio) - Database GUI
- [Storybook](https://storybook.js.org) - Component development
- [Swagger UI](https://swagger.io/tools/swagger-ui/) - API documentation

### Community
- [Turborepo Discord](https://turborepo.com/discord)
- [NestJS Discord](https://discord.gg/nestjs)
- [Prisma Discord](https://discord.gg/prisma)

---

## Key Decisions & Rationale

### Why Turborepo?
- Intelligent build caching
- Parallel task execution
- Simple configuration
- Great DX for monorepos

### Why pnpm?
- Efficient disk space usage
- Fast installation
- Strict dependency resolution
- Native workspace support

### Why NestJS for API?
- TypeScript-first framework
- Modular architecture
- Built-in dependency injection
- Extensive ecosystem
- Production-ready features

### Why BullMQ for Workers?
- Redis-backed reliability
- Advanced job scheduling
- Job prioritization
- Retry mechanisms
- Good monitoring capabilities

### Why Prisma?
- Type-safe database client
- Excellent TypeScript support
- Migration management
- Great DX with Prisma Studio
- Multi-database support

---

## Next Immediate Steps

1. **Complete Package Setup**
   - Add package.json to @repo/types, @repo/utils, @repo/validators
   - Add package.json to apps/admin

2. **Define Database Schema**
   - Create Prisma schema in packages/database/prisma/schema.prisma
   - Define User, Session, and core models
   - Run initial migration

3. **Implement @repo/core**
   - Create domain models
   - Implement core business logic
   - Export shared utilities

4. **Set Up Development Environment**
   - Install and configure PostgreSQL
   - Install and configure Redis
   - Create .env files for each app

5. **Start API Implementation**
   - Create NestJS modules structure
   - Implement authentication
   - Create first endpoints

6. **Build Initial UI Components**
   - Expand @repo/ui with more components
   - Create authentication forms
   - Build dashboard layouts
