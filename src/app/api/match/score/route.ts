import { buildRecord } from "@/lib/account/record";
import { parseMatchId } from "@/lib/engine/formats";
import { getScenario } from "@/lib/engine/scenarios";
import { sanitizeActions, scoreMatch, ScoreError } from "@/lib/engine/service";
import { verifyMatchToken } from "@/lib/engine/token";
import { crossSiteBlocked, currentSession, jsonError } from "@/lib/server/auth";
import { recordMatchResult } from "@/lib/server/users";

/**
 * POST /api/match/score
 * Body: { matchId, token, actions[], lastBar, duel? }
 *
 * Server-authoritative scoring. The client sends only its actions and the
 * signed match token. The server regenerates the scenario from its seed,
 * replays every fill with fees and slippage, re-simulates the ghost, runs
 * integrity checks and the behavioural post-mortem, then returns the score,
 * the Elo result and the scenario reveal.
 *
 * The player must be signed in. Their rating comes from the database, not
 * the request, and the result is saved to their history in the same call.
 */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const session = await currentSession();
  if (!session) return jsonError("Log in to play ranked battles.", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "Body must be an object" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;
  if (typeof b.matchId !== "string" || !parseMatchId(b.matchId)) {
    return Response.json({ error: "A valid matchId is required" }, { status: 400 });
  }
  if (typeof b.token !== "string") {
    return Response.json({ error: "A match token is required" }, { status: 401 });
  }
  const token = verifyMatchToken(b.token);
  if (!token || token.matchId !== b.matchId || token.userId !== session.account.id) {
    return Response.json({ error: "Invalid match token" }, { status: 401 });
  }
  if (typeof b.lastBar !== "number" || !Number.isFinite(b.lastBar)) {
    return Response.json({ error: "lastBar is required" }, { status: 400 });
  }
  try {
    const actions = sanitizeActions(b.actions ?? []);
    const result = scoreMatch(
      {
        matchId: b.matchId,
        actions,
        lastBar: b.lastBar,
        rating: session.account.elo,
        gamesPlayed: session.account.gamesPlayed,
        duel: b.duel === true,
      },
      Date.now() - token.startedAt,
    );
    const parsed = parseMatchId(b.matchId)!;
    const market = getScenario(parsed.publicId)?.market;
    if (market) {
      recordMatchResult(
        session.account.id,
        buildRecord(result, { market, formatId: parsed.format.id }, new Date().toISOString()),
      );
    }
    return Response.json(result);
  } catch (err) {
    if (err instanceof ScoreError) return Response.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
