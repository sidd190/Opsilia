# Week 1 Implementation - Issues Breakdown

**Sprint:** Week 1 of 2 (Days 1-7)  
**Goal:** Foundation + Core Features  
**Issues:** 30 tasks total

---

## Day 1: Setup & Infrastructure (6 issues)

### Issue #1: Docker Compose Setup

**Assignee:** Dev 1  
**Time:** 2 hours  
**Description:** Create docker-compose.yml with Postgres, Redis, Typesense, MailHog, MinIO  
**Acceptance:**

- [x] All services start with `docker-compose up -d`
- [x] Health checks passing
- [x] .env.example created

### Issue #2: Prisma Schema - Core Models

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** Define User, Company, Project, Job, Application models  
**Acceptance:**

- [x] Schema includes both developer and employer models
- [x] Relationships defined
- [x] Enums for roles (DEVELOPER, EMPLOYER, ADMIN)
- [x] Migration created

### Issue #3: NestJS Project Setup

**Assignee:** Dev 1  
**Time:** 2 hours  
**Description:** Initialize NestJS in apps/api with module structure  
**Acceptance:**

- [x] Project runs on port 3001
- [x] Swagger configured
- [x] Health check endpoint working

### Issue #4: Next.js Project Setup

**Assignee:** Dev 2  
**Time:** 2 hours  
**Description:** Initialize Next.js 15 in apps/web with App Router  
**Acceptance:**

- [x] Project runs on port 3000
- [x] Tailwind configured
- [x] Basic layout created

### Issue #5: CI/CD Pipeline

**Assignee:** Dev 2  
**Time:** 2 hours  
**Description:** GitHub Actions for lint, test, build  
**Acceptance:**

- [x] Runs on PR and push to develop
- [x] Linting passes
- [x] Type checking passes

### Issue #6: Shared Packages Setup

**Assignee:** Dev 2  
**Time:** 1 hour  
**Description:** Initialize @repo/types, @repo/utils, @repo/validators  
**Acceptance:**

- [x] Package.json files created
- [x] Basic exports working
- [x] Imported in apps

---

## Day 2-3: Authentication & Users (8 issues)

### Issue #7: Auth Module - JWT Service

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** JWT token generation, validation, refresh tokens  
**Acceptance:**

- [x] Generate access token (15min expiry)
- [x] Generate refresh token (7d expiry)
- [x] Token validation middleware
- [x] Unit tests

### Issue #8: Auth Module - GitHub OAuth

**Assignee:** Dev 1  
**Time:** 4 hours  
**Description:** GitHub OAuth flow for developers  
**Acceptance:**

- [x] OAuth callback endpoint
- [x] Token exchange
- [x] User creation/update
- [x] Store GitHub token for sync

### Issue #9: Auth Module - Password Auth

**Assignee:** Dev 1  
**Time:** 2 hours  
**Description:** Email/password login for employers  
**Acceptance:**

- [x] Password hashing (bcrypt)
- [x] Login endpoint
- [x] Register endpoint
- [x] Password validation

### Issue #10: Users API - Developer Profile

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** CRUD endpoints for developer profiles  
**Acceptance:**

- [ ] GET /users/:id
- [ ] PUT /users/:id
- [ ] Profile includes GitHub stats placeholder
- [ ] Integration tests

### Issue #11: Users API - Company Profile

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** CRUD endpoints for company profiles  
**Acceptance:**

- [ ] GET /companies/:id
- [ ] PUT /companies/:id
- [ ] POST /companies (registration)
- [ ] Integration tests

### Issue #12: Auth UI - Login/Signup Pages

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Login and signup pages for both user types  
**Acceptance:**

- [x] /login page with email/password
- [x] /signup page with role selection (Developer/Employer)
- [x] GitHub OAuth button for developers
- [x] Form validation with Zod
- [x] Error handling

### Issue #13: Auth Context & Protected Routes

**Assignee:** Dev 2  
**Time:** 3 hours  
**Description:** Auth context provider and middleware  
**Acceptance:**

- [x] AuthProvider with user state
- [x] useAuth hook
- [x] Middleware for protected routes
- [x] Redirect logic

