import type { LeaderRow } from "@/lib/leaderboard/data";
import { currentSession } from "@/lib/server/auth";
import { listLeaders, type LeaderRecord } from "@/lib/server/users";

const CACHE_MS = 15_000;
let cache: { at: number; rows: LeaderRecord[] } | null = null;

/**
 * GET /api/leaderboard returns the top rated players who have finished a
 * battle and allow themselves to be listed. Rankings are cached briefly
 * because this route is public and averages every stored battle.
 */
export async function GET() {
  const viewer = (await currentSession())?.account.id;
  const now = Date.now();
  if (!cache || now - cache.at > CACHE_MS) cache = { at: now, rows: listLeaders() };
  const rows: LeaderRow[] = cache.rows.map(({ userId, ...row }) => ({ ...row, you: userId === viewer }));
  return Response.json({ rows }, { headers: { "cache-control": "no-store" } });
}
