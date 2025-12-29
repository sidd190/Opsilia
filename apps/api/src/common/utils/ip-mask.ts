/**
 * Utility functions for IP address masking in logs.
 *
 * Privacy Compliance (GDPR/CCPA):
 * - IP addresses are PII and should be masked in application logs
 * - Full IPs are stored in audit logs (with 90-day retention) for security purposes
 * - Application logs use masked IPs to reduce PII exposure
 *
 * Masking Strategy:
 * - IPv4: Keep first 3 octets, mask last octet (e.g., 192.168.1.xxx)
 * - IPv6: Keep first 3 groups, mask remaining 5 groups (e.g., 2001:0db8:85a3:xxxx:xxxx:xxxx:xxxx:xxxx)
 * - IPv4-mapped IPv6: Mask IPv4 part (e.g., ::ffff:192.168.1.xxx)
 * - Localhost: Keep as-is (not PII)
 */

/**
 * Validate IPv4 octets are numeric and within valid range (0-255)
 * @param parts - Array of octet strings
 * @returns true if all octets are valid
 */
function isValidIPv4Octets(parts: string[]): boolean {
  if (parts.length !== 4) {
    return false;
  }

  for (const part of parts) {
    // Trim whitespace
    const trimmed = part.trim();

    // Check if part is numeric (handles empty strings and non-numeric)
    const num = Number.parseInt(trimmed, 10);
    if (Number.isNaN(num)) {
      return false;
    }

    // Check if within valid range (0-255)
    if (num < 0 || num > 255) {
      return false;
    }

    // Ensure the string representation matches the parsed number
    // This prevents cases like "01" or "001" being parsed as valid numbers
    // but not matching standard IP format (allows "0" but rejects "01", "001", etc.)
    if (trimmed !== num.toString()) {
      return false;
    }
  }

  return true;
}

/**
 * Expand IPv6 compressed notation (::) to full 8 groups
 * @param ipAddress - IPv6 address with possible compression
 * @returns Array of 8 hex groups
 */
function expandIPv6(ipAddress: string): string[] | null {
  // Check for IPv4-mapped IPv6 (e.g., ::ffff:192.168.1.1)
  // These should be handled as IPv4, not IPv6
  if (ipAddress.includes(".")) {
    return null; // Let IPv4 handler deal with it
  }

  // Split by ":" to get groups
  const parts = ipAddress.split(":");

  // Find the position of "::" (compressed section)
  const compressionIndex = parts.findIndex((part) => part === "");

  if (compressionIndex === -1) {
    // No compression, should have 8 groups
    if (parts.length === 8) {
      return parts;
    }
    return null; // Invalid format
  }

  // Handle compression
  // Count groups before and after compression
  // Filter out empty strings that occur when :: is at start/end
  const beforeCompression = parts
    .slice(0, compressionIndex)
    .filter((p) => p !== "");
  const afterCompression = parts
    .slice(compressionIndex + 1)
    .filter((p) => p !== "");

  // Calculate how many zero groups to insert
  const totalGroups = beforeCompression.length + afterCompression.length;
  const zeroGroupsNeeded = 8 - totalGroups;

  if (zeroGroupsNeeded < 1) {
    return null; // Invalid: too many groups
  }

  // Build expanded array: before + zeros + after
  const expanded: string[] = [
    ...beforeCompression,
    ...Array(zeroGroupsNeeded).fill("0"),
    ...afterCompression,
  ];

  return expanded.length === 8 ? expanded : null;
}

/**
 * Validate IPv6 hex groups
 * @param groups - Array of hex group strings
 * @returns true if all groups are valid hex (0-ffff)
 */
function isValidIPv6Groups(groups: string[]): boolean {
  if (groups.length !== 8) {
    return false;
  }

  for (const group of groups) {
    const trimmed = group.trim();
    if (trimmed.length === 0 || trimmed.length > 4) {
      return false;
    }

    // Check if valid hex (0-ffff)
    const num = Number.parseInt(trimmed, 16);
    if (Number.isNaN(num) || num < 0 || num > 0xffff) {
      return false;
    }
  }

  return true;
}

/**
 * Mask an IP address for logging purposes.
 * Preserves enough information for debugging while reducing PII exposure.
 *
 * @param ipAddress - IP address to mask
 * @returns Masked IP address (e.g., "192.168.1.xxx" or "2001:0db8:85a3:xxxx:xxxx:xxxx:xxxx:xxxx")
 */
export function maskIpAddress(ipAddress: string | null | undefined): string {
  if (!ipAddress || ipAddress === "unknown") {
    return "unknown";
  }

  // Don't mask localhost addresses (not PII)
  if (
    ipAddress === "127.0.0.1" ||
    ipAddress === "::1" ||
    ipAddress === "localhost"
  ) {
    return ipAddress;
  }

  // Handle IPv4-mapped IPv6 addresses first (e.g., ::ffff:192.168.1.1)
  // These contain both ":" and "." - check for IPv4 part and handle as IPv4
  if (ipAddress.includes(".") && ipAddress.includes(":")) {
    // Check for common IPv4-mapped patterns
    const ipv4MappedPatterns = [
      /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i, // ::ffff:192.168.1.1
      /^::ffff:0:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i, // ::ffff:0:192.168.1.1
    ];

    for (const pattern of ipv4MappedPatterns) {
      const match = ipAddress.match(pattern);
      if (match) {
        // Extract and mask the IPv4 part
        const ipv4Part = match[1];
        const ipv4Parts = ipv4Part.split(".");
        if (isValidIPv4Octets(ipv4Parts)) {
          // Return masked IPv4 with prefix indicator
          return `::ffff:${ipv4Parts[0]}.${ipv4Parts[1]}.${ipv4Parts[2]}.xxx`;
        }
      }
    }
  }

  // Handle IPv4 addresses (e.g., 192.168.1.100)
  if (ipAddress.includes(".") && !ipAddress.includes(":")) {
    const parts = ipAddress.split(".");
    // Validate octets are numeric and within valid range (0-255)
    if (isValidIPv4Octets(parts)) {
      // Keep first 3 octets, mask last
      return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
    }
    // Invalid IPv4 format (non-numeric or out of range), return as-is
    return ipAddress;
  }

  // Handle IPv6 addresses (e.g., 2001:0db8:85a3:0000:0000:8a2e:0370:7334 or 2001:db8::1)
  if (ipAddress.includes(":") && !ipAddress.includes(".")) {
    const expanded = expandIPv6(ipAddress);
    if (expanded && isValidIPv6Groups(expanded)) {
      // Keep first 3 groups, mask rest (as documented)
      return `${expanded[0]}:${expanded[1]}:${expanded[2]}:xxxx:xxxx:xxxx:xxxx:xxxx`;
    }
    // Invalid IPv6 format, return as-is
    return ipAddress;
  }

  // Unknown format, return as-is
  return ipAddress;
}

/**
 * Mask a user ID for logging purposes.
 * Shows first 8 characters and masks the rest.
 *
 * @param userId - User ID to mask
 * @returns Masked user ID (e.g., "cmjk33sv...")
 */
export function maskUserId(userId: string | null | undefined): string {
  if (!userId) {
    return "unknown";
  }

  // If ID is short, don't mask
  if (userId.length <= 12) {
    return userId;
  }

  // Show first 8 characters, mask rest
  return `${userId.substring(0, 8)}...`;
}
