/**
 * Process-local rate limiter. Keys are opaque hashes — raw IPs are never kept.
 * Soft protection only (resets on cold start); fine for anonymous aggregates.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const MAX_ENTRIES = 10_000;

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; remaining: number } {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
    prune(now);
  }
  if (bucket.count >= limit) {
    return { ok: false, remaining: 0 };
  }
  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count };
}

function prune(now: number) {
  if (buckets.size < MAX_ENTRIES) return;
  for (const [k, b] of buckets) {
    if (now >= b.resetAt) buckets.delete(k);
  }
  // Hard cap if still over (drop arbitrary oldest-ish entries).
  if (buckets.size >= MAX_ENTRIES) {
    const extra = buckets.size - Math.floor(MAX_ENTRIES / 2);
    let i = 0;
    for (const k of buckets.keys()) {
      if (i++ >= extra) break;
      buckets.delete(k);
    }
  }
}

/** SHA-256 hex of the IP (or fallback). Never persist the raw value. */
export async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip || "unknown");
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}
