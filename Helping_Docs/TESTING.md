# Testing Strategy & Guidelines

## Overview

Comprehensive testing strategy for 100K+ user platform. Multi-layered approach covering unit, integration, E2E, performance, and security testing.

**Goal:** 80%+ code coverage, <1% production bugs, 99.9% uptime

### Quick Start

```bash
# Run all tests
pnpm test

# Watch mode
pnpm test:watch

# Coverage reports
pnpm test:cov

# Security tests
./test-auth-security.sh
```

### Current Test Status

**Test Suites:** 4 passed (3 API + 1 Web)  
**Total Tests:** 26 passed (24 API + 2 Web)  
**Coverage:** Auth module 100%, Overall 80%+

All tests run automatically on:

- Pre-commit (via Husky)
- CI/CD pipeline (via Turbo)
- Manual execution

---

## Testing Pyramid

```
        /\
       /E2E\          5% - Critical user flows
      /------\
     /  API   \       15% - Integration tests
    /----------\
   /    Unit    \     80% - Unit tests
  /--------------\
```

### Coverage Targets

- **Unit Tests:** 80% coverage
- **Integration Tests:** All API endpoints
- **E2E Tests:** Critical user journeys
- **Performance Tests:** All major flows
- **Security Tests:** OWASP Top 10

---

## Unit Testing

### Test Structure

**Backend (NestJS):**

- Location: `apps/api/src/**/*.spec.ts`
- Framework: Jest + @nestjs/testing
- Coverage: Services, controllers, guards, pipes

**Frontend (Next.js):**

- Location: `apps/web/**/*.test.tsx`
- Framework: Jest + React Testing Library
- Coverage: Components, hooks, utilities

### Backend (Jest + NestJS Testing)

**What to Test:**

- Service methods
- Utility functions
- Validators
- Transformers
- Guards
- Pipes

**Implemented Tests:**

- `apps/api/src/auth/auth.service.spec.ts` - 14 tests
- `apps/api/src/auth/auth.controller.spec.ts` - 5 tests
- `apps/api/src/health/health.controller.spec.ts` - 5 tests

**Example:**

```typescript
// hireability.service.spec.ts
describe("HireabilityService", () => {
  let service: HireabilityService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [HireabilityService],
    }).compile();

    service = module.get<HireabilityService>(HireabilityService);
  });

  describe("calculateScore", () => {
    it("should calculate correct GitHub score", () => {
      const user = {
        githubStats: {
          commits: 1000,
          pullRequests: 50,
          repositories: 20,
        },
      };

      const score = service.calculateScore(user);

      expect(score.breakdown.github).toBeGreaterThan(20);
      expect(score.total).toBeLessThanOrEqual(100);
    });
  });
});
```

### Frontend (Vitest + Testing Library)

**What to Test:**

- Component rendering
- User interactions
- State changes
- Hooks
- Utilities

**Example:**

```typescript
// Button.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from './Button';

describe('Button', () => {
  it('renders with correct text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Click</Button>);

    fireEvent.click(screen.getByText('Click'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('shows loading state', () => {
    render(<Button loading>Submit</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByTestId('spinner')).toBeInTheDocument();
  });

  it('applies correct variant styles', () => {
    const { rerender } = render(<Button variant="primary">Test</Button>);
    expect(screen.getByRole('button')).toHaveClass('bg-blue-500');

    rerender(<Button variant="danger">Test</Button>);
    expect(screen.getByRole('button')).toHaveClass('bg-red-500');
  });
});
```

### Test Organization

```
src/
├── modules/
│   └── users/
│       ├── users.service.ts
│       ├── users.service.spec.ts
│       ├── users.controller.ts
│       └── users.controller.spec.ts
└── utils/
    ├── helpers.ts
    └── helpers.spec.ts
```

---

## Integration Testing

### API Integration Tests

**What to Test:**

- Full request/response cycle
- Database interactions
- Authentication/authorization
- Error handling
- Rate limiting