### Issue #14: Design System - Core Components

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Button, Input, Card, Modal components  
**Acceptance:**

- [x] Button with variants (primary, secondary, ghost)
- [x] Input with validation states
- [x] Card component
- [x] Modal component
- [x] Storybook stories for each

---

## Day 4-5: Core Features (8 issues)

### Issue #15: Projects API - CRUD

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** Project management for developers  
**Acceptance:**

- [ ] POST /projects
- [ ] GET /projects (list with filters)
- [ ] GET /projects/:id
- [ ] PUT /projects/:id
- [ ] DELETE /projects/:id

### Issue #16: Jobs API - CRUD

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** Job posting for employers  
**Acceptance:**

- [ ] POST /jobs (employer only)
- [ ] GET /jobs (list with filters)
- [ ] GET /jobs/:id
- [ ] PUT /jobs/:id
- [ ] DELETE /jobs/:id

### Issue #17: GitHub Sync Worker - Basic

**Assignee:** Dev 1  
**Time:** 4 hours  
**Description:** BullMQ worker to fetch GitHub stats  
**Acceptance:**

- [ ] Worker processor created
- [ ] Fetch user repos, commits, PRs
- [ ] Store in database
- [ ] Rate limit handling (basic)
- [ ] Job retry logic

### Issue #18: Applications API

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** Job application system  
**Acceptance:**

- [ ] POST /applications (developer applies to job)
- [ ] GET /applications (list for user)
- [ ] GET /jobs/:id/applications (employer views)
- [ ] PATCH /applications/:id/status (employer updates)

### Issue #19: Projects UI - List & Detail

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Projects pages for developers  
**Acceptance:**

- [ ] /projects page with grid/list view
- [ ] /projects/:id detail page
- [ ] /projects/new create page
- [ ] Filters (language, status)
- [ ] Responsive design

### Issue #20: Jobs UI - List & Detail

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Jobs pages for both user types  
**Acceptance:**

- [ ] /jobs page with list view
- [ ] /jobs/:id detail page
- [ ] /jobs/new create page (employer only)
- [ ] Filters (location, skills, salary)
- [ ] Apply button (developer only)

### Issue #21: Landing Page

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Homepage with hero and features  
**Acceptance:**

- [ ] Hero section
- [ ] Features showcase
- [ ] CTA buttons (For Developers / For Employers)
- [ ] Stats counter
- [ ] Responsive design

### Issue #22: Navigation & Layout

**Assignee:** Dev 2  
**Time:** 3 hours  
**Description:** Header, footer, sidebar components  
**Acceptance:**

- [ ] Header with navigation
- [ ] Different nav for Developer/Employer
- [ ] Footer with links
- [ ] Mobile responsive menu

---

## Day 6-7: Search & AI Foundation (8 issues)

### Issue #23: Typesense Setup

**Assignee:** Dev 1  
**Time:** 2 hours  
**Description:** Configure Typesense collections  
**Acceptance:**

- [x] Users collection schema
- [x] Jobs collection schema
- [x] Projects collection schema
- [x] Test indexing working

### Issue #24: Search API - Users

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** Search developers endpoint  
**Acceptance:**

- [ ] GET /search/users?q=&skills=&location=
- [ ] Typesense integration
- [ ] Faceted filters
- [ ] Pagination

### Issue #25: Search API - Jobs

**Assignee:** Dev 1  
**Time:** 3 hours  
**Description:** Search jobs endpoint  
**Acceptance:**

- [ ] GET /search/jobs?q=&skills=&location=
- [ ] Typesense integration
- [ ] Salary range filter
- [ ] Pagination

### Issue #26: Embeddings Service - Setup

**Assignee:** Dev 1  
**Time:** 4 hours  
**Description:** OpenAI embeddings integration  
**Acceptance:**

- [ ] OpenAI client configured
- [ ] Generate embeddings for user profiles
- [ ] Generate embeddings for job descriptions
- [ ] Store in database (vector column)
- [ ] Batch processing

### Issue #27: Matching Service - Basic Algorithm

