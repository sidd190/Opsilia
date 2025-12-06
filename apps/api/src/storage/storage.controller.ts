import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  BadRequestException,
  Body,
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
}