**Setup:**

```typescript
// test/setup.ts
import { Test } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import { PrismaService } from "@/database/prisma.service";

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PrismaService)
    .useValue(createMockPrisma())
    .compile();

  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

export async function cleanupDatabase(prisma: PrismaService) {
  await prisma.$transaction([
    prisma.user.deleteMany(),
    prisma.project.deleteMany(),
    prisma.event.deleteMany(),
  ]);
}
```

**Example:**

```typescript
// users.e2e.spec.ts
describe("Users API (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await cleanupDatabase(prisma);
    const user = await createTestUser(prisma);
    authToken = generateToken(user);
  });

  afterAll(async () => {
    await app.close();
  });

  describe("GET /users/:id", () => {
    it("should return user profile", async () => {
      const user = await prisma.user.create({
        data: { email: "test@example.com", username: "test" },
      });

      const response = await request(app.getHttpServer())
        .get(`/users/${user.id}`)
        .set("Authorization", `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: user.id,
        username: "test",
        email: "test@example.com",
      });
    });

    it("should return 404 for non-existent user", async () => {
      await request(app.getHttpServer())
        .get("/users/non-existent-id")
        .set("Authorization", `Bearer ${authToken}`)
        .expect(404);
    });

    it("should return 401 without auth token", async () => {
      await request(app.getHttpServer()).get("/users/123").expect(401);
    });
  });

  describe("POST /users", () => {
    it("should create new user", async () => {
      const userData = {
        email: "new@example.com",
        username: "newuser",
        password: "password123",
      };

      const response = await request(app.getHttpServer())
        .post("/users")
        .send(userData)
        .expect(201);

      expect(response.body).toMatchObject({
        email: userData.email,
        username: userData.username,
      });
      expect(response.body.password).toBeUndefined();
    });

    it("should validate email format", async () => {
      const response = await request(app.getHttpServer())
        .post("/users")
        .send({ email: "invalid", username: "test", password: "pass" })
        .expect(400);

      expect(response.body.message).toContain("email");
    });
  });
});
```

---

## E2E Testing (Playwright)

### Critical User Journeys

1. **Authentication Flow**
   - Sign up → Email verification → Login → 2FA
2. **Profile Setup**
   - Connect GitHub → Sync stats → Build portfolio
3. **Project Creation**
   - Create project → Add members → Publish
4. **Event Registration**
   - Browse events → Register → Attend
5. **Job Matching**
   - Recruiter posts job → Candidates matched → Apply

**Example:**

```typescript
// tests/auth.spec.ts
import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test("user can sign up and login", async ({ page }) => {
    // Sign up
    await page.goto("/signup");
    await page.fill('input[name="email"]', "test@example.com");
    await page.fill('input[name="username"]', "testuser");
    await page.fill('input[name="password"]', "SecurePass123!");
    await page.click('button[type="submit"]');

    // Verify redirect to verification page
    await expect(page).toHaveURL("/verify-email");
    await expect(page.locator("h1")).toContainText("Verify Email");

    // Mock email verification (in test env)
    const verificationToken = await getVerificationToken("test@example.com");
    await page.goto(`/verify?token=${verificationToken}`);

    // Should redirect to login
    await expect(page).toHaveURL("/login");

    // Login
    await page.fill('input[name="email"]', "test@example.com");
    await page.fill('input[name="password"]', "SecurePass123!");
    await page.click('button[type="submit"]');

    // Should redirect to dashboard
    await expect(page).toHaveURL("/dashboard");
    await expect(page.locator("h1")).toContainText("Dashboard");
  });

  test("user can connect GitHub", async ({ page, context }) => {
    await loginAsUser(page, "test@example.com");

    await page.goto("/settings/integrations");
    await page.click('button:has-text("Connect GitHub")');

    // Mock OAuth flow
    await page.waitForURL(/github\.com\/login\/oauth/);
    await mockGitHubOAuth(context);

    // Should redirect back with success
    await expect(page).toHaveURL("/settings/integrations");
    await expect(page.locator(".toast")).toContainText("GitHub connected");
  });
});

