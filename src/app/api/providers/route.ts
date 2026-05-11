// GET /api/providers — public marketplace list.
//
// No auth: marketplace browsing is public. The serializer is the only thing
// shaping the response — see lib/providers/serializers.ts for the public
// field projection contract. Tests assert that forbidden fields (email,
// phone, userId, stripe ids, etc.) never appear here.

import { NextResponse } from "next/server";
import { parseProviderFilters } from "@/lib/providers/filters";
import { listPublicProviders } from "@/lib/providers/service";
import type { ProviderListItem } from "@/lib/providers/types";

export type ProvidersListResponse = {
  items: ProviderListItem[];
  filters: {
    q: string | null;
    category: string | null;
    language: string | null;
    prefecture: string | null;
    city: string | null;
    sort: string;
    limit: number;
  };
};

export async function GET(req: Request) {
  let filters;
  try {
    const url = new URL(req.url);
    const raw: Record<string, string> = {};
    for (const [k, v] of url.searchParams) {
      // First-value-wins for repeated keys; matches parseProviderFilters' contract.
      if (!(k in raw)) raw[k] = v;
    }
    filters = parseProviderFilters(raw);
  } catch (e) {
    // parseProviderFilters is total — if we land here, something wrong
    // happened constructing the URL, not user input.
    console.error("providers.list.parse_failed", {
      error: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json(
      { error: "bad_request", message: "Could not parse query." },
      { status: 400 },
    );
  }

  let items: ProviderListItem[];
  try {
    items = await listPublicProviders(filters);
  } catch (e) {
    console.error("providers.list.failed", {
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
    return NextResponse.json(
      { error: "internal_error", message: "Provider list temporarily unavailable." },
      { status: 500 },
    );
  }

  const body: ProvidersListResponse = { items, filters };
  return NextResponse.json(body);
}
