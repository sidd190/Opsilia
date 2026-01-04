"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import { Button, Badge } from "@repo/ui";
import {
  ArrowLeftIcon,
  ExternalLinkIcon,
  GitHubLogoIcon,
  Pencil1Icon,
  StarIcon,
} from "@radix-ui/react-icons";
import { useProject, useDeleteProject } from "@/lib/hooks/use-projects";
import { ProjectForm } from "./project-form";
import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { useAuth } from "@/contexts/auth-context";

interface ProjectDetailProps {
  projectId: string;
}

export function ProjectDetail({ projectId }: ProjectDetailProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [showEditForm, setShowEditForm] = useState(false);

  const deleteProject = useDeleteProject(router);
  // Disable query when deletion is in progress or successful
  const isDeleting = deleteProject.isPending || deleteProject.isSuccess;
  const {
    data: project,
    isLoading,
    error,
  } = useProject(projectId, !isDeleting);

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this project?")) {
      return;
    }
    deleteProject.mutate(projectId);
  };

  const handleEdit = () => {
    setShowEditForm(true);
  };

  if (isDeleting) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-white">
          {deleteProject.isPending ? "Deleting project..." : "Redirecting..."}
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-white">Loading project...</div>
      </div>
    );
  }

  // Only show error if there's an actual error and we're not deleting
  if (error || !project) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-red-400">Failed to load project</div>
          <Button
            onClick={() => router.push("/dashboard/developer/projects")}
            variant="outline"
            className="text-white border-white hover:bg-white hover:text-black"
          >
            <ArrowLeftIcon className="h-4 w-4 mr-2" />
            Back to Projects
          </Button>
        </div>
      </div>
    );
  }

  const isOwner = user?.id === project.userId;
  const hasLiveDemo = !!project.url;
  const hasRepository = !!project.repoUrl;
  const isGitHubProject = project.sourceType === "github";

  // Process README to convert relative image URLs to absolute GitHub URLs
  const processReadmeImages = (
    readme: string,
    repoUrl?: string | null,
  ): string => {
    if (!readme || !repoUrl || !isGitHubProject) return readme;

    // Extract owner/repo from GitHub URL (e.g., https://github.com/owner/repo -> owner/repo)
    const githubMatch = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!githubMatch) return readme;

    const [, owner, repo] = githubMatch;
    // Create base URL for main branch (master fallback handled in img onError)
    const baseUrlMain = `https://raw.githubusercontent.com/${owner}/${repo}/main`;

    // Convert relative image URLs to absolute GitHub raw URLs
    // Try main first, fallback to master if main fails
    // Matches markdown images: ![alt](relative/path.png)
    let processed = readme.replace(
      /!\[([^\]]*)\]\((?!https?:\/\/|data:)([^)]+)\)/g,
      (match, alt, path) => {
        // Skip if already absolute URL, protocol-relative URL, or data URI
        if (
          path.startsWith("http://") ||
          path.startsWith("https://") ||
          path.startsWith("data:") ||
          path.startsWith("//")
        ) {
          return match;
        }
        const cleanPath = path.replace(/^\.\//, "").replace(/^\/+/, "");
        // Use main branch, browser will try master if main fails (handled in img onError)
        return `![${alt}](${baseUrlMain}/${cleanPath})`;
      },
    );

    // Convert HTML img tags: <img src="relative/path.png">
    processed = processed.replace(
      /<img([^>]*)\ssrc=["'](?!https?:\/\/|data:)([^"']+)["']([^>]*)>/gi,
      (match, before, src, after) => {
        // Skip if already absolute URL, protocol-relative URL, or data URI
        if (
          src.startsWith("http://") ||
          src.startsWith("https://") ||
          src.startsWith("data:") ||
          src.startsWith("//")
        ) {
          return match;
        }
        const cleanPath = src.replace(/^\.\//, "").replace(/^\/+/, "");
        // Use main branch, browser will try master if main fails (handled in img onError)
        return `<img${before} src="${baseUrlMain}/${cleanPath}"${after}>`;
      },
    );

    return processed;
  };

  const projectReadme =
    (project as any).readme && typeof (project as any).readme === "string"
      ? processReadmeImages((project as any).readme as string, project.repoUrl)
      : null;

  return (
    <ErrorBoundary>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Button
            onClick={() => router.push("/dashboard/developer/projects")}
            variant="ghost"
            className="text-foreground dark:text-white hover:bg-muted"
          >
            <ArrowLeftIcon className="h-4 w-4 mr-2" />
            Back to Projects
          </Button>

          {isOwner && (
            <div className="flex gap-2">
              <Button
                onClick={handleEdit}
                variant="outline"
                size="sm"
                className="text-foreground border-border hover:bg-muted dark:text-white dark:border-white dark:hover:bg-white dark:hover:text-black"
              >
                <Pencil1Icon className="h-4 w-4 mr-2" />
                Edit
              </Button>
              <Button
                onClick={handleDelete}
                variant="outline"
                size="sm"
                className="text-red-400 border-red-400 hover:bg-red-400 hover:text-white"
                disabled={deleteProject.isPending}
              >
                {deleteProject.isPending ? "Deleting..." : "Delete"}
              </Button>
            </div>
          )}
        </div>

        {/* Project Title */}
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold text-foreground dark:text-white">
            {project.name}
          </h1>
          {project.featured && (
            <Badge
              variant="secondary"
              className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
            >
              Featured
            </Badge>
          )}
        </div>

        {/* Two Column Layout: README (left) and About (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
          {/* Left: README */}
          <div className="min-w-0">
            {isGitHubProject && projectReadme ? (
              <div className="border border-border rounded-lg p-4">
                <div className="markdown-body [&>*:first-child]:mt-0">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeRaw, rehypeHighlight]}
                    components={{
                      // Style code blocks
                      code: ({
                        className,
                        children,
                        inline,
                        ...props
                      }: any) => {
                        const match = /language-(\w+)/.exec(className || "");
                        const isInline = inline ?? !match;

                        // Helper function to extract text from React children (handles objects, arrays, elements)
                        const extractText = (node: any): string => {
                          if (
                            typeof node === "string" ||
                            typeof node === "number"
                          ) {
                            return String(node);
                          }
                          if (Array.isArray(node)) {
                            return node.map(extractText).join("");
                          }
                          if (node && typeof node === "object") {
                            // Handle React elements
                            if (node.props && node.props.children) {
                              return extractText(node.props.children);
                            }
                            // Handle plain objects - try to find text properties
                            if (node.children) {
                              return extractText(node.children);
                            }
                            // Last resort: try toString
                            return String(node);
                          }
                          return "";
                        };

                        // Ensure children is a single string for code blocks
                        const codeContent = extractText(children);

                        return !isInline ? (
                          <pre className="bg-gray-100 dark:bg-gray-950 rounded-md p-4 overflow-x-auto border border-gray-300 dark:border-gray-800 my-4">
                            <code
                              className={`${className} text-gray-900 dark:text-gray-100`}
                              {...props}
                            >
                              {codeContent}
                            </code>
                          </pre>
                        ) : (
                          <code
                            className="bg-muted px-1.5 py-0.5 rounded text-sm text-blue-600 dark:text-blue-300 font-mono"
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      },
                      // Style links
                      a: ({ node: _node, ...props }) => (
                        <a
                          className="text-blue-400 hover:text-blue-300 underline"
                          target="_blank"
                          rel="noopener noreferrer"
                          {...props}
                        />
                      ),
                      // Style headings - GitHub style
                      h1: ({ node: _node, ...props }) => (
                        <h1
                          className="text-2xl font-semibold text-foreground dark:text-white mt-0 mb-2 pb-3 border-b border-border first:mt-0"
                          {...props}
                        />
                      ),
                      h2: ({ node: _node, ...props }) => (
                        <h2
                          className="text-xl font-semibold text-foreground dark:text-white mt-4 mb-2 pb-3 border-b border-border"
                          {...props}
                        />
                      ),
                      h3: ({ node: _node, ...props }) => (
                        <h3
                          className="text-lg font-semibold text-foreground dark:text-white mt-4 mb-2"
                          {...props}
                        />
                      ),
                      // Style blockquotes
                      blockquote: ({ node: _node, ...props }) => (
                        <blockquote
                          className="border-l-4 border-border pl-4 italic text-muted-foreground my-4"
                          {...props}
                        />
                      ),
                      // Style lists
                      ul: ({ node: _node, ...props }) => (
                        <ul
                          className="list-disc pl-6 space-y-1 text-foreground dark:text-gray-200 my-4"
                          {...props}
                        />
                      ),
                      ol: ({ node: _node, ...props }) => (
                        <ol
                          className="list-decimal pl-6 space-y-1 text-foreground dark:text-gray-200 my-4"
                          {...props}
                        />
                      ),
                      // Style paragraphs - tighter spacing like GitHub
                      p: ({ node: _node, ...props }) => (
                        <p
                          className="text-foreground dark:text-gray-200 leading-7 mt-0 mb-4 first:mt-0"
                          {...props}
                        />
                      ),
                      // Style tables
                      table: ({ node: _node, ...props }) => (
                        <div className="overflow-x-auto my-4">
                          <table
                            className="min-w-full border-collapse border border-border"
                            {...props}
                          />
                        </div>
                      ),
                      th: ({ node: _node, ...props }) => (
                        <th
                          className="border border-border px-4 py-2 bg-muted text-left font-semibold text-foreground dark:text-white"
                          {...props}
                        />
                      ),
                      td: ({ node: _node, ...props }) => (
                        <td
                          className="border border-border px-4 py-2 text-foreground dark:text-gray-200"
                          {...props}
                        />
                      ),
                      // Style horizontal rules
                      hr: ({ node: _node, ...props }) => (
                        <hr className="border-border my-6" {...props} />
                      ),
                      // Handle HTML br tags
                      br: () => <br />,
                      // Handle HTML img tags
                      img: ({ node: _node, ...props }: any) => (
                        <img
                          {...props}
                          src={props.src}
                          className="max-w-full h-auto rounded-md my-4 inline-block"
                          loading="lazy"
                          alt={props.alt || ""}
                          onError={(e) => {
                            // Try master branch if main fails (only retry once)
                            const target = e.target as HTMLImageElement;
                            const hasRetried =
                              target.getAttribute("data-retried") === "true";
                            if (
                              !hasRetried &&
                              target.src.includes("/main/") &&
                              !target.src.includes("/master/")
                            ) {
                              target.src = target.src.replace(
                                "/main/",
                                "/master/",
                              );
                              target.setAttribute("data-retried", "true");
                            }
                          }}
                        />
                      ),
                    }}
                  >
                    {projectReadme}
                  </ReactMarkdown>
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground">
                {project.description || "No README available for this project."}
              </div>
            )}
          </div>

          {/* Right: About Section */}
          <div className="lg:sticky lg:top-6 h-fit">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground dark:text-white">
                  About
                </h2>
                {isOwner && (
                  <button
                    onClick={handleEdit}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Edit project"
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
                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  </button>
                )}
              </div>

              {project.description && (
                <p className="text-sm text-foreground dark:text-gray-300 leading-relaxed">
                  {project.description}
                </p>
              )}

              {/* Stats */}
              {isGitHubProject && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex items-center gap-2 text-sm">
                    <StarIcon className="h-4 w-4 text-yellow-400" />
                    <span className="text-foreground dark:text-white font-medium">
                      {project.stars ?? 0}
                    </span>
                    <span className="text-muted-foreground">stars</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <svg
                      className="h-4 w-4 text-muted-foreground"
                      fill="currentColor"
                      viewBox="0 0 16 16"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"
                      />
                    </svg>
                    <span className="text-foreground dark:text-white font-medium">
                      {project.forks ?? 0}
                    </span>
                    <span className="text-muted-foreground">forks</span>
                  </div>
                </div>
              )}

              {/* Tech Stack */}
              {project.languages.length > 0 && (
                <div className="pt-2 border-t border-border">
                  <div className="flex flex-wrap gap-2">
                    {project.languages.map((lang) => (
                      <Badge
                        key={lang}
                        variant="outline"
                        className="text-xs bg-blue-500/10 text-blue-300 border-blue-500/30 px-2 py-0.5"
                      >
                        {lang}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 border-t border-border space-y-2">
                {hasLiveDemo && (
                  <a
                    href={project.url!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <Button className="w-full flex items-center gap-2">
                      <ExternalLinkIcon className="h-4 w-4" />
                      View Live Demo
                    </Button>
                  </a>
                )}

                {hasRepository && (
                  <a
                    href={project.repoUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <Button
                      variant={hasLiveDemo ? "outline" : "primary"}
                      className={`w-full flex items-center gap-2 ${
                        isGitHubProject
                          ? "bg-[#238636] hover:bg-[#2ea043] text-white border-[#238636] hover:border-[#2ea043]"
                          : hasLiveDemo
                            ? "text-foreground border-border hover:bg-muted dark:text-white dark:border-white dark:hover:bg-white dark:hover:text-black"
                            : ""
                      }`}
                    >
                      <GitHubLogoIcon className="h-4 w-4" />
                      {isGitHubProject ? "View on GitHub" : "View Repository"}
                    </Button>
                  </a>
                )}
              </div>

              {/* Project Meta */}
              <div className="pt-2 border-t border-border space-y-2 text-xs text-muted-foreground">
                <div>
                  <span>Created by </span>
                  <span className="text-foreground dark:text-white font-medium">
                    {project.user?.name || project.user?.email}
                  </span>
                </div>
                <div>
                  Created{" "}
                  {formatDistanceToNow(new Date(project.createdAt), {
                    addSuffix: true,
                  })}
                </div>
                {project.lastCommit && (
                  <div>
                    Last commit{" "}
                    {formatDistanceToNow(new Date(project.lastCommit), {
                      addSuffix: true,
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        {showEditForm && (
          <ProjectForm
            open={showEditForm}
            onOpenChange={setShowEditForm}
            project={project}
            mode="edit"
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
