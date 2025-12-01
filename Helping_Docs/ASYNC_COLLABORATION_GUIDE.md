# Async Collaboration Guide - 2 Week Sprint

**Timeline:** 14 days to MVP launch  
**Team:** 2 developers  
**Platform:** Two-sided marketplace (Developers + Employers)

## 🎯 Philosophy

**Both of you will work on everything**, but **never on the same task at the same time**. This guide ensures you can work asynchronously without conflicts while maintaining high velocity.

**Core Principle:** One person owns a task until it's merged. The other person picks a different task.

---

## 🏗️ Platform Architecture

### Two-Sided Platform

**Developer Side:**

- Profile with GitHub/LeetCode stats
- Portfolio builder
- Project showcase
- AI-powered skill matching
- Job recommendations (LLM-based)
- Application tracking

**Employer Side:**

- Company profile
- Job posting with requirements
- AI-powered candidate search
- Smart filtering & matching
- Applicant tracking system (ATS)
- Interview scheduling

### AI/LLM Layer

**Recommendation Engine:**

- Developer → Job matching (embeddings + scoring)
- Employer → Candidate matching (semantic search)
- Skill gap analysis
- Resume parsing & enhancement

**LLM Features:**

- Job description generation
- Resume improvement suggestions
- Interview question generation
- Skill assessment recommendations

**Tech Stack:**

- **Embeddings:** OpenAI text-embedding-3-small
- **Vector DB:** Pinecone / Weaviate
- **LLM:** OpenAI GPT-4 / Groq (LLaMA3)
- **Scoring:** Custom ML model (XGBoost)

---

## ⏱️ 2-Week Sprint Timeline

### Week 1: Foundation + Core Features (Days 1-7)

**Day 1:** Setup (Docker, DB, CI/CD)  
**Day 2-3:** Auth + Users (both sides)  
**Day 4-5:** Projects/Jobs CRUD + GitHub sync  
**Day 6-7:** Search + Basic UI

### Week 2: AI Features + Launch (Days 8-14)

**Day 8-9:** LLM integration + Matching engine  
**Day 10-11:** Employer portal + Developer portal  
**Day 12-13:** Testing + Deployment  
**Day 14:** Launch + Monitoring

**See [THIS_WEEK.md](./THIS_WEEK.md) for detailed Week 1 tasks (20-30 issues)**

---

## 📋 Work Coordination System

### GitHub Issues + Projects (Your Single Source of Truth)

**Setup:**

1. Create a GitHub Project board: "Opsilia Sprint"
2. Create columns: `Backlog` → `To Do` → `In Progress` → `Review` → `Done`
3. Create issues for every task (even small ones)
4. Use labels: `backend`, `frontend`, `database`, `infra`, `blocked`, `needs-discussion`

**How It Works:**

- **Before starting work:** Check GitHub Issues → Find unassigned task → Assign yourself → Move to "In Progress"
- **When blocked:** Add `blocked` label + comment what you need
- **When done:** Move to "Review" + Request review from partner
- **After merge:** Move to "Done"

---

## 🔄 Daily Async Workflow

### Morning Routine (5 minutes)

```bash
# 1. Pull latest changes
git checkout develop
git pull origin develop  # From https://github.com/sidd190/Opsilia.git

# 2. Check GitHub Issues
# - Look for tasks assigned to you
# - Check if partner needs help (blocked issues)
# - Pick next task if you're free

# 3. Update your status
# Comment on your current issue: "Starting work on [task]"
```

### During Work

```bash
# Work on your assigned task
# Commit frequently (small commits)
# Push to your feature branch
# Update issue with progress: "50% done - implemented X, working on Y"
```

### End of Day (5 minutes)

```bash
# 1. Push your work
git push origin feature/your-task

# 2. Update GitHub Issue
# - Add progress comment
# - Move to "Review" if ready
# - Mark blockers if any

# 3. Check partner's PRs
# - Review if requested
# - Leave feedback
```

---

## 🎯 Task Division Strategy

### Layer-Based Division (Prevents Conflicts)

