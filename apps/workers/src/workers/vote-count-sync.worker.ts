import { Injectable, Logger, Inject } from "@nestjs/common";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import { PrismaService } from "../database/prisma.service";
import { OpsiliaProjectFeedCache } from "@repo/redis";
import { QUEUE_NAMES } from "@repo/queue";

@Injectable()
@Processor(QUEUE_NAMES.VOTE_COUNT_SYNC, {
  concurrency: 5,
})
export class VoteCountSyncWorker extends WorkerHost {
  private readonly logger = new Logger(VoteCountSyncWorker.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OpsiliaProjectFeedCache)
    private readonly cache: OpsiliaProjectFeedCache,
  ) {
    super();
  }

  async process(job: any): Promise<any> {
    await this.syncVoteCount(job.data.projectId);
  }

  private async syncVoteCount(projectId: string) {
    try {
      // Step 1: Get actual count from database
      const voteCount = await this.prisma.opsiliaProjectFeedUpvote.count({
        where: { projectId },
      });

      // Step 2: Update database cached count
      await this.prisma.opsiliaProjectFeedProject.update({
        where: { id: projectId },
        data: { upvotesCount: voteCount },
      });

      // Step 3: Update Redis cache
      await this.cache.syncVoteCountFromDB(projectId, voteCount);

      this.logger.log(`Synced vote count for ${projectId}: ${voteCount}`);
    } catch (error) {
      this.logger.error(
        `Failed to sync vote count for project ${projectId}:`,
        error,
      );
      throw error; // Re-throw to trigger BullMQ retry
    }
  }
}
