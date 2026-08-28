// Marketplace homepage.
//
// Public read — anonymous visitors can browse providers. The same provider
// pipeline (lib/providers/service.ts) feeds both this page and
// /api/providers, so the homepage and HTTP surfaces never drift on filter,
// sort, trust, or projection logic.
//
// Real DB-backed counts in the hero ("近所のプロ N人, 推薦 M件") — no
// inflated production-scale numbers. The conversation list moved to
// /messages and is still auth-gated.

import Link from "next/link";
import type { Route } from "next";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth-helpers";
import { parseProviderFilters } from "@/lib/providers/filters";
import { listPublicProviders } from "@/lib/providers/service";
import { PUBLIC_PROVIDER_WHERE } from "@/lib/providers/query";
import { PUBLIC_TRUST_VOUCH_SOURCES } from "@/lib/providers/trust";
import type { ProviderListItem } from "@/lib/providers/types";
import { ProviderCard } from "@/components/marketplace/ProviderCard";
import { CategoryPills } from "@/components/marketplace/CategoryPills";
import { SearchBar } from "@/components/marketplace/SearchBar";
import { SortSelector } from "@/components/marketplace/SortSelector";
import { EmptyState } from "@/components/marketplace/EmptyState";
import { ErrorState } from "@/components/marketplace/ErrorState";
import { SignOutButton } from "@/components/SignOutButton";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function HomePage({
  searchParams,
}: {
  // Next 16: searchParams is async.
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const filters = parseProviderFilters(sp);

  // Auth state is read for header navigation only — nothing is gated here.
  const user = await getSessionUser();

  let providers: ProviderListItem[] | null = null;
  try {
    providers = await listPublicProviders(filters);
  } catch (e) {
    // Pages should not crash on a transient DB failure. Log on the server
    // (visible to operators) and render a warm error card to the user.
    console.error("home.listProviders.failed", {
      hasQ: filters.q !== null,
      qLength: filters.q?.length ?? 0,
      sort: filters.sort,
      limit: filters.limit,
      hasCategory: filters.category !== null,
      hasLanguage: filters.language !== null,
      hasPrefecture: filters.prefecture !== null,
      hasCity: filters.city !== null,
      error: e instanceof Error ? e.message : String(e),
    });
  }

  // Pull aux data in parallel; failures here aren't fatal — fallback to
  // empty/zero so the page still renders.
  const [categories, totalProviders, totalVouches] = await Promise.all([
    prisma.category.findMany({ orderBy: { slug: "asc" } }).catch(() => []),
    // Public hero count must exclude hidden providers (unapproved listing or
    // inactive backing user), matching the gated list/profile surfaces.
    prisma.provider.count({ where: PUBLIC_PROVIDER_WHERE }).catch(() => 0),
    // The "ご近所推薦" (neighborhood recommendation) total must count only
    // provenance-eligible vouches (PUBLIC_TRUST_VOUCH_SOURCES — excludes
    // synthetic LEGACY_SEED and bulk ADMIN_IMPORT) that belong to a currently
    // public provider (PUBLIC_PROVIDER_WHERE). Reuses the canonical constants
    // so this surface cannot drift from the score/count/display paths.
    prisma.vouch
      .count({
        where: {
          source: { in: PUBLIC_TRUST_VOUCH_SOURCES },
          provider: { is: PUBLIC_PROVIDER_WHERE },
        },
      })
      .catch(() => 0),
  ]);

  // Build a clean searchParams snapshot to pass to filter components so
  // their "preserve other facets" behavior is consistent.
  const baseParams = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === "string" && v.length > 0) baseParams.set(k, v);
    else if (Array.isArray(v) && v[0]) baseParams.set(k, v[0]);
  }

  const hasFilters = Boolean(
    filters.q || filters.category || filters.language || filters.prefecture || filters.city,
  );

  return (
    <div className="mkp-layout" style={{ padding: "20px 20px 40px" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          padding: "8px 0 22px",
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: 20 }}>近所コネクト</div>
          <div style={{ fontSize: 12, color: "#A0AEC0", marginTop: 2 }}>
            多言語のご近所マーケットプレイス
          </div>
        </div>
        <nav style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {user ? (
            <>
              <Link
                href={"/messages" as Route}
                style={{
                  background: "#F0F7F4",
                  color: "#2D9F6F",
                  border: "1px solid #D5EAE0",
                  borderRadius: 10,
                  padding: "8px 12px",
                  fontSize: 12,
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                メッセージ
              </Link>
              <SignOutButton />
            </>
          ) : (
            <Link
              href="/sign-in"
              style={{
                background: "#2D9F6F",
                color: "#fff",
                borderRadius: 10,
                padding: "8px 12px",
                fontSize: 12,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              サインイン
            </Link>
          )}
        </nav>
      </header>

      <section
        style={{
          background: "linear-gradient(135deg, #F0F7F4 0%, #FAFBFE 100%)",
          borderRadius: 20,
          padding: "20px 18px",
          marginBottom: 18,
          border: "1px solid #E8EFEC",
        }}
      >
        <div style={{ fontSize: 17, fontWeight: 800, color: "#1A202C", lineHeight: 1.4 }}>
          信頼できるご近所のプロを、
          <br />
          言葉の壁を超えて見つけよう。
        </div>
        <div
          style={{
            fontSize: 13,
            color: "#4A5568",
            marginTop: 8,
            lineHeight: 1.7,
          }}
        >
          多言語に対応した、近隣住民の推薦に支えられたサービス探し。
        </div>
        <div style={{ fontSize: 12, color: "#718096", marginTop: 12 }}>
          現在 {totalProviders}人のプロ ・ {totalVouches}件のご近所推薦
        </div>
      </section>

      <div style={{ marginBottom: 14 }}>
        <SearchBar
          defaultValue={filters.q}
          preserve={{
            category: filters.category,
            language: filters.language,
            prefecture: filters.prefecture,
            city: filters.city,
            sort: filters.sort === "trust" ? null : filters.sort,
          }}
        />
      </div>

      <div style={{ marginBottom: 14 }}>
        <CategoryPills
          categories={categories}
          active={filters.category}
          baseSearchParams={baseParams}
        />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div style={{ fontSize: 13, color: "#718096" }}>
          {providers
            ? `${providers.length}人のプロ${hasFilters ? "（絞り込み中）" : ""}`
            : "—"}
        </div>
        <SortSelector current={filters.sort} />
      </div>

      {providers === null ? (
        <ErrorState />
      ) : providers.length === 0 ? (
        <EmptyState hasFilters={hasFilters} />
      ) : (
        <div className="mkp-grid">
          {providers.map((p) => (
            <ProviderCard key={p.id} provider={p} />
          ))}
        </div>
      )}

      <footer
        style={{
          marginTop: 36,
          fontSize: 11,
          color: "#A0AEC0",
          textAlign: "center",
          lineHeight: 1.7,
        }}
      >
        信頼スコアは目安であり、本人確認・法的認証ではありません。
      </footer>
    </div>
  );
}
