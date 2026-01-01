"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import { Badge } from "@repo/ui";
import {
  ArrowLeftIcon,
  ExternalLinkIcon,
  GitHubLogoIcon,
  StarIcon,
} from "@radix-ui/react-icons";
import { type Project } from "@repo/types";

interface PublicProjectDetailProps {
  project: Project & {
    user?: {
      id: string;
      name: string | null;
      username: string | null;
      avatar: string | null;
    };
    readme?: string | null;
  };
  username: string;
}

export function PublicProjectDetail({
  project,
  username,
}: PublicProjectDetailProps) {
  const hasLiveDemo = !!project.url;
  const hasRepository = !!project.repoUrl;
  const isGitHubProject = project.sourceType === "github";

  // Process README to convert relative image URLs to absolute GitHub URLs
  const processReadmeImages = (
    readme: string,
    repoUrl?: string | null,
  ): string => {
    if (!readme || !repoUrl || !isGitHubProject) return readme;

    // Extract owner/repo from GitHub URL
    const githubMatch = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!githubMatch) return readme;

    const [, owner, repo] = githubMatch;
    const baseUrlMain = `https://raw.githubusercontent.com/${owner}/${repo}/main`;

    // Convert relative image URLs to absolute GitHub raw URLs
    let processed = readme.replace(
      /!\[([^\]]*)\]\((?!https?:\/\/|data:)([^)]+)\)/g,
      (match, alt, path) => {
        if (
          path.startsWith("http://") ||
          path.startsWith("https://") ||
          path.startsWith("data:") ||
          path.startsWith("//")
        ) {
          return match;
        }
        const cleanPath = path.replace(/^\.\//, "").replace(/^\/+/, "");
        return `![${alt}](${baseUrlMain}/${cleanPath})`;
      },
    );

    // Convert HTML img tags
    processed = processed.replace(
      /<img([^>]*)\ssrc=["'](?!https?:\/\/|data:)([^"']+)["']([^>]*)>/gi,
      (match, before, src, after) => {
        if (
          src.startsWith("http://") ||
          src.startsWith("https://") ||
          src.startsWith("data:") ||
          src.startsWith("//")
        ) {
          return match;
        }
        const cleanPath = src.replace(/^\.\//, "").replace(/^\/+/, "");
        return `<img${before} src="${baseUrlMain}/${cleanPath}"${after}>`;
      },
    );

    return processed;
  };

  const projectReadme =
    project.readme && typeof project.readme === "string"
      ? processReadmeImages(project.readme, project.repoUrl)
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          href={`/${username}`}
          className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeftIcon className="h-4 w-4 mr-2" />
          Back to Profile
        </Link>
      </div>

      {/* Project Title */}
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-bold text-foreground">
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
                    code: ({ className, children, inline, ...props }: any) => {
                      const match = /language-(\w+)/.exec(className || "");
                      const isInline = inline ?? !match;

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
                          if (node.props && node.props.children) {
                            return extractText(node.props.children);
                          }
                          if (node.children) {
                            return extractText(node.children);
                          }
                          return String(node);
                        }
                        return "";
                      };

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
                    a: ({ node: _node, ...props }) => (
                      <a
                        className="text-blue-400 hover:text-blue-300 underline"
                        target="_blank"
                        rel="noopener noreferrer"
                        {...props}
                      />
                    ),
                    h1: ({ node: _node, ...props }) => (
                      <h1
                        className="text-2xl font-semibold text-foreground mt-0 mb-2 pb-3 border-b border-border first:mt-0"
                        {...props}
                      />
                    ),
                    h2: ({ node: _node, ...props }) => (
                      <h2
                        className="text-xl font-semibold text-foreground mt-4 mb-2 pb-3 border-b border-border"
                        {...props}
                      />
                    ),
                    h3: ({ node: _node, ...props }) => (
                      <h3
                        className="text-lg font-semibold text-foreground mt-4 mb-2"
                        {...props}
                      />
                    ),
                    blockquote: ({ node: _node, ...props }) => (
                      <blockquote
                        className="border-l-4 border-border pl-4 italic text-muted-foreground my-4"
                        {...props}
                      />
                    ),
                    ul: ({ node: _node, ...props }) => (
                      <ul
                        className="list-disc pl-6 space-y-1 text-foreground my-4"
                        {...props}
                      />
                    ),
                    ol: ({ node: _node, ...props }) => (
                      <ol
                        className="list-decimal pl-6 space-y-1 text-foreground my-4"
                        {...props}
                      />
                    ),
                    p: ({ node: _node, ...props }) => (
                      <p
                        className="text-foreground leading-7 mt-0 mb-4 first:mt-0"
                        {...props}
                      />
                    ),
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
                        className="border border-border px-4 py-2 bg-muted text-left font-semibold text-foreground"
                        {...props}
                      />
                    ),
                    td: ({ node: _node, ...props }) => (
                      <td
                        className="border border-border px-4 py-2 text-foreground"
                        {...props}
                      />
                    ),
                    hr: ({ node: _node, ...props }) => (
                      <hr className="border-border my-6" {...props} />
                    ),
                    br: () => <br />,
                    img: ({ node: _node, ...props }: any) => (
                      <img
                        {...props}
                        src={props.src}
                        className="max-w-full h-auto rounded-md my-4 inline-block"
                        loading="lazy"
                        alt={props.alt || ""}
                        onError={(e) => {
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
          <div className="border border-border rounded-lg p-4 space-y-4">
            <h2 className="text-lg font-semibold text-foreground">About</h2>

            {/* Description */}
            {project.description && (
              <p className="text-sm text-muted-foreground">
                {project.description}
              </p>
            )}

            {/* Links */}
            <div className="space-y-2">
              {hasLiveDemo && (
                <a
                  href={project.url || ""}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-primary-500 hover:text-primary-400 transition-colors"
                >
                  <ExternalLinkIcon className="h-4 w-4" />
                  Live Demo
                </a>
              )}
              {hasRepository && (
                <a
                  href={project.repoUrl || ""}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-primary-500 hover:text-primary-400 transition-colors"
                >
                  <GitHubLogoIcon className="h-4 w-4" />
                  View Repository
                </a>
              )}
              {project.demoUrl && (
                <a
                  href={project.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-primary-500 hover:text-primary-400 transition-colors"
                >
                  <ExternalLinkIcon className="h-4 w-4" />
                  Demo
                </a>
              )}
            </div>

            {/* GitHub Stats */}
            {isGitHubProject && (project.stars > 0 || project.forks > 0) && (
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                {project.stars > 0 && (
                  <div className="flex items-center gap-1">
                    <StarIcon className="h-4 w-4" />
                    <span>{project.stars}</span>
                  </div>
                )}
                {project.forks > 0 && (
                  <div className="flex items-center gap-1">
                    <GitHubLogoIcon className="h-4 w-4" />
                    <span>{project.forks}</span>
                  </div>
                )}
              </div>
            )}

            {/* Technologies */}
            {project.technologies && project.technologies.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-2">
                  Technologies
                </h3>
                <div className="flex flex-wrap gap-2">
                  {project.technologies.map((tech, index) => (
                    <Badge
                      key={index}
                      variant="secondary"
                      className="text-xs"
                    >
                      {tech}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Languages */}
            {project.languages && project.languages.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-2">
                  Languages
                </h3>
                <div className="flex flex-wrap gap-2">
                  {project.languages.map((lang, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {lang}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Created Date */}
            <div className="text-xs text-muted-foreground pt-2 border-t border-border">
              Created {formatDistanceToNow(new Date(project.createdAt))} ago
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

