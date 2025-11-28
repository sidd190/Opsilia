# Testing Strategy & Guidelines

## Overview

Comprehensive testing strategy for 100K+ user platform. Multi-layered approach covering unit, integration, E2E, performance, and security testing.

**Goal:** 80%+ code coverage, <1% production bugs, 99.9% uptime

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

### Backend (Jest + NestJS Testing)

**What to Test:**
- Service methods
- Utility functions
- Validators
- Transformers
- Guards
- Pipes

**Example:**

```typescript
// hireability.service.spec.ts
describe('HireabilityService', () => {
  let service: HireabilityService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [HireabilityService],
    }).compile();

    service = module.get<HireabilityService>(HireabilityService);
  });

  describe('calculateScore', () => {
    it('should calculate correct GitHub score', () => {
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
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';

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
describe('Users API (e2e)', () => {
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

  describe('GET /users/:id', () => {
    it('should return user profile', async () => {
      const user = await prisma.user.create({
        data: { email: 'test@example.com', username: 'test' },
      });

      const response = await request(app.getHttpServer())
        .get(`/users/${user.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: user.id,
        username: 'test',
        email: 'test@example.com',
      });
    });

    it('should return 404 for non-existent user', async () => {
      await request(app.getHttpServer())
        .get('/users/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });

    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .get('/users/123')
        .expect(401);
    });
  });

  describe('POST /users', () => {
    it('should create new user', async () => {
      const userData = {
        email: 'new@example.com',
        username: 'newuser',
        password: 'password123',
      };

      const response = await request(app.getHttpServer())
        .post('/users')
        .send(userData)
        .expect(201);

      expect(response.body).toMatchObject({
        email: userData.email,
        username: userData.username,
      });
      expect(response.body.password).toBeUndefined();
    });

    it('should validate email format', async () => {
      const response = await request(app.getHttpServer())
        .post('/users')
        .send({ email: 'invalid', username: 'test', password: 'pass' })
        .expect(400);

      expect(response.body.message).toContain('email');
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
import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('user can sign up and login', async ({ page }) => {
    // Sign up
    await page.goto('/signup');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="username"]', 'testuser');
    await page.fill('input[name="password"]', 'SecurePass123!');
    await page.click('button[type="submit"]');

    // Verify redirect to verification page
    await expect(page).toHaveURL('/verify-email');
    await expect(page.locator('h1')).toContainText('Verify Email');

    // Mock email verification (in test env)
    const verificationToken = await getVerificationToken('test@example.com');
    await page.goto(`/verify?token=${verificationToken}`);

    // Should redirect to login
    await expect(page).toHaveURL('/login');

    // Login
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'SecurePass123!');
    await page.click('button[type="submit"]');

    // Should redirect to dashboard
    await expect(page).toHaveURL('/dashboard');
    await expect(page.locator('h1')).toContainText('Dashboard');
  });

  test('user can connect GitHub', async ({ page, context }) => {
    await loginAsUser(page, 'test@example.com');
    
    await page.goto('/settings/integrations');
    await page.click('button:has-text("Connect GitHub")');

    // Mock OAuth flow
    await page.waitForURL(/github\.com\/login\/oauth/);
    await mockGitHubOAuth(context);

    // Should redirect back with success
    await expect(page).toHaveURL('/settings/integrations');
    await expect(page.locator('.toast')).toContainText('GitHub connected');
  });
});

