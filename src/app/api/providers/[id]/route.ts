// GET /api/providers/[id] — public provider profile.
//
// Public read. Strict serializer (see lib/providers/serializers.ts).
// Returns 404 for missing or malformed ids. Logs unexpected failures with
// safe diagnostics (id only — no internal row data).

import { NextResponse } from "next/server";
import { getPublicProviderProfile } from "@/lib/providers/service";
import type { ProviderProfile } from "@/lib/providers/types";

export type ProviderProfileResponse = { provider: ProviderProfile };

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let profile: ProviderProfile | null;
  try {
    profile = await getPublicProviderProfile(id);
  } catch (e) {
    console.error("providers.profile.failed", {
      idLength: id.length,
      idPrefix: id.slice(0, 8),
      error: e instanceof Error ? e.message : String(e),
    });
    return NextResponse.json(
      { error: "internal_error", message: "Provider unavailable." },
      { status: 500 },
    );
  }

  if (!profile) {
    return NextResponse.json(
      { error: "not_found", message: "Provider not found." },
      { status: 404 },
    );
  }

  const body: ProviderProfileResponse = { provider: profile };
  return NextResponse.json(body);
}
