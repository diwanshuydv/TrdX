import { tierFor } from "@/lib/engine/elo";
import { hashString, mulberry32, gaussian } from "@/lib/engine/rng";
import type { TierId } from "@/lib/types/domain";

/**
 * Deterministic leaderboard dataset. A production build swaps this module
 * for a ranked query over the matches table; the row shape stays the same.
 */

export interface LeaderRow {
  id: string;
  handle: string;
  country: string;
  college: string | null;
  elo: number;
  tier: TierId;
  composite: number;
  avgMaxDrawdown: number;
  winRate: number;
  battles: number;
  verified: boolean;
  streak: number;
  you?: boolean;
  /** Public profile handle, for rows that belong to a real account. */
  profileHandle?: string;
}

export interface TeamRow {
  id: string;
  name: string;
  city: string;
  members: number;
  teamElo: number;
  composite: number;
  wins: number;
  losses: number;
}

const PREFIX = ["theta", "gamma", "delta", "vega", "tape", "pivot", "wick", "range", "scalp", "swing", "macro", "alpha", "orderflow", "vwap", "fib", "pin", "gap", "trend", "fade", "breakout"];
const SUFFIX = ["Queen", "King", "Rider", "Hunter", "Sensei", "Ninja", "Wolf", "Monk", "Pilot", "Smith", "Sniper", "Lab", "Desk", "Ghost", "Owl", "Tiger", "Fox", "Shark", "Bull", "Bear"];
const COUNTRIES_GLOBAL = ["NG", "KE", "ZA", "EG", "AE", "SA", "ID", "VN", "PH", "MY", "TH", "BR", "MX", "CO", "AR", "PK", "BD", "LK", "GH", "MA"];
const COLLEGES = [
  "Mumbai Quant Society",
  "Delhi Commerce Traders",
  "Bengaluru Tech Alpha",
  "Pune Engineering Desk",
  "Chennai Finance Circle",
  "Kolkata Markets Club",
  "Hyderabad Quant Guild",
  "Ahmedabad Mgmt Traders",
  "Jaipur Commerce League",
  "Kochi Engineering Desk",
  "Lucknow Finance Society",
  "Indore Markets Collective",
];
const CITIES = ["Mumbai", "New Delhi", "Bengaluru", "Pune", "Chennai", "Kolkata", "Hyderabad", "Ahmedabad", "Jaipur", "Kochi", "Lucknow", "Indore"];

let cachePlayers: LeaderRow[] | null = null;
let cacheTeams: TeamRow[] | null = null;

export function players(): LeaderRow[] {
  if (cachePlayers) return cachePlayers;
  const rng = mulberry32(hashString("leaderboard:s3"));
  const rows: LeaderRow[] = [];
  for (let i = 0; i < 240; i++) {
    const india = rng() < 0.55;
    // Right-skewed rating curve centred near 1150.
    const elo = Math.round(Math.max(720, Math.min(2420, 1150 + Math.abs(gaussian(rng)) * 260 * (rng() < 0.5 ? 1 : -0.7) + (rng() < 0.04 ? 600 : 0))));
    const skill = (elo - 700) / 1700;
    const dd = Math.max(0.6, 9 - skill * 7 + gaussian(rng) * 1.2);
    const composite = Math.round(Math.max(120, Math.min(960, 280 + skill * 560 + gaussian(rng) * 50)));
    const battles = Math.round(12 + rng() * 300 * (0.3 + skill));
    const handle = `${PREFIX[Math.floor(rng() * PREFIX.length)]}${SUFFIX[Math.floor(rng() * SUFFIX.length)]}${rng() < 0.5 ? Math.floor(rng() * 99) : ""}`;
    rows.push({
      id: `p${i}`,
      handle,
      country: india ? "IN" : COUNTRIES_GLOBAL[Math.floor(rng() * COUNTRIES_GLOBAL.length)],
      college: india && rng() < 0.6 ? COLLEGES[Math.floor(rng() * COLLEGES.length)] : null,
      elo,
      tier: tierFor(elo).id,
      composite,
      avgMaxDrawdown: Number(dd.toFixed(2)),
      winRate: Math.max(0.28, Math.min(0.78, 0.42 + skill * 0.3 + gaussian(rng) * 0.05)),
      battles,
      verified: battles >= 30 && dd < 6,
      streak: Math.max(0, Math.round(gaussian(rng) * 2 + skill * 4)),
    });
  }
  cachePlayers = rows.sort((a, b) => b.elo - a.elo);
  return cachePlayers;
}

export function teams(): TeamRow[] {
  if (cacheTeams) return cacheTeams;
  const rng = mulberry32(hashString("teams:s3"));
  cacheTeams = COLLEGES.map((name, i) => {
    const teamElo = Math.round(1450 + rng() * 420);
    const wins = Math.round(6 + rng() * 12);
    return {
      id: `t${i}`,
      name,
      city: CITIES[i],
      members: 5 + Math.floor(rng() * 4),
      teamElo,
      composite: Math.round(420 + (teamElo - 1400) * 0.9 + rng() * 40),
      wins,
      losses: Math.round(2 + rng() * 10),
    };
  }).sort((a, b) => b.teamElo - a.teamElo);
  return cacheTeams;
}

export const COUNTRY_NAME: Record<string, string> = {
  IN: "India",
  NG: "Nigeria",
  KE: "Kenya",
  ZA: "South Africa",
  EG: "Egypt",
  AE: "UAE",
  SA: "Saudi Arabia",
  ID: "Indonesia",
  VN: "Vietnam",
  PH: "Philippines",
  MY: "Malaysia",
  TH: "Thailand",
  BR: "Brazil",
  MX: "Mexico",
  CO: "Colombia",
  AR: "Argentina",
  PK: "Pakistan",
  BD: "Bangladesh",
  LK: "Sri Lanka",
  GH: "Ghana",
  MA: "Morocco",
};

export { COLLEGES };