// tests/projects.spec.ts
test.describe("Projects", () => {
  test("user can create and publish project", async ({ page }) => {
    await loginAsUser(page, "test@example.com");

    // Navigate to create project
    await page.goto("/projects/new");

    // Fill form
    await page.fill('input[name="name"]', "My Awesome Project");
    await page.fill('textarea[name="description"]', "A great project");
    await page.fill('input[name="repoUrl"]', "https://github.com/user/repo");
    await page.selectOption('select[name="language"]', "TypeScript");
    await page.fill('input[name="tags"]', "web, api, typescript");

    // Upload thumbnail
    await page.setInputFiles('input[type="file"]', "test-image.png");

    // Submit
    await page.click('button[type="submit"]');

    // Should redirect to project page
    await expect(page).toHaveURL(/\/projects\/[\w-]+/);
    await expect(page.locator("h1")).toContainText("My Awesome Project");

    // Verify project is visible in list
    await page.goto("/projects");
    await expect(page.locator(".project-card")).toContainText(
      "My Awesome Project",
    );
  });
});
```

### Visual Regression Testing

```typescript
// tests/visual.spec.ts
import { test, expect } from "@playwright/test";

test.describe("Visual Regression", () => {
  test("landing page matches snapshot", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveScreenshot("landing-page.png");
  });

  test("dashboard matches snapshot", async ({ page }) => {
    await loginAsUser(page, "test@example.com");
    await page.goto("/dashboard");
    await expect(page).toHaveScreenshot("dashboard.png");
  });

  test("dark mode matches snapshot", async ({ page }) => {
    await page.goto("/");
    await page.click('[data-testid="theme-toggle"]');
    await expect(page).toHaveScreenshot("landing-page-dark.png");
  });
});
```

---

## Performance Testing

### Load Testing (k6)

**Scenarios:**

1. **Normal Load** - 100 concurrent users
2. **Peak Load** - 1000 concurrent users
3. **Stress Test** - Ramp to failure
4. **Spike Test** - Sudden traffic spike
5. **Soak Test** - Sustained load for 24 hours

**Example:**

```javascript
// load-tests/api-load.js
import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";

const errorRate = new Rate("errors");

export const options = {
  stages: [
    { duration: "2m", target: 100 }, // Ramp up to 100 users
    { duration: "5m", target: 100 }, // Stay at 100
    { duration: "2m", target: 500 }, // Ramp to 500
    { duration: "5m", target: 500 }, // Stay at 500
    { duration: "2m", target: 1000 }, // Ramp to 1000
    { duration: "5m", target: 1000 }, // Stay at 1000
    { duration: "5m", target: 0 }, // Ramp down
  ],
  thresholds: {
    http_req_duration: ["p(95)<500", "p(99)<1000"],
    http_req_failed: ["rate<0.01"],
    errors: ["rate<0.05"],
  },
};

const BASE_URL = __ENV.API_URL || "http://localhost:3000";
const TOKEN = __ENV.AUTH_TOKEN;

export default function () {
  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  };

  // Test 1: Get user profile
  let res = http.get(`${BASE_URL}/users/me`, { headers });
  check(res, {
    "profile status is 200": (r) => r.status === 200,
    "profile response time < 200ms": (r) => r.timings.duration < 200,
  }) || errorRate.add(1);

  sleep(1);

  // Test 2: Get projects
  res = http.get(`${BASE_URL}/projects?page=1&limit=20`, { headers });
  check(res, {
    "projects status is 200": (r) => r.status === 200,
    "projects response time < 500ms": (r) => r.timings.duration < 500,
  }) || errorRate.add(1);

  sleep(2);

  // Test 3: Search users
  res = http.get(`${BASE_URL}/search/users?q=john&page=1`, { headers });
  check(res, {
    "search status is 200": (r) => r.status === 200,
    "search response time < 1000ms": (r) => r.timings.duration < 1000,
  }) || errorRate.add(1);

  sleep(3);

  // Test 4: Get leaderboard
  res = http.get(`${BASE_URL}/leaderboard?type=global&period=week`, {
    headers,
  });
  check(res, {
    "leaderboard status is 200": (r) => r.status === 200,
    "leaderboard response time < 500ms": (r) => r.timings.duration < 500,
  }) || errorRate.add(1);

  sleep(2);
}

