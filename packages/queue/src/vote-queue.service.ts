import { Injectable } from "@nestjs/common";
import { Queue } from "bullmq";
import { queueConfig, QUEUE_NAMES } from "./config";

@Injectable()
export class VoteQueueService {
  private voteCountQueue: Queue;

  constructor() {
    this.voteCountQueue = new Queue(QUEUE_NAMES.VOTE_COUNT_SYNC, queueConfig);
  }

  async queueVoteCountSync(projectId: string) {
    await this.voteCountQueue.add("sync-count", { projectId });
  }

  async getQueueStats() {
    return {
      waiting: await this.voteCountQueue.getWaitingCount(),
      active: await this.voteCountQueue.getActiveCount(),
      completed: await this.voteCountQueue.getCompletedCount(),
      failed: await this.voteCountQueue.getFailedCount(),
    };
  }

  async close() {
    await this.voteCountQueue.close();
  }
}
