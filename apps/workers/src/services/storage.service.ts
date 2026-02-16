import { Injectable, Logger } from "@nestjs/common";
import * as Minio from "minio";

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly minioClient: Minio.Client;
  private readonly bucketName: string;
  private readonly endpoint: string;

  constructor() {
    this.bucketName = process.env.MINIO_BUCKET_NAME || "opsilia";
    this.endpoint = process.env.MINIO_ENDPOINT || "localhost";

    this.minioClient = new Minio.Client({
      endPoint: this.endpoint,
      port: parseInt(process.env.MINIO_PORT || "9000"),
      useSSL: process.env.MINIO_USE_SSL === "true",
      accessKey: process.env.MINIO_ROOT_USER || "minioadmin",
      secretKey: process.env.MINIO_ROOT_PASSWORD || "minioadmin",
      pathStyle: true, // Enable path-style addressing
    });
  }

  /**
   * Upload a file to MinIO
   */
  async uploadFile(
    buffer: Buffer,
    originalname: string,
    folder: string,
    mimetype: string,
  ): Promise<string> {
    const timestamp = Date.now();
    const sanitizedName = originalname.replace(/[^a-zA-Z0-9.-]/g, "_");
    const fileName = `${folder}/${timestamp}-${sanitizedName}`;

    try {
      // Upload to MinIO - same pattern as API storage service
      await this.minioClient.putObject(
        this.bucketName,
        fileName,
        buffer,
        buffer.length,
        {
          "Content-Type": mimetype,
        },
      );

      // Generate public URL
      const protocol = process.env.MINIO_USE_SSL === "true" ? "https" : "http";
      const port = process.env.MINIO_PORT || "9000";
      const url = `${protocol}://${this.endpoint}:${port}/${this.bucketName}/${fileName}`;

      this.logger.log(`File uploaded: ${url}`);
      return url;
    } catch (error) {
      this.logger.error(`Failed to upload file ${fileName}:`, error);
      this.logger.error(`Error details:`, error);
      throw error;
    }
  }

  /**
   * Delete a file from MinIO
   */
  async deleteFile(fileUrl: string): Promise<void> {
    try {
      // Extract file path from URL
      const urlParts = fileUrl.split(`/${this.bucketName}/`);
      if (urlParts.length < 2) {
        throw new Error("Invalid file URL");
      }

      const fileName = urlParts[1];
      await this.minioClient.removeObject(this.bucketName, fileName);

      this.logger.log(`File deleted: ${fileName}`);
    } catch (error) {
      this.logger.error(`Failed to delete file ${fileUrl}:`, error);
      throw error;
    }
  }
}
