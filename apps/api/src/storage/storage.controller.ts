import {
  Controller,
  Post,
  Get,
  Delete,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Body,
  Param,
  Query,
  Request,
  Logger,
} from "@nestjs/common";
import { FileInterceptor, FilesInterceptor } from "@nestjs/platform-express";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { StorageService } from "./storage.service";
import { UploadTimeoutInterceptor } from "./interceptors/upload-timeout.interceptor";
import { UploadQueue } from "./queues/upload.queue";

const DEFAULT_FOLDER = "projects";

@ApiTags("storage")
@Controller("upload")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class StorageController {
  private readonly logger = new Logger(StorageController.name);

  constructor(
    private readonly storageService: StorageService,
    private readonly uploadQueue: UploadQueue,
  ) {}

  @Post("image")
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 uploads per minute per user
  @UseInterceptors(FileInterceptor("file"), UploadTimeoutInterceptor)
  @ApiOperation({ summary: "Upload a single image" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: {
          type: "string",
          format: "binary",
          description: "Image file (max 2MB, jpg/png/webp/gif)",
        },
        folder: {
          type: "string",
          description: "Folder path (optional, default: 'projects')",
          example: "projects",
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: "Image uploaded successfully",
    schema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          example: "http://localhost:9000/opsilia/projects/1234567890-uuid.jpg",
        },
        fileName: {
          type: "string",
          example: "image.jpg",
        },
        size: {
          type: "number",
          example: 1048576,
          description: "File size in bytes",
        },
        mimetype: {
          type: "string",
          example: "image/jpeg",
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid file type or size" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({
    status: 408,
    description: "Request timeout - upload took longer than 30 seconds",
  })
  @ApiResponse({
    status: 429,
    description:
      "Too many requests - rate limit exceeded (10 uploads per minute)",
  })
  @ApiResponse({
    status: 202,
    description: "Upload queued for processing",
    schema: {
      type: "object",
      properties: {
        status: { type: "string", example: "queued" },
        jobId: { type: "string", example: "123" },
        message: { type: "string", example: "Upload queued for processing" },
        fileName: { type: "string", example: "image.jpg" },
        size: { type: "number", example: 1048576 },
        mimetype: { type: "string", example: "image/jpeg" },
      },
    },
  })
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
    @Body("folder") folder?: string,
    @Request() req?: any,
  ) {
    if (!file) {
      throw new BadRequestException("No file provided");
    }

    const targetFolder = folder || DEFAULT_FOLDER;
    const userId = req?.user?.id;
    if (!userId) {
      throw new BadRequestException("User context is missing");
    }

    // For avatars, process synchronously for immediate feedback
    // For other folders, use async queue for better scalability
    if (targetFolder === "avatars") {
      try {
        const url = await this.storageService.uploadOptimizedAvatar(
          file,
          targetFolder,
        );

        return {
          url,
          fileName: file.originalname,
          size: file.size,
          mimetype: file.mimetype,
        };
      } catch (error: any) {
        this.logger.error(
          `Failed to upload avatar: ${error.message}`,
          error.stack,
        );
        throw new BadRequestException(
          `Failed to upload avatar: ${error.message}`,
        );
      }
    }

    // For non-avatar uploads, use async queue
    const jobId = await this.uploadQueue.addUploadJob({
      fileBuffer: file.buffer,
      fileName: file.originalname,
      mimeType: file.mimetype,
      folder: targetFolder,
      userId,
      originalSize: file.size,
    });

    // Return immediately - processing happens in background
    return {
      status: "queued",
      jobId,
      message: "Upload queued for processing",
      fileName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  @Post("images")
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 uploads per minute per user
  @UseInterceptors(FilesInterceptor("files", 5), UploadTimeoutInterceptor)
  @ApiOperation({ summary: "Upload multiple images (max 5)" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        files: {
          type: "array",
          items: {
            type: "string",
            format: "binary",
          },
          description: "Image files (max 5, each max 2MB)",
        },
        folder: {
          type: "string",
          description: "Folder path (optional, default: 'projects')",
          example: "projects",
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: "Images uploaded successfully",
    schema: {
      type: "object",
      properties: {
        urls: {
          type: "array",
          items: {
            type: "string",
          },
          example: [
            "http://localhost:9000/opsilia/projects/1234567890-uuid1.jpg",
            "http://localhost:9000/opsilia/projects/1234567890-uuid2.png",
          ],
        },
        count: {
          type: "number",
          example: 2,
          description: "Number of successfully uploaded files",
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: "Invalid file type, size, or too many files",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({
    status: 408,
    description: "Request timeout - upload took longer than 30 seconds",
  })
  @ApiResponse({
    status: 429,
    description:
      "Too many requests - rate limit exceeded (10 uploads per minute)",
  })
  async uploadImages(
    @UploadedFiles() files: Express.Multer.File[],
    @Body("folder") folder?: string,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException("No files provided");
    }

    const urls = await this.storageService.uploadMultipleFiles(
      files,
      folder || DEFAULT_FOLDER,
    );

    return {
      urls,
      count: urls.length,
    };
  }

  @Post("document")
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 uploads per minute per user (lower than images due to larger files)
  @UseInterceptors(FileInterceptor("file"), UploadTimeoutInterceptor)
  @ApiOperation({ summary: "Upload a single document (PDF, DOC, DOCX)" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: {
          type: "string",
          format: "binary",
          description: "Document file (max 5MB, pdf/doc/docx)",
        },
        folder: {
          type: "string",
          description: "Folder path (optional, default: 'documents')",
          example: "documents",
        },
      },
    },
  })
  @ApiResponse({
    status: 202,
    description: "Upload queued for processing",
    schema: {
      type: "object",
      properties: {
        status: { type: "string", example: "queued" },
        jobId: { type: "string", example: "123" },
        message: { type: "string", example: "Upload queued for processing" },
        fileName: { type: "string", example: "resume.pdf" },
        size: { type: "number", example: 1048576 },
        mimetype: { type: "string", example: "application/pdf" },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid file type or size" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({
    status: 408,
    description: "Request timeout - upload took longer than 60 seconds",
  })
  @ApiResponse({
    status: 429,
    description:
      "Too many requests - rate limit exceeded (5 uploads per minute)",
  })
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body("folder") folder?: string,
    @Request() req?: any,
  ) {
    if (!file) {
      throw new BadRequestException("No file provided");
    }

    const targetFolder = folder || "documents";
    const userId = req?.user?.id;
    if (!userId) {
      throw new BadRequestException("User context is missing");
    }

    // Queue document upload for asynchronous processing
    // This prevents blocking on large file uploads and enables better scalability
    const jobId = await this.uploadQueue.addUploadJob({
      fileBuffer: file.buffer,
      fileName: file.originalname,
      mimeType: file.mimetype,
      folder: targetFolder,
      userId,
      originalSize: file.size,
    });

    // Return immediately - processing happens in background
    return {
      status: "queued",
      jobId,
      message: "Upload queued for processing",
      fileName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  /**
   * Private helper method to generate presigned URLs
   * Eliminates code duplication between getDocumentUrl and getImageUrl
   */
  private async generatePresignedUrl(
    fileUrl: string,
    errorContext: string,
  ): Promise<{ url: string; expiresIn: number }> {
    if (!fileUrl) {
      throw new BadRequestException("File URL is required");
    }

    try {
      const fileName = this.storageService.extractFileNameFromUrl(fileUrl);
      if (!fileName) {
        throw new BadRequestException("Invalid file URL");
      }

      const presignedUrl = await this.storageService.getFileUrl(
        fileName,
        7 * 24 * 60 * 60,
      );

      return {
        url: presignedUrl,
        expiresIn: 7 * 24 * 60 * 60, // 7 days in seconds
      };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error
          ? error.message
          : `Failed to generate ${errorContext}`,
      );
    }
  }

  @Get("document-url")
  @ApiOperation({ summary: "Get presigned URL for viewing a document" })
  @ApiResponse({
    status: 200,
    description: "Presigned URL generated successfully",
    schema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          example:
            "http://localhost:9000/opsilia/resumes/file.pdf?X-Amz-Algorithm=...",
        },
        expiresIn: {
          type: "number",
          example: 604800,
          description: "Expiry time in seconds",
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid file URL or path" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async getDocumentUrl(@Query("url") fileUrl: string) {
    return this.generatePresignedUrl(fileUrl, "document URL");
  }

  @Get("image-url")
  @ApiOperation({ summary: "Get presigned URL for viewing an image (avatar)" })
  @ApiResponse({
    status: 200,
    description: "Presigned URL generated successfully",
    schema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          example:
            "http://localhost:9000/opsilia/avatars/file.jpg?X-Amz-Algorithm=...",
        },
        expiresIn: {
          type: "number",
          example: 604800,
          description: "Expiry time in seconds",
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid file URL or path" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async getImageUrl(@Query("url") fileUrl: string) {
    return this.generatePresignedUrl(fileUrl, "image URL");
  }

  @Delete("document")
  @ApiOperation({ summary: "Delete a document file by URL" })
  @ApiResponse({
    status: 200,
    description: "Document deleted successfully",
  })
  @ApiResponse({ status: 400, description: "Invalid file URL" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async deleteDocument(@Query("url") fileUrl: string) {
    if (!fileUrl) {
      throw new BadRequestException("File URL is required");
    }

    try {
      await this.storageService.deleteFileByUrl(fileUrl);
      return { message: "File deleted successfully" };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Failed to delete file",
      );
    }
  }

  @Post("queue-delete")
  @ApiOperation({ summary: "Queue a file for asynchronous deletion" })
  @ApiResponse({
    status: 200,
    description: "File deletion queued successfully",
    schema: {
      type: "object",
      properties: {
        message: {
          type: "string",
          example: "File deletion queued",
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid file URL" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async queueFileDeletion(
    @Body("url") fileUrl: string,
    @Request() req?: { user?: { id: string } },
  ) {
    if (!fileUrl) {
      throw new BadRequestException("File URL is required");
    }

    const userId = req?.user?.id;
    // TODO: Add authorization check to verify user owns this file
    await this.storageService.queueFileDeletion(fileUrl, userId);
    return { message: "File deletion queued successfully" };
  }

  @Get("upload-status/:jobId")
  @ApiOperation({ summary: "Get upload job status" })
  @ApiResponse({
    status: 200,
    description: "Upload job status",
    schema: {
      type: "object",
      properties: {
        id: { type: "string" },
        state: {
          type: "string",
          enum: ["waiting", "active", "completed", "failed"],
        },
        progress: { type: "number" },
        result: {
          type: "object",
          properties: {
            url: { type: "string" },
            fileName: { type: "string" },
            size: { type: "number" },
            mimetype: { type: "string" },
          },
        },
        failedReason: { type: "string" },
      },
    },
  })
  @ApiResponse({ status: 404, description: "Job not found" })
  @ApiResponse({
    status: 403,
    description: "Forbidden - job belongs to another user",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async getUploadStatus(
    @Param("jobId") jobId: string,
    @Request() req?: { user?: { id: string } },
  ) {
    const status = await this.uploadQueue.getJobStatus(jobId);
    if (!status) {
      throw new NotFoundException("Job not found");
    }

    // Verify the requesting user owns this job
    const userId = req?.user?.id;
    if (status.userId && userId !== status.userId) {
      throw new ForbiddenException("You can only access your own upload jobs");
    }

    return status;
  }
}
