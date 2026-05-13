"use client";

// Calls /api/translate. The server enforces auth, conversation membership,
// PII redaction, cache, rate limit, and cost cap. The client never sees
// the API key or makes a direct provider call.

import { useState } from "react";
import { LANG_OPTIONS } from "@/lib/data";
import type {
  TranslateResponse,
  TranslateErrorResponse,
  TranslationMode,
} from "@/types/translate";
import { isJapaneseTarget } from "@/types/translate";

const MODE_LABELS: Record<TranslationMode, string> = {
  NATURAL: "ふつう",
  POLITE: "ていねい",
  EASY_JA: "やさしい日本語",
};

type State =
  | { kind: "idle" }
  | { kind: "loading"; target: string }
  | { kind: "shown"; result: TranslateResponse }
  | { kind: "error"; message: string };

export function TranslateButton({
  messageId,
  open,
  onOpenChange,
  align = "left",
}: {
  messageId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  align?: "left" | "right";
}) {
  const [mode, setMode] = useState<TranslationMode>("NATURAL");
  const [state, setState] = useState<State>({ kind: "idle" });

  const translate = async (target: string) => {
    onOpenChange(false);
    // EASY_JA only makes sense for Japanese targets; silently fall back to
    // NATURAL when the user picks EASY_JA then translates to e.g. English.
    const effectiveMode: TranslationMode =
      mode === "EASY_JA" && !isJapaneseTarget(target) ? "NATURAL" : mode;
    setState({ kind: "loading", target });
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, target, mode: effectiveMode }),
      });
      if (!res.ok) {
        const errBody = (await res.json()) as TranslateErrorResponse;
        const friendly =
          errBody.error === "rate_limited"
            ? "1日の翻訳上限に達しました。"
            : errBody.error === "cost_capped"
              ? "翻訳サービスは一時利用上限です。後ほどお試しください。"
              : errBody.error === "forbidden"
                ? "この会話の翻訳権限がありません。"
                : errBody.message ?? "Translation unavailable";
        setState({ kind: "error", message: friendly });
        return;
      }
      const data = (await res.json()) as TranslateResponse;
      setState({ kind: "shown", result: data });
    } catch (e) {
      setState({
        kind: "error",
        message: e instanceof Error ? e.message : "Translation failed",
      });
    }
  };

  return (
    <div style={{ position: "relative", display: "inline-block", zIndex: 41 }}>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        disabled={state.kind === "loading"}
        aria-label="翻訳"
        aria-expanded={open}
        style={{
          background: "transparent",
          border: "none",
          padding: "2px 8px",
          fontSize: 12,
          color: "#4A7FD4",
          cursor: state.kind === "loading" ? "wait" : "pointer",
          fontWeight: 600,
        }}
      >
        {state.kind === "loading" ? `翻訳中…` : "🌐 翻訳"}
      </button>

      {open && (
        <div
          role="menu"
          style={{
            position: "absolute",
            top: "100%",
            ...(align === "right" ? { right: 0 } : { left: 0 }),
            background: "#fff",
            borderRadius: 12,
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
            padding: 6,
            zIndex: 50,
            minWidth: 200,
            maxHeight: 320,
            overflowY: "auto",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 4,
              padding: "6px 8px 8px",
              borderBottom: "1px solid #F0F2F7",
              marginBottom: 4,
            }}
          >
            {(Object.keys(MODE_LABELS) as TranslationMode[]).map((m) => {
              const selected = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMode(m);
                  }}
                  title={
                    m === "EASY_JA"
                      ? "やさしい日本語 (Japanese targets only)"
                      : m === "POLITE"
                        ? "ていねいな言い回し"
                        : "ふつうの翻訳"
                  }
                  style={{
                    flex: 1,
                    background: selected ? "#EEF3FB" : "transparent",
                    border: selected ? "1px solid #4A7FD4" : "1px solid #E8ECF4",
                    borderRadius: 8,
                    padding: "4px 6px",
                    fontSize: 11,
                    color: selected ? "#1A56DB" : "#4A5568",
                    cursor: "pointer",
                    fontWeight: selected ? 600 : 500,
                  }}
                >
                  {MODE_LABELS[m]}
                </button>
              );
            })}
          </div>
          {LANG_OPTIONS.filter((lang) => lang.code !== "ja-simple").map((lang) => (
            <button
              key={lang.code}
              type="button"
              role="menuitem"
              onClick={() => translate(lang.code)}
              style={{
                background: "transparent",
                border: "none",
                width: "100%",
                textAlign: "left",
                padding: "8px 12px",
                fontSize: 13,
                cursor: "pointer",
                borderRadius: 8,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span style={{ fontSize: 16 }}>{lang.flag}</span>
              {lang.label}
            </button>
          ))}
        </div>
      )}

      {state.kind === "shown" && (
        <div
          style={{
            background: "#FAFBFE",
            border: "1px solid #E8ECF4",
            borderRadius: 12,
            padding: "9px 14px",
            marginTop: 6,
            maxWidth: 360,
          }}
        >
          <div style={{ fontSize: 11, color: "#4A7FD4", fontWeight: 600, marginBottom: 4 }}>
            🌐 → {state.result.target}
            <span style={{ marginLeft: 6, color: "#718096", fontWeight: 500 }}>
              · {MODE_LABELS[state.result.mode]}
            </span>
            {state.result.fromCache && (
              <span style={{ marginLeft: 6, color: "#A0AEC0", fontWeight: 500 }}>(cached)</span>
            )}
          </div>
          <div style={{ fontSize: 13, color: "#1A202C", lineHeight: 1.6 }}>
            {state.result.translation}
          </div>
          {state.result.warning && (
            <div style={{ fontSize: 11, color: "#A08B4A", marginTop: 6 }}>
              ⚠ {state.result.warning}
            </div>
          )}
          {state.result.redactionApplied && (
            <div style={{ fontSize: 11, color: "#718096", marginTop: 4 }}>
              プライバシー保護のため、一部の個人情報は伏せて翻訳しています。
            </div>
          )}
        </div>
      )}

      {state.kind === "error" && (
        <div
          style={{
            background: "#FFF5F0",
            border: "1px solid #FFD9C4",
            borderRadius: 12,
            padding: "8px 12px",
            marginTop: 6,
            maxWidth: 360,
            fontSize: 12,
            color: "#C53030",
          }}
        >
          {state.message}
        </div>
      )}
    </div>
  );
}
