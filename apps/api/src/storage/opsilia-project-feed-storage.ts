import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Minio from "minio";
import sharp from "sharp";

@Injectable()
export class OpsiliaProjectFeedStorageService {
  private readonly logger = new Logger(OpsiliaProjectFeedStorageService.name);
  private readonly minioClient: Minio.Client;
  private readonly bucketName = "opsilia-project-feed-projects";

  constructor(private configService: ConfigService) {
    this.minioClient = new Minio.Client({
      endPoint: this.configService.get("MINIO_ENDPOINT", "localhost"),
      port: parseInt(this.configService.get("MINIO_PORT", "9000")),
      useSSL: this.configService.get("MINIO_USE_SSL", "false") === "true",
      accessKey: this.configService.getOrThrow<string>("MINIO_ROOT_USER"),
      secretKey: this.configService.getOrThrow<string>("MINIO_ROOT_PASSWORD"),
      pathStyle: true,
    });

    this.initializeBucket();
  }

  private async initializeBucket() {
    try {
      const bucketExists = await this.minioClient.bucketExists(this.bucketName);
      if (!bucketExists) {
        await this.minioClient.makeBucket(this.bucketName, "us-east-1");
        this.logger.log(`Created MinIO bucket: ${this.bucketName}`);
      }

      // Set bucket policy to allow public read access
      await this.setPublicReadPolicy();
    } catch (error) {
      this.logger.error(
        `Failed to initialize MinIO bucket: ${this.bucketName}`,
        error,
      );
    }
  }

  private async setPublicReadPolicy() {
    try {
      // Set bucket policy to allow public read access for all files
      const policy = {
        Version: "2012-10-17",
        Statement: [
          {
            Effect: "Allow",
            Principal: { AWS: ["*"] },
            Action: ["s3:GetObject"],
            Resource: [`arn:aws:s3:::${this.bucketName}/*`],
          },
        ],
      };
      await this.minioClient.setBucketPolicy(
        this.bucketName,
        JSON.stringify(policy),
      );
      this.logger.log(
        `Bucket policy set for ${this.bucketName} - files are now publicly accessible`,
      );
    } catch (policyError) {
      // Log but don't fail - policy might already be set or bucket might be public
      this.logger.warn(
        `Failed to set bucket policy (this is OK if bucket is already public or policy is set manually): ${policyError instanceof Error ? policyError.message : String(policyError)}`,
      );
    }
  }

  async uploadProjectLogo(
    file: Express.Multer.File,
    projectId: string,
    userId: string,
  ): Promise<string> {
    const fileName = `projects/${userId}/${projectId}/logo/${Date.now()}-${file.originalname}`;
    const metaData = {
      "Content-Type": file.mimetype,
      "project-id": projectId,
      "user-id": userId,
      "file-type": "logo",
    };

    // Upload original to MinIO
    await this.minioClient.putObject(
      this.bucketName,
      fileName,
      file.buffer,
      file.size,
      metaData,
    );

    // Generate MinIO URL (same as avatars)
    const minioUrl = this.getMinioUrl(fileName);

    // Generate optimized versions
    await this.generateOptimizedLogo(fileName, file.buffer);

    return minioUrl;
  }

  async uploadProjectScreenshot(
    file: Express.Multer.File,
    projectId: string,
    userId: string,
    index: number,
  ): Promise<string> {
    const fileName = `projects/${userId}/${projectId}/screenshots/${index}-${Date.now()}-${file.originalname}`;
    const metaData = {
      "Content-Type": file.mimetype,
      "project-id": projectId,
      "user-id": userId,
      "file-type": "screenshot",
      index: index.toString(),
    };

    // Upload original to MinIO
    await this.minioClient.putObject(
      this.bucketName,
      fileName,
      file.buffer,
      file.size,
      metaData,
    );

    // Generate MinIO URL (same as avatars)
    const minioUrl = this.getMinioUrl(fileName);

    // Generate optimized versions
    await this.generateOptimizedScreenshot(fileName, file.buffer);

    return minioUrl;
  }

