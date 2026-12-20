import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed match tokens (server only).
 *
 * POST /api/match/start issues `base64url(matchId|startedAt).signature`.
 * POST /api/match/score requires it and checks that enough wall-clock
 * time has passed for the bars being scored, so the reveal can't be
 * pulled before a match has actually been played.
 */

const DEV_SECRET = "trdx-dev-only-secret-change-me";
let warned = false;

/** Set MATCH_SECRET (32+ random bytes) in every deployed environment. */
function secret(): string {
  const s = process.env.MATCH_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && !warned) {
    warned = true;
    console.warn("[trdx] MATCH_SECRET is not set; falling back to the insecure development secret.");
  }
  return DEV_SECRET;
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function issueMatchToken(matchId: string, startedAt: number): string {
  const payload = `${matchId}|${startedAt}`;
  return `${b64(payload)}.${sign(payload)}`;
}

export interface VerifiedToken {
  matchId: string;
  startedAt: number;
}

export function verifyMatchToken(token: string): VerifiedToken | null {
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  let payload: string;
  try {
    payload = unb64(p);
  } catch {
    return null;
  }
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const idx = payload.lastIndexOf("|");
  const matchId = payload.slice(0, idx);
  const startedAt = Number(payload.slice(idx + 1));
  if (!matchId || !Number.isFinite(startedAt)) return null;
  return { matchId, startedAt };
}
