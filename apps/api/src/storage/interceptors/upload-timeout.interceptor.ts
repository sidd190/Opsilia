import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  RequestTimeoutException,
  Logger,
} from "@nestjs/common";
import { Observable, throwError, TimeoutError } from "rxjs";
import { catchError, timeout } from "rxjs/operators";

/**
 * Timeout interceptor for upload endpoints
 * Prevents hanging requests by enforcing configurable timeouts
 * - Documents: 60 seconds (larger files, up to 5MB)
 * - Images: 30 seconds (smaller files, up to 2MB)
 */
@Injectable()
export class UploadTimeoutInterceptor implements NestInterceptor {
  private readonly logger = new Logger(UploadTimeoutInterceptor.name);
  // Default timeout: 30 seconds for images, 60 seconds for documents
  // Can be overridden per endpoint if needed
  private readonly defaultTimeoutMs = 30000; // 30 seconds
  private readonly documentTimeoutMs = 60000; // 60 seconds for documents

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const endpoint = request.url;
    
    // Use longer timeout for document uploads (larger files)
    const timeoutMs = endpoint.includes("/document") 
      ? this.documentTimeoutMs 
      : this.defaultTimeoutMs;

    return next.handle().pipe(
      timeout(timeoutMs),
      catchError((err) => {
        if (err instanceof TimeoutError) {
          this.logger.warn(
            `Upload request timed out after ${timeoutMs}ms: ${endpoint}`,
          );
          return throwError(
            () =>
              new RequestTimeoutException(
                `Upload request timed out after ${timeoutMs / 1000} seconds. ` +
                  `The file may be too large or the server is experiencing high load. ` +
                  `Please try again with a smaller file or retry later.`,
              ),
          );
        }
        return throwError(() => err);
      }),
    );
  }
}