// tests/projects.spec.ts
test.describe('Projects', () => {
  test('user can create and publish project', async ({ page }) => {
    await loginAsUser(page, 'test@example.com');

    // Navigate to create project
    await page.goto('/projects/new');

    // Fill form
    await page.fill('input[name="name"]', 'My Awesome Project');
    await page.fill('textarea[name="description"]', 'A great project');
    await page.fill('input[name="repoUrl"]', 'https://github.com/user/repo');
    await page.selectOption('select[name="language"]', 'TypeScript');
    await page.fill('input[name="tags"]', 'web, api, typescript');

    // Upload thumbnail
    await page.setInputFiles('input[type="file"]', 'test-image.png');

    // Submit
    await page.click('button[type="submit"]');

    // Should redirect to project page
    await expect(page).toHaveURL(/\/projects\/[\w-]+/);
    await expect(page.locator('h1')).toContainText('My Awesome Project');

    // Verify project is visible in list
    await page.goto('/projects');
    await expect(page.locator('.project-card')).toContainText('My Awesome Project');
  });
});
```

### Visual Regression Testing

```typescript
// tests/visual.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Visual Regression', () => {
  test('landing page matches snapshot', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveScreenshot('landing-page.png');
  });

  test('dashboard matches snapshot', async ({ page }) => {
    await loginAsUser(page, 'test@example.com');
    await page.goto('/dashboard');
    await expect(page).toHaveScreenshot('dashboard.png');
  });

  test('dark mode matches snapshot', async ({ page }) => {
    await page.goto('/');
    await page.click('[data-testid="theme-toggle"]');
    await expect(page).toHaveScreenshot('landing-page-dark.png');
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
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Ramp up to 100 users
    { duration: '5m', target: 100 },   // Stay at 100
    { duration: '2m', target: 500 },   // Ramp to 500
    { duration: '5m', target: 500 },   // Stay at 500
    { duration: '2m', target: 1000 },  // Ramp to 1000
    { duration: '5m', target: 1000 },  // Stay at 1000
    { duration: '5m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.01'],
    errors: ['rate<0.05'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const TOKEN = __ENV.AUTH_TOKEN;

export default function () {
  const headers = {
    'Authorization': `Bearer ${TOKEN}`,
    'Content-Type': 'application/json',
  };

  // Test 1: Get user profile
  let res = http.get(`${BASE_URL}/users/me`, { headers });
  check(res, {
    'profile status is 200': (r) => r.status === 200,
    'profile response time < 200ms': (r) => r.timings.duration < 200,
  }) || errorRate.add(1);

  sleep(1);

  // Test 2: Get projects
  res = http.get(`${BASE_URL}/projects?page=1&limit=20`, { headers });
  check(res, {
    'projects status is 200': (r) => r.status === 200,
    'projects response time < 500ms': (r) => r.timings.duration < 500,
  }) || errorRate.add(1);

  sleep(2);

  // Test 3: Search users
  res = http.get(`${BASE_URL}/search/users?q=john&page=1`, { headers });
  check(res, {
    'search status is 200': (r) => r.status === 200,
    'search response time < 1000ms': (r) => r.timings.duration < 1000,
  }) || errorRate.add(1);

  sleep(3);

  // Test 4: Get leaderboard
  res = http.get(`${BASE_URL}/leaderboard?type=global&period=week`, { headers });
  check(res, {
    'leaderboard status is 200': (r) => r.status === 200,
    'leaderboard response time < 500ms': (r) => r.timings.duration < 500,
  }) || errorRate.add(1);

  sleep(2);
}

export function handleSummary(data) {
  return {
    'summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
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
  "ci": {
    "collect": {
      "url": [
        "http://localhost:3000/",
        "http://localhost:3000/projects",
        "http://localhost:3000/events",
        "http://localhost:3000/leaderboard"
      ],
      "numberOfRuns": 3
    },
    "assert": {
      "assertions": {
        "categories:performance": ["error", { "minScore": 0.9 }],
        "categories:accessibility": ["error", { "minScore": 0.9 }],
        "categories:best-practices": ["error", { "minScore": 0.9 }],
        "categories:seo": ["error", { "minScore": 0.9 }],
        "first-contentful-paint": ["error", { "maxNumericValue": 2000 }],
        "largest-contentful-paint": ["error", { "maxNumericValue": 2500 }],
        "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1 }],
        "total-blocking-time": ["error", { "maxNumericValue": 300 }]
      }
    },
    "upload": {
      "target": "temporary-public-storage"
    }
  }
}
```

---

## Security Testing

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
describe('Security Tests', () => {
  describe('Authentication', () => {
    it('should prevent brute force attacks', async () => {
      const attempts = Array(10).fill(null);
      
      for (const _ of attempts) {
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: 'test@example.com', password: 'wrong' });
      }

      // 11th attempt should be blocked
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'test@example.com', password: 'wrong' })
        .expect(429);

      expect(response.body.message).toContain('Too many requests');
    });

    it('should invalidate tokens on logout', async () => {
      const { token } = await login('test@example.com', 'password');

      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Token should no longer work
      await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });
  });

  describe('Authorization', () => {
    it('should prevent IDOR attacks', async () => {
      const user1 = await createUser('user1@example.com');
      const user2 = await createUser('user2@example.com');
      const token1 = generateToken(user1);

      // User 1 tries to access User 2's private data
      await request(app.getHttpServer())
        .get(`/users/${user2.id}/private-data`)
        .set('Authorization', `Bearer ${token1}`)
        .expect(403);
    });

    it('should enforce role-based access', async () => {
      const member = await createUser('member@example.com', 'MEMBER');
      const token = generateToken(member);

      // Member tries to access admin endpoint
      await request(app.getHttpServer())
        .get('/admin/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });

  describe('Input Validation', () => {
    it('should sanitize XSS attempts', async () => {
      const xssPayload = '<script>alert("XSS")</script>';
      
      const response = await request(app.getHttpServer())
        .post('/projects')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: xssPayload, description: 'Test' })
        .expect(201);

      expect(response.body.name).not.toContain('<script>');
    });

    it('should validate file uploads', async () => {
      const response = await request(app.getHttpServer())
        .post('/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', Buffer.from('malicious'), 'malware.exe')
        .expect(400);

      expect(response.body.message).toContain('Invalid file type');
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
    email: 'admin@example.com',
    username: 'admin',
    password: 'AdminPass123!',
    role: 'ADMIN',
  },
  member: {
    email: 'member@example.com',
    username: 'member',
    password: 'MemberPass123!',
    role: 'MEMBER',
  },
};

export const testProjects = {
  public: {
    name: 'Public Project',
    description: 'A public project',
    visibility: 'PUBLIC',
    language: 'TypeScript',
  },
  private: {
    name: 'Private Project',
    description: 'A private project',
    visibility: 'PRIVATE',
    language: 'Python',
  },
};
```

### Factories

```typescript
// test/factories/user.factory.ts
import { faker } from '@faker-js/faker';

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
      email: 'admin@example.com',
      username: 'admin',
      password: await hash('admin123'),
      role: 'ADMIN',
    },
  });

  // Create test users
  const users = await Promise.all(
    Array(100).fill(null).map((_, i) =>
      prisma.user.create({
        data: {
          email: `user${i}@example.com`,
          username: `user${i}`,
          password: await hash('password123'),
        },
      })
    )
  );

  // Create projects
  await Promise.all(
    users.slice(0, 50).map((user) =>
      prisma.project.create({
        data: {
          name: faker.company.name(),
          description: faker.lorem.paragraph(),
          ownerId: user.id,
          language: faker.helpers.arrayElement(['TypeScript', 'Python', 'Go']),
        },
      })
    )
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
          cache: 'pnpm'
      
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
pnpm test:unit --coverage

# View HTML report
open coverage/lcov-report/index.html

# Upload to Codecov
codecov -t $CODECOV_TOKEN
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
      duration: results.testResults.reduce((acc, r) => acc + r.perfStats.runtime, 0),
      coverage: results.coverageMap?.getCoverageSummary(),
    };

    // Send to monitoring service
    sendMetrics('test.results', summary);
    
    // Post to Slack
    if (results.numFailedTests > 0) {
      postToSlack({
        channel: '#test-failures',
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

### Before Deploy

- [ ] Staging tests passing
- [ ] Load tests completed
- [ ] Security scan passed
- [ ] Database migrations tested
- [ ] Rollback plan documented
- [ ] Monitoring alerts configured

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

### Overview

Observability is testing in production. These tools help detect, diagnose, and resolve issues before users are impacted.

**The Three Pillars:**
1. **Metrics** - What's happening (Prometheus/Grafana)
2. **Logs** - Why it's happening (ELK/Loki)
3. **Traces** - Where it's happening (Jaeger/Tempo)

---

## Metrics (Prometheus + Grafana)

### Setup

```yaml
# docker-compose.yml
services:
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    volumes:
      - grafana_data:/var/lib/grafana
      - ./grafana/dashboards:/etc/grafana/provisioning/dashboards
      - ./grafana/datasources:/etc/grafana/provisioning/datasources
```

```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'api'
    static_configs:
      - targets: ['api:3000']
    metrics_path: '/metrics'

  - job_name: 'workers'
    static_configs:
      - targets: ['workers:3001']

  - job_name: 'postgres'
    static_configs:
      - targets: ['postgres-exporter:9187']

  - job_name: 'redis'
    static_configs:
      - targets: ['redis-exporter:9121']
```

### Instrumentation (NestJS)

```typescript
// Install dependencies
// pnpm add prom-client @willsoto/nestjs-prometheus

// app.module.ts
import { PrometheusModule } from '@willsoto/nestjs-prometheus';

@Module({
  imports: [
    PrometheusModule.register({
      defaultMetrics: {
        enabled: true,
      },
      path: '/metrics',
    }),
  ],
})
export class AppModule {}

// Custom metrics
import { Injectable } from '@nestjs/common';
import { Counter, Histogram, Gauge } from 'prom-client';
import { InjectMetric } from '@willsoto/nestjs-prometheus';

@Injectable()
export class MetricsService {
  constructor(
    @InjectMetric('http_requests_total')
    private readonly httpRequestsCounter: Counter,
    
    @InjectMetric('http_request_duration_seconds')
    private readonly httpRequestDuration: Histogram,
    
    @InjectMetric('active_users')
    private readonly activeUsersGauge: Gauge,
  ) {}

  recordRequest(method: string, path: string, statusCode: number, duration: number) {
    this.httpRequestsCounter.inc({
      method,
      path,
      status_code: statusCode,
    });

    this.httpRequestDuration.observe(
      { method, path },
      duration / 1000 // Convert to seconds
    );
  }

  setActiveUsers(count: number) {
    this.activeUsersGauge.set(count);
  }
}

// Interceptor for automatic metrics
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metricsService: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const startTime = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse();
        const duration = Date.now() - startTime;
        
        this.metricsService.recordRequest(
          request.method,
          request.route.path,
          response.statusCode,
          duration
        );
      })
    );
  }
}
```

### Key Metrics to Track

```typescript
// Application Metrics
const metrics = {
  // HTTP
  http_requests_total: new Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'path', 'status_code'],
  }),
  
  http_request_duration_seconds: new Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration',
    labelNames: ['method', 'path'],
    buckets: [0.1, 0.5, 1, 2, 5],
  }),

  // Database
  db_query_duration_seconds: new Histogram({
    name: 'db_query_duration_seconds',
    help: 'Database query duration',
    labelNames: ['operation', 'table'],
    buckets: [0.01, 0.05, 0.1, 0.5, 1],
  }),

  db_connections_active: new Gauge({
    name: 'db_connections_active',
    help: 'Active database connections',
  }),

  // Cache
  cache_hits_total: new Counter({
    name: 'cache_hits_total',
    help: 'Total cache hits',
    labelNames: ['cache_name'],
  }),

  cache_misses_total: new Counter({
    name: 'cache_misses_total',
    help: 'Total cache misses',
    labelNames: ['cache_name'],
  }),

  // Queue
  queue_jobs_total: new Counter({
    name: 'queue_jobs_total',
    help: 'Total queue jobs',
    labelNames: ['queue', 'status'],
  }),

  queue_job_duration_seconds: new Histogram({
    name: 'queue_job_duration_seconds',
    help: 'Queue job duration',
    labelNames: ['queue', 'job_name'],
    buckets: [1, 5, 10, 30, 60, 300],
  }),

  // Business Metrics
  user_registrations_total: new Counter({
    name: 'user_registrations_total',
    help: 'Total user registrations',
  }),

  github_syncs_total: new Counter({
    name: 'github_syncs_total',
    help: 'Total GitHub syncs',
    labelNames: ['status'],
  }),

  matches_generated_total: new Counter({
    name: 'matches_generated_total',
    help: 'Total matches generated',
  }),
};
```

### Grafana Dashboards

```json
// grafana/dashboards/api-dashboard.json
{
  "dashboard": {
    "title": "API Performance",
    "panels": [
      {
        "title": "Request Rate",
        "targets": [
          {
            "expr": "rate(http_requests_total[5m])"
          }
        ]
      },
      {
        "title": "Response Time (p95)",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))"
          }
        ]
      },
      {
        "title": "Error Rate",
        "targets": [
          {
            "expr": "rate(http_requests_total{status_code=~\"5..\"}[5m])"
          }
        ]
      },
      {
        "title": "Database Query Time",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(db_query_duration_seconds_bucket[5m]))"
          }
        ]
      }
    ]
  }
}
```

---

## Distributed Tracing (OpenTelemetry + Jaeger)

### Setup

```yaml
# docker-compose.yml
services:
  jaeger:
    image: jaegertracing/all-in-one:latest
    ports:
      - "5775:5775/udp"
      - "6831:6831/udp"
      - "6832:6832/udp"
      - "5778:5778"
      - "16686:16686"  # UI
      - "14268:14268"
      - "14250:14250"
      - "9411:9411"
    environment:
      - COLLECTOR_ZIPKIN_HOST_PORT=:9411
