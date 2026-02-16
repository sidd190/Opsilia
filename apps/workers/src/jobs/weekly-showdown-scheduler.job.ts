import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";

@Injectable()
export class WeeklyShowdownScheduler {
  private logger = new Logger(WeeklyShowdownScheduler.name);

  constructor(@InjectQueue("weekly-showdown") private showdownQueue: Queue) {}

  // Every Sunday at 11:59 PM - Close voting for current week
  @Cron("59 23 * * 0")
  async closeWeeklyVoting() {
    await this.showdownQueue.add("close_voting", { action: "close_voting" });
    this.logger.log("Scheduled weekly voting closure");
  }

  // Every Sunday at 11:59 PM - Calculate final rankings
  @Cron("59 23 * * 0")
  async calculateWeeklyRankings() {
    await this.showdownQueue.add("calculate_rankings", {
      action: "calculate_rankings",
    });
    this.logger.log("Scheduled weekly ranking calculation");
  }

  // Every Monday at 12:00 AM - Start new week
  @Cron("0 0 * * 1")
  async startNewWeek() {
    await this.showdownQueue.add("start_new_week", {
      action: "start_new_week",
    });
    this.logger.log("Scheduled new week start");
  }
}
