import axios from "axios";
import { authStorage } from "@/lib/utils/auth-storage";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

export interface UploadResponse {
  url: string;
  fileName: string;
  size: number;
  mimetype: string;
}

export interface MultipleUploadResponse {
  urls: string[];
  count: number;
}

// Create a separate axios instance for file uploads (multipart/form-data)
// Note: Do not manually set Content-Type header. Axios automatically sets
// the correct Content-Type with boundary parameter when it detects FormData.
const uploadClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 65000, // 65 seconds (slightly longer than server timeout of 60s for documents to handle network delays)
});

// Add auth token interceptor
uploadClient.interceptors.request.use((config) => {
  const token = authStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Retry helper with exponential backoff
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  initialDelay = 1000,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;

      // Don't retry on client errors (4xx) except timeout (408)
      if (error.response?.status >= 400 && error.response?.status < 500) {
        if (error.response?.status !== 408 && error.code !== "ECONNABORTED") {
          throw error;
        }
      }

      // Don't retry on last attempt
      if (attempt === maxRetries) {
        break;
      }

      // Calculate delay with exponential backoff
      const delay = initialDelay * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error("Upload failed after retries");
}

export const storageApi = {
  /**
   * Upload a single image file with retry logic
   * @param file - Image file to upload
   * @param folder - Optional folder path (default: 'projects')
   */
  async uploadImage(file: File, folder?: string): Promise<UploadResponse> {
    return retryWithBackoff(async () => {
      const formData = new FormData();
      formData.append("file", file);
      if (folder) {
        formData.append("folder", folder);
      }

      try {
        const response = await uploadClient.post<UploadResponse>(
          "/upload/image",
          formData,
        );
        return response.data;
      } catch (error: any) {
        // Improve error messages for timeout scenarios
        if (error.code === "ECONNABORTED" || error.response?.status === 408) {
          throw new Error(
            `Upload timed out. The file may be too large or your connection is slow. ` +
              `Please try again with a smaller file or check your internet connection.`,
          );
        }
        throw error;
      }
    });
  },

  /**
   * Upload multiple image files with retry logic
   * @param files - Array of image files to upload
   * @param folder - Optional folder path (default: 'projects')
   */
  async uploadImages(
    files: File[],
    folder?: string,
  ): Promise<MultipleUploadResponse> {
    return retryWithBackoff(async () => {
      const formData = new FormData();
      files.forEach((file) => {
        formData.append("files", file);
      });
      if (folder) {
        formData.append("folder", folder);
      }

      try {
        const response = await uploadClient.post<MultipleUploadResponse>(
          "/upload/images",
          formData,
        );
        return response.data;
      } catch (error: any) {
        // Improve error messages for timeout scenarios
        if (error.code === "ECONNABORTED" || error.response?.status === 408) {
          throw new Error(
            `Upload timed out. The files may be too large or your connection is slow. ` +
              `Please try again with smaller files or check your internet connection.`,
          );
        }
        throw error;
      }
    });
  },

  /**
   * Upload a single document file (PDF, DOC, DOCX) with retry logic
   * @param file - Document file to upload
   * @param folder - Optional folder path (default: 'documents')
   */
  async uploadDocument(file: File, folder?: string): Promise<UploadResponse> {
    return retryWithBackoff(async () => {
      const formData = new FormData();
      formData.append("file", file);
      if (folder) {
        formData.append("folder", folder);
      }

      try {
        const response = await uploadClient.post<{
          status: string;
          jobId: string;
          message: string;
          fileName: string;
          size: number;
          mimetype: string;
        }>("/upload/document", formData);

        // If response is queued, poll for completion
        if (response.data.status === "queued" && response.data.jobId) {
          const jobId = response.data.jobId;
          const maxAttempts = 30; // 30 seconds max wait
          const pollInterval = 1000; // Poll every 1 second

          for (let attempt = 0; attempt < maxAttempts; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, pollInterval));

            let statusResponse;
            try {
              statusResponse = await uploadClient.get<{
                id: string;
                state: string;
                result?: {
                  url: string;
                  fileName: string;
                  size: number;
                  mimetype: string;
                };
                failedReason?: string;
              }>(`/upload/upload-status/${jobId}`);
            } catch (pollError: any) {
              // Continue polling on transient network errors
              if (attempt < maxAttempts - 1) {
                continue;
              }
              throw pollError;
            }

            if (
              statusResponse.data.state === "completed" &&
              statusResponse.data.result
            ) {
              return statusResponse.data.result;
            }

            if (statusResponse.data.state === "failed") {
              throw new Error(
                statusResponse.data.failedReason || "Upload job failed",
              );
            }
          }

          throw new Error("Upload timed out - job did not complete in time");
        }

        // If response has URL directly (synchronous upload), return it
        if ((response.data as any).url) {
          return response.data as unknown as UploadResponse;
        }

        throw new Error("Unexpected upload response format");
      } catch (error: any) {
        // Improve error messages for timeout scenarios
        if (error.code === "ECONNABORTED" || error.response?.status === 408) {
          throw new Error(
            `Upload timed out. The document may be too large or your connection is slow. ` +
              `Please try again with a smaller file or check your internet connection.`,
          );
        }
        throw error;
      }
    });
  },

  /**
   * Get a presigned URL for viewing a document
   * @param fileUrl - The stored file URL
   */
  async getDocumentUrl(
    fileUrl: string,
  ): Promise<{ url: string; expiresIn: number }> {
    const response = await uploadClient.get<{ url: string; expiresIn: number }>(
      "/upload/document-url",
      {
        params: { url: fileUrl },
      },
    );
    return response.data;
  },

  /**
   * Get a presigned URL for viewing an image (avatar)
   * @param fileUrl - The stored file URL
   */
  async getImageUrl(
    fileUrl: string,
  ): Promise<{ url: string; expiresIn: number }> {
    const response = await uploadClient.get<{ url: string; expiresIn: number }>(
      "/upload/image-url",
      {
        params: { url: fileUrl },
      },
    );
    return response.data;
  },

  /**
   * Delete a document file by URL
   * @param fileUrl - The file URL to delete
   */
  async deleteDocument(fileUrl: string): Promise<void> {
    await uploadClient.delete("/upload/document", {
      params: { url: fileUrl },
    });
  },

  /**
   * Queue a file for asynchronous deletion
   * This is non-blocking and prevents upload operations from waiting on deletion
   * @param fileUrl - The file URL to delete
   */
  async queueFileDeletion(fileUrl: string): Promise<void> {
    await uploadClient.post("/upload/queue-delete", {
      url: fileUrl,
    });
  },
};