  private async generateOptimizedLogo(originalPath: string, buffer: Buffer) {
    try {
      // Generate thumbnail (150x150)
      const thumbnailBuffer = await sharp(buffer)
        .resize(150, 150, { fit: "cover" })
        .jpeg({ quality: 85 })
        .toBuffer();

      const thumbnailPath = originalPath.replace(/\.[^/.]+$/, "_thumb.jpg");
      await this.minioClient.putObject(
        this.bucketName,
        thumbnailPath,
        thumbnailBuffer,
        thumbnailBuffer.length,
        { "Content-Type": "image/jpeg", variant: "thumbnail" },
      );

      // Generate medium size (300x300)
      const mediumBuffer = await sharp(buffer)
        .resize(300, 300, { fit: "cover" })
        .jpeg({ quality: 90 })
        .toBuffer();

      const mediumPath = originalPath.replace(/\.[^/.]+$/, "_medium.jpg");
      await this.minioClient.putObject(
        this.bucketName,
        mediumPath,
        mediumBuffer,
        mediumBuffer.length,
        { "Content-Type": "image/jpeg", variant: "medium" },
      );
    } catch (error) {
      this.logger.error(
        `Failed to generate optimized logo versions for ${originalPath}`,
        error,
      );
    }
  }

  private async generateOptimizedScreenshot(
    originalPath: string,
    buffer: Buffer,
  ) {
    try {
      // Generate thumbnail (400x250)
      const thumbnailBuffer = await sharp(buffer)
        .resize(400, 250, { fit: "cover" })
        .jpeg({ quality: 85 })
        .toBuffer();

      const thumbnailPath = originalPath.replace(/\.[^/.]+$/, "_thumb.jpg");
      await this.minioClient.putObject(
        this.bucketName,
        thumbnailPath,
        thumbnailBuffer,
        thumbnailBuffer.length,
        { "Content-Type": "image/jpeg", variant: "thumbnail" },
      );

      // Generate medium size (800x500)
      const mediumBuffer = await sharp(buffer)
        .resize(800, 500, { fit: "cover" })
        .jpeg({ quality: 90 })
        .toBuffer();

      const mediumPath = originalPath.replace(/\.[^/.]+$/, "_medium.jpg");
      await this.minioClient.putObject(
        this.bucketName,
        mediumPath,
        mediumBuffer,
        mediumBuffer.length,
        { "Content-Type": "image/jpeg", variant: "medium" },
      );
    } catch (error) {
      this.logger.error(
        `Failed to generate optimized screenshot versions for ${originalPath}`,
        error,
      );
    }
  }

  async deleteProjectImages(projectId: string, userId: string): Promise<void> {
    try {
      const prefix = `projects/${userId}/${projectId}/`;
      const stream = this.minioClient.listObjectsV2(
        this.bucketName,
        prefix,
        true,
      );

      const objects: any[] = [];
      for await (const obj of stream) {
        objects.push(obj);
      }

      if (objects.length === 0) {
        return;
      }

      const deletePromises = objects.map((obj) =>
        this.minioClient.removeObject(this.bucketName, obj.name),
      );

      await Promise.all(deletePromises);
      this.logger.log(
        `Deleted ${objects.length} images for project ${projectId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to delete images for project ${projectId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Generate MinIO URL
   * Format: http://localhost:9000/{bucket}/{fileName}
   */
  private getMinioUrl(fileName: string): string {
    const endpoint = this.configService.get("MINIO_ENDPOINT", "localhost");
    const port = this.configService.get("MINIO_PORT", "9000");
    const useSSL = this.configService.get("MINIO_USE_SSL", "false") === "true";
    const protocol = useSSL ? "https" : "http";

    const encodedFileName = encodeURIComponent(fileName).replace(/%2F/g, "/");

    return `${protocol}://${endpoint}:${port}/${this.bucketName}/${encodedFileName}`;
  }

  async getImageUrl(
    fileName: string,
    variant?: "thumbnail" | "medium",
  ): Promise<string> {
    if (variant) {
      const variantPath = fileName.replace(/\.[^/.]+$/, `_${variant}.jpg`);
      return this.getMinioUrl(variantPath);
    }

    return this.getMinioUrl(fileName);
  }

  async getPresignedUrl(
    fileName: string,
    expirySeconds = 3600,
  ): Promise<string> {
    try {
      const url = await this.minioClient.presignedGetObject(
        this.bucketName,
        fileName,
        expirySeconds,
      );
      return url;
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned URL for ${fileName}`,
        error,
      );
      throw error;
    }
  }
}