```

### Instrumentation (OpenTelemetry)

```typescript
// Install dependencies
// pnpm add @opentelemetry/api @opentelemetry/sdk-node
// pnpm add @opentelemetry/auto-instrumentations-node
// pnpm add @opentelemetry/exporter-jaeger

// tracing.ts
import { NodeSDK } from '@opentelemetry/sdk-node';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';

const jaegerExporter = new JaegerExporter({
  endpoint: 'http://localhost:14268/api/traces',
});

const sdk = new NodeSDK({
  resource: new Resource({
    [SemanticResourceAttributes.SERVICE_NAME]: 'api',
    [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
  }),
  traceExporter: jaegerExporter,
  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-fs': {
        enabled: false,
      },
    }),
  ],
});

sdk.start();

process.on('SIGTERM', () => {
  sdk.shutdown()
    .then(() => console.log('Tracing terminated'))
    .catch((error) => console.log('Error terminating tracing', error))
    .finally(() => process.exit(0));
});

// main.ts
import './tracing'; // Import first!
import { NestFactory } from '@nestjs/core';
```

### Custom Spans

```typescript
import { trace, context, SpanStatusCode } from '@opentelemetry/api';

@Injectable()
export class HireabilityService {
  private readonly tracer = trace.getTracer('hireability-service');

