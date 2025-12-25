import { Controller, Get, Param, Logger } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from "@nestjs/swagger";
import { Public } from "../auth/decorators/public.decorator";
import { ValidationService } from "./validation.service";

@ApiTags("validation")
@Controller("validation")
export class ValidationController {
  private readonly logger = new Logger(ValidationController.name);

  constructor(private readonly validationService: ValidationService) {}

  @Get("leetcode/:username")
  @Public()
  @ApiOperation({ summary: "Validate LeetCode username" })
  @ApiParam({ name: "username", description: "LeetCode username to validate" })
  @ApiResponse({
    status: 200,
    description: "Username validation result",
    schema: {
      type: "object",
      properties: {
        isValid: { type: "boolean" },
        username: { type: "string" },
        error: { type: "string" },
        responseTime: { type: "number" },
      },
    },
  })
  async validateLeetCodeUsername(@Param("username") username: string) {
    this.logger.log(`Validating LeetCode username: ${username}`);

    try {
      const result =
        await this.validationService.validateLeetCodeUsername(username);
      return result;
    } catch (error: any) {
      this.logger.error(
        `Failed to validate LeetCode username ${username}:`,
        error,
      );
      return {
        isValid: false,
        error: error.message || "Validation failed",
        responseTime: 0,
      };
    }
  }

  @Get("github/:username")
  @Public()
  @ApiOperation({ summary: "Validate GitHub username" })
  @ApiParam({ name: "username", description: "GitHub username to validate" })
  @ApiResponse({
    status: 200,
    description: "Username validation result",
  })
  async validateGitHubUsername(@Param("username") username: string) {
    this.logger.log(`Validating GitHub username: ${username}`);

    try {
      const result =
        await this.validationService.validateGitHubUsername(username);
      return result;
    } catch (error: any) {
      this.logger.error(
        `Failed to validate GitHub username ${username}:`,
        error,
      );
      return {
        isValid: false,
        error: error.message || "Validation failed",
        responseTime: 0,
      };
    }
  }
}
