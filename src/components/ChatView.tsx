"use client";

import { useEffect, useRef, useState } from "react";
import { TranslateButton } from "./TranslateButton";

type ClientMessage = {
  id: string;
  senderId: string;
  body: string;
  sourceLanguage: string | null;
  createdAt: string;
};

export function ChatView({
  conversationId,
  currentUserId,
  initialMessages,
}: {
  conversationId: string;
  currentUserId: string;
  initialMessages: ClientMessage[];
}) {
  const [messages, setMessages] = useState<ClientMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [openPopoverMessageId, setOpenPopoverMessageId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const body = input.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, body }),
      });
      if (!res.ok) throw new Error(`Send failed: HTTP ${res.status}`);
      const data: { message: ClientMessage } = await res.json();
      setMessages((prev) => [...prev, data.message]);
      setInput("");
    } catch (e) {
      // Surface clearly — don't swallow into a console.error.
      alert(e instanceof Error ? e.message : "Send failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 180px)" }}>
      {/* Backdrop: closes the open translation dropdown on outside click */}
      {openPopoverMessageId !== null && (
        <div
          aria-hidden="true"
          style={{ position: "fixed", inset: 0, zIndex: 40 }}
          onClick={() => setOpenPopoverMessageId(null)}
        />
      )}

      <div style={{ flex: 1, overflowY: "auto", paddingBottom: 12 }}>
        {messages.map((m) => {
          const mine = m.senderId === currentUserId;
          return (
            <div
              key={m.id}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: mine ? "flex-end" : "flex-start",
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  maxWidth: "82%",
                  background: mine ? "#2D9F6F" : "#F2F4F6",
                  color: mine ? "#fff" : "#1A202C",
                  borderRadius: mine ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  padding: "11px 16px",
                }}
              >
                <div style={{ fontSize: 14, lineHeight: 1.7 }}>{m.body}</div>
                <div
                  style={{
                    fontSize: 11,
                    marginTop: 3,
                    textAlign: "right",
                    color: mine ? "rgba(255,255,255,0.55)" : "#A0AEC0",
                  }}
                >
                  {new Date(m.createdAt).toLocaleTimeString("ja-JP", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
              <div style={{ marginTop: 4 }}>
                <TranslateButton
                  messageId={m.id}
                  open={openPopoverMessageId === m.id}
                  onOpenChange={(v) => setOpenPopoverMessageId(v ? m.id : null)}
                  align={mine ? "right" : "left"}
                />
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div style={{ display: "flex", gap: 8, paddingTop: 10, borderTop: "1px solid #EDF2F7" }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="メッセージを入力..."
          aria-label="メッセージ入力"
          disabled={sending}
          style={{
            flex: 1,
            background: "#F2F4F6",
            border: "none",
            borderRadius: 14,
            padding: "13px 18px",
            fontSize: 14,
            outline: "none",
            color: "#1A202C",
          }}
        />
        <button
          onClick={send}
          disabled={!input.trim() || sending}
          aria-label="送信"
          style={{
            background: input.trim() && !sending ? "#2D9F6F" : "#E2E8F0",
            color: "#fff",
            border: "none",
            borderRadius: 14,
            width: 48,
            height: 48,
            fontSize: 18,
            cursor: input.trim() && !sending ? "pointer" : "default",
          }}
        >
          ➤
        </button>
      </div>
    </div>
  );
}
