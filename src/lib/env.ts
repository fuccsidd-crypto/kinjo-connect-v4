// Validated environment variables. Imported once at server start.
// Fails loudly with a clear message if a required value is missing,
// rather than letting the app run half-broken and explode three clicks later.

function required(name: string): string {
  const v = process.env[name];
  if (!v || v.length === 0) {
    throw new Error(
      `Missing required env var: ${name}. See .env.example for expected shape.`,
    );
  }
  return v;
}

function optionalInt(name: string, fallback: number): number {
  const v = process.env[name];
  if (!v) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`Env var ${name} must be a number, got: ${v}`);
  }
  return n;
}

export const env = {
  DATABASE_URL: required("DATABASE_URL"),
  AUTH_SECRET: required("AUTH_SECRET"),
  APP_URL: required("APP_URL"),
  ANTHROPIC_API_KEY: required("ANTHROPIC_API_KEY"),

  TRANSLATE_MODEL: process.env.TRANSLATE_MODEL ?? "claude-haiku-4-5-20251001",
  TRANSLATE_DAILY_CAP_USD_CENTS: optionalInt("TRANSLATE_DAILY_CAP_USD_CENTS", 500),
  TRANSLATE_LIMIT_FREE_PER_DAY: optionalInt("TRANSLATE_LIMIT_FREE_PER_DAY", 50),
  TRANSLATE_LIMIT_PROVIDER_PER_DAY: optionalInt("TRANSLATE_LIMIT_PROVIDER_PER_DAY", 200),

  NODE_ENV: (process.env.NODE_ENV ?? "development") as
    | "development"
    | "test"
    | "production",
};
