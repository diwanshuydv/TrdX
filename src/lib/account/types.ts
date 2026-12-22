import type { MatchFormatId } from "@/lib/engine/formats";
import type { MarketMode } from "@/lib/types/domain";

/**
 * Account types and validation shared by the auth API routes and the
 * login, signup and settings forms. Safe to import from client code.
 */

export interface AccountSettings {
  /** Which market the player trades by default: India (NSE, ₹) or Global (FX, $). */
  mode: MarketMode;
  /** Hide instrument names and dates until the match ends. */
  blindMode: boolean;
  /** Session format preselected in the arena lobby. */
  defaultFormat: MatchFormatId;
  /** Anyone with the link can view /u/<handle>. */
  publicProfile: boolean;
  /** Include the player in public leaderboard tables. */
  showOnLeaderboard: boolean;
}

export const DEFAULT_SETTINGS: AccountSettings = {
  mode: "india",
  blindMode: true,
  defaultFormat: "blitz",
  publicProfile: true,
  showOnLeaderboard: true,
};

/** The signed-in player as the API returns them. Never carries the password hash. */
export interface Account {
  id: string;
  email: string;
  handle: string;
  displayName: string;
  college: string | null;
  country: string | null;
  bio: string | null;
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  isPro: boolean;
  settings: AccountSettings;
  joinedTournaments: string[];
  createdAt: string;
  passwordChangedAt: string;
}

/** What a public profile page may show about another player. */
export interface PublicPlayer {
  handle: string;
  displayName: string;
  college: string | null;
  country: string | null;
  bio: string | null;
  elo: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  isPro: boolean;
  createdAt: string;
}

export interface SessionInfo {
  id: string;
  device: string;
  createdAt: number;
  lastSeenAt: number;
  current: boolean;
}

export const STARTING_ELO = 1200;

export const LIMITS = {
  passwordMin: 8,
  passwordMax: 128,
  displayNameMax: 28,
  handleMin: 3,
  handleMax: 20,
  bioMax: 160,
  countryMax: 40,
  emailMax: 254,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HANDLE_RE = /^[a-z0-9_]+$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Each validator returns an error message, or null when the value is fine. */
export function emailError(email: string): string | null {
  if (!email) return "Enter your email address.";
  if (email.length > LIMITS.emailMax || !EMAIL_RE.test(email)) return "Enter a valid email address.";
  return null;
}

export function passwordError(pw: string): string | null {
  if (pw.length < LIMITS.passwordMin) return `Use at least ${LIMITS.passwordMin} characters.`;
  if (pw.length > LIMITS.passwordMax) return `Use at most ${LIMITS.passwordMax} characters.`;
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return "Use at least one letter and one number.";
  return null;
}

/** 0 to 4, for the strength meter on the signup and change-password forms. */
export function passwordStrength(pw: string): number {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= LIMITS.passwordMin) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw) && /[^a-zA-Z0-9]/.test(pw)) s++;
  return s;
}

export function displayNameError(name: string): string | null {
  const n = name.trim();
  if (n.length < 2) return "Use at least 2 characters.";
  if (n.length > LIMITS.displayNameMax) return `Use at most ${LIMITS.displayNameMax} characters.`;
  return null;
}

export function handleError(handle: string): string | null {
  if (handle.length < LIMITS.handleMin || handle.length > LIMITS.handleMax) {
    return `Use ${LIMITS.handleMin} to ${LIMITS.handleMax} characters.`;
  }
  if (!HANDLE_RE.test(handle)) return "Use lowercase letters, numbers and underscores only.";
  return null;
}

/** Turn a display name or email into a handle candidate. */
export function slugifyHandle(raw: string): string {
  const s = raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, LIMITS.handleMax);
  return s.length >= LIMITS.handleMin ? s : `trader_${s}`.slice(0, LIMITS.handleMax);
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((p) => p[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}