  async calculateScore(userId: string): Promise<HireabilityScore> {
    // Create a span
    return await this.tracer.startActiveSpan('calculateScore', async (span) => {
      try {
        span.setAttribute('user.id', userId);

        // Child span for GitHub data
        const githubScore = await this.tracer.startActiveSpan(
          'fetchGitHubScore',
          async (childSpan) => {
            const score = await this.getGitHubScore(userId);
            childSpan.setAttribute('github.score', score);
            childSpan.end();
            return score;
          }
        );

        // Child span for LeetCode data
        const leetcodeScore = await this.tracer.startActiveSpan(
          'fetchLeetCodeScore',
          async (childSpan) => {
            const score = await this.getLeetCodeScore(userId);
            childSpan.setAttribute('leetcode.score', score);
            childSpan.end();
            return score;
          }
        );

        const totalScore = githubScore + leetcodeScore;
        span.setAttribute('total.score', totalScore);
        span.setStatus({ code: SpanStatusCode.OK });
        
        return { total: totalScore, breakdown: { githubScore, leetcodeScore } };
      } catch (error) {
        span.recordException(error);
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: error.message,
        });
        throw error;
      } finally {
        span.end();
      }
    });
  }
}
```

### Trace Context Propagation

```typescript
// Propagate trace context across services
import { propagation, context } from '@opentelemetry/api';

