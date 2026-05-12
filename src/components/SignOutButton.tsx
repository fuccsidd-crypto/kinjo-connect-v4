"use client";

// SignOutButton replaces the previous plain HTML <form> sign-out. Better Auth
// only accepts application/json on its routes; a native form POST sends
// application/x-www-form-urlencoded and gets rejected with UNSUPPORTED_MEDIA_TYPE.
// This component sends an explicit JSON POST and refreshes the server tree
// after success so session-dependent UI re-renders.

import { useState } from "react";
import { useRouter } from "next/navigation";

// Exported for testability.
export async function callSignOut(
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<{ ok: boolean }> {
  try {
    const res = await fetchFn("/api/auth/sign-out", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}

type Router = Pick<ReturnType<typeof useRouter>, "push" | "refresh">;

// Exported for testability — pure dispatcher with no React hooks.
export function handleSignOutResult(
  result: { ok: boolean },
  router: Router,
  setError: (msg: string | null) => void,
  setLoading: (v: boolean) => void,
): void {
  if (result.ok) {
    setError(null);
    // Navigate first, then refresh so the server tree re-reads session state.
    // setLoading is intentionally NOT called — component unmounts on navigation.
    router.push("/");
    router.refresh();
  } else {
    setError("サインアウトできませんでした。もう一度お試しください。");
    setLoading(false);
  }
}

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (loading) return; // double-submit guard
    setLoading(true);
    const result = await callSignOut();
    handleSignOutResult(result, router, setError, setLoading);
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        style={{
          background: "#fff",
          border: "1px solid #EDF2F7",
          borderRadius: 10,
          padding: "8px 12px",
          fontSize: 12,
          color: "#4A5568",
          cursor: loading ? "not-allowed" : "pointer",
        }}
      >
        サインアウト
      </button>
      {error && (
        <div style={{ fontSize: 11, color: "#E53E3E", marginTop: 4 }}>{error}</div>
      )}
    </div>
  );
}
