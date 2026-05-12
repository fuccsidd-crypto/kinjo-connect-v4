// callSignOut — pure fetch-logic tests.
// handleSignOutResult — routing/error-dispatch tests.
//
// The bug this guards against: the previous sign-out was a plain HTML <form>
// which submits as application/x-www-form-urlencoded. Better Auth rejects
// anything that is not application/json with UNSUPPORTED_MEDIA_TYPE. The fix
// is an explicit JSON POST. These tests pin the request shape so that
// regression cannot reintroduce the bug.

import { describe, it, expect, vi } from "vitest";
import { callSignOut, handleSignOutResult } from "../src/components/SignOutButton";

function mockFetch(status: number): typeof fetch {
  return vi.fn().mockResolvedValue({
    status,
    ok: status >= 200 && status < 300,
  } as unknown as Response);
}

function makeRouterMock() {
  return { push: vi.fn(), refresh: vi.fn() };
}

describe("callSignOut", () => {
  it("POSTs application/json to /api/auth/sign-out", async () => {
    const fetchFn = mockFetch(200);
    await callSignOut(fetchFn);

    expect(fetchFn).toHaveBeenCalledOnce();
    const [url, init] = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("/api/auth/sign-out");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/json",
    );
    // Body must parse as JSON — Better Auth rejects non-JSON bodies.
    expect(() => JSON.parse(init.body as string)).not.toThrow();
  });

  it("returns ok:true on 2xx", async () => {
    const result = await callSignOut(mockFetch(200));
    expect(result.ok).toBe(true);
  });

  it("returns ok:false on non-2xx", async () => {
    const result = await callSignOut(mockFetch(500));
    expect(result.ok).toBe(false);
  });

  it("returns ok:false on network failure (no throw escapes the helper)", async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error("Network failure"));
    const result = await callSignOut(fetchFn as unknown as typeof fetch);
    expect(result.ok).toBe(false);
  });
});

describe("handleSignOutResult", () => {
  it("on success: calls router.push('/') and router.refresh()", () => {
    const router = makeRouterMock();
    const setError = vi.fn();
    const setLoading = vi.fn();
    handleSignOutResult({ ok: true }, router, setError, setLoading);
    expect(router.push).toHaveBeenCalledOnce();
    expect(router.push).toHaveBeenCalledWith("/");
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it("on success: does not call setLoading (component unmounts on navigation)", () => {
    const router = makeRouterMock();
    const setError = vi.fn();
    const setLoading = vi.fn();
    handleSignOutResult({ ok: true }, router, setError, setLoading);
    expect(setLoading).not.toHaveBeenCalled();
  });

  it("on success: clears any previous error", () => {
    const router = makeRouterMock();
    const setError = vi.fn();
    handleSignOutResult({ ok: true }, router, setError, vi.fn());
    expect(setError).toHaveBeenCalledWith(null);
  });

  it("on failure: does not call router.push or router.refresh", () => {
    const router = makeRouterMock();
    handleSignOutResult({ ok: false }, router, vi.fn(), vi.fn());
    expect(router.push).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("on failure: shows safe Japanese error message", () => {
    const router = makeRouterMock();
    const setError = vi.fn();
    handleSignOutResult({ ok: false }, router, setError, vi.fn());
    expect(setError).toHaveBeenCalledOnce();
    const msg = (setError.mock.calls[0] as [string])[0];
    expect(typeof msg).toBe("string");
    expect(msg.length).toBeGreaterThan(0);
    // Must not expose internal error details.
    expect(msg).not.toMatch(/error/i);
    expect(msg).not.toMatch(/500/);
    expect(msg).not.toMatch(/fetch/i);
  });

  it("on failure: calls setLoading(false) so the user can retry", () => {
    const router = makeRouterMock();
    const setLoading = vi.fn();
    handleSignOutResult({ ok: false }, router, vi.fn(), setLoading);
    expect(setLoading).toHaveBeenCalledOnce();
    expect(setLoading).toHaveBeenCalledWith(false);
  });

  it("on network failure (ok:false): same behavior as non-2xx failure", () => {
    const router = makeRouterMock();
    const setError = vi.fn();
    const setLoading = vi.fn();
    // callSignOut returns {ok:false} on network error; dispatcher sees the same shape.
    handleSignOutResult({ ok: false }, router, setError, setLoading);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
    expect(setLoading).toHaveBeenCalledWith(false);
    expect(setError).toHaveBeenCalledOnce();
  });
});
