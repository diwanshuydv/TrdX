import { currentSession, jsonError } from "@/lib/server/auth";
import { listMatches } from "@/lib/server/users";

/** GET /api/me/export downloads the player's account and full battle history as JSON. */
export async function GET() {
  const s = await currentSession();
  if (!s) return jsonError("Not signed in", 401);
  const body = {
    exportedAt: new Date().toISOString(),
    account: s.account,
    history: listMatches(s.account.id, 100_000),
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="trdx-${s.account.handle}-export.json"`,
      "cache-control": "no-store",
    },
  });
}