export function handleSummary(data) {
  return {
    "summary.json": JSON.stringify(data),
    stdout: textSummary(data, { indent: " ", enableColors: true }),
  };
}
```

**Run Tests:**

```bash
# Normal load
k6 run load-tests/api-load.js

# With custom config
k6 run --vus 1000 --duration 10m load-tests/api-load.js

# Cloud run
k6 cloud load-tests/api-load.js
```

### Frontend Performance (Lighthouse CI)

```yaml
# .lighthouserc.json
{
  "ci":
    {
      "collect":
        {
          "url":
            [
              "http://localhost:3000/",
              "http://localhost:3000/projects",
              "http://localhost:3000/events",
              "http://localhost:3000/leaderboard",
            ],
          "numberOfRuns": 3,
        },
      "assert":
        {
          "assertions":
            {
              "categories:performance": ["error", { "minScore": 0.9 }],
              "categories:accessibility": ["error", { "minScore": 0.9 }],
              "categories:best-practices": ["error", { "minScore": 0.9 }],
              "categories:seo": ["error", { "minScore": 0.9 }],
              "first-contentful-paint": ["error", { "maxNumericValue": 2000 }],
              "largest-contentful-paint":
                ["error", { "maxNumericValue": 2500 }],
              "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1 }],
              "total-blocking-time": ["error", { "maxNumericValue": 300 }],
            },
        },
      "upload": { "target": "temporary-public-storage" },
    },
}
```

---

## Security Testing

### Implemented Security Tests

**Auth Module Coverage:**

- Bcrypt password hashing (salt rounds: 12)
- JWT token generation and validation
- Token refresh mechanism
- Protected endpoint access control
- Role-based authorization (DEVELOPER/EMPLOYER)
- Duplicate email prevention
- Invalid credentials handling
- OAuth integration (Google, GitHub)

**Manual Security Test Suite:**

```bash
# Run comprehensive security tests
./test-auth-security.sh
```

Tests include:

- Password hashing verification
- JWT structure validation
- Weak password rejection
- Duplicate email prevention
- Wrong password rejection
- Protected endpoint access
- Rate limiting verification

**Database Verification:**

```bash
# Check roles and security
psql -U your_user -d opsilia -f check-roles.sql
```

### OWASP Top 10 Checklist

**1. Injection**

- [ ] SQL injection tests (Prisma prevents this)
- [ ] NoSQL injection tests
- [ ] Command injection tests
- [ ] LDAP injection tests

**2. Broken Authentication**

- [ ] Brute force protection
- [ ] Session fixation
- [ ] Credential stuffing
- [ ] Weak password policy

**3. Sensitive Data Exposure**

- [ ] TLS everywhere
- [ ] Encrypted data at rest
- [ ] No sensitive data in logs
- [ ] Secure headers

**4. XML External Entities (XXE)**

- [ ] XML parser configuration
- [ ] File upload validation

**5. Broken Access Control**

- [ ] Horizontal privilege escalation
- [ ] Vertical privilege escalation
- [ ] IDOR vulnerabilities
- [ ] Missing function level access control

**6. Security Misconfiguration**

- [ ] Default credentials
- [ ] Directory listing
- [ ] Verbose error messages
- [ ] Outdated dependencies

**7. Cross-Site Scripting (XSS)**

- [ ] Reflected XSS
- [ ] Stored XSS
- [ ] DOM-based XSS
- [ ] Content Security Policy

**8. Insecure Deserialization**

- [ ] Object injection
- [ ] Remote code execution

**9. Using Components with Known Vulnerabilities**

- [ ] Dependency scanning (Snyk)
- [ ] Regular updates
- [ ] Security advisories

**10. Insufficient Logging & Monitoring**

- [ ] Security events logged
- [ ] Log integrity
- [ ] Alerting configured
- [ ] Incident response plan

### Automated Security Tests

```typescript
// tests/security.spec.ts
describe("Security Tests", () => {
  describe("Authentication", () => {
    it("should prevent brute force attacks", async () => {
      const attempts = Array(10).fill(null);

      for (const _ of attempts) {
        await request(app.getHttpServer())
          .post("/auth/login")
          .send({ email: "test@example.com", password: "wrong" });
      }

      // 11th attempt should be blocked
      const response = await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email: "test@example.com", password: "wrong" })
        .expect(429);

      expect(response.body.message).toContain("Too many requests");
    });

    it("should invalidate tokens on logout", async () => {
      const { token } = await login("test@example.com", "password");

      await request(app.getHttpServer())
        .post("/auth/logout")
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      // Token should no longer work
      await request(app.getHttpServer())
        .get("/users/me")
        .set("Authorization", `Bearer ${token}`)
        .expect(401);
    });
  });

  describe("Authorization", () => {
    it("should prevent IDOR attacks", async () => {
      const user1 = await createUser("user1@example.com");
      const user2 = await createUser("user2@example.com");
      const token1 = generateToken(user1);

      // User 1 tries to access User 2's private data
      await request(app.getHttpServer())
        .get(`/users/${user2.id}/private-data`)
        .set("Authorization", `Bearer ${token1}`)
        .expect(403);
    });

    it("should enforce role-based access", async () => {
      const member = await createUser("member@example.com", "MEMBER");
      const token = generateToken(member);

      // Member tries to access admin endpoint
      await request(app.getHttpServer())
        .get("/admin/users")
        .set("Authorization", `Bearer ${token}`)
        .expect(403);
    });
  });

  describe("Input Validation", () => {
    it("should sanitize XSS attempts", async () => {
      const xssPayload = '<script>alert("XSS")</script>';

      const response = await request(app.getHttpServer())
        .post("/projects")
        .set("Authorization", `Bearer ${token}`)
        .send({ name: xssPayload, description: "Test" })
        .expect(201);

      expect(response.body.name).not.toContain("<script>");
    });

    it("should validate file uploads", async () => {
      const response = await request(app.getHttpServer())
        .post("/upload")
        .set("Authorization", `Bearer ${token}`)
        .attach("file", Buffer.from("malicious"), "malware.exe")
        .expect(400);

      expect(response.body.message).toContain("Invalid file type");
    });
  });
});
```

### Penetration Testing

```bash
# OWASP ZAP automated scan
docker run -t owasp/zap2docker-stable zap-baseline.py \
  -t https://staging.example.com \
  -r zap-report.html