Instead of dividing by "frontend vs backend", divide by **layers**:

#### ✅ Good Division (Async-Friendly)

**Vikram works on:**

- Database layer: Prisma schema changes, migrations
- API endpoints: `/users`, `/projects` routes
- Business logic: Hireability scoring algorithm

**Siddharth works on:**

- API client: Frontend API integration functions
- UI components: Button, Card, Form components
- Pages: Landing page, Projects list page

**Why this works:** Different files, no conflicts, can work simultaneously.

#### ❌ Bad Division (Causes Conflicts)

**Vikram:** "I'll do the Auth feature"
**Siddharth:** "I'll do the Auth feature too"

**Why this fails:** Both editing same files, merge conflicts, wasted time.

---

## 📦 Work Unit Breakdown

### What is a "Work Unit"?

A work unit is a **small, independent task** that:

- Takes 2-4 hours to complete
- Can be tested independently
- Doesn't block the other person
- Has clear acceptance criteria

### Examples of Good Work Units

#### Backend Work Units

1. **"Create User DTOs"** (2 hours)
   - Files: `apps/api/src/modules/users/dto/create-user.dto.ts`
   - No dependencies
   - Can be done independently

2. **"Implement User Service - Get User"** (3 hours)
   - Files: `apps/api/src/modules/users/users.service.ts` (one method)
   - Depends on: DTOs (already done)
   - Can be done independently

3. **"Add User Controller - GET /users/:id"** (2 hours)
   - Files: `apps/api/src/modules/users/users.controller.ts` (one endpoint)
   - Depends on: Service method (already done)
   - Can be done independently

#### Frontend Work Units

1. **"Create Button Component"** (2 hours)
   - Files: `packages/ui/src/button.tsx`
   - No dependencies
   - Can be done independently

2. **"Create API Client - Users"** (2 hours)
   - Files: `apps/web/lib/api/users.ts`
   - Depends on: Backend endpoint (already done)
   - Can be done independently

3. **"Build User Profile Page"** (4 hours)
   - Files: `apps/web/app/users/[id]/page.tsx`
   - Depends on: API client + Button component (already done)
   - Can be done independently

---

## 🗣️ Communication Points

### When to Sync (Required)

#### 1. **Daily Standup** (10 minutes, async via GitHub)

**Format:** Comment on pinned issue "# Daily Standup"

```
**Yesterday:**
- Completed: [Task #123] User DTOs
- Blocked on: Need API endpoint design decision

**Today:**
- Working on: [Task #124] User Service implementation
- Need help with: Nothing

**Blockers:**
- None / [Describe blocker]
```

**When:** End of your work day (so partner sees it next morning)

#### 2. **Design Decisions** (Sync Required)

**Create GitHub Discussion** for:

- API endpoint design
- Database schema changes
- Component API design
- Architecture decisions

**Format:**

```
## Decision: User Profile Endpoint Design

**Proposal:**
GET /users/:id returns:
- Basic info (name, email)
- Stats (commits, PRs)
- Projects list

**Questions:**
- Should we include private projects?
- Pagination for projects?

**Vikram's input:** [waiting]
**Siddharth's input:** [waiting]
```

**Rule:** Both must approve before implementation.

#### 3. **Blocked? Ask Immediately**

**If blocked for >30 minutes:**

1. Add `blocked` label to issue
2. Comment: "@siddharth / @vikram - Need help with [specific thing]"
3. Move to "Blocked" column
4. Pick another task while waiting

**Don't wait silently!**

#### 4. **PR Reviews** (Required Sync Point)

**When creating PR:**

- Tag partner: "@vikram please review"
- Add context: What changed, why, how to test
- Link related issues

**When reviewing:**

- Review within 24 hours
- Be constructive: "This looks good, but consider X"
- Approve or request changes with clear feedback

**Rule:** No merging your own PRs. Partner must approve.

---

## 🚫 Conflict Prevention Rules

### Rule 1: One Person Per File

**If Vikram is working on `users.service.ts`:**

