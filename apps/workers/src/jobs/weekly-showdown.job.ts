import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger, Inject } from "@nestjs/common";
import { Job } from "bullmq";
import { PrismaService } from "../database/prisma.service";

@Processor("weekly-showdown")
export class WeeklyShowdownProcessor extends WorkerHost {
  private logger = new Logger(WeeklyShowdownProcessor.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job) {
    const action = job.data.action;

    switch (action) {
      case "close_voting":
        await this.closeCurrentWeekVoting();
        break;
      case "calculate_rankings":
        await this.calculateWeeklyRankings();
        break;
      case "start_new_week":
        await this.startNewWeek();
        break;
      default:
        this.logger.warn(`Unknown action: ${action}`);
    }
  }

  private async closeCurrentWeekVoting() {
    const { year, week } = this.getCurrentWeek();

    // Mark voting period as ended (for UI lock indicators)
    // NOTE: Voting remains ENABLED - users can still vote on past projects!
    // Only the RANKINGS are locked, not the voting functionality
    await this.prisma.opsiliaProjectFeedProject.updateMany({
      where: {
        weekYear: year,
        weekNumber: week,
      },
      data: {
        votingEndsAt: new Date(),
      },
    });

    this.logger.log(
      `Rankings locked for week ${year}-W${week} (voting continues)`,
    );
  }

  private async calculateWeeklyRankings() {
    const { year, week } = this.getCurrentWeek();

    // Get all projects for this week ordered by upvotes
    const projects = await this.prisma.opsiliaProjectFeedProject.findMany({
      where: {
        weekYear: year,
        weekNumber: week,
      },
      orderBy: { upvotesCount: "desc" },
      select: {
        id: true,
        title: true,
        upvotesCount: true,
        user: { select: { username: true, name: true } },
      },
    });

    // Calculate and update rankings
    const updates = projects.map((project, index) =>
      this.prisma.opsiliaProjectFeedProject.update({
        where: { id: project.id },
        data: { weeklyRank: index + 1 },
      }),
    );

    await this.prisma.$transaction(updates);

    // Refresh materialized view
    await this.prisma
      .$executeRaw`SELECT refresh_weekly_opsilia_project_feed_rankings()`;

    this.logger.log(
      `Calculated rankings for ${projects.length} projects in week ${year}-W${week}`,
    );
  }

  private async startNewWeek() {
    const { year, week } = this.getNextWeek();

    this.logger.log(`Started new week ${year}-W${week}`);
  }

  private getCurrentWeek() {
    const now = new Date();
    const year = now.getFullYear();
    const week = this.getWeekNumber(now);
    return { year, week };
  }

  private getNextWeek() {
    const now = new Date();
    now.setDate(now.getDate() + 7); // Add 7 days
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
}
