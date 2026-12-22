import { randomUUID } from "node:crypto";
import { FORMATS, type MatchFormatId } from "@/lib/engine/formats";
import type { MatchRecord } from "@/lib/account/record";
import {
  DEFAULT_SETTINGS,
  STARTING_ELO,
  type Account,
  type AccountSettings,
  type PublicPlayer,
} from "@/lib/account/types";
import { db, transaction } from "./db";

/** Every account query lives here, so a move to a hosted database touches one file. */

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  handle: string;
  college: string | null;
  country: string | null;
  bio: string | null;
  elo: number;
  peak_elo: number;
  games_played: number;
  wins: number;
  is_pro: number;
  settings: string;
  joined_tournaments: string;
  created_at: string;
  password_changed_at: string;
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Fill gaps and drop unknown keys, so older rows always read as complete settings. */
export function cleanSettings(raw: unknown): AccountSettings {
  const s = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<Record<keyof AccountSettings, unknown>>;
  const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
  return {
    mode: s.mode === "india" || s.mode === "global" ? s.mode : DEFAULT_SETTINGS.mode,
    blindMode: bool(s.blindMode, DEFAULT_SETTINGS.blindMode),
    defaultFormat:
      typeof s.defaultFormat === "string" && s.defaultFormat in FORMATS
        ? (s.defaultFormat as MatchFormatId)
        : DEFAULT_SETTINGS.defaultFormat,
    publicProfile: bool(s.publicProfile, DEFAULT_SETTINGS.publicProfile),
    showOnLeaderboard: bool(s.showOnLeaderboard, DEFAULT_SETTINGS.showOnLeaderboard),
  };
}

function toAccount(r: UserRow): Account {
  return {
    id: r.id,
    email: r.email,
    handle: r.handle,
    displayName: r.display_name,
    college: r.college,
    country: r.country,
    bio: r.bio,
    elo: r.elo,
    peakElo: r.peak_elo,
    gamesPlayed: r.games_played,
    wins: r.wins,
    isPro: r.is_pro === 1,
    settings: cleanSettings(parseJson(r.settings, {})),
    joinedTournaments: parseJson<string[]>(r.joined_tournaments, []),
    createdAt: r.created_at,
    passwordChangedAt: r.password_changed_at,
  };
}

export function toPublicPlayer(a: Account): PublicPlayer {
  return {
    handle: a.handle,
    displayName: a.displayName,
    college: a.college,
    country: a.country,
    bio: a.bio,
    elo: a.elo,
    peakElo: a.peakElo,
    gamesPlayed: a.gamesPlayed,
    wins: a.wins,
    isPro: a.isPro,
    createdAt: a.createdAt,
  };
}

const row = (sql: string, ...params: (string | number | null)[]) =>
  db().prepare(sql).get(...params) as UserRow | undefined;

export function findUserById(id: string): Account | null {
  const r = row("SELECT * FROM users WHERE id = ?", id);
  return r ? toAccount(r) : null;
}

export function findUserByHandle(handle: string): Account | null {
  const r = row("SELECT * FROM users WHERE handle = ?", handle);
  return r ? toAccount(r) : null;
}

/** Returns the account together with its password hash, for login checks only. */
export function findCredentialsByEmail(email: string): { account: Account; passwordHash: string } | null {
  const r = row("SELECT * FROM users WHERE email = ?", email);
  return r ? { account: toAccount(r), passwordHash: r.password_hash } : null;
}

export function passwordHashFor(id: string): string | null {
  return row("SELECT * FROM users WHERE id = ?", id)?.password_hash ?? null;
}

export function emailTaken(email: string, exceptId?: string): boolean {
  const r = row("SELECT * FROM users WHERE email = ?", email);
  return !!r && r.id !== exceptId;
}

export function handleTaken(handle: string, exceptId?: string): boolean {
  const r = row("SELECT * FROM users WHERE handle = ?", handle);
  return !!r && r.id !== exceptId;
}

/** First free handle based on `base`: base, base2, base3, ... */
export function uniqueHandle(base: string): string {
  if (!handleTaken(base)) return base;
  for (let i = 2; i < 10_000; i++) {
    const candidate = `${base.slice(0, 20 - String(i).length)}${i}`;
    if (!handleTaken(candidate)) return candidate;
  }
  return `${base.slice(0, 12)}_${randomUUID().slice(0, 7)}`;
}

