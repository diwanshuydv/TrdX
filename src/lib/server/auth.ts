import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { cookies } from "next/headers";
import type { Account } from "@/lib/account/types";
import { deleteSession, findSession, findUserById, insertSession, purgeExpiredSessions, touchSession } from "./users";

/**
 * Email and password authentication (server only).
 *
 * - Passwords are hashed with scrypt and a random 16-byte salt.
 * - A session is a random 32-byte token in an httpOnly cookie. Only its
 *   SHA-256 digest is stored, so a leaked database cannot be replayed.
 * - Sessions last 30 days and slide forward while the player is active.
 */

export const SESSION_COOKIE = "trdx_session";
const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
/** Only rewrite last-seen and expiry when they are this stale, to keep reads cheap. */
const TOUCH_MS = 5 * 60 * 1000;

const SCRYPT: ScryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;

function scryptAsync(pw: string, salt: Buffer, keylen: number, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(pw, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** Format: scrypt$N$r$p$salt$hash, with salt and hash in base64url. */
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw.normalize("NFKC"), salt, KEYLEN, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64url");
  const key = await scryptAsync(pw.normalize("NFKC"), Buffer.from(saltB64, "base64url"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** A hash of a random password, used to spend the same time when an email is unknown. */
let dummyHash: Promise<string> | null = null;
export function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  return dummyHash;
}

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

const cookieOptions = (maxAgeSec: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: maxAgeSec,
});

/** Start a session for `userId` and set the cookie on the current response. */
export async function startSession(userId: string, userAgent: string | null): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const id = digest(token);
  insertSession({ id, userId, expiresAt: Date.now() + SESSION_MS, userAgent: userAgent?.slice(0, 300) ?? null });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(SESSION_MS / 1000));
  if (Math.random() < 0.05) purgeExpiredSessions();
  return id;
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", cookieOptions(0));
}

export interface CurrentSession {
  account: Account;
  sessionId: string;
}

/** The signed-in player for this request, or null. Expired sessions are removed. */
export async function currentSession(): Promise<CurrentSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const id = digest(token);
  const s = findSession(id);
  if (!s) return null;
  const now = Date.now();
  if (s.expires_at <= now) {
    deleteSession(id);
    return null;
  }
  const account = findUserById(s.user_id);
  if (!account) return null;
  if (now - s.last_seen_at > TOUCH_MS) touchSession(id, now + SESSION_MS);
  return { account, sessionId: id };
}

/** End the current session, if any, and clear the cookie. */
export async function endSession(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) deleteSession(digest(token));
  await clearSessionCookie();
}

/* ---------------- Request guards ---------------- */

export function jsonError(message: string, status: number, field?: string): Response {
  return Response.json(field ? { error: message, field } : { error: message }, { status });
}

/**
 * Reject cross-site writes. Browsers always send Origin on POST, PATCH and
 * DELETE, so a mismatch with Host means another site is making the call.
 */
export function crossSiteBlocked(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    if (new URL(origin).host === host) return null;
  } catch {
    // fall through
  }
  return jsonError("Cross-site request blocked", 403);
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/* ---------------- Login throttling ---------------- */

const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

/** Seconds to wait before another attempt, or 0 when allowed. In-memory, per server instance. */
export function throttled(request: Request, scope: string): number {
  const key = `${scope}|${clientIp(request)}`;
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.resetAt <= now) return 0;
  return a.count >= MAX_ATTEMPTS ? Math.ceil((a.resetAt - now) / 1000) : 0;
}

export function recordFailure(request: Request, scope: string): void {
  const key = `${scope}|${clientIp(request)}`;
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.resetAt <= now) attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else a.count++;
}

export function clearFailures(request: Request, scope: string): void {
  attempts.delete(`${scope}|${clientIp(request)}`);
}

/** Short device label for the sessions list, from a user-agent string. */
export function describeDevice(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "Unknown OS";
  return `${browser} on ${os}`;
}