- Siddharth should NOT touch `users.service.ts`
- Siddharth CAN work on `users.controller.ts` (different file)
- Siddharth CAN work on frontend user components (different area)

### Rule 2: Database Schema Changes = Sync Required

**Before changing Prisma schema:**

1. Create GitHub Discussion: "Schema Change: Add User.bio field"
2. Both approve
3. One person implements (assign issue)
4. Other person reviews migration

**Why:** Schema changes affect both of you.

### Rule 3: API Contract Changes = Sync Required

**Before changing API endpoints:**

1. Update OpenAPI spec first (if exists)
2. Create GitHub Discussion: "API Change: GET /users response"
3. Both approve
4. Implement backend first
5. Then implement frontend

**Why:** Frontend depends on backend API.

### Rule 4: Shared Package Changes = Sync Required

**Before changing `@repo/types` or `@repo/core`:**

1. Create GitHub Discussion
2. Both approve
3. One person implements
4. Other person reviews

**Why:** These affect multiple apps.

---

## 📅 Weekly Planning Session (30 minutes)

**When:** Every Monday (or start of week)

**Format:** Video call or async GitHub Discussion

**Agenda:**

1. **Review last week:** What got done, what didn't
2. **Plan this week:** Pick 5-10 tasks from backlog
3. **Assign tasks:** "I'll take tasks #123, #124, #125"
4. **Identify dependencies:** "Task #126 depends on #123"
5. **Set priorities:** "Must finish #123 before Friday"

**Output:** Updated GitHub Project board with assigned tasks

---

## 🎨 Feature Implementation Flow (Example)

### Example: "User Profile Feature"

#### Step 1: Planning (Both Together - 30 min)

**GitHub Discussion:** "User Profile Feature Design"

**Decisions:**

- Backend: `GET /users/:id` returns user + stats
- Frontend: Profile page at `/users/[id]`
- Components needed: UserCard, StatsGrid

**Create Issues:**

- #123: Backend - User Profile Endpoint
- #124: Backend - User Stats Calculation
- #125: Frontend - UserCard Component
- #126: Frontend - User Profile Page
- #127: Frontend - API Client for User Profile

#### Step 2: Implementation (Async)

**Vikram picks:** #123 (Backend endpoint)
**Siddharth picks:** #125 (UserCard component)

**Why this works:**

- Different files
- No dependencies between them
- Can work simultaneously

**Vikram's work:**

```bash
# Assigns #123 to self
# Creates branch: feature/user-profile-endpoint
# Implements GET /users/:id
# Writes tests
# Creates PR
```

**Siddharth's work:**

```bash
# Assigns #125 to self
# Creates branch: feature/user-card-component
# Creates UserCard component
# Writes Storybook story
# Creates PR
```

#### Step 3: Review & Merge

**Vikram's PR gets reviewed by Siddharth → Merged**
**Siddharth's PR gets reviewed by Vikram → Merged**

#### Step 4: Next Tasks

**Now Siddharth can work on:** #127 (API Client) - depends on #123
**Vikram can work on:** #124 (User Stats) - independent

**Continue until feature complete!**

---

## 🔀 Git Workflow

### Branch Naming Convention

```
feature/[issue-number]-[short-description]
fix/[issue-number]-[short-description]
refactor/[issue-number]-[short-description]
```

**Examples:**

- `feature/123-user-profile-endpoint`
- `fix/124-user-card-styling`
- `refactor/125-api-client-types`

### Commit Convention

```
[type](scope): description

Types: feat, fix, refactor, test, docs, chore
Scope: users, auth, projects, ui, api
```

**Examples:**

- `feat(users): add GET /users/:id endpoint`
- `fix(ui): correct UserCard spacing`
- `test(users): add user service tests`

### PR Template

```markdown
## Description

Closes #[issue-number]

## Changes

- Added X
- Fixed Y
- Refactored Z

## Testing

- [ ] Unit tests added
- [ ] Tested locally
- [ ] No breaking changes

## Screenshots (if UI changes)

[Add screenshots]

## Checklist

- [ ] Code follows style guide
- [ ] Self-reviewed
- [ ] Documentation updated
- [ ] Tests passing
```

