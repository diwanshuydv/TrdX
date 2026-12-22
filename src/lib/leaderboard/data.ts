import type { MarketMode } from "@/lib/types/domain";

/** One ranked player as GET /api/leaderboard returns them. */
export interface LeaderRow {
  name: string;
  /** Null when the player keeps their profile page private. */
  profileHandle: string | null;
  college: string | null;
  /** The market the player has set as their main one. */
  market: MarketMode;
  elo: number;
  composite: number;
  avgMaxDrawdown: number;
  battles: number;
  wins: number;
  verified: boolean;
  you?: boolean;
}

export interface CollegeRow {
  name: string;
  members: number;
  avgElo: number;
  composite: number;
  battles: number;
  wins: number;
}

/** College standings, averaged over the listed players from each team. */
export function collegeStandings(rows: LeaderRow[]): CollegeRow[] {
  const groups = new Map<string, LeaderRow[]>();
  for (const r of rows) {
    if (r.college) groups.set(r.college, [...(groups.get(r.college) ?? []), r]);
  }
  const mean = (list: LeaderRow[], f: (r: LeaderRow) => number) => Math.round(list.reduce((s, r) => s + f(r), 0) / list.length);
  return [...groups]
    .map(([name, list]) => ({
      name,
      members: list.length,
      avgElo: mean(list, (r) => r.elo),
      composite: mean(list, (r) => r.composite),
      battles: list.reduce((s, r) => s + r.battles, 0),
      wins: list.reduce((s, r) => s + r.wins, 0),
    }))
    .sort((a, b) => b.avgElo - a.avgElo);
}

/** What a player needs for the verified badge. */
export const VERIFIED_RULES = { minBattles: 30, maxAvgDrawdown: 6 } as const;

/** Teams a player can join from Settings. */
export const COLLEGES = [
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
