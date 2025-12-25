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
});

// Add auth token interceptor
uploadClient.interceptors.request.use((config) => {
  const token = authStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const storageApi = {
  /**
   * Upload a single image file
   * @param file - Image file to upload
   * @param folder - Optional folder path (default: 'projects')
   */
  async uploadImage(file: File, folder?: string): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    if (folder) {
      formData.append("folder", folder);
    }

    const response = await uploadClient.post<UploadResponse>(
      "/upload/image",
      formData,
    );
    return response.data;
  },

  /**
   * Upload multiple image files
   * @param files - Array of image files to upload
   * @param folder - Optional folder path (default: 'projects')
   */
  async uploadImages(
    files: File[],
    folder?: string,
  ): Promise<MultipleUploadResponse> {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append("files", file);
    });
    if (folder) {
      formData.append("folder", folder);
    }

    const response = await uploadClient.post<MultipleUploadResponse>(
      "/upload/images",
      formData,
    );
    return response.data;
  },

  /**
   * Upload a single document file (PDF, DOC, DOCX)
   * @param file - Document file to upload
   * @param folder - Optional folder path (default: 'documents')
   */
  async uploadDocument(file: File, folder?: string): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    if (folder) {
      formData.append("folder", folder);
    }

    const response = await uploadClient.post<UploadResponse>(
      "/upload/document",
      formData,
    );
    return response.data;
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
};
