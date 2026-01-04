import { Module, Global } from "@nestjs/common";
import { StorageService } from "./storage.service";
import { StorageController } from "./storage.controller";
import { StorageDeleteProcessor } from "./storage.processor";
import { UploadTimeoutInterceptor } from "./interceptors/upload-timeout.interceptor";
import { ImageOptimizerService } from "./services/image-optimizer.service";
import { MinIOHealthService } from "./services/minio-health.service";
import { UploadQueue } from "./queues/upload.queue";
import { UploadProcessor } from "./processors/upload.processor";

@Global()
@Module({
  controllers: [StorageController],
  providers: [
    StorageService,
    StorageDeleteProcessor,
    UploadTimeoutInterceptor,
    ImageOptimizerService,
    MinIOHealthService,
    UploadQueue,
    UploadProcessor,
  ],
  exports: [StorageService, MinIOHealthService],
})
export class StorageModule {}
