// Lightweight in-memory token bucket / sliding window rate limiter
// Suitable for Node.js / Next.js server environments

interface RateLimitRecord {
  tokens: number;
  lastRefill: number;
}

const rateLimitBuckets = new Map<string, RateLimitRecord>();

// Cleanup stale rate limit records every 5 minutes
if (typeof setInterval !== "undefined") {
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitBuckets.entries()) {
      if (now - record.lastRefill > 300_000) {
        rateLimitBuckets.delete(key);
      }
    }
  }, 300_000);
  if (cleanupTimer.unref) cleanupTimer.unref();
}

export interface RateLimitOptions {
  limit: number;       // Maximum requests allowed in the window
  windowMs: number;    // Time window in milliseconds
}

/**
 * Check if a client key (e.g. IP + endpoint) has exceeded rate limits.
 * Returns { success: true } if allowed, or { success: false, retryAfterSeconds } if rate-limited.
 */
export function checkRateLimit(
  key: string,
  options: RateLimitOptions = { limit: 60, windowMs: 60_000 }
): { success: boolean; limit: number; remaining: number; retryAfterSeconds?: number } {
  const now = Date.now();
  const { limit, windowMs } = options;
  const record = rateLimitBuckets.get(key);

  if (!record) {
    rateLimitBuckets.set(key, { tokens: limit - 1, lastRefill: now });
    return { success: true, limit, remaining: limit - 1 };
  }

  // Refill tokens proportionally based on elapsed time
  const elapsed = now - record.lastRefill;
  const tokensToAdd = Math.floor((elapsed / windowMs) * limit);
  if (tokensToAdd > 0) {
    record.tokens = Math.min(limit, record.tokens + tokensToAdd);
    record.lastRefill = now;
  }

  if (record.tokens > 0) {
    record.tokens -= 1;
    return { success: true, limit, remaining: record.tokens };
  }

  const timeToNextRefill = Math.max(1, Math.ceil((windowMs - (now - record.lastRefill)) / 1000));
  return { success: false, limit, remaining: 0, retryAfterSeconds: timeToNextRefill };
}

/**
 * Extract client IP address from request headers safely
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}
