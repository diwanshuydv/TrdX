import { emailError, normalizeEmail } from "@/lib/account/types";
import {
  clearFailures,
  crossSiteBlocked,
  dummyPasswordHash,
  jsonError,
  readJson,
  recordFailure,
  startSession,
  throttled,
  verifyPassword,
} from "@/lib/server/auth";
import { findCredentialsByEmail } from "@/lib/server/users";

const BAD_LOGIN = "Email or password is incorrect.";

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Signs the player in and returns { account }. Wrong email and wrong
 * password give the same answer, so the form never reveals who has an account.
 */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;

  const b = await readJson(request);
  if (!b) return jsonError("Body must be a JSON object", 400);
  const email = normalizeEmail(typeof b.email === "string" ? b.email : "");
  const password = typeof b.password === "string" ? b.password : "";
  if (emailError(email)) return jsonError(emailError(email)!, 400, "email");
  if (!password) return jsonError("Enter your password.", 400, "password");

  const scope = `login:${email}`;
  const wait = throttled(request, scope);
  if (wait) return jsonError(`Too many attempts. Try again in ${Math.ceil(wait / 60)} min.`, 429);

  const creds = findCredentialsByEmail(email);
  // Hash even for unknown emails so response time does not reveal which exist.
  const ok = await verifyPassword(password, creds?.passwordHash ?? (await dummyPasswordHash()));
  if (!creds || !ok) {
    recordFailure(request, scope);
    return jsonError(BAD_LOGIN, 401);
  }
  clearFailures(request, scope);
  await startSession(creds.account.id, request.headers.get("user-agent"));
  return Response.json({ account: creds.account });
}
