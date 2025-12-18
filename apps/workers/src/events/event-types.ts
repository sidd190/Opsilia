export enum EventType {
  // GitHub Events
  GITHUB_COMMIT = "github.commit",
  GITHUB_PR_OPENED = "github.pr.opened",
  GITHUB_PR_MERGED = "github.pr.merged",
  GITHUB_PR_CLOSED = "github.pr.closed",
  GITHUB_ISSUE_OPENED = "github.issue.opened",
  GITHUB_ISSUE_CLOSED = "github.issue.closed",
  GITHUB_REVIEW_SUBMITTED = "github.review.submitted",
  GITHUB_REPO_CREATED = "github.repo.created",
  GITHUB_REPO_STARRED = "github.repo.starred",

  // LeetCode Events
  LEETCODE_PROBLEM_SOLVED = "leetcode.problem.solved",
  LEETCODE_CONTEST_PARTICIPATED = "leetcode.contest.participated",
  LEETCODE_BADGE_EARNED = "leetcode.badge.earned",
  LEETCODE_SKILL_IMPROVED = "leetcode.skill.improved",
  LEETCODE_STREAK_ACHIEVED = "leetcode.streak.achieved",

  // Score Events
  SCORE_UPDATED = "score.updated",
  SCORE_MILESTONE_REACHED = "score.milestone.reached",
  COMBINED_SCORE_CALCULATED = "score.combined.calculated",

  // Ranking Events
  RANK_IMPROVED = "rank.improved",
  RANK_DROPPED = "rank.dropped",
  LEADERBOARD_UPDATED = "leaderboard.updated",

  // Achievement Events
  STREAK_STARTED = "streak.started",
  STREAK_EXTENDED = "streak.extended",
  STREAK_ACHIEVED = "streak.achieved",
  STREAK_BROKEN = "streak.broken",
  MILESTONE_ACHIEVED = "milestone.achieved",
  BADGE_UNLOCKED = "badge.unlocked",

  // User Events
  USER_PROFILE_UPDATED = "user.profile.updated",
  USER_SYNC_COMPLETED = "user.sync.completed",
  USER_ACTIVITY_DETECTED = "user.activity.detected",

  // System Events
  SYNC_STARTED = "sync.started",
  SYNC_COMPLETED = "sync.completed",
  SYNC_FAILED = "sync.failed",
  CACHE_INVALIDATED = "cache.invalidated",
  PROJECTION_UPDATED = "projection.updated",
}

export interface DomainEvent {
  id: string;
  type: EventType;
  userId: string;
  timestamp: Date;
  version: number;
  data: Record<string, any>;
  metadata: {
    source: string;
    correlationId: string;
    causationId?: string;
    platform?: "github" | "leetcode";
    category?: string;
    originalId?: string;
    replayedAt?: string;
  };
}

export interface EventMetadata {
  source: string;
  correlationId: string;
  causationId?: string;
  platform?: "github" | "leetcode";
  category?: string;
  retryCount?: number;
  processingTime?: number;
}

// Event payload interfaces
export interface GitHubCommitEventData {
  repoName: string;
  commitSha: string;
  message: string;
  filesChanged: number;
  additions: number;
  deletions: number;
  branch: string;
  score: number;
}

export interface LeetCodeSubmissionEventData {
  problemId: string;
  problemTitle: string;
  difficulty: "Easy" | "Medium" | "Hard";
  language: string;
  status: "Accepted" | "Wrong Answer" | "Time Limit Exceeded" | "Runtime Error";
  runtime?: number;
  memory?: number;
  score: number;
}

export interface ScoreUpdateEventData {
  previousScore: number;
  newScore: number;
  scoreDelta: number;
  platform: "github" | "leetcode" | "combined";
  reason: string;
}

export interface RankChangeEventData {
  previousRank?: number;
  newRank: number;
  rankDelta: number;
  leaderboardType: "overall" | "github" | "leetcode";
  totalUsers: number;
}

export interface StreakEventData {
  streakType: "daily" | "weekly" | "monthly";
  streakLength: number;
  platform?: "github" | "leetcode" | "combined";
  startDate: Date;
  endDate?: Date;
}
