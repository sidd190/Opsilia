/**
 * Client-side HTML sanitization utilities for search result highlights
 * Uses DOMPurify to sanitize HTML before rendering with dangerouslySetInnerHTML
 */

import DOMPurify from "isomorphic-dompurify";
import type { Config } from "dompurify";

/**
 * Configuration for DOMPurify to only allow <mark> tags
 * This prevents XSS while preserving search highlighting
 */
const SANITIZE_CONFIG: Config = {
  ALLOWED_TAGS: ["mark"],
  ALLOWED_ATTR: [], // No attributes allowed, not even on <mark>
  KEEP_CONTENT: true, // Keep text content even if tags are removed
};

/**
 * Sanitize HTML content to only allow <mark> tags for highlighting
 * This is a client-side security layer in addition to backend sanitization
 *
 * @param html - HTML string that may contain unsafe content
 * @returns Sanitized HTML safe for use with dangerouslySetInnerHTML
 */
export function sanitizeHighlightHtml(html: string): string {
  if (!html) return "";

  // Use DOMPurify to sanitize, only allowing <mark> tags
  // This removes all other HTML tags, scripts, and dangerous content
  return DOMPurify.sanitize(html, SANITIZE_CONFIG);
}
