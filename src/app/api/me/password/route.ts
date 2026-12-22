import { passwordError } from "@/lib/account/types";
import {
  confirmPassword,
  crossSiteBlocked,
  currentSession,
  hashPassword,
  jsonError,
  readJson,
} from "@/lib/server/auth";
import { deleteOtherSessions, findUserById, setPasswordHash } from "@/lib/server/users";

/**
 * POST /api/me/password
 * Body: { currentPassword, newPassword }
 * Changes the password and signs out every other session.
 */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = await currentSession();
  if (!s) return jsonError("Not signed in", 401);
  const b = await readJson(request);
  const current = typeof b?.currentPassword === "string" ? b.currentPassword : "";
  const next = typeof b?.newPassword === "string" ? b.newPassword : "";
  const denied = await confirmPassword(s.account.id, current, "currentPassword");
  if (denied) return denied;
  const err = passwordError(next);
  if (err) return jsonError(err, 400, "newPassword");
  if (current === next) return jsonError("Choose a password you have not used here.", 400, "newPassword");

  setPasswordHash(s.account.id, await hashPassword(next));
  const signedOut = deleteOtherSessions(s.account.id, s.sessionId);
  return Response.json({ account: findUserById(s.account.id), signedOut });
}
