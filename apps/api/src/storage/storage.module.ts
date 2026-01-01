import { Module, Global } from "@nestjs/common";
import { StorageService } from "./storage.service";
import { StorageController } from "./storage.controller";
import { StorageDeleteProcessor } from "./storage.processor";

@Global()
@Module({
  controllers: [StorageController],
  providers: [StorageService, StorageDeleteProcessor],
  exports: [StorageService],
})
export class StorageModule {}
