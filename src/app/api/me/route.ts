import {
  displayNameError,
  emailError,
  handleError,
  LIMITS,
  normalizeEmail,
} from "@/lib/account/types";
import {
  clearSessionCookie,
  crossSiteBlocked,
  currentSession,
  endSession,
  jsonError,
  readJson,
  verifyPassword,
} from "@/lib/server/auth";
import { COLLEGES } from "@/lib/leaderboard/data";
import { cookies } from "next/headers";
import {
  cleanSettings,
  deleteUser,
  emailTaken,
  handleTaken,
  listMatches,
  passwordHashFor,
  updateUser,
  type ProfilePatch,
} from "@/lib/server/users";
import { SESSION_COOKIE } from "@/lib/server/auth";

/**
 * GET /api/me returns { account, history } for the signed-in player, and
 * { account: null } for guests, so every page load can ask without error noise.
 */
export async function GET() {
  const s = await currentSession();
  if (!s) {
    // A stale cookie would otherwise keep sending the player to protected pages.
    if ((await cookies()).get(SESSION_COOKIE)) await clearSessionCookie();
    return Response.json({ account: null, history: [] }, { headers: { "cache-control": "no-store" } });
  }
  return Response.json({ account: s.account, history: listMatches(s.account.id) });
}

const optionalText = (v: unknown, max: number): string | null | undefined => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v !== "string") return undefined;
  const t = v.trim().slice(0, max);
  return t || null;
};

/**
 * PATCH /api/me
 * Body: any of { displayName, handle, college, country, bio, settings,
 * joinedTournaments, isPro, email + currentPassword }.
 * Returns the updated { account }.
 */
export async function PATCH(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = await currentSession();
  if (!s) return jsonError("Not signed in", 401);
  const b = await readJson(request);
  if (!b) return jsonError("Body must be a JSON object", 400);
  const me = s.account;
  const patch: ProfilePatch = {};

  if (b.displayName !== undefined) {
    const name = typeof b.displayName === "string" ? b.displayName.trim() : "";
    const err = displayNameError(name);
    if (err) return jsonError(err, 400, "displayName");
    patch.displayName = name;
  }

  if (b.handle !== undefined) {
    const handle = typeof b.handle === "string" ? b.handle.trim().toLowerCase() : "";
    const err = handleError(handle);
    if (err) return jsonError(err, 400, "handle");
    if (handleTaken(handle, me.id)) return jsonError("That handle is taken.", 409, "handle");
    patch.handle = handle;
  }

  if (b.college !== undefined) {
    const college = optionalText(b.college, 80);
    if (college && !COLLEGES.includes(college)) return jsonError("Pick a college from the list.", 400, "college");
    patch.college = college ?? null;
  }
  if (b.country !== undefined) patch.country = optionalText(b.country, LIMITS.countryMax) ?? null;
  if (b.bio !== undefined) patch.bio = optionalText(b.bio, LIMITS.bioMax) ?? null;

  if (b.settings !== undefined) {
    if (typeof b.settings !== "object" || b.settings === null) return jsonError("settings must be an object", 400);
    patch.settings = cleanSettings({ ...me.settings, ...(b.settings as object) });
  }

  if (b.joinedTournaments !== undefined) {
    const list = b.joinedTournaments;
    if (!Array.isArray(list) || list.length > 50 || !list.every((t) => typeof t === "string" && t.length <= 64)) {
      return jsonError("joinedTournaments must be a list of ids", 400);
    }
    patch.joinedTournaments = [...new Set(list as string[])];
  }

  // Demo checkout: there is no payment provider yet, so the plan is a flag.
  if (typeof b.isPro === "boolean") patch.isPro = b.isPro;

  if (b.email !== undefined) {
    const email = normalizeEmail(typeof b.email === "string" ? b.email : "");
    const err = emailError(email);
    if (err) return jsonError(err, 400, "email");
    if (email !== me.email) {
      const pw = typeof b.currentPassword === "string" ? b.currentPassword : "";
      const hash = passwordHashFor(me.id);
      if (!pw || !hash || !(await verifyPassword(pw, hash))) {
        return jsonError("Current password is incorrect.", 403, "currentPassword");
      }
      if (emailTaken(email, me.id)) return jsonError("Another account uses this email.", 409, "email");
      patch.email = email;
    }
  }

  return Response.json({ account: updateUser(me.id, patch) });
}

/**
 * DELETE /api/me
 * Body: { password }
 * Permanently deletes the account, its battle history and every session.
 */
export async function DELETE(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = await currentSession();
  if (!s) return jsonError("Not signed in", 401);
  const b = await readJson(request);
  const pw = typeof b?.password === "string" ? b.password : "";
  const hash = passwordHashFor(s.account.id);
  if (!pw || !hash || !(await verifyPassword(pw, hash))) {
    return jsonError("Password is incorrect.", 403, "password");
  }
  deleteUser(s.account.id);
  await endSession();
  return Response.json({ ok: true });
}