@Injectable()
export class ApiClient {
  async makeRequest(url: string, options: RequestInit = {}) {
    const headers = new Headers(options.headers);
    
    // Inject trace context into headers
    propagation.inject(context.active(), headers, {
      set: (carrier, key, value) => carrier.set(key, value),
    });

    return fetch(url, {
      ...options,
      headers,
    });
  }
}
```

---

## Error Tracking (Sentry)

### Setup

```typescript
// Install
// pnpm add @sentry/node @sentry/profiling-node

// main.ts
import * as Sentry from '@sentry/node';
import { ProfilingIntegration } from '@sentry/profiling-node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  release: process.env.GIT_COMMIT,
  
  // Performance monitoring
  tracesSampleRate: 1.0,
  profilesSampleRate: 1.0,
  
  integrations: [
    new ProfilingIntegration(),
    new Sentry.Integrations.Http({ tracing: true }),
    new Sentry.Integrations.Prisma({ client: prisma }),
  ],

  // Filter sensitive data
  beforeSend(event, hint) {
    // Remove sensitive headers
    if (event.request?.headers) {
      delete event.request.headers['authorization'];
      delete event.request.headers['cookie'];
    }
    return event;
  },
});

// Exception filter
@Catch()
export class SentryExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest();
    const response = ctx.getResponse();

    // Capture exception in Sentry
    Sentry.captureException(exception, {
      contexts: {
        request: {
          method: request.method,
          url: request.url,
          headers: request.headers,
        },
      },
      user: {
        id: request.user?.id,
        email: request.user?.email,
      },
      tags: {
        endpoint: request.route?.path,
      },
    });

    // Send response
    const status = exception instanceof HttpException
      ? exception.getStatus()
      : 500;

    response.status(status).json({
      statusCode: status,
      message: exception.message,
      timestamp: new Date().toISOString(),
    });
  }
}
```

### Custom Error Tracking

```typescript
// Track custom events
Sentry.captureMessage('GitHub API rate limit exceeded', {
  level: 'warning',
  tags: {
    service: 'github-sync',
  },
  extra: {
    remainingRequests: 0,
    resetTime: new Date(),
  },
});

