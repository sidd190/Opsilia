"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@repo/ui";
import { useToast } from "@repo/ui";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@repo/ui";
import imageCompression from "browser-image-compression";
import { storageApi } from "@/lib/api/storage";
import { profileApi } from "@/lib/api/profile";
import { useAuth } from "@/contexts/auth-context";
import type { User } from "@repo/types";

interface ExtendedUser extends User {
  avatar?: string;
}

interface ProfilePictureEditorProps {
  user: User | null;
  onAvatarUpdate?: (newAvatarUrl: string) => void;
}

export function ProfilePictureEditor({
  user,
  onAvatarUpdate,
}: ProfilePictureEditorProps) {
  const { updateUser } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cropData, setCropData] = useState({ x: 0, y: 0, size: 200 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [resizeStart, setResizeStart] = useState({
    oppositeX: 0,
    oppositeY: 0,
  });
  const [resizeCorner, setResizeCorner] = useState<number>(-1);
  const [hoverCorner, setHoverCorner] = useState<number>(-1);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingGitHubAvatar, setIsLoadingGitHubAvatar] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState<number | null>(
    null,
  );
  const [isCompressing, setIsCompressing] = useState(false);

  const avatarUrl = user ? (user as ExtendedUser)?.avatar : undefined;

  const handleEdit = () => {
    setIsDialogOpen(true);
  };

  const handleChoosePhoto = () => {
    fileInputRef.current?.click();
  };

  /**
   * Compress image before processing
   * Reduces file size, resizes large images, and converts to WebP if supported
   */
  const compressImage = async (file: File): Promise<File> => {
    setIsCompressing(true);
    setCompressionProgress(0);

    try {
      const options = {
        maxSizeMB: 1, // Maximum file size in MB
        maxWidthOrHeight: 2000, // Maximum width or height (maintains aspect ratio)
        useWebWorker: true, // Use web worker for better performance
        fileType: "image/webp", // Convert to WebP if browser supports it
        initialQuality: 0.85, // Initial compression quality
        onProgress: (progress: number) => {
          setCompressionProgress(progress);
        },
      };

      const compressedFile = await imageCompression(file, options);

      const originalSize = (file.size / 1024 / 1024).toFixed(2);
      const compressedSize = (compressedFile.size / 1024 / 1024).toFixed(2);
      const reduction = ((1 - compressedFile.size / file.size) * 100).toFixed(
        1,
      );

      console.log(
        `Image compressed: ${originalSize}MB → ${compressedSize}MB (${reduction}% reduction)`,
      );

      return compressedFile;
    } catch (error) {
      console.error("Image compression failed:", error);
      // Return original file if compression fails
      return file;
    } finally {
      setIsCompressing(false);
      setCompressionProgress(null);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file type",
        description: "Please select an image file.",
        variant: "error",
      });
      return;
    }

    // Note: We allow larger files here since we'll compress them
    // The server still has a 2MB limit, but compression should handle this

    try {
      // Compress image before processing
      const compressedFile = await compressImage(file);

      setSelectedFile(compressedFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      console.error("Failed to process image:", error);
      toast({
        title: "Error",
        description: "Failed to process image. Please try again.",
        variant: "error",
      });
    }
  };

  const drawCanvasWithData = useCallback((crop: typeof cropData) => {
    if (!imageRef.current || !canvasRef.current) return;
    const img = imageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Calculate scale to fit image in canvas
    const scale = Math.min(
      canvas.width / img.width,
      canvas.height / img.height,
    );
    const scaledWidth = img.width * scale;
    const scaledHeight = img.height * scale;
    const offsetX = (canvas.width - scaledWidth) / 2;
    const offsetY = (canvas.height - scaledHeight) / 2;

    // Draw image
    ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight);

    // Calculate crop selection (square) in canvas coordinates
    const cropScale = scale;
    const cropX = offsetX + crop.x * cropScale;
    const cropY = offsetY + crop.y * cropScale;
    const cropSize = crop.size * cropScale;

    // Draw dark overlay outside selection
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Clear the selection area to make it transparent (showing the image underneath)
    ctx.clearRect(cropX, cropY, cropSize, cropSize);

    // Redraw the image portion in the selection area to ensure it's fully visible
    ctx.save();
    ctx.beginPath();
    ctx.rect(cropX, cropY, cropSize, cropSize);
    ctx.clip();
    ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight);
    ctx.restore();

    // Draw grid INSIDE the selection area only (3x3 grid)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      const x = cropX + (cropSize / 3) * i;
      ctx.beginPath();
      ctx.moveTo(x, cropY);
      ctx.lineTo(x, cropY + cropSize);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const y = cropY + (cropSize / 3) * i;
      ctx.beginPath();
      ctx.moveTo(cropX, y);
      ctx.lineTo(cropX + cropSize, y);
      ctx.stroke();
    }

    // Draw selection border
    ctx.strokeStyle = "#00AA00";
    ctx.lineWidth = 2;
    ctx.strokeRect(cropX, cropY, cropSize, cropSize);

    // Draw corner resize handles
    const handleSize = 8;
    ctx.fillStyle = "#00AA00";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;

    // Top-left corner
    ctx.fillRect(
      cropX - handleSize / 2,
      cropY - handleSize / 2,
      handleSize,
      handleSize,
    );
    ctx.strokeRect(
      cropX - handleSize / 2,
      cropY - handleSize / 2,
      handleSize,
      handleSize,
    );

    // Top-right corner
    ctx.fillRect(
      cropX + cropSize - handleSize / 2,
      cropY - handleSize / 2,
      handleSize,
      handleSize,
    );
    ctx.strokeRect(
      cropX + cropSize - handleSize / 2,
      cropY - handleSize / 2,
      handleSize,
      handleSize,
    );

    // Bottom-left corner
    ctx.fillRect(
      cropX - handleSize / 2,
      cropY + cropSize - handleSize / 2,
      handleSize,
      handleSize,
    );
    ctx.strokeRect(
      cropX - handleSize / 2,
      cropY + cropSize - handleSize / 2,
      handleSize,
      handleSize,
    );

    // Bottom-right corner
    ctx.fillRect(
      cropX + cropSize - handleSize / 2,
      cropY + cropSize - handleSize / 2,
      handleSize,
      handleSize,
    );
    ctx.strokeRect(
      cropX + cropSize - handleSize / 2,
      cropY + cropSize - handleSize / 2,
      handleSize,
      handleSize,
    );
  }, []);

  const handleImageLoad = useCallback(() => {
    if (!imageRef.current || !canvasRef.current) return;
    const img = imageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size
    canvas.width = 400;
    canvas.height = 400;

    // Calculate initial crop (center square)
    const minSize = Math.min(img.width, img.height);
    const initialSize = minSize * 0.8; // 80% of smaller dimension
    const initialX = (img.width - initialSize) / 2;
    const initialY = (img.height - initialSize) / 2;

    const newCropData = {
      x: initialX,
      y: initialY,
      size: initialSize,
    };

    setCropData(newCropData);

    // Draw immediately with new crop data
    drawCanvasWithData(newCropData);
  }, [drawCanvasWithData]);

  const drawCanvas = useCallback(() => {
    drawCanvasWithData(cropData);
  }, [cropData, drawCanvasWithData]);

  const getImageCoords = (canvasX: number, canvasY: number) => {
    if (!canvasRef.current || !imageRef.current) return null;
    const canvas = canvasRef.current;
    const img = imageRef.current;
    const scale = Math.min(
      canvas.width / img.width,
      canvas.height / img.height,
    );
    const scaledWidth = img.width * scale;
    const scaledHeight = img.height * scale;
    const offsetX = (canvas.width - scaledWidth) / 2;
    const offsetY = (canvas.height - scaledHeight) / 2;

    const imgX = (canvasX - offsetX) / scale;
    const imgY = (canvasY - offsetY) / scale;
    return { imgX, imgY, scale, offsetX, offsetY };
  };

  const isNearCorner = (
    x: number,
    y: number,
    cornerX: number,
    cornerY: number,
  ) => {
    const threshold = 15; // pixels
    return (
      Math.abs(x - cornerX) < threshold && Math.abs(y - cornerY) < threshold
    );
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !imageRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const coords = getImageCoords(x, y);
    if (!coords) return;

    const { imgX, imgY, scale, offsetX, offsetY } = coords;

    // Calculate crop area corners in canvas coordinates
    const cropX = offsetX + cropData.x * scale;
    const cropY = offsetY + cropData.y * scale;
    const cropSize = cropData.size * scale;

    // Check if clicking near a corner (for resizing)
    const corners = [
      { x: cropX, y: cropY }, // top-left
      { x: cropX + cropSize, y: cropY }, // top-right
      { x: cropX, y: cropY + cropSize }, // bottom-left
      { x: cropX + cropSize, y: cropY + cropSize }, // bottom-right
    ];

    let cornerIndex = -1;
    for (let i = 0; i < corners.length; i++) {
      const corner = corners[i];
      if (corner && isNearCorner(x, y, corner.x, corner.y)) {
        cornerIndex = i;
        break;
      }
    }

    if (cornerIndex !== -1) {
      // Calculate opposite corner (stays fixed during resize)
      const oppositeX =
        cornerIndex % 2 === 0 ? cropData.x + cropData.size : cropData.x;
      const oppositeY =
        cornerIndex < 2 ? cropData.y + cropData.size : cropData.y;

      setIsResizing(true);
      setResizeCorner(cornerIndex);
      setResizeStart({ oppositeX, oppositeY });
    } else if (
      x >= cropX &&
      x <= cropX + cropSize &&
      y >= cropY &&
      y <= cropY + cropSize
    ) {
      // Dragging the crop area
      setIsDragging(true);
      setDragStart({ x: imgX - cropData.x, y: imgY - cropData.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !imageRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const coords = getImageCoords(x, y);
    if (!coords) return;

    const { imgX, imgY, scale, offsetX, offsetY } = coords;

    // Update cursor based on hover position (when not dragging/resizing)
    if (!isDragging && !isResizing) {
      const cropX = offsetX + cropData.x * scale;
      const cropY = offsetY + cropData.y * scale;
      const cropSize = cropData.size * scale;

      const corners = [
        { x: cropX, y: cropY },
        { x: cropX + cropSize, y: cropY },
        { x: cropX, y: cropY + cropSize },
        { x: cropX + cropSize, y: cropY + cropSize },
      ];

      let foundCorner = -1;
      for (let i = 0; i < corners.length; i++) {
        const corner = corners[i];
        if (corner && isNearCorner(x, y, corner.x, corner.y)) {
          foundCorner = i;
          break;
        }
      }
      setHoverCorner(foundCorner);
    }

    if (isResizing && imageRef.current) {
      const img = imageRef.current;
      const { oppositeX, oppositeY } = resizeStart;

      // Calculate distance from mouse to opposite corner
      const sizeX = Math.abs(imgX - oppositeX);
      const sizeY = Math.abs(imgY - oppositeY);

      // Use larger distance to maintain square
      const newSize = Math.max(
        50,
        Math.min(Math.max(sizeX, sizeY), Math.min(img.width, img.height)),
      );

      // Position crop so opposite corner stays fixed
      const newX = Math.max(
        0,
        Math.min(
          oppositeX - (imgX < oppositeX ? newSize : 0),
          img.width - newSize,
        ),
      );
      const newY = Math.max(
        0,
        Math.min(
          oppositeY - (imgY < oppositeY ? newSize : 0),
          img.height - newSize,
        ),
      );
      const constrainedSize = Math.min(
        img.width - newX,
        img.height - newY,
        newSize,
      );

      setCropData({ x: newX, y: newY, size: constrainedSize });
    } else if (isDragging && imageRef.current) {
      const img = imageRef.current;
      const newX = Math.max(
        0,
        Math.min(imgX - dragStart.x, img.width - cropData.size),
      );
      const newY = Math.max(
        0,
        Math.min(imgY - dragStart.y, img.height - cropData.size),
      );

      setCropData((prev) => ({ ...prev, x: newX, y: newY }));
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsResizing(false);
    setResizeCorner(-1);
  };

  // Redraw canvas when crop data changes
  useEffect(() => {
    if (
      isDialogOpen &&
      previewUrl &&
      imageRef.current?.complete &&
      cropData.size > 0
    ) {
      drawCanvas();
    }
  }, [cropData, isDialogOpen, previewUrl, drawCanvas]);

  if (!user) return null;

  const hasAvatar = !!avatarUrl && avatarUrl.trim().length > 0;
  const displayAvatar = hasAvatar ? avatarUrl : null;
  const avatarInitial =
    user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U";

  // Check if user has GitHub connected
  const hasGitHub = !!(user.githubUsername || (user as any).githubId);
  const githubAvatarUrl = (user as any).githubId
    ? `https://avatars.githubusercontent.com/u/${(user as any).githubId}?v=4&s=400`
    : user.githubUsername
      ? `https://avatars.githubusercontent.com/${user.githubUsername}?v=4&s=400`
      : null;

  const handleSave = async () => {
    if (!selectedFile || !imageRef.current || !canvasRef.current) return;

    setIsUploading(true);
    try {
      const canvas = canvasRef.current;
      const img = imageRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Create a new canvas for the cropped image
      const croppedCanvas = document.createElement("canvas");
      croppedCanvas.width = 400;
      croppedCanvas.height = 400;
      const croppedCtx = croppedCanvas.getContext("2d");
      if (!croppedCtx) return;

      // Draw cropped portion
      croppedCtx.drawImage(
        img,
        cropData.x,
        cropData.y,
        cropData.size,
        cropData.size,
        0,
        0,
        400,
        400,
      );

      // Convert to blob
      croppedCanvas.toBlob(
        async (blob) => {
          if (!blob) {
            setIsUploading(false);
            return;
          }

          try {
            // Create file from blob
            const croppedFile = new File([blob], selectedFile.name, {
              type: selectedFile.type,
            });

            // Store old avatar URL before uploading new one
            const oldAvatarUrl = avatarUrl;

            // Upload new image
            const response = await storageApi.uploadImage(
              croppedFile,
              "avatars",
            );

            // Save new avatar URL to profile
            await profileApi.updateProfile({ avatar: response.url });

            // Update user context
            updateUser({ avatar: response.url });

            // Queue old avatar deletion asynchronously (non-blocking)
            // Only delete if it's not an external URL (GitHub, Google, etc.)
            if (
              oldAvatarUrl &&
              oldAvatarUrl !== response.url &&
              (oldAvatarUrl.includes("/opsilia/avatars/") ||
                oldAvatarUrl.includes("localhost:9000") ||
                oldAvatarUrl.includes("/avatars/"))
            ) {
              try {
                await storageApi.queueFileDeletion(oldAvatarUrl);
              } catch (error) {
                // Log but don't fail - old avatar cleanup is not critical
                console.error("Failed to queue old avatar deletion:", error);
              }
            }

            toast({
              title: "Profile picture updated",
              description:
                "Your profile picture has been updated successfully.",
            });

            // Notify parent component
            onAvatarUpdate?.(response.url);

            // Close dialog and reset
            setIsDialogOpen(false);
            setSelectedFile(null);
            setPreviewUrl(null);
            if (fileInputRef.current) {
              fileInputRef.current.value = "";
            }
          } catch (error: any) {
            console.error("Avatar upload error:", error);
            toast({
              title: "Upload failed",
              description:
                error?.response?.data?.message ||
                "Failed to upload profile picture. Please try again.",
              variant: "error",
            });
          } finally {
            setIsUploading(false);
          }
        },
        selectedFile.type,
        0.95,
      );
    } catch (error: any) {
      console.error("Avatar crop error:", error);
      setIsUploading(false);
      toast({
        title: "Error",
        description: "Failed to process image. Please try again.",
        variant: "error",
      });
    }
  };

  const handleCancel = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setIsDialogOpen(false);
  };

  const handleDialogClose = (open: boolean) => {
    if (!open) {
      // Reset state when dialog closes
      setSelectedFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
    setIsDialogOpen(open);
  };

  const handleUseGitHubAvatar = async () => {
    if (!githubAvatarUrl) return;

    setIsLoadingGitHubAvatar(true);
    try {
      // Store old avatar URL before updating
      const oldAvatarUrl = avatarUrl;

      // Save GitHub avatar URL to profile
      await profileApi.updateProfile({ avatar: githubAvatarUrl });

      // Update user context
      updateUser({ avatar: githubAvatarUrl });

      // Queue old avatar deletion asynchronously (non-blocking)
      // Only delete if it's not an external URL (GitHub, Google, etc.)
      if (
        oldAvatarUrl &&
        oldAvatarUrl !== githubAvatarUrl &&
        (oldAvatarUrl.includes("/opsilia/avatars/") ||
          oldAvatarUrl.includes("localhost:9000") ||
          oldAvatarUrl.includes("/avatars/"))
      ) {
        try {
          await storageApi.queueFileDeletion(oldAvatarUrl);
        } catch (error) {
          // Log but don't fail - old avatar cleanup is not critical
          console.error("Failed to queue old avatar deletion:", error);
        }
      }

      toast({
        title: "Profile picture updated",
        description: "Your GitHub profile picture has been set as your avatar.",
      });

      // Notify parent component
      onAvatarUpdate?.(githubAvatarUrl);

      // Close dialog
      setIsDialogOpen(false);
      setSelectedFile(null);
      setPreviewUrl(null);
    } catch (error: any) {
      console.error("Error setting GitHub avatar:", error);
      toast({
        title: "Error",
        description:
          error?.response?.data?.message ||
          "Failed to set GitHub avatar. Please try again.",
        variant: "error",
      });
    } finally {
      setIsLoadingGitHubAvatar(false);
    }
  };

  return (
    <>
      <aside className="mt-8 lg:mt-0 w-full lg:w-64 flex-shrink-0 flex flex-col items-center lg:items-start gap-3 order-1 lg:order-2">
        <div>
          <p className="text-sm font-medium text-foreground mb-1">
            Profile picture
          </p>
        </div>
        <div className="relative h-32 w-32 sm:h-40 sm:w-40 lg:h-48 lg:w-48">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
          <div className="h-full w-full rounded-full border border-border bg-[#00AA00] flex items-center justify-center overflow-hidden relative">
            {displayAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={displayAvatar}
                alt={user.name || "Profile picture"}
                className="h-full w-full object-cover rounded-full"
                onError={(e) => {
                  // Fallback if image fails to load
                  e.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <span className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-white">
                {avatarInitial}
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleEdit}
            className="absolute bottom-0 right-0 h-8 px-4 text-xs text-foreground border-border hover:bg-muted bg-card shadow-lg flex items-center gap-1"
          >
            <svg
              className="w-3 h-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
            Edit
          </Button>
        </div>
      </aside>

      {/* Image Crop Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Profile Picture</DialogTitle>
            <DialogDescription>
              {previewUrl
                ? "Drag the square to select the area you want to use. The image will be cropped to a square."
                : "Choose a new photo or use your GitHub avatar."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-4 py-4">
            {/* Compression progress indicator */}
            {isCompressing && (
              <div className="w-full max-w-md space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Compressing image...
                  </span>
                  {compressionProgress !== null && (
                    <span className="text-muted-foreground">
                      {Math.round(compressionProgress)}%
                    </span>
                  )}
                </div>
                <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-[#00AA00] h-full transition-all duration-300 ease-out"
                    style={{
                      width: `${compressionProgress ?? 0}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Show current photo or cropping canvas */}
            {previewUrl && !isCompressing ? (
              <>
                {/* Hidden image for reference */}
                <img
                  ref={imageRef}
                  src={previewUrl}
                  alt="Preview"
                  style={{ display: "none" }}
                  onLoad={handleImageLoad}
                  crossOrigin="anonymous"
                />

                {/* Canvas for cropping */}
                <div className="relative border border-border rounded-lg overflow-hidden bg-muted">
                  <canvas
                    ref={canvasRef}
                    width={400}
                    height={400}
                    className={
                      isResizing
                        ? resizeCorner === 1 || resizeCorner === 2
                          ? "cursor-nesw-resize"
                          : "cursor-nwse-resize"
                        : isDragging
                          ? "cursor-move"
                          : hoverCorner !== -1
                            ? hoverCorner === 1 || hoverCorner === 2
                              ? "cursor-nesw-resize"
                              : "cursor-nwse-resize"
                            : "cursor-move"
                    }
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={() => {
                      handleMouseUp();
                      setHoverCorner(-1);
                    }}
                    style={{
                      display: "block",
                      maxWidth: "100%",
                      height: "auto",
                    }}
                  />
                </div>

                <p className="text-xs text-muted-foreground text-center">
                  Click and drag the green square to reposition. The image will
                  be cropped to a square.
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedFile(null);
                    setPreviewUrl(null);
                    if (fileInputRef.current) {
                      fileInputRef.current.value = "";
                    }
                  }}
                  className="text-xs"
                >
                  Change Photo
                </Button>
              </>
            ) : (
              <>
                {/* Current photo preview */}
                <div className="relative w-64 h-64 rounded-full border-2 border-border bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center overflow-hidden">
                  {displayAvatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={displayAvatar}
                      alt={user.name || "Profile picture"}
                      className="h-full w-full object-cover rounded-full"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span className="text-6xl font-semibold text-white">
                      {avatarInitial}
                    </span>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleChoosePhoto}
                    className="flex-1"
                  >
                    <svg
                      className="w-4 h-4 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    Choose Photo
                  </Button>
                  {hasGitHub && githubAvatarUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleUseGitHubAvatar}
                      disabled={isLoadingGitHubAvatar}
                      className="flex-1"
                    >
                      {isLoadingGitHubAvatar ? (
                        <>
                          <svg
                            className="animate-spin -ml-1 mr-2 h-4 w-4"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          Loading...
                        </>
                      ) : (
                        <>
                          <svg
                            className="w-4 h-4 mr-2"
                            fill="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                          </svg>
                          Use GitHub Avatar
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            {previewUrl ? (
              <div className="flex gap-2 w-full">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  disabled={isUploading || isLoadingGitHubAvatar}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={
                    isUploading ||
                    isLoadingGitHubAvatar ||
                    isCompressing ||
                    !selectedFile
                  }
                  className="bg-[#00AA00] text-foreground hover:bg-[#00CC00] flex-1"
                >
                  {isUploading ? (
                    <>
                      <svg
                        className="animate-spin -ml-1 mr-2 h-4 w-4"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Saving...
                    </>
                  ) : (
                    "Save"
                  )}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                className="w-full sm:w-auto"
              >
                Close
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
