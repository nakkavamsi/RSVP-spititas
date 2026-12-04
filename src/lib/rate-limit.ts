import { sql } from "@/lib/db";

type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

type RateRow = {
  hit_count: number | string;
  window_started_at: string | Date;
};

/** Drop rows whose windows have fully expired so the table cannot grow without bound. */
async function pruneExpiredRateLimits(windowMs: number): Promise<void> {
  const retentionMs = Math.max(windowMs, 60 * 60 * 1000);
  const cutoff = new Date(Date.now() - retentionMs);
  await sql(
    `delete from rate_limits where window_started_at <= $1::timestamptz`,
    [cutoff.toISOString()],
  );
}

export async function consumeRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  await pruneExpiredRateLimits(windowMs);

  const windowStartCutoff = new Date(Date.now() - windowMs);
  const rows = await sql<RateRow>(
    `insert into rate_limits (bucket_key, hit_count, window_started_at)
     values ($1, 1, now())
     on conflict (bucket_key) do update
     set
       hit_count = case
         when rate_limits.window_started_at <= $2::timestamptz then 1
         else rate_limits.hit_count + 1
       end,
       window_started_at = case
         when rate_limits.window_started_at <= $2::timestamptz then now()
         else rate_limits.window_started_at
       end
     returning hit_count, window_started_at`,
    [bucketKey, windowStartCutoff.toISOString()],
  );

  const row = rows[0];
  if (!row) {
    return { ok: true, remaining: Math.max(0, limit - 1) };
  }

  const hitCount = Number(row.hit_count);
  if (hitCount > limit) {
    const startedAt = new Date(row.window_started_at).getTime();
    const retryAfterSec = Math.max(
      1,
      Math.ceil((startedAt + windowMs - Date.now()) / 1000),
    );
    return { ok: false, retryAfterSec };
  }

  return { ok: true, remaining: Math.max(0, limit - hitCount) };
}
