# Frontend Integration Guide

## Complete API Documentation & System Architecture

### 🎯 Overview

This guide provides comprehensive documentation for integrating with the Opsilia backend system, including APIs, workers, database optimizations, and monitoring capabilities.

---

## 🏗️ System Architecture

### High-Level Architecture

```
Frontend (Next.js) ↔ API Gateway ↔ Database (PostgreSQL)
                                 ↔ Workers (Background Processing)
                                 ↔ Redis (Caching & Queues)
```

### Component Breakdown

- **API Layer**: RESTful endpoints for frontend communication
- **Worker System**: Background job processing for GitHub/LeetCode sync
- **Database**: PostgreSQL with optimized queries and indexing
- **Caching**: Multi-level Redis caching for performance
- **Queue System**: BullMQ for reliable job processing

---

## 🔌 API Endpoints

### Authentication Endpoints

#### POST `/auth/register`

Register a new user account.

**Request Body:**

```typescript
{
  email: string;
  password: string;
  name: string;
  role: "DEVELOPER" | "EMPLOYER";
}
```

**Response:**

```typescript
{
  success: boolean;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  }
  token: string;
}
```

#### POST `/auth/login`

Authenticate user and get access token.

**Request Body:**

```typescript
{
  email: string;
  password: string;
}
```

**Response:**

```typescript
{
  success: boolean;
  user: UserProfile;
  token: string;
}
```

#### POST `/auth/connect-platforms`

Connect GitHub and LeetCode accounts.

**Request Body:**

```typescript
{
  githubUsername?: string;
  leetcodeUsername?: string;
  githubToken?: string; // Optional OAuth token
}
```

**Response:**

```typescript
{
  success: boolean;
  message: string;
  syncStatus: {
    github: "pending" | "processing" | "completed" | "failed";
    leetcode: "pending" | "processing" | "completed" | "failed";
  }
}
```

### Dashboard Endpoints

#### GET `/dashboard/profile`

Get user's complete profile with scores and statistics.

**Headers:**

```
Authorization: Bearer <token>
```

**Response:**

```typescript
{
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
    githubUsername?: string;
    leetcodeUsername?: string;
  };
  profile: {
    title?: string;
    experience?: number;
    skills: string[];
    languages: string[];
    githubScore: number;
    leetcodeScore: number;
    combinedScore: number;
    leaderboardRank?: number;
    githubRank?: number;
    leetcodeRank?: number;
    lastAnalyzedAt?: Date;
  };
  stats: {
    totalActivities: number;
    last24Hours: number;
    last7Days: number;
    last30Days: number;
    byPlatform: {
      github: number;
      leetcode: number;
    };
  };
}
```

#### GET `/dashboard/activities`

Get user's recent activities with pagination.

**Query Parameters:**

- `page?: number` (default: 1)
- `limit?: number` (default: 20)
- `platform?: 'github' | 'leetcode'`
- `category?: string`

**Response:**

```typescript
{
  activities: Array<{
    id: string;
    platform: "github" | "leetcode";
    type: string;
    title: string;
    description: string;
    url?: string;
    timestamp: Date;
    score: number;
    category: string;
    difficulty?: "easy" | "medium" | "hard";
    tags: string[];
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  }
}
```

#### GET `/dashboard/analytics`

Get detailed analytics and insights.

**Response:**

```typescript
{
  dailyStats: Array<{
    date: string;
    count: number;
    score: number;
  }>;
  weeklyStats: Array<{
    week: string;
    count: number;
    score: number;
  }>;
  monthlyStats: Array<{
    month: string;
    count: number;
    score: number;
  }>;
  streakData: {
    currentStreak: number;
    longestStreak: number;
    streakDates: string[];
  };
  topCategories: Array<{
    category: string;
    count: number;
  }>;
}
```

### Leaderboard Endpoints

#### GET `/leaderboard`

Get paginated leaderboard with optional user context.

**Query Parameters:**

