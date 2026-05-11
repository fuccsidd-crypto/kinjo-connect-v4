// Vitest global setup. Tests don't hit a real database; the route tests
// mock prisma + auth so they're deterministic and runnable anywhere.
//
// Default provider for tests is `mock` so suites that exercise the real
// dispatcher don't need credits.

process.env.DATABASE_URL ||= "postgresql://test:test@localhost:5432/test";
process.env.AUTH_SECRET ||= "test-secret-min-32-chars-x".repeat(2);
process.env.APP_URL ||= "http://localhost:3000";
process.env.TRANSLATION_PROVIDER ||= "mock";
process.env.ANTHROPIC_API_KEY ||= "test-key";
// `process.env.NODE_ENV` is typed read-only by @types/node, but at
// runtime it's a plain string property. `Object.assign` bypasses the
// readonly literal type cleanly, without an `as any` cast.
Object.assign(process.env, { NODE_ENV: "test" });
