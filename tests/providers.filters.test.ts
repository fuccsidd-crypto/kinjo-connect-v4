// parseProviderFilters: public query params are an attack surface, so this
// test asserts every form of bad input is bounded into something safe.

import { describe, it, expect } from "vitest";
import {
  parseProviderFilters,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  MAX_Q_LENGTH,
  MAX_FACET_LENGTH,
} from "../src/lib/providers/filters";

describe("parseProviderFilters", () => {
  it("returns sensible defaults on empty input", () => {
    const f = parseProviderFilters({});
    expect(f).toEqual({
      q: null,
      category: null,
      language: null,
      prefecture: null,
      city: null,
      sort: "trust",
      limit: DEFAULT_LIMIT,
    });
  });

  it("trims and collapses whitespace in q", () => {
    const f = parseProviderFilters({ q: "  hello   world  " });
    expect(f.q).toBe("hello world");
  });

  it("returns q=null for whitespace-only string", () => {
    expect(parseProviderFilters({ q: "    " }).q).toBeNull();
  });

  it("caps q length at MAX_Q_LENGTH", () => {
    const big = "a".repeat(500);
    const f = parseProviderFilters({ q: big });
    expect(f.q?.length).toBe(MAX_Q_LENGTH);
  });

  it("caps facet length at MAX_FACET_LENGTH", () => {
    const big = "x".repeat(500);
    const f = parseProviderFilters({ category: big, prefecture: big });
    expect(f.category?.length).toBe(MAX_FACET_LENGTH);
    expect(f.prefecture?.length).toBe(MAX_FACET_LENGTH);
  });

  it("whitelists sort, falling back to default on unknown", () => {
    expect(parseProviderFilters({ sort: "bogus" }).sort).toBe("trust");
    expect(parseProviderFilters({ sort: "DROP TABLE" }).sort).toBe("trust");
    expect(parseProviderFilters({ sort: "rate_asc" }).sort).toBe("rate_asc");
    expect(parseProviderFilters({ sort: "RATE_DESC" }).sort).toBe("rate_desc");
  });

  it("clamps limit", () => {
    expect(parseProviderFilters({ limit: "1000" }).limit).toBe(MAX_LIMIT);
    expect(parseProviderFilters({ limit: "-5" }).limit).toBe(DEFAULT_LIMIT);
    expect(parseProviderFilters({ limit: "abc" }).limit).toBe(DEFAULT_LIMIT);
    expect(parseProviderFilters({ limit: "0" }).limit).toBe(DEFAULT_LIMIT);
    expect(parseProviderFilters({ limit: "12.7" }).limit).toBe(12);
    expect(parseProviderFilters({ limit: "" }).limit).toBe(DEFAULT_LIMIT);
  });

  it("picks first value when a param appears as an array", () => {
    const f = parseProviderFilters({ category: ["repair", "tutor"] });
    expect(f.category).toBe("repair");
  });

  it("treats empty string facet as null", () => {
    const f = parseProviderFilters({ category: "", language: "  " });
    expect(f.category).toBeNull();
    expect(f.language).toBeNull();
  });
});
