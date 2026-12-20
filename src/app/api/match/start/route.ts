import { parseMatchId } from "@/lib/engine/formats";
import { hasScenario } from "@/lib/engine/scenarios";
import { issueMatchToken } from "@/lib/engine/token";

/**
 * POST /api/match/start
 * Body: { matchId }
 * Issues a signed token stamped with the server start time. Scoring
 * requires it, which stops clients from requesting a reveal before the
 * replay could have finished.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }
  const matchId = (body as { matchId?: unknown } | null)?.matchId;
  if (typeof matchId !== "string") return Response.json({ error: "matchId is required" }, { status: 400 });
  const parsed = parseMatchId(matchId);
  if (!parsed || !hasScenario(parsed.publicId)) {
    return Response.json({ error: "Unknown match" }, { status: 404 });
  }
  const startedAt = Date.now();
  return Response.json({ token: issueMatchToken(matchId, startedAt), startedAt });
}
