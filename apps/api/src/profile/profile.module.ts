import { Module } from "@nestjs/common";
import { ProfileController } from "./profile.controller";
import { ProfileService } from "./profile.service";
import { PrismaModule } from "../database/prisma.module";
import { TypesenseModule } from "../typesense/typesense.module";

@Module({
  imports: [PrismaModule, TypesenseModule],
  controllers: [ProfileController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}
