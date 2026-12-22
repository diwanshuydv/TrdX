import {
  displayNameError,
  emailError,
  normalizeEmail,
  passwordError,
  slugifyHandle,
} from "@/lib/account/types";
import {
  crossSiteBlocked,
  hashPassword,
  ipKey,
  jsonError,
  readJson,
  recordAttempt,
  startSession,
  throttled,
  tooMany,
} from "@/lib/server/auth";
import { createUser, emailTaken, uniqueHandle } from "@/lib/server/users";

/**
 * POST /api/auth/signup
 * Body: { email, password, displayName, mode? }
 * Creates the account, signs the player in and returns { account }.
 */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  // Counts successful signups too. Roomy, because a whole campus can share one address.
  const key = ipKey(request, "signup");
  const wait = throttled(key, 40);
  if (wait) return tooMany(wait);

  const b = await readJson(request);
  if (!b) return jsonError("Body must be a JSON object", 400);
  const email = normalizeEmail(typeof b.email === "string" ? b.email : "");
  const password = typeof b.password === "string" ? b.password : "";
  const displayName = typeof b.displayName === "string" ? b.displayName.trim() : "";
  const mode = b.mode === "global" ? "global" : "india";

  const fieldErr =
    (emailError(email) && { field: "email", msg: emailError(email)! }) ||
    (displayNameError(displayName) && { field: "displayName", msg: displayNameError(displayName)! }) ||
    (passwordError(password) && { field: "password", msg: passwordError(password)! });
  if (fieldErr) return jsonError(fieldErr.msg, 400, fieldErr.field);

  recordAttempt(key);
  if (emailTaken(email)) {
    return jsonError("An account with this email already exists. Log in instead.", 409, "email");
  }

  const passwordHash = await hashPassword(password);
  let account;
  try {
    account = createUser({
      email,
      passwordHash,
      displayName,
      handle: uniqueHandle(slugifyHandle(displayName || email.split("@")[0])),
      mode,
    });
  } catch {
    // Two signups for one email racing each other: the unique index wins.
    return jsonError("An account with this email already exists. Log in instead.", 409, "email");
  }
  await startSession(account.id, request.headers.get("user-agent"));
  return Response.json({ account }, { status: 201 });
}
