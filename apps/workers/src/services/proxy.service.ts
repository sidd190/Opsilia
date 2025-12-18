import { logger } from "../config/logger";

interface ProxyConfig {
  url: string;
  isHealthy: boolean;
  lastChecked: Date;
  failureCount: number;
}

export class ProxyService {
  private proxies: ProxyConfig[] = [];
  private currentIndex = 0;
  private maxFailures = 3;
  private healthCheckInterval = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.initializeProxies();
  }

  private initializeProxies() {
    const proxyEndpoints = process.env.PROXY_ENDPOINTS?.split(",") || [];

    this.proxies = proxyEndpoints.map((url) => ({
      url: url.trim(),
      isHealthy: true,
      lastChecked: new Date(),
      failureCount: 0,
    }));

    if (this.proxies.length === 0) {
      logger.warn("No proxy endpoints configured");
    } else {
      logger.debug(`Initialized ${this.proxies.length} proxy endpoints`);
    }
  }

  getNextProxy(): string | null {
    if (!this.isEnabled() || this.proxies.length === 0) {
      return null;
    }

    const healthyProxies = this.proxies.filter((p) => p.isHealthy);

    if (healthyProxies.length === 0) {
      this.resetAllProxies();
      return this.proxies[0]?.url || null;
    }

    const proxy = healthyProxies[this.currentIndex % healthyProxies.length];
    this.currentIndex++;

    return proxy.url;
  }

  markProxyFailed(proxyUrl: string) {
    const proxy = this.proxies.find((p) => p.url === proxyUrl);
    if (!proxy) return;

    proxy.failureCount++;
    proxy.lastChecked = new Date();

    if (proxy.failureCount >= this.maxFailures) {
      proxy.isHealthy = false;
      logger.warn(
        `Proxy ${proxyUrl} marked as unhealthy after ${proxy.failureCount} failures`,
      );
    }
  }

  markProxySuccess(proxyUrl: string) {
    const proxy = this.proxies.find((p) => p.url === proxyUrl);
    if (!proxy) return;

    proxy.failureCount = 0;
    proxy.isHealthy = true;
    proxy.lastChecked = new Date();
  }

  private resetAllProxies() {
    this.proxies.forEach((proxy) => {
      proxy.isHealthy = true;
      proxy.failureCount = 0;
    });
    logger.info("Reset all proxy health status");
  }

  isEnabled(): boolean {
    return process.env.PROXY_ENABLED === "true";
  }

  getStats() {
    return {
      total: this.proxies.length,
      healthy: this.proxies.filter((p) => p.isHealthy).length,
      enabled: this.isEnabled(),
    };
  }
}
