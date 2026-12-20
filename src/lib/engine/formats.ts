/**
 * Match formats and match-id encoding. Client-safe: no scenario data here.
 *
 * A match id is `<scenarioPublicId>-<formatCode>-<room>`, e.g.
 * `s17m8iqele5-b-k3x9qa`. Everyone who opens the same id trades the same
 * blind scenario against the same deterministic ghost, which is what makes
 * shareable 1v1 duel links work without a lobby server.
 */

export type MatchFormatId = "scalper" | "blitz" | "macro";

export interface MatchFormat {
  id: MatchFormatId;
  code: "s" | "b" | "m";
  label: string;
  minutes: number;
  blurb: string;
  /** Trading bars after the pre-match context window. */
  tradingBars: number;
}

/** Bars of context shown before the bell. Orders are only accepted from the last prefill bar on. */
export const PREFILL_BARS = 40;
export const SPEEDS = [1, 2, 5, 10] as const;
export type Speed = (typeof SPEEDS)[number];
export const MAX_SPEED: Speed = 10;

export const FORMATS: Record<MatchFormatId, MatchFormat> = {
  scalper: {
    id: "scalper",
    code: "s",
    label: "5-min Scalper",
    minutes: 5,
    blurb: "Fast tape, tight stops. Pure reaction.",
    tradingBars: 200,
  },
  blitz: {
    id: "blitz",
    code: "b",
    label: "10-min Volatility Blitz",
    minutes: 10,
    blurb: "The flagship ranked format. One full event.",
    tradingBars: 200,
  },
  macro: {
    id: "macro",
    code: "m",
    label: "15-min Macro Event",
    minutes: 15,
    blurb: "Slower clock, bigger picture. Trade the narrative.",
    tradingBars: 200,
  },
};

const BY_CODE: Record<string, MatchFormat> = Object.fromEntries(Object.values(FORMATS).map((f) => [f.code, f]));

export function formatDurationMs(f: MatchFormat): number {
  return f.minutes * 60_000;
}

/** Wall-clock milliseconds per bar at 1x speed. */
export function barIntervalMs(f: MatchFormat): number {
  return formatDurationMs(f) / f.tradingBars;
}

const ROOM_RE = /^[a-z0-9]{4,12}$/;
const PUBLIC_RE = /^s[a-z0-9]{6,14}$/;

export function encodeMatchId(publicId: string, format: MatchFormatId, room: string): string {
  return `${publicId}-${FORMATS[format].code}-${room}`;
}

export interface ParsedMatchId {
  publicId: string;
  format: MatchFormat;
  room: string;
}

export function parseMatchId(matchId: string): ParsedMatchId | null {
  const parts = matchId.split("-");
  if (parts.length !== 3) return null;
  const [publicId, code, room] = parts;
  const format = BY_CODE[code];
  if (!format || !PUBLIC_RE.test(publicId) || !ROOM_RE.test(room)) return null;
  return { publicId, format, room };
}

/** Random room code for duels / quick play. Call from event handlers only. */
export function randomRoom(len = 6): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}
