import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed match tokens (server only).
 *
 * POST /api/match/start issues `base64url(matchId|userId|startedAt).signature`.
 * POST /api/match/score requires it, checks that it belongs to the signed-in
 * player and that enough wall-clock time has passed for the bars being
 * scored, so the reveal can't be pulled before a match has been played.
 */

const DEV_SECRET = "trdx-dev-only-secret-change-me";
export const MIN_SECRET_LENGTH = 32;

/** Returns the reason MATCH_SECRET is unusable, or null when it is fine. */
export function matchSecretProblem(): string | null {
  const s = process.env.MATCH_SECRET;
  if (!s) return "MATCH_SECRET is not set";
  if (s.length < MIN_SECRET_LENGTH) return `MATCH_SECRET must be at least ${MIN_SECRET_LENGTH} characters`;
  return null;
}

/** The development secret is public, so production refuses to sign with it. */
function secret(): string {
  const problem = matchSecretProblem();
  if (!problem) return process.env.MATCH_SECRET!;
  if (process.env.NODE_ENV === "production") throw new Error(`[trdx] ${problem}`);
  return DEV_SECRET;
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function issueMatchToken(matchId: string, userId: string, startedAt: number): string {
  const payload = `${matchId}|${userId}|${startedAt}`;
  return `${b64(payload)}.${sign(payload)}`;
}

export interface VerifiedToken {
  matchId: string;
  userId: string;
  startedAt: number;
}

export function verifyMatchToken(token: string): VerifiedToken | null {
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  const payload = unb64(p);
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const parts = payload.split("|");
  if (parts.length !== 3) return null;
  const [matchId, userId, started] = parts;
  const startedAt = Number(started);
  if (!matchId || !userId || !Number.isFinite(startedAt)) return null;
  return { matchId, userId, startedAt };
}
