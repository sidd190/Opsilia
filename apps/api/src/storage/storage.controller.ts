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
  Body,
  Param,
  Query,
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
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { StorageService } from "./storage.service";

const DEFAULT_FOLDER = "projects";

@ApiTags("storage")
@Controller("upload")
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post("image")
  @UseInterceptors(FileInterceptor("file"))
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
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
    @Body("folder") folder?: string,
  ) {
    if (!file) {
      throw new BadRequestException("No file provided");
    }

    const url = await this.storageService.uploadFile(
      file,
      folder || DEFAULT_FOLDER,
    );

    return {
      url,
      fileName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  @Post("images")
  @UseInterceptors(FilesInterceptor("files", 5))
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
  @UseInterceptors(FileInterceptor("file"))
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
    status: 201,
    description: "Document uploaded successfully",
    schema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          example:
            "http://localhost:9000/opsilia/documents/1234567890-uuid.pdf",
        },
        fileName: {
          type: "string",
          example: "resume.pdf",
        },
        size: {
          type: "number",
          example: 1048576,
          description: "File size in bytes",
        },
        mimetype: {
          type: "string",
          example: "application/pdf",
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid file type or size" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body("folder") folder?: string,
  ) {
    if (!file) {
      throw new BadRequestException("No file provided");
    }

    const url = await this.storageService.uploadDocument(
      file,
      folder || "documents",
    );

    return {
      url,
      fileName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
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
    if (!fileUrl) {
      throw new BadRequestException("File URL is required");
    }

    try {
      // Extract file name from URL
      const fileName = this.storageService.extractFileNameFromUrl(fileUrl);
      if (!fileName) {
        throw new BadRequestException("Invalid file URL");
      }

      // Generate presigned URL valid for 7 days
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
          : "Failed to generate document URL",
      );
    }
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
    if (!fileUrl) {
      throw new BadRequestException("File URL is required");
    }

    try {
      // Extract file name from URL
      const fileName = this.storageService.extractFileNameFromUrl(fileUrl);
      if (!fileName) {
        throw new BadRequestException("Invalid file URL");
      }

      // Generate presigned URL valid for 7 days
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
        error instanceof Error ? error.message : "Failed to generate image URL",
      );
    }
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
}
