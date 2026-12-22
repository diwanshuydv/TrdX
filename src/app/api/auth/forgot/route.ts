import { after } from "next/server";
import { emailError, normalizeEmail } from "@/lib/account/types";
import {
  createResetToken,
  crossSiteBlocked,
  ipKey,
  jsonError,
  readJson,
  recordAttempt,
  RESET_MINUTES,
  throttled,
  tooMany,
} from "@/lib/server/auth";
import { emailAvailable, sendPasswordReset } from "@/lib/server/email";
import { findCredentialsByEmail } from "@/lib/server/users";

/**
 * POST /api/auth/forgot
 * Body: { email }
 * Emails a reset link. The answer is the same whether or not the account
 * exists, and the email is sent after the response so timing matches too.
 */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  if (!emailAvailable()) return jsonError("Password reset by email isn't available right now.", 503);

  const b = await readJson(request);
  const email = normalizeEmail(typeof b?.email === "string" ? b.email : "");
  const err = emailError(email);
  if (err) return jsonError(err, 400, "email");

  const byIp = ipKey(request, "forgot");
  const byEmail = `forgot:${email}`;
  const wait = throttled(byIp, 20) || throttled(byEmail, 3);
  if (wait) return tooMany(wait);
  recordAttempt(byIp);
  recordAttempt(byEmail);

  after(async () => {
    const user = findCredentialsByEmail(email);
    if (!user) return;
    try {
      await sendPasswordReset(user.account.email, createResetToken(user.account.id), RESET_MINUTES);
    } catch (e) {
      console.error("[trdx] could not send password reset email", e);
    }
  });
  return Response.json({ ok: true });
}
