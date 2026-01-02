/**
 * HTML sanitization utilities for search result highlights
 * Ensures only safe HTML tags (like <mark>) are allowed to prevent XSS attacks
 */

/**
 * Sanitize HTML to only allow <mark> tags for highlighting
 * Removes all other HTML tags and attributes to prevent XSS
 *
 * @param html - HTML string that may contain unsafe content
 * @returns Sanitized HTML with only <mark> tags preserved
 */
export function sanitizeHighlightHtml(html: string): string {
  if (!html) return "";

  // Remove all HTML tags except <mark> and </mark>
  // This regex removes any tag that is not <mark> or </mark>
  let sanitized = html.replace(/<(?!\/?mark\b)[^>]*>/gi, "");

  // Ensure <mark> tags are properly closed and don't have attributes
  // Replace <mark> with just <mark> (no attributes)
  sanitized = sanitized.replace(/<mark[^>]*>/gi, "<mark>");
  sanitized = sanitized.replace(/<\/mark[^>]*>/gi, "</mark>");

  // Remove any nested or malformed mark tags
  // Count open/close tags to ensure balance
  const openTags = (sanitized.match(/<mark>/gi) || []).length;
  const closeTags = (sanitized.match(/<\/mark>/gi) || []).length;

  // If tags are unbalanced, remove all mark tags to be safe
  if (openTags !== closeTags) {
    // Unbalanced tags could indicate malicious content - remove all mark tags
    sanitized = sanitized.replace(/<\/?mark>/gi, "");
  }

  return sanitized;
}
