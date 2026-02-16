"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { InlineSidebar } from "@/components/dashboard/sidebar";
import { Button } from "@repo/ui";
import { projectFeedApi } from "@/lib/api/project-feed";

interface ProjectUpdate {
  tagline: string;
  projectUrl: string;
  categories: string[];
  techStack: string[];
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

export default function EditProjectPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.id as string;

  const [isLoading, setIsLoading] = useState(true);
  const [projectTitle, setProjectTitle] = useState("");
  const [formData, setFormData] = useState<ProjectUpdate>({
    tagline: "",
    projectUrl: "",
    categories: [],
    techStack: [],
    description: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [customTech, setCustomTech] = useState("");

  useEffect(() => {
    loadProject();
  }, [projectId]);

  const loadProject = async () => {
    try {
      setIsLoading(true);
      const project = await projectFeedApi.getProject(projectId);

      setProjectTitle(project.title);
      setFormData({
        tagline: project.tagline || "",
        projectUrl: project.websiteUrl || "",
        categories: project.categories || [],
        techStack: project.techStack || [],
        description: project.description || "",
      });
    } catch (error: any) {
      console.error("Failed to load project:", error);
      setErrors({
        load: error.response?.data?.message || "Failed to load project",
      });
    } finally {
      setIsLoading(false);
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

    try {
      await projectFeedApi.updateProject(projectId, {
        tagline: formData.tagline,
        websiteUrl: formData.projectUrl,
        categories: formData.categories,
        techStack: formData.techStack,
        description: formData.description,
      });

      // Redirect back to projects list
      router.push("/dashboard/developer/feed-projects");
    } catch (error: any) {
      console.error("Failed to update project:", error);
      setErrors({
        submit:
          error.response?.data?.message ||
          error.message ||
          "Failed to update project",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        `Are you sure you want to delete "${projectTitle}"? This action cannot be undone.`,
      )
    ) {
      return;
    }

    setIsDeleting(true);

    try {
      await projectFeedApi.deleteProject(projectId);
      // Redirect back to projects list
      router.push("/dashboard/developer/feed-projects");
    } catch (error: any) {
      console.error("Failed to delete project:", error);
      setErrors({
        submit:
          error.response?.data?.message ||
          error.message ||
          "Failed to delete project",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col lg:grid lg:grid-cols-[265px_1fr] gap-0 lg:h-full">
        <div className="hidden lg:block lg:overflow-y-auto">
          <InlineSidebar />
        </div>
        <main className="lg:overflow-y-auto bg-background">
          <div className="max-w-5xl mx-auto p-6 lg:p-8">
            <div className="flex items-center justify-center py-12">
              <div className="text-muted-foreground">Loading project...</div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (errors.load) {
    return (
      <div className="flex flex-col lg:grid lg:grid-cols-[265px_1fr] gap-0 lg:h-full">
        <div className="hidden lg:block lg:overflow-y-auto">
          <InlineSidebar />
        </div>
        <main className="lg:overflow-y-auto bg-background">
          <div className="max-w-5xl mx-auto p-6 lg:p-8">
            <div className="flex flex-col items-center justify-center py-12">
              <div className="text-red-500 mb-4">{errors.load}</div>
              <Button onClick={() => router.back()}>Go Back</Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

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
              Back
            </button>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Edit Project
            </h1>
            <p className="text-muted-foreground">Update your project details</p>

            {/* Project Title (Read-only) */}
            <div className="mt-4 p-4 bg-muted/30 rounded-lg border border-border">
              <div className="text-sm text-muted-foreground mb-1">
                Project Name (cannot be changed)
              </div>
              <div className="text-lg font-semibold text-foreground">
                {projectTitle}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Two Column Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-6">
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

            {/* Submit Error */}
            {errors.submit && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-red-600 dark:text-red-400 text-sm">
                  {errors.submit}
                </p>
              </div>
            )}

            {/* Submit Buttons */}
            <div className="flex gap-4 pt-6 border-t border-border">
              <Button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting || isSubmitting}
                variant="outline"
                className="text-red-500 hover:text-red-600 border-red-500/50 hover:border-red-600"
              >
                {isDeleting ? "Deleting..." : "Delete Project"}
              </Button>
              <div className="flex-1" />
              <Button
                type="button"
                onClick={() => router.back()}
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || isDeleting}
                className="bg-[#00AA00] text-white hover:bg-[#00AA00]/90 disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