// Track performance
const transaction = Sentry.startTransaction({
  op: 'hireability.calculate',
  name: 'Calculate Hireability Score',
});

try {
  const span = transaction.startChild({
    op: 'db.query',
    description: 'Fetch user data',
  });
  
  const user = await prisma.user.findUnique({ where: { id } });
  span.finish();
  
  // ... more operations
  
  transaction.setStatus('ok');
} catch (error) {
  transaction.setStatus('internal_error');
  throw error;
} finally {
  transaction.finish();
}

// Breadcrumbs for debugging
Sentry.addBreadcrumb({
  category: 'auth',
  message: 'User logged in',
  level: 'info',
  data: {
    userId: user.id,
    method: 'oauth',
  },
});
```

---

## Logging (Structured Logs)

### Setup (Winston + Loki)

```typescript
// Install
// pnpm add winston winston-loki

// logger.service.ts
import winston from 'winston';
import LokiTransport from 'winston-loki';

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: 'api',
    environment: process.env.NODE_ENV,
    version: process.env.GIT_COMMIT,
  },
  transports: [
    // Console
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
    
    // Loki (for production)
    new LokiTransport({
      host: process.env.LOKI_URL || 'http://localhost:3100',
      labels: {
        app: 'api',
        environment: process.env.NODE_ENV,
      },
      json: true,
      batching: true,
      interval: 5,
    }),
  ],
});

// NestJS integration
@Injectable()
export class LoggerService implements LoggerService {
  log(message: string, context?: string) {
    logger.info(message, { context });
  }

  error(message: string, trace?: string, context?: string) {
    logger.error(message, { trace, context });
  }

  warn(message: string, context?: string) {
    logger.warn(message, { context });
  }

  debug(message: string, context?: string) {
    logger.debug(message, { context });
  }
}
```

### Structured Logging Best Practices

```typescript
// Good: Structured with context
logger.info('User logged in', {
  userId: user.id,
  email: user.email,
  method: 'oauth',
  provider: 'github',
  ip: request.ip,
  userAgent: request.headers['user-agent'],
  duration: Date.now() - startTime,
});

// Bad: Unstructured string
logger.info(`User ${user.email} logged in via GitHub OAuth`);

// Log levels
logger.error('Database connection failed', {
  error: error.message,
  stack: error.stack,
  database: 'postgres',
  host: process.env.DATABASE_HOST,
});

logger.warn('GitHub API rate limit approaching', {
  remaining: 100,
  limit: 5000,
  resetAt: new Date(resetTime * 1000),
});

logger.info('GitHub sync completed', {
  userId: user.id,
  duration: 5432,
  commits: 150,
  pullRequests: 23,
});

logger.debug('Cache hit', {
  key: 'user:profile:123',
  ttl: 300,
});
```

---

## Application Performance Monitoring (APM)

### Datadog APM

```typescript
// Install
// pnpm add dd-trace

// tracer.ts
import tracer from 'dd-trace';