export function createUser(input: {
  email: string;
  passwordHash: string;
  displayName: string;
  handle: string;
  mode: AccountSettings["mode"];
}): Account {
  const id = randomUUID();
  const now = new Date().toISOString();
  db()
    .prepare(
      `INSERT INTO users (id, email, password_hash, display_name, handle, elo, peak_elo, settings, created_at, password_changed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.email,
      input.passwordHash,
      input.displayName,
      input.handle,
      STARTING_ELO,
      STARTING_ELO,
      JSON.stringify({ ...DEFAULT_SETTINGS, mode: input.mode }),
      now,
      now,
    );
  return findUserById(id)!;
}

export interface ProfilePatch {
  displayName?: string;
  handle?: string;
  college?: string | null;
  country?: string | null;
  bio?: string | null;
  email?: string;
  isPro?: boolean;
  settings?: AccountSettings;
  joinedTournaments?: string[];
}

const COLUMNS: Record<keyof ProfilePatch, string> = {
  displayName: "display_name",
  handle: "handle",
  college: "college",
  country: "country",
  bio: "bio",
  email: "email",
  isPro: "is_pro",
  settings: "settings",
  joinedTournaments: "joined_tournaments",
};

export function updateUser(id: string, patch: ProfilePatch): Account {
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  for (const key of Object.keys(patch) as (keyof ProfilePatch)[]) {
    const v = patch[key];
    if (v === undefined) continue;
    sets.push(`${COLUMNS[key]} = ?`);
    if (key === "settings" || key === "joinedTournaments") values.push(JSON.stringify(v));
    else if (key === "isPro") values.push(v ? 1 : 0);
    else values.push(v as string | null);
  }
  if (sets.length) db().prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).run(...values, id);
  return findUserById(id)!;
}

export function setPasswordHash(id: string, hash: string): void {
  db().prepare("UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?").run(hash, new Date().toISOString(), id);
}

export function deleteUser(id: string): void {
  db().prepare("DELETE FROM users WHERE id = ?").run(id);
}

/* ---------------- Match history ---------------- */

export function listMatches(userId: string, limit = 500): MatchRecord[] {
  const rows = db()
    .prepare("SELECT record FROM matches WHERE user_id = ? ORDER BY played_at DESC LIMIT ?")
    .all(userId, limit) as { record: string }[];
  return rows.map((r) => JSON.parse(r.record) as MatchRecord);
}

/**
 * Store a scored battle and apply its rating change in one transaction.
 * Returns false when this match was already recorded for the player, in
 * which case nothing changes.
 */
export function recordMatchResult(userId: string, rec: MatchRecord): boolean {
  return transaction(() => {
    const res = db()
      .prepare("INSERT OR IGNORE INTO matches (user_id, match_id, played_at, market, record) VALUES (?, ?, ?, ?, ?)")
      .run(userId, rec.matchId, rec.playedAt, rec.market, JSON.stringify(rec));
    if (Number(res.changes) === 0) return false;
    db()
      .prepare(
        `UPDATE users SET elo = ?, peak_elo = MAX(peak_elo, ?), games_played = games_played + 1, wins = wins + ?
         WHERE id = ?`,
      )
      .run(rec.eloAfter, rec.eloAfter, rec.outcome === 1 ? 1 : 0, userId);
    return true;
  });
}

/* ---------------- Sessions ---------------- */

interface SessionRow {
  id: string;
  user_id: string;
  created_at: number;
  last_seen_at: number;
  expires_at: number;
  user_agent: string | null;
}

export function insertSession(s: { id: string; userId: string; expiresAt: number; userAgent: string | null }): void {
  const now = Date.now();
  db()
    .prepare("INSERT INTO sessions (id, user_id, created_at, last_seen_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)")
    .run(s.id, s.userId, now, now, s.expiresAt, s.userAgent);
}

export function findSession(id: string): SessionRow | null {
  return (db().prepare("SELECT * FROM sessions WHERE id = ?").get(id) as SessionRow | undefined) ?? null;
}

export function touchSession(id: string, expiresAt: number): void {
  db().prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?").run(Date.now(), expiresAt, id);
}

export function deleteSession(id: string): void {
  db().prepare("DELETE FROM sessions WHERE id = ?").run(id);
}

export function listSessions(userId: string): SessionRow[] {
  return db()
    .prepare("SELECT * FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC")
    .all(userId, Date.now()) as unknown as SessionRow[];
}

export function deleteOtherSessions(userId: string, keepId: string): number {
  const res = db().prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").run(userId, keepId);
  return Number(res.changes);
}

export function deleteSessionForUser(userId: string, id: string): boolean {
  const res = db().prepare("DELETE FROM sessions WHERE user_id = ? AND id = ?").run(userId, id);
  return Number(res.changes) > 0;
}

export function purgeExpiredSessions(): void {
  db().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
}
