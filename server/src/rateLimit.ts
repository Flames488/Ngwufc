export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

export interface RateLimiter {
  consume(key: string, now?: number): RateLimitDecision;
}

interface RateLimitWindow {
  count: number;
  resetAt: number;
}

export class FixedWindowRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, RateLimitWindow>();

  constructor(
    private readonly maxRequests = 120,
    private readonly windowMs = 60_000,
    private readonly maxKeys = 10_000
  ) {
    if (!Number.isInteger(maxRequests) || maxRequests < 1) {
      throw new Error("maxRequests must be a positive integer");
    }
    if (!Number.isFinite(windowMs) || windowMs < 1) {
      throw new Error("windowMs must be a positive number");
    }
    if (!Number.isInteger(maxKeys) || maxKeys < 1) {
      throw new Error("maxKeys must be a positive integer");
    }
  }

  consume(key: string, now = Date.now()): RateLimitDecision {
    for (const [clientKey, window] of this.windows) {
      if (window.resetAt <= now) {
        this.windows.delete(clientKey);
      }
    }

    const current = this.windows.get(key);
    if (current) {
      if (current.count >= this.maxRequests) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
        };
      }
      current.count += 1;
      return { allowed: true };
    }

    if (this.windows.size >= this.maxKeys) {
      const earliestReset = Math.min(...Array.from(this.windows.values(), (window) => window.resetAt));
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((earliestReset - now) / 1000)),
      };
    }

    this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
    return { allowed: true };
  }
}
