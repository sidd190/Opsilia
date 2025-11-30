# Contributing to Opsilia

Welcome! This guide will help you set up your development environment and understand our workflow.

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9.0+
- Docker Desktop

### Initial Setup (First Time)

```bash
# 1. Clone repository
git clone https://github.com/sidd190/Opsilia.git
cd Opsilia

# 2. Install dependencies
pnpm install

# 3. Copy environment file
cp .env.example .env

# 4. Edit .env and add your keys:
# - JWT_SECRET (generate random string)
# - JWT_REFRESH_SECRET (generate another random string)
# - GITHUB_CLIENT_ID (from GitHub OAuth Apps)
# - GITHUB_CLIENT_SECRET (from GitHub OAuth Apps)
# - OPENAI_API_KEY (from OpenAI)

# 5. Start Docker services
docker-compose up -d

# 6. Setup database
cd packages/database
pnpm db:generate
pnpm db:migrate
cd ../..

# 7. Start development
pnpm dev
```

**Access Points:**

- Web: http://localhost:3000
- API: http://localhost:3001
- API Docs: http://localhost:3001/api/docs
- MailHog: http://localhost:8025
- MinIO Console: http://localhost:9001

---

## 📁 Project Structure

```
Opsilia/
├── apps/
│   ├── web/              # Next.js 15 frontend (Port 3000)
│   ├── api/              # NestJS backend (Port 3001)
│   ├── workers/          # BullMQ background workers
│   ├── admin/            # Admin dashboard
│   └── docs/             # Documentation site
├── packages/
│   ├── database/         # Prisma schema + client
│   ├── types/            # TypeScript interfaces
│   ├── validators/       # Zod validation schemas
│   ├── utils/            # Utility functions
│   ├── ui/               # React component library
│   └── core/             # Business logic
└── .github/
    └── workflows/        # CI/CD pipelines
```

---

## 🔧 Development Workflow

### 1. Pick an Issue

Check [THIS_WEEK.md](./THIS_WEEK.md) for current sprint tasks or GitHub Issues.

### 2. Create Feature Branch

```bash
git checkout develop
git pull origin develop
git checkout -b feature/issue-number-description

# Examples:
# git checkout -b feature/7-jwt-auth
# git checkout -b fix/login-validation
```

### 3. Write Code

#### Option A: Test-Driven Development (TDD)

```bash
# 1. Write test first
# apps/api/src/auth/auth.service.spec.ts

# 2. Run test (should fail)
pnpm test --filter=api

# 3. Implement feature
# apps/api/src/auth/auth.service.ts

# 4. Run test again (should pass)
pnpm test --filter=api
```

#### Option B: Code First

```bash
# 1. Implement feature
# apps/api/src/auth/auth.service.ts

# 2. Test manually
pnpm dev --filter=api
# Test in Swagger: http://localhost:3001/api/docs

# 3. Write tests after
# apps/api/src/auth/auth.service.spec.ts

# 4. Verify tests pass
pnpm test --filter=api
```

### 4. Pre-Commit Checks (Automatic)

**Pre-commit hooks are enabled!** When you commit, these checks run automatically:

```bash
git commit -m "your message"

# Automatically runs:
# 🔍 Formatting code with Prettier
# 📝 Type checking all packages
# 🧪 Running all tests
# ✅ All checks passed! Proceeding with commit...
```

**If checks fail, the commit is blocked.** Fix the issues and try again.

**Manual checks (optional):**

```bash
pnpm lint          # Lint code
pnpm check-types   # Type check
pnpm test          # Run tests
pnpm format        # Format code
```

**Skip checks (emergency only):**

```bash
git commit -m "your message" --no-verify
```

### 5. Commit Changes

