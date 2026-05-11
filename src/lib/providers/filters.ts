// Marketplace search-param parser.
//
// Public query params are an attack surface. Everything user-controlled is:
//   - trimmed
//   - bounded in length
//   - whitelisted where a fixed set is required (sort)
//   - clamped to a numeric range (limit)
//
// Returns a strongly-typed `ProviderFilters` that the rest of the pipeline
// can trust without further validation.

import { ALLOWED_SORTS, type ProviderFilters, type ProviderSort } from "./types";

export const DEFAULT_SORT: ProviderSort = "trust";
export const DEFAULT_LIMIT = 24;
export const MAX_LIMIT = 50;
export const MAX_Q_LENGTH = 80;
export const MAX_FACET_LENGTH = 64;

export type RawSearchParams = Record<string, string | string[] | undefined>;

function pickFirst(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

function trimOrNull(v: string | string[] | undefined, max = MAX_FACET_LENGTH): string | null {
  const s = pickFirst(v);
  if (typeof s !== "string") return null;
  const t = s.trim();
  if (t.length === 0) return null;
  return t.slice(0, max);
}

function parseLimit(raw: string | string[] | undefined): number {
  const s = pickFirst(raw);
  if (typeof s !== "string" || s.trim().length === 0) return DEFAULT_LIMIT;
  const n = Number.parseInt(s, 10);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_LIMIT;
  return Math.min(n, MAX_LIMIT);
}

function parseSort(raw: string | string[] | undefined): ProviderSort {
  const s = pickFirst(raw);
  if (typeof s !== "string") return DEFAULT_SORT;
  const lc = s.trim().toLowerCase();
  return (ALLOWED_SORTS as readonly string[]).includes(lc)
    ? (lc as ProviderSort)
    : DEFAULT_SORT;
}

function parseQuery(raw: string | string[] | undefined): string | null {
  const s = pickFirst(raw);
  if (typeof s !== "string") return null;
  // Collapse whitespace, trim, bound length.
  const collapsed = s.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) return null;
  return collapsed.slice(0, MAX_Q_LENGTH);
}

export function parseProviderFilters(raw: RawSearchParams): ProviderFilters {
  return {
    q: parseQuery(raw.q),
    category: trimOrNull(raw.category),
    language: trimOrNull(raw.language),
    prefecture: trimOrNull(raw.prefecture),
    city: trimOrNull(raw.city),
    sort: parseSort(raw.sort),
    limit: parseLimit(raw.limit),
  };
}
