// CategoryPills — horizontal pill list. Each pill is a Link that toggles
// the `category` URL search param. Selecting the active category clears
// the filter (so the same pill is the on/off switch).

import Link from "next/link";
import type { Route } from "next";

type Category = { id: string; slug: string; labelJa: string; labelEn: string; icon: string };

export function CategoryPills({
  categories,
  active,
  baseSearchParams,
}: {
  categories: Category[];
  active: string | null;
  baseSearchParams: URLSearchParams;
}) {
  const buildHref = (slug: string | null): Route => {
    const sp = new URLSearchParams(baseSearchParams);
    if (slug) sp.set("category", slug);
    else sp.delete("category");
    const qs = sp.toString();
    return (qs ? `/?${qs}` : "/") as Route;
  };

  return (
    <div
      style={{
        display: "flex",
        gap: 8,
        overflowX: "auto",
        paddingBottom: 4,
      }}
    >
      <Link
        href={buildHref(null)}
        style={pillStyle(active === null)}
      >
        すべて
      </Link>
      {categories.map((c) => {
        const isActive = active === c.slug;
        return (
          <Link
            key={c.id}
            href={buildHref(isActive ? null : c.slug)}
            style={pillStyle(isActive)}
            aria-pressed={isActive}
          >
            {c.labelJa}
          </Link>
        );
      })}
    </div>
  );
}

function pillStyle(active: boolean): React.CSSProperties {
  return {
    flexShrink: 0,
    background: active ? "#2D9F6F" : "#fff",
    color: active ? "#fff" : "#4A5568",
    border: `1px solid ${active ? "#2D9F6F" : "#EDF2F7"}`,
    fontSize: 13,
    fontWeight: 600,
    padding: "8px 14px",
    borderRadius: 999,
    textDecoration: "none",
    whiteSpace: "nowrap",
  };
}
