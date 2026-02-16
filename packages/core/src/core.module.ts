import { Module, Global } from "@nestjs/common";
import { PrismaService } from "@repo/database";
import { SnapshotService } from "./snapshot/snapshot.service";

/**
 * Core module providing shared services across the application
 *
 * Services:
 * - SnapshotService: Creates comprehensive user data snapshots for analysis
 *
 * This module is marked as @Global() so services are available everywhere
 * without needing to import the module in every feature module.
 */
@Global()
@Module({
  providers: [PrismaService, SnapshotService],
  exports: [SnapshotService],
})
export class CoreModule {}
