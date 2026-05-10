// Validated environment variables. Imported once at server start.
// Fails loudly with a clear message if a required value is missing.

function required(name: string): string {
  const v = process.env[name];
  if (!v || v.length === 0) {
    throw new Error(
      `Missing required env var: ${name}. See .env.example for expected shape.`,
    );
  }
  return v;
}

function optional(name: string, fallback: string = ""): string {
  return process.env[name] ?? fallback;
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

const RAW_PROVIDER = (process.env.TRANSLATION_PROVIDER ?? "mock").toLowerCase();
const ALLOWED_PROVIDERS = ["mock", "anthropic", "libretranslate"] as const;
type ProviderName = (typeof ALLOWED_PROVIDERS)[number];

if (!ALLOWED_PROVIDERS.includes(RAW_PROVIDER as ProviderName)) {
  throw new Error(
    `TRANSLATION_PROVIDER must be one of: ${ALLOWED_PROVIDERS.join(", ")}. Got: ${RAW_PROVIDER}`,
  );
}
const TRANSLATION_PROVIDER = RAW_PROVIDER as ProviderName;

// ANTHROPIC_API_KEY is only required when actually using Anthropic.
// Otherwise (mock dev mode), it's optional and may be empty.
const ANTHROPIC_API_KEY =
  TRANSLATION_PROVIDER === "anthropic"
    ? required("ANTHROPIC_API_KEY")
    : optional("ANTHROPIC_API_KEY");

// Model name. Backward-compat: accept old TRANSLATE_MODEL var if ANTHROPIC_MODEL
// isn't set. New code should use ANTHROPIC_MODEL.
const ANTHROPIC_MODEL =
  process.env.ANTHROPIC_MODEL ??
  process.env.TRANSLATE_MODEL ??
  "claude-haiku-4-5-20251001";

export const env = {
  DATABASE_URL: required("DATABASE_URL"),
  AUTH_SECRET: required("AUTH_SECRET"),
  APP_URL: required("APP_URL"),

  TRANSLATION_PROVIDER,
  ANTHROPIC_API_KEY,
  ANTHROPIC_MODEL,

  TRANSLATE_DAILY_CAP_USD_CENTS: optionalInt("TRANSLATE_DAILY_CAP_USD_CENTS", 500),
  TRANSLATE_LIMIT_FREE_PER_DAY: optionalInt("TRANSLATE_LIMIT_FREE_PER_DAY", 50),
  TRANSLATE_LIMIT_PROVIDER_PER_DAY: optionalInt("TRANSLATE_LIMIT_PROVIDER_PER_DAY", 200),

  NODE_ENV: (process.env.NODE_ENV ?? "development") as
    | "development"
    | "test"
    | "production",
};

export type TranslationProviderEnv = ProviderName;
