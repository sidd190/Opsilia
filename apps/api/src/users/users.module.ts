import { Module } from "@nestjs/common";
import { UsernameController } from "./username.controller";
import { UsernameService } from "./services/username.service";
import { UsernameValidationService } from "./services/username-validation.service";
import { PrismaModule } from "../database/prisma.module";

@Module({
  imports: [PrismaModule],
  controllers: [UsernameController],
  providers: [UsernameService, UsernameValidationService],
  exports: [UsernameService, UsernameValidationService],
})
export class UsersModule {}
