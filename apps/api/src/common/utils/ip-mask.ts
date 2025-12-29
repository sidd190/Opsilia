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
 * - IPv6: Keep first 3 groups, mask rest (e.g., 2001:0db8:85a3:xxxx:xxxx:xxxx:xxxx:xxxx)
 * - Localhost: Keep as-is (not PII)
 */

/**
 * Mask an IP address for logging purposes.
 * Preserves enough information for debugging while reducing PII exposure.
 *
 * @param ipAddress - IP address to mask
 * @returns Masked IP address (e.g., "192.168.1.xxx" or "2001:0db8:85a3:xxxx")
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

  // Handle IPv4 addresses (e.g., 192.168.1.100)
  if (ipAddress.includes(".")) {
    const parts = ipAddress.split(".");
    if (parts.length === 4) {
      // Keep first 3 octets, mask last
      return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
    }
    // Invalid IPv4 format, return as-is
    return ipAddress;
  }

  // Handle IPv6 addresses (e.g., 2001:0db8:85a3:0000:0000:8a2e:0370:7334)
  if (ipAddress.includes(":")) {
    const parts = ipAddress.split(":");
    if (parts.length >= 4) {
      // Keep first 3 groups, mask rest
      return `${parts[0]}:${parts[1]}:${parts[2]}:xxxx`;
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
