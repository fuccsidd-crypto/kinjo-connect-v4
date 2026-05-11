// Loading skeleton for the marketplace homepage.
// Light, on-brand, no spinner-spam.

export default function Loading() {
  return (
    <div style={{ padding: "20px" }}>
      <div
        style={{
          height: 28,
          width: 160,
          background: "#EDF2F7",
          borderRadius: 8,
          marginBottom: 18,
        }}
      />
      <div
        style={{
          background: "#F2F4F6",
          borderRadius: 20,
          height: 110,
          marginBottom: 18,
        }}
      />
      <div
        style={{
          height: 44,
          background: "#EDF2F7",
          borderRadius: 14,
          marginBottom: 14,
        }}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              height: 200,
              background: "#fff",
              border: "1px solid #EDF2F7",
              borderRadius: 18,
            }}
          />
        ))}
      </div>
    </div>
  );
}