# Nikto web server scanner
nikto -h https://staging.example.com

# SQLMap for SQL injection
sqlmap -u "https://api.example.com/users?id=1" --cookie="token=..."

# Dependency scanning
pnpm audit
snyk test
```

---

## Test Data Management

### Fixtures

```typescript
// test/fixtures/users.ts
export const testUsers = {
  admin: {
    email: "admin@example.com",
    username: "admin",
    password: "AdminPass123!",
    role: "ADMIN",
  },
  member: {
    email: "member@example.com",
    username: "member",
    password: "MemberPass123!",
    role: "MEMBER",
  },
};

export const testProjects = {
  public: {
    name: "Public Project",
    description: "A public project",
    visibility: "PUBLIC",
    language: "TypeScript",
  },
  private: {
    name: "Private Project",
    description: "A private project",
    visibility: "PRIVATE",
    language: "Python",
  },
};
```

### Factories

```typescript
// test/factories/user.factory.ts
import { faker } from "@faker-js/faker";

export function createUserFactory(overrides = {}) {
  return {
    email: faker.internet.email(),
    username: faker.internet.userName(),
    password: faker.internet.password(),
    name: faker.person.fullName(),
    bio: faker.lorem.paragraph(),
    ...overrides,
  };
}

export async function createUser(prisma: PrismaService, overrides = {}) {
  const data = createUserFactory(overrides);
  return prisma.user.create({ data });
}
```

### Database Seeding

```typescript
// prisma/seed.ts
async function main() {
  // Create admin user
  const admin = await prisma.user.create({
    data: {
      email: "admin@example.com",
      username: "admin",
      password: await hash("admin123"),
      role: "ADMIN",
    },
  });

  // Create test users
  const users = await Promise.all(
    Array(100)
      .fill(null)
      .map((_, i) =>
        prisma.user.create({
          data: {
            email: `user${i}@example.com`,
            username: `user${i}`,
            password: await hash("password123"),
          },
        }),
      ),
  );

  // Create projects
  await Promise.all(
    users.slice(0, 50).map((user) =>
      prisma.project.create({
        data: {
          name: faker.company.name(),
          description: faker.lorem.paragraph(),
          ownerId: user.id,
          language: faker.helpers.arrayElement(["TypeScript", "Python", "Go"]),
        },
      }),
    ),
  );
}

