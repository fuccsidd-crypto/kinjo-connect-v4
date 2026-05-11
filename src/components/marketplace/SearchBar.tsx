// SearchBar — server-rendered <form> that submits to `/` via GET.
// No client JS required: the URL search param drives filtering on the
// server. Hidden inputs preserve other active filters across submits.

export function SearchBar({
  defaultValue,
  preserve,
}: {
  defaultValue: string | null;
  preserve: Record<string, string | null>;
}) {
  return (
    <form
      action="/"
      method="get"
      role="search"
      style={{ display: "flex", gap: 8, alignItems: "center" }}
    >
      <input
        type="search"
        name="q"
        defaultValue={defaultValue ?? ""}
        placeholder="名前・スキル・地域で探す"
        aria-label="プロバイダーを探す"
        maxLength={80}
        style={{
          flex: 1,
          background: "#fff",
          border: "1px solid #EDF2F7",
          borderRadius: 14,
          padding: "12px 16px",
          fontSize: 14,
          outline: "none",
          color: "#1A202C",
        }}
      />
      {Object.entries(preserve).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
      <button
        type="submit"
        aria-label="検索"
        style={{
          background: "#2D9F6F",
          color: "#fff",
          border: "none",
          borderRadius: 14,
          padding: "0 18px",
          height: 44,
          fontSize: 14,
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        検索
      </button>
    </form>
  );
}
