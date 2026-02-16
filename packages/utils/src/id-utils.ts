/**
 * ID generation utilities
 * Provides consistent, efficient ID generation across the application
 *
 * DECISION GUIDE:
 *
 * Use UUID v7 for:
 * - Database primary keys (sortable, better indexing)
 * - File storage keys (permanent, need timestamps)
 * - Event IDs (long-lived, high throughput)
 * - Any long-lived data (>1 day)
 *
 * Use CUID2 for:
 * - Session tokens (short-lived, security-focused)
 * - Temporary IDs (minutes to hours)
 * - Merge/verification tokens (short-lived)
 * - URL-safe identifiers where shortness matters
 *
 * UUID v7 Benefits:
 * - Timestamp-based (sortable by creation time)
 * - Better database indexing performance than UUID v4/CUID
 * - Standards-compliant (RFC 4122)
 * - 36 characters (standard UUID format)
 *
 * CUID2 Benefits:
 * - Shorter (24-32 characters, configurable)
 * - URL-safe (no special characters)
 * - Collision-resistant
 * - Better for tokens and temporary IDs
 */

import { uuidv7 } from "uuidv7";
import { createId as createCuid } from "@paralleldrive/cuid2";

/**
 * Generate a UUID v7 for database primary keys
 *
 * Use this for:
 * - Database primary keys (User, Project, etc.)
 * - File uploads (storage keys)
 * - Event IDs
 * - Any long-lived, sortable identifier
 *
 * Benefits over CUID:
 * - Standards-compliant (RFC 4122)
 * - Sortable by creation time
 * - Better database index performance
 * - Better cache locality
 *
 * @returns UUID v7 string (e.g., "018e8c5a-5e8f-7000-8000-0123456789ab")
 *
 * @example
 * const userId = generateDatabaseId();
 * const fileId = generateDatabaseId();
 */
export function generateDatabaseId(): string {
  return uuidv7();
}

/**
 * Alias for generateDatabaseId() for backward compatibility
 * @deprecated Use generateDatabaseId() for clarity
 */
export function generateUUID(): string {
  return generateDatabaseId();
}

/**
 * Generate a CUID2 for short-lived tokens and temporary IDs
 *
 * Use this for:
 * - Session tokens (7 days)
 * - Merge tokens (15 minutes)
 * - Email verification tokens (24 hours)
 * - Temporary upload IDs (minutes)
 * - Any short-lived identifier where security and shortness matter
 *
 * Benefits over UUID:
 * - Shorter (24 characters vs 36)
 * - URL-safe (no hyphens)
 * - Collision-resistant
 * - Better for tokens
 *
 * @returns CUID2 string (e.g., "ckl9j0h4q0000qzrmn831i7rn")
 *
 * @example
 * const sessionToken = generateToken();
 * const mergeToken = generateToken();
 */
export function generateToken(): string {
  return createCuid();
}

/**
 * Generate a short unique ID (not cryptographically secure)
 *
 * Use this for:
 * - Client-side temporary IDs
 * - Non-critical identifiers
 * - UI component keys
 *
 * DO NOT use for:
 * - Database primary keys
 * - Security tokens
 * - File storage keys
 *
 * @param length - Length of the ID (default: 8)
 * @returns Alphanumeric string
 *
 * @example
 * const tempId = generateShortId(); // "aB3xY9zQ"
 * const componentKey = generateShortId(12); // "aB3xY9zQmN4p"
 */
export function generateShortId(length: number = 8): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate a client ID for SSE/WebSocket connections
 *
 * Format: {prefix}_{timestamp}_{random}
 * Example: "client_1704123456789_abc123xyz"
 *
 * @param prefix - Prefix for the client ID (default: "client")
 * @returns Client ID string
 *
 * @example
 * const clientId = generateClientId(); // "client_1704123456789_abc123xyz"
 * const wsId = generateClientId('ws'); // "ws_1704123456789_abc123xyz"
 */
export function generateClientId(prefix: string = "client"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Generate an activity ID for tracking
 *
 * Format: {userId}_{timestamp}_{random}
 * Ensures uniqueness even with high-frequency events
 *
 * @param userId - User ID to include in the activity ID
 * @returns Activity ID string
 *
 * @example
 * const activityId = generateActivityId('user123');
 * // "user123_1704123456789_abc123"
 */
export function generateActivityId(userId: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `${userId}_${timestamp}_${random}`;
}

/**
 * Check if a string is a valid UUID (v4 or v7)
 *
 * @param id - String to validate
 * @returns True if valid UUID format
 *
 * @example
 * isValidUUID("018e8c5a-5e8f-7000-8000-0123456789ab") // true
 * isValidUUID("not-a-uuid") // false
 */
export function isValidUUID(id: string): boolean {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

/**
 * Extract timestamp from UUID v7
 *
 * UUID v7 encodes timestamp in the first 48 bits
 * This allows you to get creation time from the ID
 *
 * @param uuid - UUID v7 string
 * @returns Date object or null if invalid
 *
 * @example
 * const uuid = generateUUID();
 * const createdAt = extractTimestampFromUUID(uuid);
 * console.log(createdAt); // Date object
 */
export function extractTimestampFromUUID(uuid: string): Date | null {
  if (!isValidUUID(uuid)) {
    return null;
  }

  try {
    // UUID v7 format: timestamp is in the first 48 bits (12 hex chars)
    const timestampHex = uuid.replace(/-/g, "").substring(0, 12);
    const timestamp = parseInt(timestampHex, 16);
    return new Date(timestamp);
  } catch {
    return null;
  }
}