Use [Conventional Commits](https://www.conventionalcommits.org/):

```bash
git add .
git commit -m "feat(auth): implement JWT token generation

- Add AuthService with token generation
- Add unit tests for AuthService
- Configure JwtModule with environment variables

Closes #7"
```

**Commit Types:**

- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `test:` - Adding tests
- `refactor:` - Code refactoring
- `chore:` - Maintenance tasks

### 6. Push and Create PR

```bash
git push origin feature/7-jwt-auth
```

Then create a Pull Request on GitHub:

- Base: `develop`
- Compare: `feature/7-jwt-auth`
- Title: Clear description of changes
- Description: Reference issue number, explain changes

### 7. Code Review

- Wait for CI checks to pass
- Address review comments
- Get approval from team member
- Merge to `develop`

---

## 🧪 Testing

### Setup (Already Done)

Testing is fully configured with Jest and Testing Library.

### Running Tests

```bash
# Run all tests
pnpm test

# Run specific package
pnpm test --filter=api
pnpm test --filter=web

# Watch mode (auto-rerun on changes)
pnpm test:watch --filter=api

# Coverage report
pnpm test:cov --filter=api

# Run single test file
pnpm test auth.service.spec.ts --filter=api

# Run tests matching pattern
pnpm test -t "should generate token" --filter=api
```

### Writing Tests

#### API Unit Test (NestJS)

```typescript
// apps/api/src/auth/auth.service.spec.ts
import { Test, TestingModule } from "@nestjs/testing";
import { AuthService } from "./auth.service";

describe("AuthService", () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuthService],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  it("should generate JWT token", async () => {
    const token = await service.generateToken({ userId: "123" });
    expect(token).toBeDefined();
    expect(typeof token).toBe("string");
  });
});
```

#### API Integration Test

```typescript
// apps/api/test/auth.e2e-spec.ts
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import * as request from "supertest";
import { AppModule } from "../src/app.module";

describe("AuthController (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("/api/auth/login (POST)", () => {
    return request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: "test@example.com", password: "password123" })
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty("accessToken");
      });
  });
});
```

#### Web Component Test (React)

```typescript
// apps/web/components/Button.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from './Button';

describe('Button Component', () => {
  it('renders button with text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    fireEvent.click(screen.getByText('Click me'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
```

### Test Best Practices

1. **Descriptive Names:** `it('should return 401 when password is incorrect')`
2. **Arrange-Act-Assert Pattern:**

   ```typescript
   // Arrange
   const userData = { email: "test@example.com" };

   // Act
   const user = await service.createUser(userData);

   // Assert
   expect(user).toBeDefined();
   ```

3. **Mock External Dependencies:**
   ```typescript
   const mockPrisma = {
     user: {
       create: jest.fn().mockResolvedValue(mockUser),
     },
   };
   ```
4. **Test Edge Cases:** Empty strings, null values, invalid inputs

---

## 📦 Working with Shared Packages

### Using Shared Packages

```typescript
// Import from shared packages
import { User, Job } from "@repo/types";
import { slugify, formatDate } from "@repo/utils";
import { loginSchema } from "@repo/validators";
import { prisma } from "@repo/database";
```

### Adding to Shared Packages

#### Types (`packages/types/src/index.ts`)

```typescript
export interface NewFeature {
  id: string;
  name: string;
}
```

#### Validators (`packages/validators/src/index.ts`)

```typescript
export const newFeatureSchema = z.object({
  name: z.string().min(2),
});
```

#### Utils (`packages/utils/src/index.ts`)

```typescript
export const newUtility = (input: string): string => {
  return input.toUpperCase();
};
```

---

## 🗄️ Database

### Prisma Commands

```bash
cd packages/database

# Generate Prisma client (after schema changes)
pnpm db:generate

# Create migration
pnpm db:migrate

# Push schema changes (dev only, no migration)
pnpm db:push

# Open Prisma Studio (GUI)
pnpm db:studio

# Seed database
pnpm db:seed

# Reset database (WARNING: deletes all data)
pnpm db:push --force-reset
```

### Making Schema Changes

1. Edit `packages/database/prisma/schema.prisma`
2. Generate client: `pnpm db:generate`
3. Create migration: `pnpm db:migrate`
4. Update types in `packages/types` if needed

---

## 🐳 Docker Services

### Managing Services

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f postgres
docker-compose logs -f redis

# Restart service
docker-compose restart postgres

# Remove volumes (WARNING: deletes data)
docker-compose down -v
```

### Service Ports

| Service       | Port | Purpose          |
| ------------- | ---- | ---------------- |
| Postgres      | 5432 | Database         |
| Redis         | 6379 | Cache + Queues   |
| Typesense     | 8108 | Search           |
| MailHog SMTP  | 1025 | Email (SMTP)     |
| MailHog UI    | 8025 | Email (Web UI)   |
| MinIO API     | 9000 | Storage          |
| MinIO Console | 9001 | Storage (Web UI) |

---

## 🔍 Debugging

### API Debugging

```bash
# View API logs
pnpm dev --filter=api

# Test endpoints in Swagger
# http://localhost:3001/api/docs

# Check health endpoint
curl http://localhost:3001/api/health
```

### Web Debugging

```bash
# View web logs
pnpm dev --filter=web

# Check browser console
# Open http://localhost:3000
```

### Database Debugging

```bash
# Open Prisma Studio
cd packages/database
pnpm db:studio

# Check database directly
docker exec -it opsilia-postgres psql -U opsilia -d opsilia
```

---

## 🚨 Troubleshooting

### Port Already in Use

```bash
# Find process using port
lsof -i :3000  # or :3001, :5432, etc

# Kill process
kill -9 <PID>
```

### Docker Issues

```bash
# Stop and remove everything
docker-compose down -v

# Restart
docker-compose up -d

# Check service health
docker-compose ps
```

### Database Issues

```bash
# Reset database
cd packages/database
pnpm db:push --force-reset
pnpm db:migrate
```

### Module Not Found

```bash
# Clean install
rm -rf node_modules
rm pnpm-lock.yaml
pnpm install

# Regenerate Prisma client
cd packages/database
pnpm db:generate
```

### Type Errors

```bash
# Check types
pnpm check-types

# Regenerate Prisma client
cd packages/database
pnpm db:generate
```

---

## 📋 Common Commands

### Development

```bash
# Start all apps
pnpm dev

# Start specific app
pnpm dev --filter=web
pnpm dev --filter=api

# Build all
pnpm build

# Build specific app
pnpm build --filter=api
```

### Code Quality

```bash
# Lint all code
pnpm lint

# Lint specific package
pnpm lint --filter=api

# Fix lint issues
pnpm lint --fix

# Format code
pnpm format

# Type check
pnpm check-types
```

### Testing

```bash
# Run all tests
pnpm test

# Run specific package tests
pnpm test --filter=api

# Watch mode
pnpm test:watch --filter=api

# Coverage
pnpm test:cov --filter=api
```

---

## 🌿 Branch Strategy

- `main` - Production (protected)
- `develop` - Development (protected)
- `feature/*` - New features
- `fix/*` - Bug fixes
- `hotfix/*` - Urgent production fixes

**Workflow:**

1. Create feature branch from `develop`
2. Make changes and commit
3. Create PR to `develop`
4. After review and CI pass, merge to `develop`
5. Periodically merge `develop` to `main` for releases

---

## 🎯 Code Review Guidelines

### For Authors

- Write clear PR description
- Reference issue numbers
- Keep PRs small and focused
- Ensure CI passes
- Respond to feedback promptly

### For Reviewers

- Review within 24 hours
- Be constructive and specific
- Test locally if needed
- Approve when satisfied
- Merge after approval

---

## 📚 Additional Resources

- [Architecture Documentation](./Helping_Docs/SYSTEM_DESIGN.md)
- [Backend Guide](./Helping_Docs/BACKEND.md)
- [Frontend Guide](./Helping_Docs/FRONTEND.md)
- [Testing Guide](./Helping_Docs/TESTING.md)
- [DevOps Guide](./Helping_Docs/DEVOPS_SETUP_GUIDE.md)

---

## 🆘 Getting Help

1. Check documentation in `Helping_Docs/`
2. Search existing GitHub issues
3. Ask in team chat
4. Create new GitHub issue if needed

---

## ✅ Pre-Commit Checklist

Before every commit:

- [ ] Code works locally
- [ ] Tests pass: `pnpm test`
- [ ] No lint errors: `pnpm lint`
- [ ] No type errors: `pnpm check-types`
- [ ] Code formatted: `pnpm format`
- [ ] Commit message follows convention

---

**Happy coding!** 🚀
