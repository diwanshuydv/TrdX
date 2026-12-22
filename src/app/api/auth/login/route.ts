import { emailError, normalizeEmail } from "@/lib/account/types";
import {
  clearAttempts,
  crossSiteBlocked,
  dummyPasswordHash,
  ipKey,
  jsonError,
  readJson,
  recordAttempt,
  startSession,
  throttled,
  tooMany,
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

  // A tight limit per address, plus a wide one per account against guesses spread over many addresses.
  const byIp = ipKey(request, `login:${email}`);
  const byEmail = `login:${email}`;
  const wait = throttled(byIp, 8) || throttled(byEmail, 60);
  if (wait) return tooMany(wait);

  const creds = findCredentialsByEmail(email);
  // Hash even for unknown emails so response time does not reveal which exist.
  const ok = await verifyPassword(password, creds?.passwordHash ?? (await dummyPasswordHash()));
  if (!creds || !ok) {
    recordAttempt(byIp);
    recordAttempt(byEmail);
    return jsonError(BAD_LOGIN, 401);
  }
  clearAttempts(byIp);
  clearAttempts(byEmail);
  await startSession(creds.account.id, request.headers.get("user-agent"));
  return Response.json({ account: creds.account });
}
