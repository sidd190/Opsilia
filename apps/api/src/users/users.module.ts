import { Module, forwardRef } from "@nestjs/common";
import { UsernameController } from "./username.controller";
import { UsernameService } from "./services/username.service";
import { UsernameValidationService } from "./services/username-validation.service";
import { PrismaModule } from "../database/prisma.module";
import { ProfileModule } from "../profile/profile.module";
import { AiModule } from "../ai/ai.module";

@Module({
  imports: [
    PrismaModule,
    forwardRef(() => ProfileModule), // Forward ref to avoid circular dependency
    AiModule, // For UserEmbeddingQueue
  ],
  controllers: [UsernameController],
  providers: [UsernameService, UsernameValidationService],
  exports: [UsernameService, UsernameValidationService],
})
export class UsersModule {}
