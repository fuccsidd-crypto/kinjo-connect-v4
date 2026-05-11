"use client";

// SortSelector — client <select> that pushes the `sort` URL param on change.
// Other params are preserved verbatim. We could've done this with a
// no-JS <form> like SearchBar, but a select that auto-submits feels much
// nicer to use and the JS payload is tiny.

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import type { Route } from "next";
import { ALLOWED_SORTS, type ProviderSort } from "@/lib/providers/types";

const LABELS: Record<ProviderSort, string> = {
  trust: "おすすめ（信頼順）",
  rate_asc: "料金が安い順",
  rate_desc: "料金が高い順",
  response_time: "返信が早い順",
  newest: "新着順",
};

export function SortSelector({ current }: { current: ProviderSort }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const onChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value;
    const sp = new URLSearchParams(searchParams.toString());
    if (next === "trust") sp.delete("sort");
    else sp.set("sort", next);
    const qs = sp.toString();
    router.push((qs ? `${pathname}?${qs}` : pathname) as Route);
  };

  return (
    <label
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontSize: 13,
        color: "#4A5568",
      }}
    >
      <span>並び順</span>
      <select
        value={current}
        onChange={onChange}
        aria-label="並び替え"
        style={{
          background: "#fff",
          border: "1px solid #EDF2F7",
          borderRadius: 12,
          padding: "8px 12px",
          fontSize: 13,
          color: "#1A202C",
          fontWeight: 600,
        }}
      >
        {ALLOWED_SORTS.map((s) => (
          <option key={s} value={s}>
            {LABELS[s]}
          </option>
        ))}
      </select>
    </label>
  );
}