---

## 🚨 Conflict Resolution

### If You Both Pick the Same Task

**Scenario:** Both assign issue #123 to yourselves

**Solution:**

1. First person to assign wins (check timestamps)
2. Other person picks different task
3. Comment: "I see @vikram already started this, I'll take #124 instead"

### If Merge Conflicts Occur

**Scenario:** Both edited same file

**Prevention:** Shouldn't happen if following rules, but if it does:

**Solution:**

1. Person who created PR first wins
2. Other person rebases their branch:
   ```bash
   git checkout feature/my-branch
   git pull origin develop
   git rebase develop
   # Resolve conflicts
   git push --force-with-lease
   ```

### If You Need Same Dependency

**Scenario:** Both need database schema change

**Solution:**

1. Create GitHub Discussion immediately
2. Both discuss and agree
3. One person implements (assign issue)
4. Other person waits or picks different task
5. After merge, other person can continue

---

## 📊 Progress Tracking

### GitHub Project Board Columns

1. **Backlog:** All tasks (prioritized)
2. **To Do:** Tasks ready to work on
3. **In Progress:** Currently being worked on (max 2 per person)
4. **Review:** PR created, waiting for review
5. **Blocked:** Waiting on something
6. **Done:** Merged and complete

### Weekly Retrospective (30 min)

**Every Friday:**

**Format:** GitHub Discussion

**Questions:**

1. What went well this week?
2. What slowed us down?
3. What should we change?
4. What are we proud of?

**Output:** Action items for next week

---

## 🎯 Task Assignment Examples

### Week 1: Foundation Phase

#### Monday Planning

**Vikram's tasks:**

- #1: Setup Prisma schema (4 hours)
- #2: Create User model (2 hours)
- #3: Setup NestJS project (2 hours)

**Siddharth's tasks:**

- #4: Setup Next.js project (2 hours)
- #5: Create Button component (2 hours)
- #6: Setup Tailwind config (1 hour)

**Why this works:** Different areas, no conflicts.

#### Tuesday Work

**Vikram:** Working on #1 (Prisma schema)
**Siddharth:** Working on #4 (Next.js setup)

**No conflicts!**

#### Wednesday Work

**Vikram:** Finishes #1, starts #2 (User model)
**Siddharth:** Finishes #4, starts #5 (Button component)

**Still no conflicts!**

### Week 2: Auth Module

#### Monday Planning

**Vikram's tasks:**

- #10: JWT authentication service (4 hours)
- #11: Auth controller endpoints (3 hours)
- #12: Password hashing (2 hours)

**Siddharth's tasks:**

- #13: Login page UI (3 hours)
- #14: Signup page UI (3 hours)
- #15: Auth API client (2 hours)

**Dependencies:**

- #15 depends on #10 (needs auth endpoints)

**Plan:** Vikram finishes #10 first, then Siddharth does #15

---

## 💡 Pro Tips

### Tip 1: Work in Small Batches

**Don't:** "I'll do the entire Auth module"
**Do:** "I'll do JWT token generation (2 hours)"

**Why:** Smaller tasks = faster reviews = less blocking

### Tip 2: Create Issues for Everything

**Even small tasks:**

- "Add error handling to UserService.getUser"
- "Fix Button component spacing"
- "Add loading state to LoginForm"

**Why:** Clear ownership, no confusion

### Tip 3: Update Issues Frequently

**Comment on your issue:**

- "Starting work"
- "50% done - implemented X"
- "Blocked on Y"
- "Ready for review"

**Why:** Partner knows your status without asking

### Tip 4: Review PRs Daily

**Check GitHub notifications:**

- Review partner's PRs within 24 hours
- Don't let PRs sit for days

**Why:** Keeps momentum going

### Tip 5: Pair When Stuck

**If blocked >2 hours:**

- Jump on a call
- Screen share
- Solve together
- Document solution

**Why:** Faster than async debugging

---

