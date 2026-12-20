import type { NextRequest } from "next/server";
import { getMaskedScenario } from "@/lib/engine/scenarios";

/**
 * GET /api/scenarios/:publicId
 * Returns the blind view of a scenario: rebased prices on a neutral time
 * axis, with no instrument, date or event metadata. The reveal is only
 * returned by POST /api/match/score once a match has been scored.
 */
export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const masked = getMaskedScenario(id);
  if (!masked) return Response.json({ error: "Scenario not found" }, { status: 404 });
  return Response.json(masked, {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
