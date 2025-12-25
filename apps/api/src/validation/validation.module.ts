import { Module } from "@nestjs/common";
import { ValidationController } from "./validation.controller";
import { ValidationService } from "./validation.service";
import { RedisModule } from "../redis/redis.module";

@Module({
  imports: [RedisModule],
  controllers: [ValidationController],
  providers: [ValidationService],
  exports: [ValidationService],
})
export class ValidationModule {}
