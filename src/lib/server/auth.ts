import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { cookies } from "next/headers";
import type { Account } from "@/lib/account/types";
import {
  deleteSession,
  findSession,
  findUserById,
  insertPasswordReset,
  insertSession,
  passwordHashFor,
  purgeExpired,
  takePasswordReset,
  touchSession,
} from "./users";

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
  if (Math.random() < 0.05) purgeExpired();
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

/* ---------------- Password reset ---------------- */

export const RESET_MINUTES = 30;

/** Create a one-time reset token. Like sessions, only its digest is stored. */
export function createResetToken(userId: string): string {
  const token = randomBytes(32).toString("base64url");
  insertPasswordReset(digest(token), userId, Date.now() + RESET_MINUTES * 60_000);
  return token;
}

/** Use up a reset token. Returns its owner, or null when it is unknown, used or expired. */
export function consumeResetToken(token: string): string | null {
  return token ? takePasswordReset(digest(token)) : null;
}

/* ---------------- Throttling ---------------- */

const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 50_000;

/**
 * The caller's IP as reported by our own reverse proxy. Clients can put
 * anything at the front of X-Forwarded-For, so count from the right:
 * TRUSTED_PROXY_HOPS is how many proxies sit in front of the app.
 */
function clientIp(request: Request): string {
  const chain = (request.headers.get("x-forwarded-for") ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  if (!chain.length) return "local";
  const hops = Math.max(1, Math.floor(Number(process.env.TRUSTED_PROXY_HOPS)) || 1);
  return chain[Math.max(0, chain.length - hops)];
}

/** Throttle key for one action from one address. */
export function ipKey(request: Request, scope: string): string {
  return `${scope}|${clientIp(request)}`;
}

/** Seconds to wait before another attempt, or 0 when allowed. In-memory, per server instance. */
export function throttled(key: string, max: number): number {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.resetAt <= now) return 0;
  return a.count >= max ? Math.ceil((a.resetAt - now) / 1000) : 0;
}

export function recordAttempt(key: string): void {
  const now = Date.now();
  const a = attempts.get(key);
  if (a && a.resetAt > now) {
    a.count++;
    return;
  }
  if (attempts.size >= MAX_KEYS) {
    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
  }
  attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}

export function tooMany(waitSec: number): Response {
  return jsonError(`Too many attempts. Try again in ${Math.ceil(waitSec / 60)} min.`, 429);
}

/** Check a signed-in player's password, limiting guesses across every route that asks for it. */
export async function confirmPassword(userId: string, password: string, field: string): Promise<Response | null> {
  const key = `password:${userId}`;
  const wait = throttled(key, 8);
  if (wait) return tooMany(wait);
  const hash = passwordHashFor(userId);
  if (!password || !hash || !(await verifyPassword(password, hash))) {
    recordAttempt(key);
    return jsonError("Password is incorrect.", 403, field);
  }
  clearAttempts(key);
  return null;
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
