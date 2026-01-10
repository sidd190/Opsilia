import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { HireabilityMonitoringService } from "../../hireability/services/hireability-monitoring.service";

@Injectable()
export class MetricsMiddleware implements NestMiddleware {
  constructor(
    private readonly monitoringService: HireabilityMonitoringService,
  ) {}

  use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const originalSend = res.send;

    // Override res.send to capture response
    res.send = function (body) {
      const responseTime = Date.now() - startTime;
      const success = res.statusCode >= 200 && res.statusCode < 400;
      const rateLimited = res.statusCode === 429;

      // Only track hireability endpoints
      if (req.path.startsWith("/api/hireability")) {
        // Fire and forget - don't block response
        setImmediate(() => {
          try {
            this.monitoringService.recordApiRequest(
              req.path,
              responseTime,
              success,
              rateLimited,
            );
          } catch (error) {
            // Silently fail - don't impact user experience
            console.warn("Failed to record metrics:", error.message);
          }
        });
      }

      return originalSend.call(this, body);
    };

    next();
  }
}
