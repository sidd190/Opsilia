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
 * Prevents hanging requests by enforcing a 30-second timeout
 */
@Injectable()
export class UploadTimeoutInterceptor implements NestInterceptor {
  private readonly logger = new Logger(UploadTimeoutInterceptor.name);
  private readonly timeoutMs = 30000; // 30 seconds

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      timeout(this.timeoutMs),
      catchError((err) => {
        if (err instanceof TimeoutError) {
          const request = context.switchToHttp().getRequest();
          const endpoint = request.url;
          this.logger.warn(
            `Upload request timed out after ${this.timeoutMs}ms: ${endpoint}`,
          );
          return throwError(
            () =>
              new RequestTimeoutException(
                `Upload request timed out after ${this.timeoutMs / 1000} seconds. ` +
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

