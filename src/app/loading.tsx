// Loading skeleton for the marketplace homepage.
// Mirrors the actual page structure: header, hero, search, categories, cards.
// Intentionally low-motion — no spinner, just calm placeholder shapes.

const gray = "#EDF2F7";
const white = "#fff";
const border = "1px solid #EDF2F7";

function Bone({ w, h, r = 8 }: { w: string | number; h: number; r?: number }) {
  return (
    <div
      aria-hidden
      style={{
        width: w,
        height: h,
        background: gray,
        borderRadius: r,
        flexShrink: 0,
      }}
    />
  );
}

function CardSkeleton() {
  return (
    <div
      aria-hidden
      style={{
        background: white,
        border,
        borderRadius: 18,
        padding: 16,
      }}
    >
      {/* avatar + name row */}
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <Bone w={48} h={48} r={999} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
          <Bone w="55%" h={14} />
          <Bone w="35%" h={11} />
        </div>
        <Bone w={72} h={14} />
      </div>
      {/* bio */}
      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
        <Bone w="90%" h={11} />
        <Bone w="70%" h={11} />
      </div>
      {/* skill chips */}
      <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
        <Bone w={60} h={22} r={999} />
        <Bone w={72} h={22} r={999} />
        <Bone w={52} h={22} r={999} />
      </div>
      {/* trust bar */}
      <div style={{ marginTop: 14 }}>
        <Bone w="100%" h={6} r={999} />
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div style={{ padding: "20px 20px 40px" }} aria-busy aria-label="読み込み中">
      {/* header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          padding: "8px 0 22px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <Bone w={140} h={20} />
          <Bone w={100} h={11} />
        </div>
        <Bone w={80} h={34} r={10} />
      </div>

      {/* hero section */}
      <div
        aria-hidden
        style={{
          background: "#F0F7F4",
          borderRadius: 20,
          padding: "20px 18px",
          marginBottom: 18,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <Bone w="70%" h={17} />
        <Bone w="50%" h={17} />
        <Bone w="80%" h={13} />
        <Bone w="45%" h={11} />
      </div>

      {/* search bar */}
      <div
        aria-hidden
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 14,
        }}
      >
        <Bone w="100%" h={44} r={14} />
        <Bone w={72} h={44} r={14} />
      </div>

      {/* category pills */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[80, 64, 72, 56, 68].map((w, i) => (
          <Bone key={i} w={w} h={36} r={999} />
        ))}
      </div>

      {/* result count + sort */}
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <Bone w={80} h={13} />
        <Bone w={120} h={34} r={12} />
      </div>

      {/* card list */}
      <div className="mkp-grid">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}
