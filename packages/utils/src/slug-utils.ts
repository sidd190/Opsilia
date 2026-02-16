/**
 * Slug generation and validation utilities
 * Shared between frontend and backend for consistent URL-friendly slugs
 *
 * A slug is a URL-friendly version of a string, typically used in URLs
 * Example: "My Awesome Project!" -> "my-awesome-project"
 */

/**
 * Generate URL-friendly slug from text
 * Converts to lowercase, removes special characters, replaces spaces with hyphens
 *
 * @param text - Text to convert to slug
 * @returns URL-friendly slug
 *
 * @example
 * slugify("My Awesome Project!") // "my-awesome-project"
 * slugify("Hello   World") // "hello-world"
 * slugify("Test_-_Project") // "test-project"
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "") // Remove special chars except spaces and hyphens
    .replace(/[\s_-]+/g, "-") // Replace spaces, underscores, multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ""); // Remove leading/trailing hyphens
}

/**
 * Generate unique slug by checking against existing slugs
 * If slug exists, appends a number (slug-1, slug-2, etc.)
 *
 * @param text - Text to convert to slug
 * @param checkExists - Async function that returns true if slug already exists
 * @returns Promise resolving to unique slug
 *
 * @example
 * const slug = await generateUniqueSlug("My Project", async (slug) => {
 *   return await db.project.exists({ slug });
 * });
 */
export async function generateUniqueSlug(
  text: string,
  checkExists: (slug: string) => Promise<boolean>,
): Promise<string> {
  let slug = slugify(text);
  let counter = 1;
  let finalSlug = slug;

  while (await checkExists(finalSlug)) {
    finalSlug = `${slug}-${counter}`;
    counter++;
  }

  return finalSlug;
}

/**
 * Validate slug format
 * A valid slug contains only lowercase letters, numbers, and hyphens
 * Must not start or end with a hyphen
 *
 * @param slug - Slug to validate
 * @returns True if slug is valid
 *
 * @example
 * isValidSlug("my-project") // true
 * isValidSlug("my_project") // false (underscores not allowed)
 * isValidSlug("-my-project") // false (starts with hyphen)
 * isValidSlug("My-Project") // false (uppercase not allowed)
 */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

/**
 * Sanitize slug to ensure it's valid
 * If slug is invalid, converts it to a valid format
 *
 * @param slug - Slug to sanitize
 * @returns Valid slug
 *
 * @example
 * sanitizeSlug("My_Project") // "my-project"
 * sanitizeSlug("-invalid-") // "invalid"
 */
export function sanitizeSlug(slug: string): string {
  return slugify(slug);
}

/**
 * Extract slug from URL or path
 * Useful for parsing slugs from full URLs
 *
 * @param urlOrPath - URL or path containing slug
 * @returns Extracted slug or null if not found
 *
 * @example
 * extractSlugFromUrl("/projects/my-project") // "my-project"
 * extractSlugFromUrl("https://example.com/user/john-doe/project") // "project"
 */
export function extractSlugFromUrl(urlOrPath: string): string | null {
  const parts = urlOrPath.split("/").filter(Boolean);
  const lastPart = parts[parts.length - 1];

  if (lastPart && isValidSlug(lastPart)) {
    return lastPart;
  }

  return null;
}