**Assignee:** Dev 1  
**Time:** 4 hours  
**Description:** Simple matching algorithm  
**Acceptance:**

- [ ] Calculate skill match score
- [ ] Calculate experience match score
- [ ] Combine scores with weights
- [ ] Return top 10 matches
- [ ] Cache results in Redis

### Issue #28: Search UI - Developers

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Search page for employers to find developers  
**Acceptance:**

- [ ] /search/developers page
- [ ] Search bar with autocomplete
- [ ] Filters (skills, location, experience)
- [ ] Results grid with cards
- [ ] Pagination

### Issue #29: Search UI - Jobs

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Search page for developers to find jobs  
**Acceptance:**

- [ ] /search/jobs page
- [ ] Search bar with autocomplete
- [ ] Filters (skills, location, salary, remote)
- [ ] Results list with cards
- [ ] Save job functionality

### Issue #30: Dashboard - Basic

**Assignee:** Dev 2  
**Time:** 4 hours  
**Description:** Dashboard for both user types  
**Acceptance:**

- [ ] /dashboard route
- [ ] Developer dashboard: stats, recent projects, job matches
- [ ] Employer dashboard: posted jobs, applications, candidate matches
- [ ] Quick actions
- [ ] Responsive design

---

## Issue Labels

Use these labels in GitHub:

- `backend` - Backend/API work
- `frontend` - Frontend/UI work
- `database` - Database/Prisma work
- `ai-ml` - AI/ML/LLM features
- `infra` - Infrastructure/DevOps
- `blocked` - Blocked on something
- `needs-review` - Ready for review
- `priority-high` - Must complete this week
- `priority-medium` - Should complete this week
- `priority-low` - Nice to have

---

## Assignment Strategy

### Dev 1 (Backend Focus) - 15 issues

- Issues: #1, #2, #3, #7, #8, #9, #10, #11, #15, #16, #17, #18, #23, #24, #25, #26, #27

### Dev 2 (Frontend Focus) - 15 issues

- Issues: #4, #5, #6, #12, #13, #14, #19, #20, #21, #22, #28, #29, #30

---

## Daily Targets

**Day 1:** Issues #1-6 (Setup)  
**Day 2:** Issues #7-11 (Auth backend)  
**Day 3:** Issues #12-14 (Auth frontend)  
**Day 4:** Issues #15-18 (Core APIs)  
**Day 5:** Issues #19-22 (Core UI)  
**Day 6:** Issues #23-27 (Search & AI)  
**Day 7:** Issues #28-30 (Search UI & Dashboard)

---

## Success Criteria

By end of Week 1:

- [ ] All 30 issues closed
- [ ] Auth working (both user types)
- [ ] Projects & Jobs CRUD working
- [ ] Basic search working
- [ ] Landing page + 5 core pages live
- [ ] GitHub sync working
- [ ] Embeddings generated
- [ ] Basic matching algorithm working

---

## Blockers & Dependencies

**Dependencies:**

- #12 depends on #7, #8, #9 (Auth UI needs Auth API)
- #19 depends on #15 (Projects UI needs Projects API)
- #20 depends on #16 (Jobs UI needs Jobs API)
- #26 depends on #10, #11 (Embeddings need user/company data)
- #27 depends on #26 (Matching needs embeddings)
- #28 depends on #24 (Search UI needs Search API)
- #29 depends on #25 (Jobs search UI needs Jobs search API)

**Mitigation:**

- Use mock data for frontend while waiting for APIs
- Backend dev prioritizes API endpoints first
- Frontend dev builds components in parallel

---

## Next Week Preview

**Week 2 Focus:**

- LLM features (job description generation, resume enhancement)
- Advanced matching with vector similarity
- Employer ATS features
- Developer portfolio builder
- Real-time notifications
- Testing & deployment
- Launch! 🚀

---

**Start Date:** \***\*\_\_\_\*\***  
**End Date:** \***\*\_\_\_\*\***  
**Status:** 🚧 In Progress

**Track progress:** [GitHub Project Board](https://github.com/sidd190/Opsilia/projects)
