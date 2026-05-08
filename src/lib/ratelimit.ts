// Phase 0 rate limiter: in-memory sliding window per (key, day).
// Single swap-point for production: replace this module with Upstash Redis
// using the same exported signature. Do not scatter rate-limit logic.

import { env } from "./env";

type Bucket = { day: string; count: number };
const memoryStore = new Map<string, Bucket>();

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

export type RateLimitTier = "free" | "provider" | "admin";

function limitForTier(tier: RateLimitTier): number {
  switch (tier) {
    case "admin":    return Number.MAX_SAFE_INTEGER;
    case "provider": return env.TRANSLATE_LIMIT_PROVIDER_PER_DAY;
    case "free":     return env.TRANSLATE_LIMIT_FREE_PER_DAY;
  }
}

export type RateLimitResult =
  | { ok: true;  remaining: number; limit: number }
  | { ok: false; remaining: 0;     limit: number; resetAt: string };

/**
 * Increment-and-check. Atomic in single-process memory; for multi-process
 * you must swap to Redis. Returns ok=false WITHOUT incrementing if already
 * at limit (so a denied call doesn't burn quota).
 */
export function checkAndConsume(
  userId: string,
  tier: RateLimitTier,
): RateLimitResult {
  const limit = limitForTier(tier);
  const day = todayUtc();
  const key = `translate:${userId}:${day}`;

  const cur = memoryStore.get(key);
  const bucket: Bucket =
    cur && cur.day === day ? cur : { day, count: 0 };

  if (bucket.count >= limit) {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    tomorrow.setUTCHours(0, 0, 0, 0);
    return {
      ok: false,
      remaining: 0,
      limit,
      resetAt: tomorrow.toISOString(),
    };
  }

  bucket.count += 1;
  memoryStore.set(key, bucket);
  return { ok: true, remaining: limit - bucket.count, limit };
}

// Test/dev helper: only call from tests.
export function _resetForTests() {
  memoryStore.clear();
}

// ─── Org-wide cost guardrail ────────────────────────────────────────────────
// Tracks total estimated USD cents spent on translation today. When the cap
// is hit, /api/translate falls back to cache-only mode and returns 503 on
// cache miss. This prevents one malicious or buggy client from burning
// money by repeatedly translating fresh messages.

let costToday = { day: todayUtc(), cents: 0 };

export function costGuardrailRemaining(): number {
  if (costToday.day !== todayUtc()) costToday = { day: todayUtc(), cents: 0 };
  return Math.max(0, env.TRANSLATE_DAILY_CAP_USD_CENTS - costToday.cents);
}

export function costGuardrailRecord(cents: number) {
  if (costToday.day !== todayUtc()) costToday = { day: todayUtc(), cents: 0 };
  costToday.cents += cents;
}

export function _resetCostForTests() {
  costToday = { day: todayUtc(), cents: 0 };
}
