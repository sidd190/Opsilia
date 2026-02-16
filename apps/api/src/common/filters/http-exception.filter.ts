import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { ThrottlerException } from "@nestjs/throttler";
import { Request, Response } from "express";
import { Prisma } from "@repo/database";

/**
 * Global exception filter for consistent error responses across the API.
 * Handles Prisma errors, HTTP exceptions, and unknown errors with proper
 * logging and environment-aware behavior.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);
  private readonly isDevelopment =
    process.env.NODE_ENV === "development" || !process.env.NODE_ENV;

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    // Prevent sending response if headers already sent
    if (response.headersSent) {
      return;
    }

    const request = ctx.getRequest<Request>();
    const errorInfo = this.extractErrorInfo(exception);
    const errorResponse = this.buildErrorResponse(errorInfo, request);

    // Handle rate limiting with retry-after header
    if (exception instanceof ThrottlerException) {
      this.addRetryAfterHeader(response, exception);
    }

    this.logError(errorInfo, request, exception);

    response.status(errorInfo.status).json(errorResponse);
  }

  /**
   * Extracts error information from various exception types
   */
  private extractErrorInfo(exception: unknown): {
    status: number;
    message: string | string[];
    error: string;
  } {
    // Handle ThrottlerException (rate limiting)
    if (exception instanceof ThrottlerException) {
      return {
        status: HttpStatus.TOO_MANY_REQUESTS,
        message: "Too many requests. Please try again later.",
        error: "Too Many Requests",
      };
    }

    // Handle Prisma Known Request Errors (P2000-P2027)
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.handlePrismaKnownError(exception);
    }

    // Handle Prisma Validation Errors (P2000, P2001)
    if (exception instanceof Prisma.PrismaClientValidationError) {
      const error = exception as Error;
      return {
        status: HttpStatus.BAD_REQUEST,
        message: this.sanitizeMessage(
          "Invalid input data provided",
          error.message,
        ),
        error: "Bad Request",
      };
    }

    // Handle Prisma Initialization Errors (P1001-P1017)
    if (exception instanceof Prisma.PrismaClientInitializationError) {
      const error = exception as Error;
      this.logger.error(
        `Prisma initialization error: ${error.message}`,
        error.stack,
      );
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: this.sanitizeMessage(
          "Database connection unavailable",
          error.message,
        ),
        error: "Service Unavailable",
      };
    }

    // Handle NestJS HttpException
    if (exception instanceof HttpException) {
      return this.handleHttpException(exception);
    }

    // Handle unknown errors
    return this.handleUnknownError(exception);
  }

  /**
   * Handles Prisma Known Request Errors with comprehensive error code mapping
   */
  private handlePrismaKnownError(error: Prisma.PrismaClientKnownRequestError): {
    status: number;
    message: string;
    error: string;
  } {
    const errorCode = error.code;

    // Common error codes mapping
    const errorMap: Record<
      string,
      { status: number; message: string; error: string }
    > = {
      P2000: {
        status: HttpStatus.BAD_REQUEST,
        message: "Value too long for column",
        error: "Bad Request",
      },
      P2001: {
        status: HttpStatus.NOT_FOUND,
        message: "Record not found",
        error: "Not Found",
      },
      P2002: {
        status: HttpStatus.CONFLICT,
        message: this.getUniqueConstraintMessage(error),
        error: "Conflict",
      },
      P2003: {
        status: HttpStatus.BAD_REQUEST,
        message: this.getForeignKeyMessage(error),
        error: "Bad Request",
      },
      P2014: {
        status: HttpStatus.BAD_REQUEST,
        message: "Required relation missing",
        error: "Bad Request",
      },
      P2015: {
        status: HttpStatus.NOT_FOUND,
        message: "Record not found in relation",
        error: "Not Found",
      },
      P2016: {
        status: HttpStatus.BAD_REQUEST,
        message: "Query interpretation error",
        error: "Bad Request",
      },
      P2017: {
        status: HttpStatus.BAD_REQUEST,
        message: "Records for relation not connected",
        error: "Bad Request",
      },
      P2018: {
        status: HttpStatus.NOT_FOUND,
        message: "Required connected records not found",
        error: "Not Found",
      },
      P2019: {
        status: HttpStatus.BAD_REQUEST,
        message: "Input error",
        error: "Bad Request",
      },
      P2020: {
        status: HttpStatus.BAD_REQUEST,
        message: "Value out of range",
        error: "Bad Request",
      },
      P2021: {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: this.sanitizeMessage("Table does not exist", error.message),
        error: "Internal Server Error",
      },
      P2022: {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: this.sanitizeMessage("Column does not exist", error.message),
        error: "Internal Server Error",
      },
      P2023: {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: "Inconsistent column data",
        error: "Internal Server Error",
      },
      P2024: {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: "Database connection timeout",
        error: "Service Unavailable",
      },
      P2025: {
        status: HttpStatus.NOT_FOUND,
        message: "Record not found",
        error: "Not Found",
      },
      P2026: {
        status: HttpStatus.BAD_REQUEST,
        message: "Unsupported database feature",
        error: "Bad Request",
      },
      P2027: {
        status: HttpStatus.BAD_REQUEST,
        message: "Multiple errors occurred",
        error: "Bad Request",
      },
    };

    const mappedError = errorMap[errorCode];

    if (mappedError) {
      return mappedError;
    }

    // Unknown Prisma error code
    this.logger.error(`Unhandled Prisma error code: ${errorCode}`, error.stack);
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: this.sanitizeMessage("Database operation failed", error.message),
      error: "Internal Server Error",
    };
  }

  /**
   * Gets user-friendly message for unique constraint violations
   */
  private getUniqueConstraintMessage(
    error: Prisma.PrismaClientKnownRequestError,
  ): string {
    const target = error.meta?.target as string[] | undefined;
    const field = target?.[0] || "field";
    return `A record with this ${field} already exists`;
  }

  /**
   * Gets user-friendly message for foreign key violations
   */
  private getForeignKeyMessage(
    error: Prisma.PrismaClientKnownRequestError,
  ): string {
    const field = error.meta?.field_name as string | undefined;
    return `Invalid reference: ${field || "related record"} does not exist`;
  }

  /**
   * Handles NestJS HttpException with proper message extraction
   */
  private handleHttpException(exception: HttpException): {
    status: number;
    message: string | string[];
    error: string;
  } {
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message: string | string[];
    let error: string | undefined;

    if (typeof exceptionResponse === "string") {
      message = exceptionResponse;
      error = undefined;
    } else if (
      typeof exceptionResponse === "object" &&
      exceptionResponse !== null
    ) {
      const responseObj = exceptionResponse as {
        message?: string | string[];
        error?: string;
      };
      // Preserve array messages from ValidationPipe
      message = responseObj.message || exception.message;
      error = responseObj.error;
    } else {
      message = exception.message;
      error = undefined;
    }

    return {
      status,
      message,
      error: error || HttpStatus[status] || "Error",
    };
  }

  /**
   * Handles unknown errors with proper logging
   */
  private handleUnknownError(exception: unknown): {
    status: number;
    message: string;
    error: string;
  } {
    const errorMessage =
      exception instanceof Error ? exception.message : String(exception);

    this.logger.error(
      `Unexpected error: ${errorMessage}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: "Internal server error",
      error: "Internal Server Error",
    };
  }

  /**
   * Builds consistent error response object
   */
  private buildErrorResponse(
    errorInfo: { status: number; message: string | string[]; error: string },
    request: Request,
  ) {
    return {
      statusCode: errorInfo.status,
      message: errorInfo.message,
      error: errorInfo.error,
      timestamp: new Date().toISOString(),
      path: request.url,
    };
  }

  /**
   * Logs errors with appropriate level and context
   */
  private logError(
    errorInfo: { status: number; message: string | string[] },
    request: Request,
    exception: unknown,
  ): void {
    const logContext = this.getLogContext(request);
    const messageStr = this.formatMessageForLog(errorInfo.message);

    if (errorInfo.status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} - ${errorInfo.status} - ${messageStr} ${logContext}`,
        this.isDevelopment && exception instanceof Error
          ? exception.stack
          : undefined,
      );
    } else if (errorInfo.status >= 400) {
      this.logger.warn(
        `${request.method} ${request.url} - ${errorInfo.status} - ${messageStr} ${logContext}`,
      );
    }
  }

  /**
   * Gets request context for logging (IP, user agent, etc.)
   */
  private getLogContext(request: Request): string {
    const ip =
      request.ip ||
      request.socket.remoteAddress ||
      request.headers["x-forwarded-for"] ||
      "unknown";
    const userAgent = request.headers["user-agent"] || "unknown";

    return `[IP: ${ip}, UA: ${userAgent.substring(0, 50)}]`;
  }

  /**
   * Formats message for logging (optimized JSON.stringify usage)
   */
  private formatMessageForLog(message: string | string[]): string {
    if (Array.isArray(message)) {
      return JSON.stringify(message);
    }
    return message;
  }

  /**
   * Sanitizes error messages for production (hides internal details)
   */
  private sanitizeMessage(safeMessage: string, rawMessage: string): string {
    if (this.isDevelopment) {
      return rawMessage;
    }
    return safeMessage;
  }

  /**
   * Adds Retry-After header for rate limit errors
   * Calculates seconds until the rate limit resets
   */
  private addRetryAfterHeader(
    response: Response,
    exception: ThrottlerException,
  ): void {
    // Extract TTL from exception if available, otherwise default to 60 seconds
    // The ThrottlerException doesn't expose TTL directly, so we use a reasonable default
    // In practice, the ThrottlerGuard should set this, but we ensure it's set here
    const retryAfter = 60; // Default to 60 seconds (1 minute)
    response.setHeader("Retry-After", retryAfter.toString());
  }
}
