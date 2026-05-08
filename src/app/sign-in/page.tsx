"use client";

import { useState } from "react";

export default function SignInPage() {
  const [email, setEmail] = useState("demo@kinjo.demo");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    setErrMsg(null);
    try {
      const res = await fetch("/api/auth/sign-in/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, callbackURL: "/" }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `HTTP ${res.status}`);
      }
      setState("sent");
    } catch (e) {
      setState("error");
      setErrMsg(e instanceof Error ? e.message : "Unknown error");
    }
  };

  return (
    <div style={{ padding: "60px 24px" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 8px", color: "#1A202C" }}>
        近所コネクト
      </h1>
      <p style={{ color: "#718096", fontSize: 14, lineHeight: 1.6, margin: "0 0 28px" }}>
        メールアドレスを入力するとサインイン用のリンクが届きます。
        <br />
        <span style={{ color: "#A0AEC0", fontSize: 12 }}>
          (Phase 0 dev: the link is printed to the server console.)
        </span>
      </p>

      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
          required
          style={{
            background: "#fff",
            border: "1px solid #EDF2F7",
            borderRadius: 14,
            padding: "14px 16px",
            fontSize: 15,
            outline: "none",
            color: "#1A202C",
          }}
        />
        <button
          type="submit"
          disabled={state === "sending"}
          style={{
            background: state === "sending" ? "#A0AEC0" : "#2D9F6F",
            color: "#fff",
            border: "none",
            borderRadius: 14,
            padding: "14px 0",
            fontSize: 16,
            fontWeight: 700,
            cursor: state === "sending" ? "default" : "pointer",
          }}
        >
          {state === "sending" ? "送信中..." : "サインインリンクを送る"}
        </button>
      </form>

      {state === "sent" && (
        <div style={{ marginTop: 18, padding: "12px 14px", background: "#F0F7F4", borderRadius: 12, fontSize: 13, color: "#2D9F6F" }}>
          リンクを送信しました。メールを確認してください（dev: サーバーのコンソール）。
        </div>
      )}
      {state === "error" && (
        <div style={{ marginTop: 18, padding: "12px 14px", background: "#FFF5F0", borderRadius: 12, fontSize: 13, color: "#C53030" }}>
          {errMsg}
        </div>
      )}
    </div>
  );
}
