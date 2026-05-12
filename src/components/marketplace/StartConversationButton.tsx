"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// ── Core fetch logic — exported for testability ──────────────────────────────

export type StartConversationOutcome =
  | { kind: "success"; conversationId: string }
  | { kind: "unauthorized" }
  | { kind: "error"; message: string };

export async function callStartConversation(
  providerId: string,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<StartConversationOutcome> {
  try {
    const res = await fetchFn("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerId }),
    });
    if (res.status === 401) {
      return { kind: "unauthorized" };
    }
    if (!res.ok) {
      return {
        kind: "error",
        message: "メッセージを開始できませんでした。しばらくしてから再試行してください。",
      };
    }
    // Validate success body shape before navigating. Trusting an arbitrary
    // 200 JSON would let a malformed response (proxy, regression, dev-server
    // quirk) route the user to /conversations/undefined.
    const json = (await res.json()) as unknown;
    const conversationId =
      typeof json === "object" &&
      json !== null &&
      "conversationId" in json &&
      typeof (json as { conversationId: unknown }).conversationId === "string"
        ? (json as { conversationId: string }).conversationId.trim()
        : "";
    if (!conversationId) {
      return {
        kind: "error",
        message: "メッセージを開始できませんでした。しばらくしてから再試行してください。",
      };
    }
    return { kind: "success", conversationId };
  } catch {
    return {
      kind: "error",
      message: "メッセージを開始できませんでした。しばらくしてから再試行してください。",
    };
  }
}

// ── Component ────────────────────────────────────────────────────────────────

export function StartConversationButton({ providerId }: { providerId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (loading) return; // double-submit guard
    setLoading(true);
    setError(null);

    const result = await callStartConversation(providerId);

    if (result.kind === "unauthorized") {
      router.push("/sign-in");
      return; // navigating away — no need to reset loading
    }
    if (result.kind === "success") {
      router.push(`/conversations/${result.conversationId}`);
      return; // navigating away — no need to reset loading
    }
    // error case
    setError(result.message);
    setLoading(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        style={{
          display: "inline-block",
          background: loading ? "#68D391" : "#2D9F6F",
          color: "#fff",
          border: "none",
          borderRadius: 12,
          padding: "12px 18px",
          fontSize: 14,
          fontWeight: 700,
          cursor: loading ? "not-allowed" : "pointer",
          transition: "background 0.15s",
        }}
      >
        {loading ? "準備中…" : "問い合わせる"}
      </button>
      {error && (
        <div style={{ fontSize: 12, color: "#C53030", marginTop: 8, lineHeight: 1.6 }}>
          {error}
        </div>
      )}
    </div>
  );
}
