import { HttpException, HttpStatus } from "@nestjs/common";

/**
 * Exception thrown when an OAuth login requires account merging.
 * This occurs when an account with the same email exists but doesn't have
 * the OAuth provider linked.
 */
export class MergeRequiredException extends HttpException {
  constructor(
    public readonly existingAccountId: string,
    public readonly existingProviders: string[],
    public readonly newProvider: "google" | "github",
    public readonly mergeToken?: string,
  ) {
    super(
      {
        code: "MERGE_REQUIRED",
        message: "Account with this email exists. Merge required.",
        existingAccountId,
        existingProviders,
        newProvider,
        mergeToken,
      },
      HttpStatus.CONFLICT,
    );
  }
}
