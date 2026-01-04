import { Injectable, Logger, BadRequestException } from "@nestjs/common";
import sharp from "sharp";

export interface OptimizedImage {
  buffer: Buffer;
  width: number;
  height: number;
  size: number;
  format: "webp" | "jpeg";
  fileName: string;
}

export interface OptimizedImages {
  thumb: OptimizedImage;
  medium: OptimizedImage;
  full: OptimizedImage;
}

export interface ImageSizes {
  name: "thumb" | "medium" | "full";
  width: number;
  height: number;
}

@Injectable()
export class ImageOptimizerService {
  private readonly logger = new Logger(ImageOptimizerService.name);

  private static readonly IMAGE_SIZES: ImageSizes[] = [
    { name: "thumb", width: 150, height: 150 },
    { name: "medium", width: 400, height: 400 },
    { name: "full", width: 800, height: 800 },
  ];

  private static readonly QUALITY = 85;
  private static readonly WEBP_QUALITY = 85;
  private static readonly JPEG_QUALITY = 85;

  /**
   * Optimize a single avatar image size (medium - 400x400)
   * @param inputBuffer - The image buffer
   * @param size - The target size configuration
   * @param baseFileName - Base file name without extension
   * @returns Optimized image in the specified size
   */
  async optimizeAvatarSize(
    inputBuffer: Buffer,
    size: ImageSizes,
    baseFileName: string,
  ): Promise<OptimizedImage> {
    return this.processImageSize(inputBuffer, size, baseFileName);
  }

  /**
   * Optimize an image file by generating multiple sizes and formats
   * @param file - The uploaded image file
   * @param baseFileName - Base file name without extension (will be used for all variants)
   * @returns Optimized images in multiple sizes (thumb, medium, full)
   * @deprecated Use optimizeAvatarSize for avatars (only generates medium size)
   */
  async optimizeAvatar(
    file: Express.Multer.File,
    baseFileName: string,
  ): Promise<OptimizedImages> {
    const startTime = Date.now();

    try {
      // Validate that the file is an image
      const metadata = await sharp(file.buffer).metadata();
      if (!metadata.width || !metadata.height) {
        throw new BadRequestException(
          "Invalid image file: unable to read dimensions",
        );
      }

      this.logger.debug(
        `Optimizing image: ${file.originalname} (${metadata.width}x${metadata.height}, ${file.size} bytes)`,
      );

      // Process all sizes in parallel for better performance
      const optimizationPromises = ImageOptimizerService.IMAGE_SIZES.map(
        (size) => this.processImageSize(file.buffer, size, baseFileName),
      );

      const [thumb, medium, full] = await Promise.all(optimizationPromises);

      const duration = Date.now() - startTime;
      const totalSize = thumb.size + medium.size + full.size;
      const compressionRatio = ((1 - totalSize / file.size) * 100).toFixed(1);

      this.logger.log(
        `Image optimization completed in ${duration}ms: ` +
          `Original: ${(file.size / 1024).toFixed(1)}KB, ` +
          `Optimized: ${(totalSize / 1024).toFixed(1)}KB (${compressionRatio}% reduction)`,
      );

      return { thumb, medium, full };
    } catch (error) {
      this.logger.error(
        `Failed to optimize image ${file.originalname}: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new BadRequestException(
        `Failed to process image: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Process a single image size with WebP conversion and JPEG fallback
   */
  private async processImageSize(
    inputBuffer: Buffer,
    size: ImageSizes,
    baseFileName: string,
  ): Promise<OptimizedImage> {
    // Try WebP first (better compression)
    let webpBuffer: Buffer;
    let jpegBuffer: Buffer;

    try {
      // Resize and convert to WebP
      webpBuffer = await sharp(inputBuffer)
        .resize(size.width, size.height, {
          fit: "cover", // Crop to fill dimensions (maintains aspect ratio)
          position: "center", // Center the crop
        })
        .webp({ quality: ImageOptimizerService.WEBP_QUALITY })
        .toBuffer();

      // Also generate JPEG fallback
      jpegBuffer = await sharp(inputBuffer)
        .resize(size.width, size.height, {
          fit: "cover",
          position: "center",
        })
        .jpeg({ quality: ImageOptimizerService.JPEG_QUALITY })
        .toBuffer();
    } catch (error) {
      throw new BadRequestException(
        `Failed to process image size ${size.name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Use WebP if it's smaller, otherwise use JPEG
    const useWebP = webpBuffer.length <= jpegBuffer.length;
    const optimizedBuffer = useWebP ? webpBuffer : jpegBuffer;
    const format = useWebP ? ("webp" as const) : ("jpeg" as const);
    const extension = useWebP ? "webp" : "jpg";

    // Get final dimensions
    const metadata = await sharp(optimizedBuffer).metadata();

    return {
      buffer: optimizedBuffer,
      width: metadata.width || size.width,
      height: metadata.height || size.height,
      size: optimizedBuffer.length,
      format,
      fileName: `${baseFileName}-${size.name}.${extension}`,
    };
  }

  /**
   * Get the recommended size for a given use case
   */
  static getSizeForUseCase(
    useCase: "avatar" | "thumbnail" | "full",
  ): ImageSizes {
    switch (useCase) {
      case "avatar":
        return ImageOptimizerService.IMAGE_SIZES.find(
          (s) => s.name === "medium",
        )!;
      case "thumbnail":
        return ImageOptimizerService.IMAGE_SIZES.find(
          (s) => s.name === "thumb",
        )!;
      case "full":
        return ImageOptimizerService.IMAGE_SIZES.find(
          (s) => s.name === "full",
        )!;
      default:
        return ImageOptimizerService.IMAGE_SIZES.find(
          (s) => s.name === "medium",
        )!;
    }
  }
}
