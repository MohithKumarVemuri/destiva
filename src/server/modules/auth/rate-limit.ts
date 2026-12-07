interface RateBucket {
  count: number;
  resetAt: number;
}

const MAX_IN_MEMORY_BUCKETS = 5_000;

const globalForRateLimit = globalThis as typeof globalThis & {
  __destivaRateLimits?: Map<string, RateBucket>;
};

function getBuckets(): Map<string, RateBucket> {
  if (!globalForRateLimit.__destivaRateLimits) {
    globalForRateLimit.__destivaRateLimits = new Map();
  }
  return globalForRateLimit.__destivaRateLimits;
}

function pruneExpiredBuckets(buckets: Map<string, RateBucket>, now: number) {
  if (buckets.size <= MAX_IN_MEMORY_BUCKETS) return;
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
  // If still overflowing with active buckets, evict oldest entries to cap RAM
  if (buckets.size > MAX_IN_MEMORY_BUCKETS) {
    const excess = buckets.size - MAX_IN_MEMORY_BUCKETS;
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window server-side rate limiter for auth and sensitive API mutations.
 * Prunes expired entries when memory cap is exceeded.
 * Note: For multi-instance horizontal autoscaling, swap store with Redis/Upstash.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const buckets = getBuckets();
  pruneExpiredBuckets(buckets, now);
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}