## 📞 Communication Channels

### GitHub (Primary)

**Use for:**

- Task tracking (Issues)
- Code reviews (PRs)
- Design decisions (Discussions)
- Daily standups (Issue comments)
- Documentation (Wiki)

### Chat (Secondary - Discord/Slack)

**Use for:**

- Quick questions ("Where is the User model?")
- Urgent blockers ("API is down!")
- Pair programming sessions
- Casual check-ins

**Don't use for:**

- Task assignments (use GitHub)
- Design decisions (use Discussions)
- Long discussions (use GitHub)

### Video Calls (As Needed)

**Use for:**

- Weekly planning (30 min)
- Design discussions (when async is slow)
- Debugging sessions (when stuck)
- Retrospectives (30 min)

---

## ✅ Quick Reference Checklist

### Before Starting Work

- [ ] Pull latest `develop` branch
- [ ] Check GitHub Issues for available tasks
- [ ] Assign task to yourself
- [ ] Move task to "In Progress"
- [ ] Comment: "Starting work on [task]"

### During Work

- [ ] Commit frequently (small commits)
- [ ] Push to your feature branch
- [ ] Update issue with progress
- [ ] Ask for help if blocked >30 min

### Before Creating PR

- [ ] All tests passing
- [ ] Code follows style guide
- [ ] Self-reviewed
- [ ] Documentation updated
- [ ] Issue updated with progress

### After PR Created

- [ ] Tag partner for review
- [ ] Add clear description
- [ ] Link related issues
- [ ] Move issue to "Review"

### When Reviewing PR

- [ ] Review within 24 hours
- [ ] Leave constructive feedback
- [ ] Approve or request changes
- [ ] Test locally if needed

---

## 🎓 Example Week Schedule

### Monday

**Morning (Vikram):**

- Pull latest changes
- Check GitHub Issues
- Assign #123 to self
- Start working on User DTOs

**Morning (Siddharth):**

- Pull latest changes
- Check GitHub Issues
- Assign #124 to self
- Start working on Button component

**Evening:**

- Both push their work
- Update issues
- Review each other's PRs (if any)

### Tuesday

**Morning (Vikram):**

- Review Siddharth's PR from yesterday
- Continue on #123
- Finish User DTOs
- Create PR

**Morning (Siddharth):**

- Review Vikram's PR
- Continue on #124
- Finish Button component
- Create PR

**Evening:**

- Both merge PRs
- Pick next tasks
- Update project board

### Wednesday-Friday

**Repeat pattern:**

- Work on assigned tasks
- Review PRs daily
- Update issues
- No conflicts!

---

## 🚀 Getting Started (This Week)

### Step 0: Repository Setup (One-time)