- `page?: number` (default: 1)
- `limit?: number` (default: 20)
- `userId?: string` (to get user's rank)

**Response:**

```typescript
{
  entries: Array<{
    userId: string;
    name: string;
    githubUsername?: string;
    leetcodeUsername?: string;
    combinedScore: number;
    githubScore: number;
    leetcodeScore: number;
    rank: number;
    avatar?: string;
  }>;
  totalUsers: number;
  lastUpdated: Date;
  userRank?: number; // If userId provided
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
  };
}
```

#### GET `/leaderboard/around/:userId`

Get leaderboard entries around a specific user.

**Query Parameters:**

- `context?: number` (default: 10) - Users above/below

**Response:**

```typescript
{
  entries: LeaderboardEntry[];
  userRank: number;
  context: number;
}
```

### Sync Endpoints

#### POST `/sync/trigger`

Manually trigger sync for user's platforms.

**Request Body:**

```typescript
{
  platforms: Array<'github' | 'leetcode'>;
  priority?: 'low' | 'normal' | 'high';
}
```

**Response:**

```typescript
{
  success: boolean;
  jobIds: {
    github?: string;
    leetcode?: string;
  };
  estimatedCompletion: Date;
}
```

#### GET `/sync/status`

Get current sync status for user.

**Response:**

```typescript
{
  github: {
    status: 'idle' | 'queued' | 'processing' | 'completed' | 'failed';
    lastSync?: Date;
    nextSync?: Date;
    progress?: number; // 0-100
  };
  leetcode: {
    status: 'idle' | 'queued' | 'processing' | 'completed' | 'failed';
    lastSync?: Date;
    nextSync?: Date;
    progress?: number;
  };
  score: {
    status: 'idle' | 'queued' | 'processing' | 'completed' | 'failed';
    lastCalculation?: Date;
  };
}
```

---

## 🔄 User Flow Integration

### 1. User Registration & Onboarding

```typescript
// Step 1: Register user
const registerResponse = await fetch("/api/auth/register", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    email: "user@example.com",
    password: "securepassword",
    name: "John Doe",
    role: "DEVELOPER",
  }),
});

// Step 2: Connect platforms
const connectResponse = await fetch("/api/auth/connect-platforms", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    githubUsername: "johndoe",
    leetcodeUsername: "john_leetcode",
  }),
});

// Step 3: Monitor sync status
const statusResponse = await fetch("/api/sync/status", {
  headers: { Authorization: `Bearer ${token}` },
});
```

### 2. Dashboard Data Loading

```typescript
// Load complete dashboard data
const loadDashboard = async () => {
  const [profile, activities, analytics] = await Promise.all([
    fetch("/api/dashboard/profile", {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json()),

    fetch("/api/dashboard/activities?page=1&limit=10", {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json()),

    fetch("/api/dashboard/analytics", {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json()),
  ]);

  return { profile, activities, analytics };
};
```

### 3. Leaderboard Integration

```typescript
// Load leaderboard with user context
const loadLeaderboard = async (page = 1, userId?: string) => {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: "20",
    ...(userId && { userId }),
  });

  const response = await fetch(`/api/leaderboard?${params}`);
  return response.json();
};

// Polling for leaderboard updates (current implementation)
const pollLeaderboard = () => {
  setInterval(async () => {
    const updated = await fetch("/api/leaderboard");
    const data = await updated.json();
    // Update leaderboard state
  }, 30000); // Poll every 30 seconds
};
```

---

## ⚡ Performance Optimizations

### Caching Strategy

The system implements multi-level caching:

1. **Redis Cache**:
   - Leaderboard data: 15 minutes TTL
   - User ranks: 30 minutes TTL
   - Profile data: 1 hour TTL

2. **Database Optimizations**:
   - **Comprehensive Indexing**: All critical queries use optimized indexes
   - **Composite Indexes**: Multi-column indexes for complex leaderboard queries
   - **Connection Pooling**: Efficient database connection management
   - **Batch Operations**: Bulk updates for improved performance

   **Performance Guarantees for Frontend:**
   - Leaderboard API: <10ms response time
   - User Profile API: <5ms response time
   - Activity Feed API: <5ms response time
   - Search/Filter APIs: <10ms response time
   - Connection pooling

3. **Frontend Recommendations**:

   ```typescript
   // Use SWR or React Query for caching
   import useSWR from "swr";

   const { data, error } = useSWR("/api/dashboard/profile", fetcher, {
     refreshInterval: 300000, // 5 minutes
     revalidateOnFocus: false,
   });
   ```

### Response Times

- **Cached data**: <100ms
- **Fresh data**: <500ms
- **Complex queries**: <1s
- **Background jobs**: Async (1-5 minutes)

### Production Scaling & Data Fetching

#### Current Development Limitations

- **GitHub API**: Single token (5000 requests/hour) limits concurrent processing
- **Success Rates**: 40% GitHub, 48% LeetCode due to rate limiting
- **User Processing**: ~60% overall completion rate in development

#### Production Scaling Solutions

**Token Pool Strategy:**

- Multiple GitHub tokens (10-20 recommended)
- 50,000-100,000 requests/hour capacity
- Automatic token rotation prevents exhaustion
- Can process 1000+ users simultaneously

**Infrastructure Scaling:**

- Larger servers handle more concurrent processing
- Better network connectivity reduces scraping failures
- Load balancing across multiple worker instances

**Expected Production Performance:**

- **GitHub**: 95%+ success rate with token pool
- **LeetCode**: 85%+ success rate with better infrastructure
- **Overall**: 90%+ user data completion rate

#### Frontend Handling of Failed Fetches

```typescript
// Handle partial data gracefully
const handleUserData = (userData) => {
  if (!userData.githubScore && !userData.leetcodeScore) {
    return showRetryOption();
  }

  if (!userData.githubScore) {
    return showPartialData("GitHub data unavailable - retry available");
  }

  return showCompleteData(userData);
};

// Username validation before processing
const validateUsername = async (platform, username) => {
  const validation = await fetch(`/api/validate/${platform}/${username}`);
  return validation.json();
};
```

---

## 🔧 Worker System Integration

### Job Processing Flow

```
User Action → API Endpoint → Queue Job → Worker Processing → Database Update → Cache Invalidation
```

### Worker Types

1. **GitHub Worker**: Fetches repositories, commits, PRs, issues
2. **LeetCode Worker**: Scrapes problem solutions and statistics
3. **Score Worker**: Calculates combined scores and rankings
4. **Leaderboard Worker**: Pre-computes leaderboard data

### Monitoring Workers

```typescript
// Check worker status
const workerStatus = await fetch("/api/admin/workers/status");

// Trigger manual sync
const syncJob = await fetch("/api/sync/trigger", {
  method: "POST",
  body: JSON.stringify({ platforms: ["github", "leetcode"] }),
});
```

---

## 📊 Database Schema Integration

### Key Models

```typescript
// User model
interface User {
  id: string;
  email: string;
  name?: string;
  githubUsername?: string;
  leetcodeUsername?: string;
  role: "DEVELOPER" | "EMPLOYER";
}

// Developer Profile
interface DeveloperProfile {
  userId: string;
  githubScore: number;
  leetcodeScore: number;
  combinedScore: number;
  leaderboardRank?: number;
  githubStats?: object;
  leetcodeStats?: object;
}

// User Activity
interface UserActivity {
  id: string;
  userId: string;
  platform: "github" | "leetcode";
  type: string;
  title: string;
  description: string;
  score: number;
  timestamp: Date;
}
```

---

## 🚨 Error Handling

### API Error Responses

```typescript
interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: Date;
}
```

### Common Error Codes

- `AUTH_REQUIRED`: Authentication needed
- `INVALID_CREDENTIALS`: Login failed
- `USER_NOT_FOUND`: User doesn't exist
- `PLATFORM_SYNC_FAILED`: GitHub/LeetCode sync error
- `RATE_LIMIT_EXCEEDED`: Too many requests
- `VALIDATION_ERROR`: Invalid input data

### Frontend Error Handling

```typescript
const handleApiCall = async (url: string, options?: RequestInit) => {
  try {
    const response = await fetch(url, options);
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error.message);
    }

    return data;
  } catch (error) {
    // Handle different error types
    if (error.message.includes("AUTH_REQUIRED")) {
      // Redirect to login
    } else if (error.message.includes("RATE_LIMIT")) {
      // Show rate limit message
    }
    throw error;
  }
};
```

---

## 📈 Monitoring & Analytics

### Health Check Endpoints

```typescript
// System health
GET /health
{
  status: 'healthy' | 'degraded' | 'unhealthy';
  services: {
    database: 'up' | 'down';
    redis: 'up' | 'down';
    workers: 'up' | 'down';
  };
  metrics: {
    responseTime: number;
    activeConnections: number;
    queueSize: number;
  };
}

// Worker metrics
GET /admin/metrics
{
  workers: {
    github: { active: number, completed: number, failed: number };
    leetcode: { active: number, completed: number, failed: number };
    score: { active: number, completed: number, failed: number };
  };
  queues: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  };
}
```

### Performance Metrics

- **API Response Time**: Target <200ms
- **Cache Hit Rate**: Target >80%
- **Job Success Rate**: Target >95%
- **Database Query Time**: Target <100ms

---

## 🔐 Security Considerations

### Authentication

- JWT tokens with 24-hour expiration
- Refresh token mechanism
- Rate limiting on auth endpoints

### Data Protection

- Input validation on all endpoints
- SQL injection prevention
- XSS protection headers

### API Security

```typescript
// Required headers for authenticated requests
const headers = {
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
  "X-Requested-With": "XMLHttpRequest",
};
```

---

## 🚀 Deployment & Environment

### Environment Variables

```bash
# Database
DATABASE_URL=postgresql://...
REDIS_URL=redis://...

# GitHub Integration
GITHUB_TOKEN=ghp_...
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...

# API Configuration
JWT_SECRET=...
API_PORT=3001
WORKER_CONCURRENCY=5
```

### Production Considerations

1. **Scaling**: Horizontal scaling for workers
2. **Monitoring**: Comprehensive logging and metrics
3. **Backup**: Automated database backups
4. **CDN**: Static asset delivery
5. **Load Balancing**: Multiple API instances

---

## 📝 Testing Strategy

### Frontend Testing

```typescript
// Mock API responses for testing
const mockApiResponse = {
  profile: { /* mock profile data */ },
  activities: { /* mock activities */ }
};

// Test component with mocked data
test('Dashboard loads user data', async () => {
  render(<Dashboard />);
  await waitFor(() => {
    expect(screen.getByText('John Doe')).toBeInTheDocument();
  });
});
```

### Integration Testing

- API endpoint testing
- Database integration tests
- Worker job processing tests
- End-to-end user flow tests

---

## 🎯 Next Steps & Roadmap

### Immediate Implementation

1. Implement authentication flow
2. Create dashboard components
3. Add leaderboard functionality
4. Implement real-time updates

### Future Enhancements

1. **WebSocket Integration**: Real-time updates (not currently implemented)
2. **Push Notifications**: Job completion alerts
3. **Advanced Analytics**: ML-powered insights
4. **Social Features**: Friend connections
5. **Mobile App**: React Native implementation

---

## 📞 Support & Resources

### API Documentation

- Swagger/OpenAPI docs available at `/api/docs`
- Postman collection for testing
- GraphQL playground (future)

### Development Tools

- Database migrations: `npm run db:migrate`
- Seed data: `npm run db:seed`
- Worker monitoring: `npm run workers:status`
- Cache management: `npm run cache:clear`

### Contact

- Backend Team: backend@opsilia.com
- API Issues: api-support@opsilia.com
- Documentation: docs@opsilia.com

---

_This guide is continuously updated. Last updated: December 2025_
