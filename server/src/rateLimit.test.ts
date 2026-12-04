import { describe, expect, it } from "vitest";
import { FixedWindowRateLimiter } from "./rateLimit.js";

describe("fixed-window HTTP rate limiter", () => {
  it("isolates clients and resets requests after the window expires", () => {
    const limiter = new FixedWindowRateLimiter(2, 1_000);

    expect(limiter.consume("client-a", 0)).toEqual({ allowed: true });
    expect(limiter.consume("client-a", 500)).toEqual({ allowed: true });
    expect(limiter.consume("client-a", 999)).toEqual({
      allowed: false,
      retryAfterSeconds: 1,
    });
    expect(limiter.consume("client-b", 999)).toEqual({ allowed: true });
    expect(limiter.consume("client-a", 1_000)).toEqual({ allowed: true });
  });

  it("rejects invalid rate-limit settings", () => {
    expect(() => new FixedWindowRateLimiter(0)).toThrow("maxRequests");
    expect(() => new FixedWindowRateLimiter(10, 0)).toThrow("windowMs");
  });
});
