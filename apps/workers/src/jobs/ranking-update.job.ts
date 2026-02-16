import { Injectable, Logger, Inject } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../database/prisma.service";

/**
 * Background job to update project rankings periodically
 * Runs every 10 minutes to recalculate rankings based on current vote counts
 * This prevents instant position changes on every vote
 */
@Injectable()
export class RankingUpdateJob {
  private readonly logger = new Logger(RankingUpdateJob.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /**
   * Update rankings for the current week every 10 minutes
   * This provides a balance between freshness and stability
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async updateCurrentWeekRankings() {
    try {
      const { year, week } = this.getCurrentWeek();

      this.logger.log(`Starting ranking update for week ${year}-W${week}`);

      // Check if voting period has ended
      const weekEndDate = this.getWeekEndDate(year, week);
      if (new Date() > weekEndDate) {
        this.logger.debug(
          `Skipping ranking update for ${year}-W${week} - voting period ended`,
        );
        return;
      }

      // Get all projects for this week ordered by upvotes
      const projects = await this.prisma.opsiliaProjectFeedProject.findMany({
        where: {
          weekYear: year,
          weekNumber: week,
        },
        orderBy: { upvotesCount: "desc" },
        select: { id: true, title: true, upvotesCount: true },
      });

      if (projects.length === 0) {
        this.logger.debug(`No projects found for week ${year}-W${week}`);
        return;
      }

      // Update rankings in a single transaction
      const updates = projects.map((project, index) =>
        this.prisma.opsiliaProjectFeedProject.update({
          where: { id: project.id },
          data: { weeklyRank: index + 1 },
        }),
      );

      await this.prisma.$transaction(updates);

      this.logger.log(
        `✅ Updated rankings for ${projects.length} projects in week ${year}-W${week}`,
      );

      // Log top 3 for visibility
      if (projects.length > 0) {
        const top3 = projects
          .slice(0, 3)
          .map((p, i) => `#${i + 1}: ${p.title} (${p.upvotesCount} votes)`);
        this.logger.debug(`Top 3: ${top3.join(", ")}`);
      }
    } catch (error) {
      this.logger.error("Failed to update weekly rankings:", error);
    }
  }

  private getCurrentWeek() {
    const now = new Date();
    const year = now.getFullYear();
    const week = this.getWeekNumber(now);
    return { year, week };
  }

  private getWeekNumber(date: Date): number {
    const d = new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
    );
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }

  private getWeekEndDate(year: number, week: number): Date {
    const jan1 = new Date(year, 0, 1);
    const weekStart = new Date(
      jan1.getTime() + (week - 1) * 7 * 24 * 60 * 60 * 1000,
    );
    const dayOfWeek = weekStart.getDay();
    const sunday = new Date(
      weekStart.getTime() + (7 - dayOfWeek) * 24 * 60 * 60 * 1000,
    );
    sunday.setHours(23, 59, 59, 999);
    return sunday;
  }
}
