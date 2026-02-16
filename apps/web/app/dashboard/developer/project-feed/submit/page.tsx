"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { InlineSidebar } from "@/components/dashboard/sidebar";
import { Button } from "@repo/ui";
import { projectFeedApi } from "@/lib/api/project-feed";

interface ProjectSubmission {
  name: string;
  tagline: string;
  projectUrl: string;
  categories: string[];
  techStack: string[];
  logo: File | null;
  screenshots: File[];
  description: string;
}

const AVAILABLE_CATEGORIES = [
  "Web Development",
  "Mobile App",
  "AI/ML",
  "DevTools",
  "SaaS",
  "Open Source",
  "Design Tools",
  "Productivity",
  "Education",
  "Gaming",
  "E-commerce",
  "Social Media",
  "Finance",
  "Health & Fitness",
  "Entertainment",
];

const AVAILABLE_TECH = [
  "React",
  "Next.js",
  "Vue.js",
  "Angular",
  "Node.js",
  "Python",
  "Django",
  "Flask",
  "TypeScript",
  "JavaScript",
  "Go",
  "Rust",
  "Java",
  "Kotlin",
  "Swift",
  "React Native",
  "Flutter",
  "PostgreSQL",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "Firebase",
  "TailwindCSS",
];

export default function SubmitProjectPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<ProjectSubmission>({
    name: "",
    tagline: "",
    projectUrl: "",
    categories: [],
    techStack: [],
    logo: null,
    screenshots: [],
    description: "",
  });

  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [screenshotPreviews, setScreenshotPreviews] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionProgress, setSubmissionProgress] = useState(0);
  const [submissionState, setSubmissionState] = useState<string>("");
  const [customTech, setCustomTech] = useState("");
  const [logoDimensions, setLogoDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [screenshotDimensions, setScreenshotDimensions] = useState<
    Array<{ width: number; height: number }>
  >([]);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setErrors({ ...errors, logo: "Logo must be less than 2MB" });
      return;
    }

    if (!file.type.startsWith("image/")) {
      setErrors({ ...errors, logo: "Logo must be an image" });
      return;
    }

    // Check dimensions
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      // Check if it's 500x500
      if (img.width !== 500 || img.height !== 500) {
        setErrors({ ...errors, logo: "Logo must be exactly 500x500 pixels" });
        setFormData({ ...formData, logo: null });
        setLogoPreview(null);
        setLogoDimensions(null);
        URL.revokeObjectURL(objectUrl);
      } else {
        setFormData({ ...formData, logo: file });
        setLogoPreview(objectUrl);
        setLogoDimensions({ width: img.width, height: img.height });
        setErrors({ ...errors, logo: "" });
        // Don't revoke URL here - it's needed for preview
      }
    };

    img.onerror = () => {
      setErrors({ ...errors, logo: "Failed to load image" });
      URL.revokeObjectURL(objectUrl);
    };

    img.src = objectUrl;
  };

  const handleScreenshotsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);

    if (files.length === 0) return;

    // Check if adding these files would exceed the limit
    const totalFiles = formData.screenshots.length + files.length;
    if (totalFiles > 3) {
      setErrors({ ...errors, screenshots: "Maximum 3 screenshots allowed" });
      return;
    }

    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setErrors({
          ...errors,
          screenshots: "Each screenshot must be less than 5MB",
        });
        return;
      }
      if (!file.type.startsWith("image/")) {
        setErrors({ ...errors, screenshots: "All files must be images" });
        return;
      }
    }

    // Check dimensions for new screenshots
    const dimensionsPromises = files.map((file) => {
      return new Promise<{
        width: number;
        height: number;
        valid: boolean;
        file: File;
        preview: string;
      }>((resolve) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
          const valid = img.width === 1200 && img.height === 630;
          resolve({
            width: img.width,
            height: img.height,
            valid,
            file,
            preview: objectUrl,
          });
        };

        img.onerror = () => {
          resolve({
            width: 0,
            height: 0,
            valid: false,
            file,
            preview: objectUrl,
          });
          URL.revokeObjectURL(objectUrl);
        };

        img.src = objectUrl;
      });
    });

    Promise.all(dimensionsPromises).then((results) => {
      // Check if all new screenshots match 1200x630
      const allValid = results.every((result) => result.valid);

      if (!allValid) {
        setErrors({
          ...errors,
          screenshots: "All screenshots must be exactly 1200x630 pixels",
        });
        // Clean up object URLs
        results.forEach((result) => URL.revokeObjectURL(result.preview));
      } else {
        // Add new screenshots to existing ones
        const newScreenshots = [
          ...formData.screenshots,
          ...results.map((r) => r.file),
        ];
        const newPreviews = [
          ...screenshotPreviews,
          ...results.map((r) => r.preview),
        ];
        const newDimensions = [
          ...screenshotDimensions,
          ...results.map((r) => ({ width: r.width, height: r.height })),
        ];

        setFormData({ ...formData, screenshots: newScreenshots });
        setScreenshotPreviews(newPreviews);
        setScreenshotDimensions(newDimensions);
        setErrors({ ...errors, screenshots: "" });
      }
    });

    // Reset the input so the same file can be selected again
    e.target.value = "";
  };

  const removeScreenshot = (index: number) => {
    const newScreenshots = formData.screenshots.filter((_, i) => i !== index);
    const newPreviews = screenshotPreviews.filter((_, i) => i !== index);
    const newDimensions = screenshotDimensions.filter((_, i) => i !== index);

    // Revoke the object URL to free memory
    const urlToRevoke = screenshotPreviews[index];
    if (urlToRevoke) {
      URL.revokeObjectURL(urlToRevoke);
    }

    setFormData({ ...formData, screenshots: newScreenshots });
    setScreenshotPreviews(newPreviews);
    setScreenshotDimensions(newDimensions);
  };

  const moveScreenshot = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= formData.screenshots.length) return;

    const newScreenshots = [...formData.screenshots];
    const newPreviews = [...screenshotPreviews];
    const newDimensions = [...screenshotDimensions];

    // Swap items - with type safety
    const tempScreenshot = newScreenshots[fromIndex];
    const tempPreview = newPreviews[fromIndex];
    const tempDimension = newDimensions[fromIndex];

    if (tempScreenshot && tempPreview && tempDimension) {
      newScreenshots[fromIndex] = newScreenshots[toIndex]!;
      newScreenshots[toIndex] = tempScreenshot;

      newPreviews[fromIndex] = newPreviews[toIndex]!;
      newPreviews[toIndex] = tempPreview;

      newDimensions[fromIndex] = newDimensions[toIndex]!;
      newDimensions[toIndex] = tempDimension;

      setFormData({ ...formData, screenshots: newScreenshots });
      setScreenshotPreviews(newPreviews);
      setScreenshotDimensions(newDimensions);
    }
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (
      value &&
      !formData.categories.includes(value) &&
      formData.categories.length < 3
    ) {
      setFormData({
        ...formData,
        categories: [...formData.categories, value],
      });
    }
  };

  const removeCategory = (category: string) => {
    setFormData({
      ...formData,
      categories: formData.categories.filter((c) => c !== category),
    });
  };

  const handleTechChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (
      value &&
      !formData.techStack.includes(value) &&
      formData.techStack.length < 10
    ) {
      setFormData({
        ...formData,
        techStack: [...formData.techStack, value],
      });
    }
  };

  const removeTech = (tech: string) => {
    setFormData({
      ...formData,
      techStack: formData.techStack.filter((t) => t !== tech),
    });
  };

  const handleAddCustomTech = () => {
    const trimmedTech = customTech.trim();
    if (
      trimmedTech &&
      !formData.techStack.includes(trimmedTech) &&
      formData.techStack.length < 10
    ) {
      setFormData({
        ...formData,
        techStack: [...formData.techStack, trimmedTech],
      });
      setCustomTech("");
    }
  };

  const handleCustomTechKeyPress = (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddCustomTech();
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Title validation (45 chars max)
    if (!formData.name.trim()) {
      newErrors.name = "Project name is required";
    } else if (formData.name.length > 45) {
      newErrors.name = "Project name must be 45 characters or less";
    }

    // Tagline validation (60 chars max)
    if (!formData.tagline.trim()) {
      newErrors.tagline = "Tagline is required";
    } else if (formData.tagline.length > 60) {
      newErrors.tagline = "Tagline must be 60 characters or less";
    }

    // Project URL validation
    if (!formData.projectUrl.trim()) {
      newErrors.projectUrl = "Project URL is required";
    } else if (formData.projectUrl.length > 60) {
      newErrors.projectUrl = "Project URL must be 60 characters or less";
    } else {
      try {
        new URL(formData.projectUrl);
      } catch {
        newErrors.projectUrl = "Please enter a valid URL";
      }
    }

    // Categories validation (1-3 categories)
    if (formData.categories.length === 0) {
      newErrors.categories = "Select at least one category";
    } else if (formData.categories.length > 3) {
      newErrors.categories = "Select up to 3 categories";
    }

    // Tech stack validation (1-10 technologies)
    if (formData.techStack.length === 0) {
      newErrors.techStack = "Select at least one technology";
    } else if (formData.techStack.length > 10) {
      newErrors.techStack = "Select up to 10 technologies";
    }

    // Logo validation (required, 500x500px, 2MB max, specific formats)
    if (!formData.logo) {
      newErrors.logo = "Logo is required";
    } else {
      // File size check (2MB max)
      const maxSize = 2 * 1024 * 1024; // 2MB
      if (formData.logo.size > maxSize) {
        newErrors.logo = "Logo must be under 2MB";
      }

      // File type check
      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!allowedTypes.includes(formData.logo.type)) {
        newErrors.logo = "Logo must be a JPEG, PNG, or WebP image";
      }

      // Note: Dimension validation (500x500px) will be checked on backend with sharp
    }

    // Screenshots validation (1-3 screenshots, 1200x630px, 5MB max each)
    if (formData.screenshots.length === 0) {
      newErrors.screenshots = "At least one screenshot is required";
    } else if (formData.screenshots.length > 3) {
      newErrors.screenshots = "Upload up to 3 screenshots";
    } else {
      // Check each screenshot
      for (let i = 0; i < formData.screenshots.length; i++) {
        const screenshot = formData.screenshots[i];
        if (!screenshot) continue;

        const maxSize = 5 * 1024 * 1024; // 5MB per file

        if (screenshot.size > maxSize) {
          newErrors.screenshots = `Screenshot ${i + 1} must be under 5MB`;
          break;
        }

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(screenshot.type)) {
          newErrors.screenshots = `Screenshot ${i + 1} must be a JPEG, PNG, or WebP image`;
          break;
        }
      }
      // Note: Dimension validation (1200x630px) will be checked on backend with sharp
    }

    // Description validation (5000 chars max)
    if (!formData.description.trim()) {
      newErrors.description = "Description is required";
    } else if (formData.description.length > 5000) {
      newErrors.description = "Description must be 5000 characters or less";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmissionProgress(0);
    setSubmissionState("Uploading...");

    try {
      if (!formData.logo) throw new Error("Logo is required");
      if (formData.screenshots.length === 0)
        throw new Error("At least one screenshot is required");

      console.log("Submitting with files:", {
        logo: formData.logo?.name,
        screenshots: formData.screenshots.map((f) => f.name),
        screenshotCount: formData.screenshots.length,
      });

      const projectData = {
        title: formData.name,
        tagline: formData.tagline,
        description: formData.description,
        categories: formData.categories,
        techStack: formData.techStack,
        websiteUrl: formData.projectUrl,
      };

      const result = await projectFeedApi.submitProjectWithPolling(
        projectData,
        {
          logo: formData.logo,
          screenshots: formData.screenshots,
        },
        (progress, state) => {
          setSubmissionProgress(progress);

          // Update user-friendly state messages
          if (progress < 20) {
            setSubmissionState("Uploading logo...");
          } else if (progress < 60) {
            setSubmissionState("Uploading screenshots...");
          } else if (progress < 80) {
            setSubmissionState("Creating project...");
          } else if (progress < 100) {
            setSubmissionState("Finalizing...");
          } else {
            setSubmissionState("Complete!");
          }
        },
      );

      // Redirect to project page
      if (result.project?.username && result.project?.slug) {
        router.push(`/${result.project.username}/feed/${result.project.slug}`);
      } else {
        // Fallback to dashboard if slug not available
        router.push("/dashboard/developer/projects");
      }
    } catch (error: any) {
      console.error("Failed to submit project:", error);
      setErrors({
        submit:
          error.response?.data?.message ||
          error.message ||
          "Failed to submit project",
      });
    } finally {
      setIsSubmitting(false);
      setSubmissionProgress(0);
      setSubmissionState("");
    }
  };

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[265px_1fr] gap-0 lg:h-full">
      <div className="hidden lg:block lg:overflow-y-auto">
        <InlineSidebar />
      </div>

      <main className="lg:overflow-y-auto bg-background">
        <div className="max-w-5xl mx-auto p-6 lg:p-8">
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4 transition-colors"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Back to Feed
            </button>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Submit Your Project
            </h1>
            <p className="text-muted-foreground">
              Share your amazing project with the Opsilia community
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Two Column Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-6">
                {/* Project Name */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-foreground">
                      Project name <span className="text-red-500">*</span>
                    </label>
                    <span className="text-sm text-muted-foreground">
                      {formData.name.length}/45
                    </span>
                  </div>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    maxLength={45}
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-foreground focus:border-[#00AA00] focus:outline-none"
                    placeholder="Enter project name"
                  />
                  {errors.name && (
                    <span className="text-red-500 text-sm mt-1 block">
                      {errors.name}
                    </span>
                  )}
                </div>

                {/* Tagline */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-foreground">
                      Tagline <span className="text-red-500">*</span>
                    </label>
                    <span className="text-sm text-muted-foreground">
                      {formData.tagline.length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    value={formData.tagline}
                    onChange={(e) =>
                      setFormData({ ...formData, tagline: e.target.value })
                    }
                    maxLength={60}
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-foreground focus:border-[#00AA00] focus:outline-none"
                    placeholder="Brief description"
                  />
                  {errors.tagline && (
                    <span className="text-red-500 text-sm mt-1 block">
                      {errors.tagline}
                    </span>
                  )}
                </div>

                {/* Built with (Tech Stack) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-foreground">
                      Built with <span className="text-red-500">*</span>
                    </label>
                    <span className="text-sm text-muted-foreground">
                      {formData.techStack.length}/10 selected
                    </span>
                  </div>

                  {/* Selected Tech Stack */}
                  {formData.techStack.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {formData.techStack.map((tech) => (
                        <button
                          key={tech}
                          type="button"
                          onClick={() => removeTech(tech)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-[#00AA00] text-white hover:bg-[#00AA00]/90 transition-colors"
                        >
                          <span>{tech}</span>
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Dropdown to add technologies */}
                  <div className="relative">
                    <select
                      onChange={handleTechChange}
                      value=""
                      disabled={formData.techStack.length >= 10}
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-foreground focus:border-[#00AA00] focus:outline-none appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">Select technology</option>
                      {AVAILABLE_TECH.filter(
                        (tech) => !formData.techStack.includes(tech),
                      ).map((tech) => (
                        <option key={tech} value={tech}>
                          {tech}
                        </option>
                      ))}
                    </select>
                    <svg
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </div>

                  {/* Custom technology input */}
                  <div className="flex gap-2 mt-3">
                    <input
                      type="text"
                      value={customTech}
                      onChange={(e) => setCustomTech(e.target.value)}
                      onKeyPress={handleCustomTechKeyPress}
                      placeholder="Or add custom technology"
                      maxLength={12}
                      disabled={formData.techStack.length >= 10}
                      className="flex-1 px-4 py-2.5 bg-background border border-border rounded-lg text-foreground focus:border-[#00AA00] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <Button
                      type="button"
                      onClick={handleAddCustomTech}
                      disabled={
                        !customTech.trim() || formData.techStack.length >= 10
                      }
                      className="bg-[#00AA00] text-white hover:bg-[#00AA00]/90 disabled:opacity-50"
                    >
                      Add
                    </Button>
                  </div>

                  {errors.techStack && (
                    <span className="text-red-500 text-sm mt-1 block">
                      {errors.techStack}
                    </span>
                  )}
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                {/* Project URL */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-foreground">
                      Project URL <span className="text-red-500">*</span>
                    </label>
                    <span className="text-sm text-muted-foreground">
                      {formData.projectUrl.length}/60
                    </span>
                  </div>
                  <input
                    type="url"
                    value={formData.projectUrl}
                    onChange={(e) =>
                      setFormData({ ...formData, projectUrl: e.target.value })
                    }
                    maxLength={60}
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-foreground focus:border-[#00AA00] focus:outline-none"
                    placeholder="https://"
                  />
                  {errors.projectUrl && (
                    <span className="text-red-500 text-sm mt-1 block">
                      {errors.projectUrl}
                    </span>
                  )}
                </div>

                {/* Category */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-foreground">
                      Category(ies) <span className="text-red-500">*</span>
                    </label>
                    <span className="text-sm text-muted-foreground">
                      {formData.categories.length}/3 selected
                    </span>
                  </div>

                  {/* Selected Categories */}
                  {formData.categories.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {formData.categories.map((category) => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => removeCategory(category)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-[#00AA00] text-white hover:bg-[#00AA00]/90 transition-colors"
                        >
                          <span>{category}</span>
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Dropdown to add categories */}
                  <div className="relative">
                    <select
                      onChange={handleCategoryChange}
                      value=""
                      disabled={formData.categories.length >= 3}
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-foreground focus:border-[#00AA00] focus:outline-none appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">Select category</option>
                      {AVAILABLE_CATEGORIES.filter(
                        (cat) => !formData.categories.includes(cat),
                      ).map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                    <svg
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </div>
                  {errors.categories && (
                    <span className="text-red-500 text-sm mt-1 block">
                      {errors.categories}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Logo */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-3">
                Logo <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-muted-foreground mb-3">
                500×500px • Maximum 2MB • JPEG, PNG, or WebP
              </p>
              <div className="flex items-start gap-4">
                {logoPreview && (
                  <div
                    onClick={() => setExpandedImage(logoPreview)}
                    className="w-24 h-24 rounded-lg overflow-hidden bg-muted border border-border cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <label className="flex-1 cursor-pointer">
                  <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-muted-foreground/50 transition-colors bg-muted/30">
                    <svg
                      className="w-10 h-10 mx-auto mb-2 text-muted-foreground"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      />
                    </svg>
                    <p className="text-sm text-muted-foreground">
                      Click to upload logo
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="hidden"
                  />
                </label>
              </div>
              {errors.logo && (
                <span className="text-red-500 text-sm mt-2 block">
                  {errors.logo}
                </span>
              )}
            </div>

            {/* Screenshots */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-3">
                Screenshots <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-muted-foreground mb-3">
                1200×630px • 1-3 images • Maximum 5MB each • JPEG, PNG, or WebP
              </p>
              <div className="space-y-4">
                {screenshotPreviews.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {screenshotPreviews.map((preview, index) => (
                      <div key={index} className="relative space-y-2 group">
                        <div
                          onClick={() => setExpandedImage(preview)}
                          className="aspect-video rounded-lg overflow-hidden bg-muted border border-border cursor-pointer hover:opacity-80 transition-opacity"
                        >
                          <img
                            src={preview}
                            alt={`Screenshot ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        {/* Remove button */}
                        <button
                          type="button"
                          onClick={() => removeScreenshot(index)}
                          className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-1.5 transition-colors z-10"
                          title="Remove screenshot"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>

                        {/* Reorder buttons */}
                        {formData.screenshots.length > 1 && (
                          <div className="absolute bottom-2 left-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                            {index > 0 && (
                              <button
                                type="button"
                                onClick={() => moveScreenshot(index, index - 1)}
                                className="bg-background/90 hover:bg-background text-foreground rounded-full p-1.5 transition-colors border border-border"
                                title="Move left"
                              >
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 19l-7-7 7-7"
                                  />
                                </svg>
                              </button>
                            )}
                            {index < formData.screenshots.length - 1 && (
                              <button
                                type="button"
                                onClick={() => moveScreenshot(index, index + 1)}
                                className="bg-background/90 hover:bg-background text-foreground rounded-full p-1.5 transition-colors border border-border"
                                title="Move right"
                              >
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 5l7 7-7 7"
                                  />
                                </svg>
                              </button>
                            )}
                          </div>
                        )}

                        {/* Screenshot number badge */}
                        <div className="absolute top-2 left-2 bg-background/90 text-foreground text-xs font-medium px-2 py-1 rounded">
                          {index + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {formData.screenshots.length < 3 && (
                  <label className="cursor-pointer block">
                    <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-muted-foreground/50 transition-colors bg-muted/30">
                      <svg
                        className="w-10 h-10 mx-auto mb-2 text-muted-foreground"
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
                      <p className="text-sm text-muted-foreground">
                        {formData.screenshots.length === 0
                          ? "Click to upload screenshots"
                          : `Add ${3 - formData.screenshots.length} more screenshot${3 - formData.screenshots.length > 1 ? "s" : ""}`}
                      </p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleScreenshotsChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              {errors.screenshots && (
                <span className="text-red-500 text-sm mt-2 block">
                  {errors.screenshots}
                </span>
              )}
              <span className="text-muted-foreground text-sm mt-2 block">
                {formData.screenshots.length}/3 uploaded
              </span>
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-foreground">
                  Project Description <span className="text-red-500">*</span>
                </label>
                <span className="text-sm text-muted-foreground">
                  {formData.description.length}/5000
                </span>
              </div>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                maxLength={5000}
                rows={8}
                className="w-full px-4 py-3 bg-background border border-border rounded-lg text-foreground focus:border-[#00AA00] focus:outline-none resize-none"
                placeholder="Describe your project in detail..."
              />
              {errors.description && (
                <span className="text-red-500 text-sm mt-1 block">
                  {errors.description}
                </span>
              )}
            </div>

            {/* Submit Buttons */}
            <div className="flex gap-4 pt-6 border-t border-border">
              <Button
                type="button"
                onClick={() => router.back()}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-[#00AA00] text-white hover:bg-[#00AA00]/90 disabled:opacity-50"
              >
                {isSubmitting ? "Submitting..." : "Submit Project"}
              </Button>
            </div>
          </form>

          {/* Image Expansion Modal */}
          {expandedImage && (
            <div
              onClick={() => setExpandedImage(null)}
              className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 cursor-pointer"
            >
              <div className="relative max-w-7xl max-h-[90vh] w-full h-full flex items-center justify-center">
                <button
                  onClick={() => setExpandedImage(null)}
                  className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors z-10"
                >
                  <svg
                    className="w-8 h-8"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
                <img
                  src={expandedImage}
                  alt="Expanded view"
                  className="max-w-full max-h-full object-contain"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            </div>
          )}

          {/* Submission Progress Modal */}
          {isSubmitting && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4">
                <h3 className="text-lg font-semibold mb-4 text-foreground">
                  Submitting Project
                </h3>

                {/* Progress bar */}
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 mb-4">
                  <div
                    className="bg-[#00AA00] h-2.5 rounded-full transition-all duration-300"
                    style={{ width: `${submissionProgress}%` }}
                  />
                </div>

                {/* Status text */}
                <p className="text-sm text-muted-foreground text-center">
                  {submissionState} ({submissionProgress}%)
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
