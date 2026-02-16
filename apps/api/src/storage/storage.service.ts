import {
  Injectable,
  Logger,
  BadRequestException,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Minio from "minio";
import { generateDatabaseId } from "@repo/utils";
import { Queue } from "bullmq";
import {
  ImageOptimizerService,
  OptimizedImages,
} from "./services/image-optimizer.service";

@Injectable()
export class StorageService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);
  private readonly minioClient: Minio.Client;
  private readonly bucketName: string;
  private readonly endpoint: string;
  private readonly port: string;
  private readonly protocol: string;
  private readonly deleteQueue: Queue;

  private static readonly MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB for images
  private static readonly MAX_DOCUMENT_SIZE = 5 * 1024 * 1024; // 5MB for documents
  private static readonly MAX_FILES_PER_UPLOAD = 5;
  private static readonly ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ];
  private static readonly ALLOWED_DOCUMENT_TYPES = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];
  private static readonly DEFAULT_FOLDER = "projects";

  constructor(
    private configService: ConfigService,
    private imageOptimizer: ImageOptimizerService,
  ) {
    // Support both single endpoint and load balancer endpoint
    // For distributed setup, use load balancer endpoint
    // For single node, use direct endpoint
    this.endpoint =
      this.configService.get<string>("MINIO_ENDPOINT") ||
      this.configService.get<string>("MINIO_LOAD_BALANCER") ||
      "localhost";
    this.port = this.configService.get<string>("MINIO_PORT") || "9000";
    const useSSL = this.configService.get<string>("MINIO_USE_SSL") === "true";
    this.protocol = useSSL ? "https" : "http";

    this.minioClient = new Minio.Client({
      endPoint: this.endpoint,
      port: parseInt(this.port, 10),
      useSSL,
      accessKey: this.configService.getOrThrow<string>("MINIO_ROOT_USER"),
      secretKey: this.configService.getOrThrow<string>("MINIO_ROOT_PASSWORD"),
      // Enable path-style addressing for distributed MinIO
      pathStyle: true,
    });

    this.bucketName =
      this.configService.get<string>("MINIO_BUCKET_NAME") || "opsilia";

    // Initialize queue for file deletion
    const redisConnection = {
      host: this.configService.get<string>("REDIS_HOST") || "localhost",
      port: parseInt(
        this.configService.get<string>("REDIS_PORT") || "6379",
        10,
      ),
      maxRetriesPerRequest: null,
    };

    this.deleteQueue = new Queue("file-delete", {
      connection: redisConnection,
    });
  }

  async onModuleInit() {
    await this.ensureBucketExists();
    await this.setAvatarsPublicPolicy();
  }

  async onModuleDestroy() {
    if (this.deleteQueue) {
      await this.deleteQueue.close();
      this.logger.log("File deletion queue closed");
    }
  }

  private async ensureBucketExists() {
    try {
      const exists = await this.minioClient.bucketExists(this.bucketName);
      if (!exists) {
        await this.minioClient.makeBucket(this.bucketName, "us-east-1");
        this.logger.log(`Bucket '${this.bucketName}' created`);
      } else {
        this.logger.log(`Bucket '${this.bucketName}' already exists`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to ensure bucket exists: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new Error(
        `MinIO bucket '${this.bucketName}' initialization failed. Make sure MinIO is running and accessible. Original error: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async setAvatarsPublicPolicy() {
    try {
      // Set bucket policy to allow public read access for avatars, documents, resumes, and projects folders
      const policy = {
        Version: "2012-10-17",
        Statement: [
          {
            Effect: "Allow",
            Principal: { AWS: ["*"] },
            Action: ["s3:GetObject"],
            Resource: [
              `arn:aws:s3:::${this.bucketName}/avatars/*`,
              `arn:aws:s3:::${this.bucketName}/documents/*`,
              `arn:aws:s3:::${this.bucketName}/resumes/*`,
              `arn:aws:s3:::${this.bucketName}/projects/*`,
            ],
          },
        ],
      };
      await this.minioClient.setBucketPolicy(
        this.bucketName,
        JSON.stringify(policy),
      );
      this.logger.log(
        `Bucket policy set for avatars, documents, resumes, and projects folders - files are now publicly accessible`,
      );
    } catch (policyError) {
      // Log but don't fail - policy might already be set or bucket might be public
      this.logger.warn(
        `Failed to set bucket policy (this is OK if bucket is already public or policy is set manually): ${policyError instanceof Error ? policyError.message : String(policyError)}`,
      );
    }
  }

  private validateFile(file: Express.Multer.File): void {
    if (!StorageService.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Invalid file type. Allowed types: ${StorageService.ALLOWED_MIME_TYPES.join(", ")}`,
      );
    }

    if (file.size > StorageService.MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size exceeds maximum allowed size of 2MB`,
      );
    }
  }

  private validateDocument(file: Express.Multer.File): void {
    if (!StorageService.ALLOWED_DOCUMENT_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Invalid document type. Allowed types: PDF, DOC, DOCX`,
      );
    }

    if (file.size > StorageService.MAX_DOCUMENT_SIZE) {
      throw new BadRequestException(
        `File size exceeds maximum allowed size of 5MB`,
      );
    }
  }

  private generateFileName(originalName: string, folder: string): string {
    const parts = originalName.split(".");
    const extension = parts.length > 1 ? parts.pop() : "";
    const uniqueId = generateDatabaseId();
    const timestamp = Date.now();
    return extension
      ? `${folder}/${timestamp}-${uniqueId}.${extension}`
      : `${folder}/${timestamp}-${uniqueId}`;
  }

  async uploadFile(
    file: Express.Multer.File,
    folder: string = StorageService.DEFAULT_FOLDER,
    usePresignedUrl: boolean = false,
  ): Promise<string> {
    this.validateFile(file);

    const fileName = this.generateFileName(file.originalname, folder);

    try {
      await this.minioClient.putObject(
        this.bucketName,
        fileName,
        file.buffer,
        file.size,
        {
          "Content-Type": file.mimetype,
        },
      );

      // Return public URL (permanent)
      const publicUrl = this.getPublicUrl(fileName);
      this.logger.log(`File uploaded: ${fileName}`);
      return publicUrl;
    } catch (error) {
      this.logger.error(`Failed to upload file: ${error}`);
      throw new BadRequestException("Failed to upload file");
    }
  }

  /**
   * Upload and optimize an avatar image
   * Generates only the medium size (400x400) for avatars
   * @param file - The uploaded image file
   * @param folder - Folder path (default: 'avatars')
   * @returns URL of the optimized avatar image
   */
  async uploadOptimizedAvatar(
    file: Express.Multer.File,
    folder: string = "avatars",
  ): Promise<string> {
    this.validateFile(file);

    const baseFileName = this.generateBaseFileName(folder);

    try {
      // Optimize image to generate only medium size (400x400) for avatars
      const optimizedImage = await this.imageOptimizer.optimizeAvatarSize(
        file.buffer,
        { name: "medium", width: 400, height: 400 },
        baseFileName,
      );

      // Upload to MinIO
      const url = await this.uploadOptimizedImage(optimizedImage, folder);

      this.logger.log(
        `Optimized avatar uploaded: ${(optimizedImage.size / 1024).toFixed(1)}KB ` +
          `(original: ${(file.size / 1024).toFixed(1)}KB, ` +
          `${((1 - optimizedImage.size / file.size) * 100).toFixed(1)}% reduction)`,
      );

      return url;
    } catch (error) {
      this.logger.error(
        `Failed to upload optimized avatar: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new BadRequestException(
        `Failed to upload and optimize avatar: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Upload a single optimized image to MinIO
   */
  private async uploadOptimizedImage(
    optimizedImage: {
      buffer: Buffer;
      fileName: string;
      format: "webp" | "jpeg";
    },
    folder: string,
  ): Promise<string> {
    const contentType =
      optimizedImage.format === "webp" ? "image/webp" : "image/jpeg";

    await this.minioClient.putObject(
      this.bucketName,
      optimizedImage.fileName,
      optimizedImage.buffer,
      optimizedImage.buffer.length,
      {
        "Content-Type": contentType,
      },
    );

    return this.getPublicUrl(optimizedImage.fileName);
  }

  /**
   * Generate base file name for optimized images (without extension)
   */
  private generateBaseFileName(folder: string): string {
    const uniqueId = generateDatabaseId();
    const timestamp = Date.now();
    return `${folder}/${timestamp}-${uniqueId}`;
  }

  async uploadDocument(
    file: Express.Multer.File,
    folder: string = "documents",
  ): Promise<string> {
    this.validateDocument(file);

    const fileName = this.generateFileName(file.originalname, folder);

    try {
      await this.minioClient.putObject(
        this.bucketName,
        fileName,
        file.buffer,
        file.size,
        {
          "Content-Type": file.mimetype,
        },
      );

      // Return public URL (permanent)
      const publicUrl = this.getPublicUrl(fileName);
      this.logger.log(`Document uploaded: ${fileName}`);
      return publicUrl;
    } catch (error) {
      this.logger.error(`Failed to upload document: ${error}`);
      throw new BadRequestException("Failed to upload document");
    }
  }

  async uploadMultipleFiles(
    files: Express.Multer.File[],
    folder: string = StorageService.DEFAULT_FOLDER,
  ): Promise<string[]> {
    if (files.length === 0) {
      return [];
    }

    if (files.length > StorageService.MAX_FILES_PER_UPLOAD) {
      throw new BadRequestException(
        `Maximum ${StorageService.MAX_FILES_PER_UPLOAD} files allowed per upload`,
      );
    }

    const uploadPromises = files.map((file) => this.uploadFile(file, folder));
    return Promise.all(uploadPromises);
  }

  async deleteFile(fileName: string): Promise<void> {
    try {
      await this.minioClient.removeObject(this.bucketName, fileName);
      this.logger.log(`File deleted: ${fileName}`);
    } catch (error) {
      this.logger.error(`Failed to delete file ${fileName}:`, error);
      throw new BadRequestException("Failed to delete file");
    }
  }

  async deleteFileByUrl(url: string): Promise<void> {
    const fileName = this.extractFileNameFromUrl(url);
    if (fileName) {
      await this.deleteFile(fileName);
    } else {
      this.logger.warn(`Invalid URL provided for deletion: ${url}`);
      throw new BadRequestException("Invalid file URL");
    }
  }

  /**
   * Queue file deletion asynchronously
   * This prevents blocking on file deletion operations
   * @param url - File URL to delete
   * @param userId - Optional user ID for logging
   */
  async queueFileDeletion(url: string, userId?: string): Promise<void> {
    if (!url) {
      this.logger.warn("Attempted to queue deletion for empty URL");
      return;
    }

    try {
      await this.deleteQueue.add(
        "delete-file",
        { url, userId },
        {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2000,
          },
          removeOnComplete: {
            age: 3600, // Keep completed jobs for 1 hour
            count: 1000, // Keep last 1000 completed jobs
          },
          removeOnFail: {
            age: 86400, // Keep failed jobs for 24 hours for debugging
          },
        },
      );
      this.logger.debug(
        `Queued file deletion for URL: ${url}${userId ? ` (user: ${userId})` : ""}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to queue file deletion for URL ${url}: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Don't throw - queue failure shouldn't break the request
    }
  }

  extractFileNameFromUrl(url: string): string | null {
    try {
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split("/");
      const bucketIndex = pathParts.indexOf(this.bucketName);
      if (bucketIndex === -1) {
        return null;
      }
      // Extract file path (everything after bucket name)
      // This works for both public URLs and presigned URLs
      return pathParts.slice(bucketIndex + 1).join("/");
    } catch {
      // If URL parsing fails, try to extract from the URL string directly
      // Handle presigned URLs that might have query parameters
      const match = url.match(new RegExp(`/${this.bucketName}/([^?]+)`));
      return match ? match[1] : null;
    }
  }

  getPublicUrl(fileName: string): string {
    const encodedFileName = encodeURIComponent(fileName).replace(/%2F/g, "/");

    // Direct MinIO URL
    const directUrl = `${this.protocol}://${this.endpoint}:${this.port}/${this.bucketName}/${encodedFileName}`;
    return directUrl;
  }

  async getFileUrl(
    fileName: string,
    expirySeconds: number = 7 * 24 * 60 * 60,
  ): Promise<string> {
    try {
      return await this.minioClient.presignedGetObject(
        this.bucketName,
        fileName,
        expirySeconds,
      );
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned URL for ${fileName}:`,
        error,
      );
      throw new BadRequestException("Failed to generate file URL");
    }
  }
}
