export interface RateLimitResult {
  allowed: boolean
  /** Whole seconds until the next request is allowed; 0 when allowed. */
  retryAfterSeconds: number
}

export interface RateLimiter {
  hit(key: string): RateLimitResult
}

/**
 * In-memory sliding-window limiter: at most `limit` allowed hits per key in
 * any `windowMs`. Blocked hits are not counted, so a client that waits gets
 * back in on time. State is per process, which is enough for one API instance.
 */
export function createRateLimiter({
  limit,
  windowMs,
  now = Date.now,
  maxKeys = 10_000,
}: {
  limit: number
  windowMs: number
  now?: () => number
  /** Upper bound on tracked keys, so a flood of distinct IPs cannot grow memory. */
  maxKeys?: number
}): RateLimiter {
  const hits = new Map<string, number[]>()

  function prune(t: number) {
    for (const [key, times] of hits) {
      const last = times.at(-1)
      if (last === undefined || last <= t - windowMs) hits.delete(key)
    }
    // Still full: drop the oldest keys (Map keeps insertion order).
    for (const key of hits.keys()) {
      if (hits.size < maxKeys) break
      hits.delete(key)
    }
  }

  return {
    hit(key) {
      const t = now()
      let times = hits.get(key)

      if (times) {
        times = times.filter(time => time > t - windowMs)
        hits.set(key, times)
      } else {
        if (hits.size >= maxKeys) prune(t)
        times = []
        hits.set(key, times)
      }

      if (times.length >= limit) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((times[0]! + windowMs - t) / 1000)),
        }
      }

      times.push(t)
      return { allowed: true, retryAfterSeconds: 0 }
    },
  }
}