tracer.init({
  service: 'api',
  env: process.env.NODE_ENV,
  version: process.env.GIT_COMMIT,
  logInjection: true,
  runtimeMetrics: true,
  profiling: true,
  
  // Sample rate
  sampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
});

export default tracer;

// main.ts
import './tracer'; // Must be first import!
```

### Custom Metrics

```typescript
import tracer from './tracer';

// Custom span
const span = tracer.startSpan('hireability.calculate', {
  resource: userId,
  tags: {
    'user.id': userId,
    'service': 'hireability',
  },
});

try {
  const score = await calculateScore(userId);
  span.setTag('score', score);
  span.finish();
} catch (error) {
  span.setTag('error', true);
  span.setTag('error.message', error.message);
  span.finish();
  throw error;
}

// Custom metrics
const { dogstatsd } = tracer;

dogstatsd.increment('user.registration', 1, ['method:oauth', 'provider:github']);
dogstatsd.gauge('queue.length', queueLength, ['queue:github-sync']);
dogstatsd.histogram('api.response_time', duration, ['endpoint:/users']);
```

---

## Real User Monitoring (RUM)

### Frontend Monitoring (Sentry)

```typescript
// Install
// pnpm add @sentry/nextjs

// sentry.client.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  
  // Performance monitoring
  tracesSampleRate: 1.0,
  
  // Session replay
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  
  integrations: [
    new Sentry.BrowserTracing({
      tracePropagationTargets: ['localhost', /^https:\/\/api\.example\.com/],
    }),
    new Sentry.Replay({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],
});

// Track custom events
Sentry.captureMessage('User completed onboarding', {
  level: 'info',
  tags: {
    feature: 'onboarding',
  },
  user: {
    id: user.id,
    email: user.email,
  },
});
```

### Web Vitals Tracking

```typescript
// app/layout.tsx
import { useReportWebVitals } from 'next/web-vitals';

export function WebVitals() {
  useReportWebVitals((metric) => {
    // Send to analytics
    window.gtag?.('event', metric.name, {
      value: Math.round(metric.value),
      event_label: metric.id,
      non_interaction: true,
    });

    // Send to custom endpoint
    fetch('/api/vitals', {
      method: 'POST',
      body: JSON.stringify(metric),
    });
  });

  return null;
}
```

---

## Alerting Rules

### Prometheus Alerts

```yaml
# alerts.yml
groups:
  - name: api_alerts
    interval: 30s
    rules:
      # High error rate
      - alert: HighErrorRate
        expr: |
          rate(http_requests_total{status_code=~"5.."}[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value }}% over the last 5 minutes"

      # High response time
      - alert: HighResponseTime
        expr: |
          histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "High API response time"
          description: "P95 response time is {{ $value }}s"

      # Database connection pool exhausted
      - alert: DatabaseConnectionPoolExhausted
        expr: db_connections_active / db_connections_max > 0.9
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Database connection pool nearly exhausted"

      # Queue backlog
      - alert: QueueBacklog
        expr: queue_jobs_waiting > 10000
        for: 15m
        labels:
          severity: warning
        annotations:
          summary: "Large queue backlog detected"
          description: "{{ $value }} jobs waiting in queue"

      # Cache hit rate low
      - alert: LowCacheHitRate
        expr: |
          rate(cache_hits_total[5m]) / 
          (rate(cache_hits_total[5m]) + rate(cache_misses_total[5m])) < 0.7
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Low cache hit rate"
```

### Alert Destinations

```yaml
# alertmanager.yml
route:
  receiver: 'default'
  group_by: ['alertname', 'severity']
  group_wait: 10s
  group_interval: 10s
  repeat_interval: 12h
  
  routes:
    - match:
        severity: critical
      receiver: 'pagerduty'
      continue: true
    
    - match:
        severity: warning
      receiver: 'slack'

receivers:
  - name: 'default'
    webhook_configs:
      - url: 'http://localhost:5001/webhook'

  - name: 'pagerduty'
    pagerduty_configs:
      - service_key: '<pagerduty-key>'

  - name: 'slack'
    slack_configs:
      - api_url: '<slack-webhook-url>'
        channel: '#alerts'
        title: '{{ .GroupLabels.alertname }}'
        text: '{{ range .Alerts }}{{ .Annotations.description }}{{ end }}'
