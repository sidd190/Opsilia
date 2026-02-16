import {
  Injectable,
  BadRequestException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import sharp from "sharp";
import { OpsiliaProjectFeedStorageService } from "../storage/opsilia-project-feed-storage";

export interface FileValidationResult {
  isValid: boolean;
  url: string;
  error?: string;
}

@Injectable()
export class FileValidationService {
  private readonly ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  constructor(
    @Inject(forwardRef(() => OpsiliaProjectFeedStorageService))
    private storageService: OpsiliaProjectFeedStorageService,
  ) {}

  async validateLogo(
    file: Express.Multer.File,
    projectId: string,
    userId: string,
  ): Promise<FileValidationResult> {
    try {
      // Check file type
      if (!this.ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
        throw new BadRequestException(
          "Logo must be a JPEG, PNG, or WebP image",
        );
      }

      // Check file size (2MB max)
      const maxSize = 2 * 1024 * 1024; // 2MB
      if (file.size > maxSize) {
        throw new BadRequestException("Logo must be under 2MB");
      }

      // Check dimensions (500x500px)
      const image = sharp(file.buffer);
      const metadata = await image.metadata();

      if (metadata.width !== 500 || metadata.height !== 500) {
        throw new BadRequestException("Logo must be exactly 500x500 pixels");
      }

      // Upload to MinIO
      const url = await this.storageService.uploadProjectLogo(
        file,
        projectId,
        userId,
      );

      return {
        isValid: true,
        url,
      };
    } catch (error) {
      return {
        isValid: false,
        url: "",
        error: error.message,
      };
    }
  }

  async validateScreenshots(
    files: Express.Multer.File[],
    projectId: string,
    userId: string,
  ): Promise<FileValidationResult[]> {
    if (files.length < 1 || files.length > 3) {
      throw new BadRequestException("Upload 1-3 screenshots");
    }

    const results: FileValidationResult[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        // Check file type
        if (!this.ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
          throw new BadRequestException(
            "Screenshots must be JPEG, PNG, or WebP images",
          );
        }

        // Check file size (5MB max per file)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
          throw new BadRequestException("Each screenshot must be under 5MB");
        }

        // Check dimensions (1200x630px)
        const image = sharp(file.buffer);
        const metadata = await image.metadata();

        if (metadata.width !== 1200 || metadata.height !== 630) {
          throw new BadRequestException(
            "Each screenshot must be exactly 1200x630 pixels",
          );
        }

        // Upload to MinIO
        const url = await this.storageService.uploadProjectScreenshot(
          file,
          projectId,
          userId,
          i,
        );

        results.push({
          isValid: true,
          url,
        });
      } catch (error) {
        results.push({
          isValid: false,
          url: "",
          error: error.message,
        });
      }
    }

    // Check if any files failed validation
    const failedFiles = results.filter((r) => !r.isValid);
    if (failedFiles.length > 0) {
      throw new BadRequestException(failedFiles.map((f) => f.error).join("; "));
    }

    return results;
  }
}