main();
```

---

## CI/CD Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: "pnpm"

      - name: Install dependencies
        run: pnpm install

      - name: Run unit tests
        run: pnpm test:unit --coverage

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info

  integration-tests:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4

      - name: Install dependencies
        run: pnpm install

      - name: Run migrations
        run: pnpm prisma migrate deploy
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test

      - name: Run integration tests
        run: pnpm test:integration
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test
          REDIS_URL: redis://localhost:6379

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - uses: actions/setup-node@v4

      - name: Install dependencies
        run: pnpm install

      - name: Install Playwright
        run: pnpm exec playwright install --with-deps

      - name: Build application
        run: pnpm build

      - name: Run E2E tests
        run: pnpm test:e2e

      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: playwright-report
          path: playwright-report/

  performance-tests:
    runs-on: ubuntu-latest
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4

      - name: Run k6 load tests
        uses: grafana/k6-action@v0.3.0
        with:
          filename: load-tests/api-load.js
        env:
          API_URL: ${{ secrets.STAGING_API_URL }}
          AUTH_TOKEN: ${{ secrets.TEST_AUTH_TOKEN }}

  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Run Snyk security scan
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}

      - name: Run OWASP ZAP scan
        uses: zaproxy/action-baseline@v0.7.0
        with:
          target: ${{ secrets.STAGING_URL }}
```

---

## Test Reporting

### Coverage Reports

```bash
# Generate coverage
pnpm test:cov

# Backend coverage
cd apps/api && pnpm test:cov

# Frontend coverage
cd apps/web && pnpm test:cov

# View HTML report
open coverage/lcov-report/index.html

# Upload to Codecov
codecov -t $CODECOV_TOKEN
```

### Running Specific Tests

```bash
# Backend only
cd apps/api && pnpm test

# Frontend only
cd apps/web && pnpm test

# Specific test file
pnpm test auth.service.spec.ts

# Tests matching pattern
pnpm test -- --testPathPattern=auth

# Single test
pnpm test -- -t "should create a new user"

# Debug mode
node --inspect-brk node_modules/.bin/jest --runInBand

# Verbose output
pnpm test -- --verbose
```

### Test Results Dashboard

```typescript
// Custom test reporter
class CustomReporter {
  onRunComplete(contexts, results) {
    const summary = {
      total: results.numTotalTests,
      passed: results.numPassedTests,
      failed: results.numFailedTests,
      skipped: results.numPendingTests,
      duration: results.testResults.reduce(
        (acc, r) => acc + r.perfStats.runtime,
        0,
      ),
      coverage: results.coverageMap?.getCoverageSummary(),
    };

    // Send to monitoring service
    sendMetrics("test.results", summary);

    // Post to Slack
    if (results.numFailedTests > 0) {
      postToSlack({
        channel: "#test-failures",
        text: `❌ ${results.numFailedTests} tests failed`,
        attachments: [{ text: formatFailures(results) }],
      });
    }
  }
}
```

