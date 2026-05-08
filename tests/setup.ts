// Vitest global setup. We don't hit a real database in unit tests; the
// translate-route tests mock prisma + the AI provider to keep tests
// deterministic and runnable in any environment (no Postgres required).
//
// Phase 1+: add a separate `tests/integration/` suite that does require a
// running test database (via docker-compose) and exercises real Prisma queries.

process.env.DATABASE_URL ||= "postgresql://test:test@localhost:5432/test";
process.env.AUTH_SECRET ||= "test-secret-min-32-chars-x".repeat(2);
process.env.APP_URL ||= "http://localhost:3000";
process.env.ANTHROPIC_API_KEY ||= "test-key";
process.env.NODE_ENV = "test";
