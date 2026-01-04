/**
 * Safely truncates a string to a maximum number of Unicode characters (code points).
 * This prevents splitting multi-byte characters (e.g., emoji, certain non-Latin scripts).
 * 
 * @param text - The string to truncate
 * @param maxLength - Maximum number of Unicode characters (code points) to keep
 * @returns Truncated string that never splits multi-byte characters
 */
export function truncateUnicode(text: string, maxLength: number): string {
  if (!text || maxLength <= 0) {
    return '';
  }

  // Convert string to array of Unicode code points (handles surrogate pairs correctly)
  const chars = Array.from(text);
  
  if (chars.length <= maxLength) {
    return text;
  }

  // Slice the array of code points and join back to string
  return chars.slice(0, maxLength).join('').trim();
}