---

## Testing Checklist

### Before Merge

- [ ] All unit tests passing
- [ ] All integration tests passing
- [ ] E2E tests for new features
- [ ] Code coverage >80%
- [ ] No security vulnerabilities
- [ ] Performance benchmarks met
- [ ] Accessibility tests passing
- [ ] No TypeScript errors (`pnpm check-types`)
- [ ] No linting errors (`pnpm lint`)

### Before Deploy

- [ ] Staging tests passing
- [ ] Load tests completed
- [ ] Security scan passed
- [ ] Database migrations tested
- [ ] Rollback plan documented
- [ ] Monitoring alerts configured

### Adding New Tests

When adding new features:

1. Create test file: `feature.spec.ts` or `feature.test.tsx`
2. Write tests before implementation (TDD recommended)
3. Run tests: `pnpm test`
4. Check coverage: `pnpm test:cov`
5. Commit with tests included

Tests are automatically discovered by Jest based on:

- `*.spec.ts` files (backend)
- `*.test.tsx` files (frontend)

### Test Best Practices

1. **Naming**: Use descriptive test names
   - Good: `should throw UnauthorizedException for wrong password`
   - Bad: `test login`

2. **Isolation**: Each test should be independent
   - Use `beforeEach` to reset state
   - Mock external dependencies

3. **Coverage**: Aim for 80%+ coverage
   - Test happy paths
   - Test error cases
   - Test edge cases

4. **Speed**: Keep tests fast
   - Mock database calls
   - Mock external APIs
   - Use in-memory databases for integration tests

5. **Maintenance**: Keep tests up to date
   - Update tests when features change
   - Remove tests for removed features
   - Refactor tests with code

---

## Milestones

### Week 1-2: Test Infrastructure

- [ ] Jest/Vitest setup
- [ ] Playwright setup
- [ ] Test database setup
- [ ] CI/CD pipeline
- [ ] Coverage reporting

### Week 3-4: Unit Tests

- [ ] Service tests
- [ ] Component tests
- [ ] Utility tests
- [ ] 80% coverage

### Week 5-6: Integration Tests

- [ ] API endpoint tests
- [ ] Database tests
- [ ] Auth flow tests
- [ ] Worker tests

### Week 7-8: E2E Tests

- [ ] Critical user journeys
- [ ] Visual regression
- [ ] Cross-browser testing
- [ ] Mobile testing

### Week 9-10: Performance & Security

- [ ] Load testing
- [ ] Stress testing
- [ ] Security scanning
- [ ] Penetration testing

---

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Vitest Documentation](https://vitest.dev)
- [Playwright Documentation](https://playwright.dev)
- [k6 Documentation](https://k6.io/docs)
- [OWASP Testing Guide](https://owasp.org/www-project-web-security-testing-guide)

---

## Observability & Monitoring

For complete observability setup (Prometheus, Grafana, Jaeger, Loki, Sentry), see **[DEVOPS_SETUP_GUIDE.md](./DEVOPS_SETUP_GUIDE.md#part-2-observability-stack)**

**Quick Reference:**

- **Metrics:** Prometheus + Grafana
- **Tracing:** Jaeger + OpenTelemetry
- **Errors:** Sentry
- **Logs:** Loki + Promtail
- **Alerts:** AlertManager → PagerDuty/Slack

---

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Vitest Documentation](https://vitest.dev)
- [Playwright Documentation](https://playwright.dev)
- [k6 Documentation](https://k6.io/docs)
- [OWASP Testing Guide](https://owasp.org/www-project-web-security-testing-guide)
- [Observability Setup](./DEVOPS_SETUP_GUIDE.md) - Complete monitoring stack
