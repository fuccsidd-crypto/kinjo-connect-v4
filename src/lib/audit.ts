// Typed audit-log writer. Never put raw message body or PII in metadata —
// log identifiers (message_id, target language, provider used) only.
// Logs survive for diagnosing abuse and cost without becoming a second
// privacy leak.

import { prisma } from "./db";

type AuditAction =
  | "translate.success"
  | "translate.cache_hit"
  | "translate.unauthorized"
  | "translate.rate_limited"
  | "translate.cost_capped"
  | "translate.provider_error"
  | "message.send"
  | "conversation.created"
  | "conversation.reused"
  | "conversation.blocked"
  | "auth.signin_request"
  | "report.filed"
  | "block.created"
  | "booking.status_change";

export async function audit(opts: {
  action: AuditAction;
  userId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        action: opts.action,
        userId: opts.userId ?? null,
        metadata: (opts.metadata ?? {}) as object,
      },
    });
  } catch (e) {
    // Audit must never break the request path. Log and move on.
    // eslint-disable-next-line no-console
    console.error("audit.write_failed", { action: opts.action, error: String(e) });
  }
}
