import type { SessionInfo } from "@/lib/account/types";
import { crossSiteBlocked, currentSession, describeDevice, jsonError } from "@/lib/server/auth";
import { deleteOtherSessions, deleteSessionForUser, listSessions } from "@/lib/server/users";

/** GET /api/me/sessions lists the player's signed-in devices. */
export async function GET() {
  const s = await currentSession();
  if (!s) return jsonError("Not signed in", 401);
  const sessions: SessionInfo[] = listSessions(s.account.id).map((r) => ({
    id: r.id,
    device: describeDevice(r.user_agent),
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    current: r.id === s.sessionId,
  }));
  return Response.json({ sessions });
}

/**
 * DELETE /api/me/sessions?id=<id> signs out one device.
 * DELETE /api/me/sessions signs out every device except this one.
 */
export async function DELETE(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = await currentSession();
  if (!s) return jsonError("Not signed in", 401);
  const id = new URL(request.url).searchParams.get("id");
  if (id) {
    if (id === s.sessionId) return jsonError("Use log out to end this session.", 400);
    if (!deleteSessionForUser(s.account.id, id)) return jsonError("Session not found", 404);
    return Response.json({ signedOut: 1 });
  }
  return Response.json({ signedOut: deleteOtherSessions(s.account.id, s.sessionId) });
}
