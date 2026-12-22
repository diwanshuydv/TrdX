import { passwordError } from "@/lib/account/types";
import {
  consumeResetToken,
  crossSiteBlocked,
  hashPassword,
  ipKey,
  jsonError,
  readJson,
  recordAttempt,
  throttled,
  tooMany,
} from "@/lib/server/auth";
import { deleteAllSessions, setPasswordHash } from "@/lib/server/users";

/**
 * POST /api/auth/reset
 * Body: { token, password }
 * Sets a new password from an emailed link and signs out every device.
 * Each link works once.
 */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const key = ipKey(request, "reset");
  const wait = throttled(key, 20);
  if (wait) return tooMany(wait);
  recordAttempt(key);

  const b = await readJson(request);
  const token = typeof b?.token === "string" ? b.token : "";
  const password = typeof b?.password === "string" ? b.password : "";
  // Check the password first, so a typo does not use up the link.
  const err = passwordError(password);
  if (err) return jsonError(err, 400, "password");

  const hash = await hashPassword(password);
  const userId = consumeResetToken(token);
  if (!userId) return jsonError("This link has expired or was already used. Request a new one.", 400);
  setPasswordHash(userId, hash);
  deleteAllSessions(userId);
  return Response.json({ ok: true });
}
