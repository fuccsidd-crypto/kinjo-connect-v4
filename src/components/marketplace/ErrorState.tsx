// ErrorState — warm, on-brand error card. Used when the homepage's provider
// query fails. We do NOT include stack traces or structured error codes —
// those live in the server log. The UI says enough to set expectations.

export function ErrorState() {
  return (
    <div
      style={{
        background: "#FFF5F0",
        border: "1px solid #FFD9C4",
        borderRadius: 16,
        padding: "20px 18px",
      }}
    >
      <div style={{ fontSize: 14, fontWeight: 700, color: "#C53030" }}>
        プロバイダーリストを読み込めませんでした
      </div>
      <div style={{ fontSize: 13, color: "#9B5252", marginTop: 6, lineHeight: 1.6 }}>
        一時的な問題のようです。しばらくしてからページを再読み込みしてください。
      </div>
    </div>
  );
}
