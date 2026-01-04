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

  // Check for balance and nesting before processing
  // Typesense should not generate nested mark tags, so we reject them for safety
  const openTags = (sanitized.match(/<mark>/gi) || []).length;
  const closeTags = (sanitized.match(/<\/mark>/gi) || []).length;

  // Check for nesting by tracking depth while scanning
  let depth = 0;
  let hasNesting = false;
  let i = 0;
  while (i < sanitized.length) {
    if (sanitized.substring(i).match(/^<mark>/i)) {
      depth++;
      if (depth > 1) {
        hasNesting = true;
        break; // Early exit if nesting detected
      }
      i += 6; // "<mark>".length
    } else if (sanitized.substring(i).match(/^<\/mark>/i)) {
      depth--;
      if (depth < 0) {
        // Orphaned closing tag - indicates malformed structure
        hasNesting = true;
        break;
      }
      i += 7; // "</mark>".length
    } else {
      i++;
    }
  }

  // If tags are unbalanced or nested, remove all mark tags to be safe
  // This prevents rendering issues and potential XSS from malformed HTML
  if (openTags !== closeTags || hasNesting || depth !== 0) {
    // Unbalanced or nested tags could indicate malicious or malformed content
    sanitized = sanitized.replace(/<\/?mark>/gi, "");
    return sanitized;
  }

  // Tags are balanced and non-nested - return as-is (already sanitized)

  return sanitized;
}