**Repository:** [https://github.com/sidd190/Opsilia.git](https://github.com/sidd190/Opsilia.git)

**Initial Setup:**

```bash
# Clone repository
git clone https://github.com/sidd190/Opsilia.git
cd Opsilia

# Create develop branch (if not exists)
git checkout -b develop
git push -u origin develop

# Verify you can pull/push
git pull origin develop
```

**Both of you should:**

- Have access to the repository
- Be able to create branches and push
- Have GitHub notifications enabled

### Step 1: Setup GitHub Project (30 min)

1. Create GitHub Project: "Opsilia Sprint"
2. Create columns: Backlog, To Do, In Progress, Review, Blocked, Done
3. Create issues from CHANGELOG.md (Week 1-2 tasks)
4. Assign initial tasks

### Step 2: First Task Assignment (15 min)

**Vikram picks:** Database schema setup
**Siddharth picks:** Next.js project setup

**Why:** Different areas, no conflicts

### Step 3: Start Working!

Follow the daily workflow above.

---

## 📝 Template: Daily Standup Comment

```markdown
## Daily Standup - [Date]

**Yesterday:**

- ✅ Completed: [Task #123] User DTOs
- 🔄 In Progress: [Task #124] User Service

**Today:**

- 🎯 Working on: [Task #124] User Service - Get User method
- ⏱️ Estimated: 3 hours

**Blockers:**

- None

**Notes:**

- PR #45 ready for review @siddharth
```

---

## 🎯 Success Metrics

**Track weekly:**

- Tasks completed
- PRs merged
- Time to review (target: <24 hours)
- Conflicts avoided (target: 0)
- Blockers resolved quickly

**Goal:** Both of you productive, no conflicts, fast iteration!

---

## 🆘 Emergency Protocol

**If something breaks production:**

1. Jump on call immediately
2. Fix together
3. Document what happened
4. Create issue to prevent recurrence

**If you can't reach partner:**

1. Check GitHub activity (last commit time)
2. Leave detailed comment
3. Make best decision
4. Document in PR description

---

## 📚 Related Documents

- [FOUNDING_ENGINEER_GUIDE.md](./FOUNDING_ENGINEER_GUIDE.md) - Technical roadmap
- [CHANGELOG.md](./CHANGELOG.md) - Task checklist
- [BACKEND.md](./BACKEND.md) - Backend implementation guide
- [FRONTEND.md](./FRONTEND.md) - Frontend implementation guide

---

**Remember:** The goal is to maximize productivity while working async. When in doubt, communicate more, not less!

**Good luck building Opsilia! 🚀**

---

## 🤖 AI/LLM Implementation Plan

### Week 1: Foundation (Days 6-7)

**Embeddings Setup:**

- OpenAI text-embedding-3-small integration
- Generate embeddings for user profiles
- Generate embeddings for job descriptions
- Store vectors in database (pgvector extension)

**Basic Matching:**

- Skill-based scoring algorithm
- Experience level matching
- Location preferences
- Combine scores with weights

### Week 2: Advanced AI (Days 8-10)

**Vector Similarity Search:**

- Semantic job matching using embeddings
- Cosine similarity calculation
- Hybrid search (keyword + semantic)
- Re-ranking with business rules

**LLM Features (GPT-4/Groq):**

- Job description generation from requirements
- Resume enhancement suggestions
- Skill gap analysis
- Interview question generation
- Cover letter assistance

**Implementation:**

```typescript
// Matching service architecture
class MatchingService {
  // 1. Quick filter (Typesense)
  async quickFilter(criteria) {
    return await typesense.search({
      q: criteria.skills,
      filter_by: `location:${criteria.location}`,
    });
  }

  // 2. Semantic matching (embeddings)
  async semanticMatch(jobEmbedding, candidates) {
    return await vectorDB.similaritySearch(jobEmbedding, {
      limit: 100,
      threshold: 0.7,
    });
  }

  // 3. Score & rank
  async scoreAndRank(candidates, job) {
    return candidates
      .map((c) => ({
        ...c,
        score: this.calculateScore(c, job),
      }))
      .sort((a, b) => b.score - a.score);
  }

  // 4. LLM enhancement
  async enhanceWithLLM(matches) {
    return await Promise.all(
      matches.map(async (m) => ({
        ...m,
        reasoning: await llm.explain(m.candidate, m.job),
      })),
    );
  }
}
```

**API Endpoints:**

- `POST /ai/match` - Get job matches for developer
- `POST /ai/candidates` - Get candidate matches for job
- `POST /ai/enhance-resume` - LLM resume suggestions
- `POST /ai/generate-job-description` - LLM job description
- `POST /ai/skill-gap` - Analyze skill gaps

**Cost Optimization:**

- Cache embeddings (don't regenerate)
- Batch LLM requests
- Use Groq for fast, cheap inference
- Rate limit AI features per user tier

---

## 📊 Work Tracking

**See [THIS_WEEK.md](../THIS_WEEK.md) for:**

- 30 detailed issues for Week 1
- Day-by-day breakdown
- Assignment strategy
- Dependencies map

**GitHub Project Board:**

- Create issues from THIS_WEEK.md
- Assign to yourself before starting
- Update progress daily
- Review PRs within 24 hours

---

**Ready to start? Go to [THIS_WEEK.md](../THIS_WEEK.md) and pick your first issue! 🚀**
