import { passwordError } from "@/lib/account/types";
import {
  crossSiteBlocked,
  currentSession,
  hashPassword,
  jsonError,
  readJson,
  recordFailure,
  throttled,
  verifyPassword,
} from "@/lib/server/auth";
import { deleteOtherSessions, findUserById, passwordHashFor, setPasswordHash } from "@/lib/server/users";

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
  const scope = `password:${s.account.id}`;
  const wait = throttled(request, scope);
  if (wait) return jsonError(`Too many attempts. Try again in ${Math.ceil(wait / 60)} min.`, 429);

  const b = await readJson(request);
  const current = typeof b?.currentPassword === "string" ? b.currentPassword : "";
  const next = typeof b?.newPassword === "string" ? b.newPassword : "";
  const hash = passwordHashFor(s.account.id);
  if (!current || !hash || !(await verifyPassword(current, hash))) {
    recordFailure(request, scope);
    return jsonError("Current password is incorrect.", 403, "currentPassword");
  }
  const err = passwordError(next);
  if (err) return jsonError(err, 400, "newPassword");
  if (current === next) return jsonError("Choose a password you have not used here.", 400, "newPassword");

  setPasswordHash(s.account.id, await hashPassword(next));
  const signedOut = deleteOtherSessions(s.account.id, s.sessionId);
  return Response.json({ account: findUserById(s.account.id), signedOut });
}