```

---

## Monitoring Dashboard Setup

### Complete Stack

```yaml
# docker-compose.monitoring.yml
version: '3.8'

services:
  # Metrics
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus:/etc/prometheus
      - prometheus_data:/prometheus

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    volumes:
      - grafana_data:/var/lib/grafana
      - ./grafana:/etc/grafana/provisioning

  # Tracing
  jaeger:
    image: jaegertracing/all-in-one:latest
    ports:
      - "16686:16686"
      - "14268:14268"

  # Logging
  loki:
    image: grafana/loki:latest
    ports:
      - "3100:3100"
    volumes:
      - ./loki:/etc/loki
      - loki_data:/loki

  promtail:
    image: grafana/promtail:latest
    volumes:
      - /var/log:/var/log
      - ./promtail:/etc/promtail

  # Alerting
  alertmanager:
    image: prom/alertmanager:latest
    ports:
      - "9093:9093"
    volumes:
      - ./alertmanager:/etc/alertmanager

volumes:
  prometheus_data:
  grafana_data:
  loki_data:
```

---

## Testing Observability

### Verify Metrics

```typescript
// test/observability/metrics.spec.ts
describe('Metrics', () => {
  it('should expose Prometheus metrics', async () => {
    const response = await request(app.getHttpServer())
      .get('/metrics')
      .expect(200);

    expect(response.text).toContain('http_requests_total');
    expect(response.text).toContain('http_request_duration_seconds');
  });

  it('should increment request counter', async () => {
    const before = await getMetricValue('http_requests_total');
    
    await request(app.getHttpServer()).get('/users/me');
    
    const after = await getMetricValue('http_requests_total');
    expect(after).toBeGreaterThan(before);
  });
});
```

### Verify Tracing

```typescript
describe('Tracing', () => {
  it('should create spans for requests', async () => {
    const traceId = generateTraceId();
    
    await request(app.getHttpServer())
      .get('/users/me')
      .set('X-Trace-Id', traceId);

    // Query Jaeger API
    const traces = await jaegerClient.getTraces({ traceId });
    expect(traces).toHaveLength(1);
    expect(traces[0].spans).toContainEqual(
      expect.objectContaining({
        operationName: 'GET /users/me',
      })
    );
  });
});
```

### Verify Logging

```typescript
describe('Logging', () => {
  it('should log errors with context', async () => {
    const logSpy = jest.spyOn(logger, 'error');
    
    await request(app.getHttpServer())
      .get('/users/invalid-id')
      .expect(404);

    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('User not found'),
      expect.objectContaining({
        userId: 'invalid-id',
        context: 'UsersService',
      })
    );
  });
});
```

---

## Observability Checklist

### Development
- [ ] Metrics endpoint exposed
- [ ] Structured logging configured
- [ ] Trace context propagation
- [ ] Local Grafana dashboard
- [ ] Error tracking setup

### Staging
- [ ] All metrics flowing to Prometheus
- [ ] Traces visible in Jaeger
- [ ] Logs aggregated in Loki
- [ ] Alerts configured
- [ ] Dashboards created

### Production
- [ ] High-cardinality metrics limited
- [ ] Sampling configured (traces/logs)
- [ ] PII scrubbed from logs
- [ ] Alert fatigue prevented
- [ ] On-call runbooks ready
- [ ] SLO dashboards created

---

## Cost Optimization

### Self-Hosted (Cheapest)
- Prometheus + Grafana: Free
- Jaeger: Free
- Loki: Free
- **Total:** $0 (just infrastructure costs)

### Managed (Recommended)
- Datadog: $15/host/month
- Sentry: $26/month (team plan)
- **Total:** ~$150/month for 5 hosts

### Enterprise
- Datadog Pro: $31/host/month
- New Relic: $99/user/month
- **Total:** $500-1000/month

---

## Resources

- [Prometheus Documentation](https://prometheus.io/docs)
- [Grafana Documentation](https://grafana.com/docs)
- [OpenTelemetry Documentation](https://opentelemetry.io/docs)
- [Jaeger Documentation](https://www.jaegertracing.io/docs)
- [Sentry Documentation](https://docs.sentry.io)
- [Datadog APM](https://docs.datadoghq.com/tracing)
