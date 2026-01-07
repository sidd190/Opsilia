import { Module, forwardRef } from "@nestjs/common";
import { ProfileController } from "./profile.controller";
import { ProfileService } from "./profile.service";
import { ProfileIndexProcessor } from "./profile.processor";
import { PrismaModule } from "../database/prisma.module";
import { TypesenseModule } from "../typesense/typesense.module";
import { SearchModule } from "../search/search.module";
import { AiModule } from "../ai/ai.module";

@Module({
  imports: [
    PrismaModule,
    TypesenseModule,
    AiModule, // For UserEmbeddingQueue
    forwardRef(() => SearchModule), // Forward ref to avoid circular dependency
  ],
  controllers: [ProfileController],
  providers: [ProfileService, ProfileIndexProcessor],
  exports: [ProfileService],
})
export class ProfileModule {}
