import type { NextRequest } from "next/server";
import { listSummaries } from "@/lib/engine/scenarios";
import type { MarketMode } from "@/lib/types/domain";

/**
 * GET /api/scenarios?market=india|global&blind=1
 * Lists scenario summaries. In blind mode (the default) pack and event
 * titles are withheld.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const market = params.get("market");
  if (market !== "india" && market !== "global") {
    return Response.json({ error: "market must be 'india' or 'global'" }, { status: 400 });
  }
  const blind = params.get("blind") !== "0";
  return Response.json({ market, blind, scenarios: listSummaries(market as MarketMode, blind) });
}
