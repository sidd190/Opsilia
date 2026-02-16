import { QueueOptions } from "bullmq";

export const queueConfig: QueueOptions = {
  connection: {
    host: process.env.REDIS_HOST || "localhost",
    port: parseInt(process.env.REDIS_PORT || "6379"),
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: 100,
    removeOnFail: 50,
  },
};

export const QUEUE_NAMES = {
  VOTE_COUNT_SYNC: "vote-count-sync",
  LEADERBOARD_UPDATE: "leaderboard-update",
  PROJECT_SUBMISSION: "project-submission",
} as const;
