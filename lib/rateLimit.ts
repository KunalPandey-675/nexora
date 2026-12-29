/**
 * Lightweight in-memory rate limiter for server actions.
 *
 * This is a best-effort guard intended to stop accidental/opportunistic abuse
 * (e.g. a single client spamming a server action). On multi-instance/serverless
 * deployments each instance keeps its own counters, so for strict guarantees
 * move this to a shared store (Redis/Upstash, or a Postgres table).
 */

type Bucket = {
    count: number;
    resetAt: number;
};

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, Bucket>();

function pruneExpired(now: number) {
    if (buckets.size < MAX_BUCKETS) return;
    for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
            buckets.delete(key);
        }
    }
}

/**
 * Returns true if the request is allowed, false if the limit was exceeded.
 * Fixed-window counter: `limit` requests per `windowMs`.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    pruneExpired(now);

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
    }

    if (existing.count >= limit) {
        return false;
    }

    existing.count += 1;
    return true;
}

/** Throws a user-safe error when the rate limit is exceeded. */
export function enforceRateLimit(key: string, limit: number, windowMs: number): void {
    if (!checkRateLimit(key, limit, windowMs)) {
        throw new Error("Too many requests. Please wait a moment and try again.");
    }
}
