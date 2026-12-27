import { createMiddleware } from "hono/factory";

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
  skipFailedRequests?: boolean;
}

interface ClientRecord {
  timestamps: number[];
}

/**
 * High-performance sliding-window in-memory rate limiter for ONYX DTU API.
 * Mitigates DDoS, credential stuffing, and scraping attacks.
 */
export function rateLimiter(options: RateLimitOptions) {
  const { windowMs, maxRequests, message = "Too many requests. Please slow down." } = options;
  const clients = new Map<string, ClientRecord>();

  // Stale client pruning
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [ip, record] of clients.entries()) {
      record.timestamps = record.timestamps.filter((t) => now - t < windowMs);
      if (record.timestamps.length === 0) {
        clients.delete(ip);
      }
    }
  }, Math.max(windowMs, 30000));

  // Don't keep Node process alive just for rate limit cleanup in tests
  if (cleanupTimer.unref) {
    cleanupTimer.unref();
  }

  return createMiddleware(async (c, next) => {
    // Only trust proxy forwarding headers when TRUST_PROXY=true (prevents header-spoof bypasses)
    const trustProxy = process.env.TRUST_PROXY === "true";
    const ip = trustProxy
      ? c.req.header("cf-connecting-ip") ||
        c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
        c.req.header("x-real-ip") ||
        "127.0.0.1"
      : c.req.header("x-real-ip") ||
        c.req.header("x-forwarded-for")?.split(",").at(-1)?.trim() ||
        "127.0.0.1";

    const now = Date.now();
    let record = clients.get(ip);
    if (!record) {
      // Bound in-memory client map so spoofed IPs cannot exhaust memory
      if (clients.size >= 10_000) {
        const oldestKey = clients.keys().next().value;
        if (oldestKey !== undefined) clients.delete(oldestKey);
      }
      record = { timestamps: [] };
      clients.set(ip, record);
    }

    record.timestamps = record.timestamps.filter((t) => now - t < windowMs);

    c.header("X-RateLimit-Limit", String(maxRequests));
    c.header("X-RateLimit-Remaining", String(Math.max(0, maxRequests - record.timestamps.length)));

    if (record.timestamps.length >= maxRequests) {
      const oldest = record.timestamps[0] || now;
      const retryAfterSeconds = Math.ceil((oldest + windowMs - now) / 1000);
      c.header("Retry-After", String(Math.max(1, retryAfterSeconds)));
      return c.json(
        {
          error: "Too Many Requests",
          message,
          retryAfter: Math.max(1, retryAfterSeconds),
        },
        429,
      );
    }

    record.timestamps.push(now);
    await next();
  });
}
