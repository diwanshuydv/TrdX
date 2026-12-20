import type { MatchFormatId } from "@/lib/engine/formats";

/**
 * Tournament catalogue. Sponsor names are fictional placeholders
 * (Contoso, Fabrikam, Northwind) until real partner agreements are signed.
 */

export interface League {
  id: string;
  title: string;
  kind: "team" | "individual";
  sponsor: string;
  blurb: string;
  teams: number;
  format: MatchFormatId;
  startsInMinutes: number;
  durationDays: number;
  rewards: string[];
}

export interface CashTournament {
  id: string;
  title: string;
  sponsor: string;
  pool: number;
  entry: "Free" | "Pro subscribers";
  assets: string[];
  format: MatchFormatId;
  startsInMinutes: number;
  durationDays: number;
  minTrades: number;
  registered: number;
  payout: { place: string; share: number }[];
}

export interface PropChallenge {
  id: string;
  title: string;
  sponsor: string;
  account: number;
  profitTargetPct: number;
  maxDrawdownPct: number;
  minBattles: number;
  minTrades: number;
}

export const INDIA_LEAGUES: League[] = [
  {
    id: "in-icl-s3",
    title: "Inter-College League · Season 3",
    kind: "team",
    sponsor: "Contoso Capital",
    blurb: "Five-trader campus teams play weekly blind fixtures. The top 8 qualify for the national final in Mumbai.",
    teams: 64,
    format: "blitz",
    startsInMinutes: 60 * 26 + 40,
    durationDays: 56,
    rewards: ["National final invitation", "Verified team scorecards", "Desk shadowing days for finalists"],
  },
  {
    id: "in-freshers",
    title: "Freshers' Blitz Cup",
    kind: "individual",
    sponsor: "Fabrikam Securities",
    blurb: "Open to first- and second-year students. Ten-minute blind battles, Swiss pairing, no experience needed.",
    teams: 1280,
    format: "blitz",
    startsInMinutes: 60 * 3 + 12,
    durationDays: 7,
    rewards: ["Certificate of excellence", "Pro for 6 months (top 50)", "Pipeline fast-track (top 10)"],
  },
  {
    id: "in-expiry-week",
    title: "Expiry Week Scalper Series",
    kind: "individual",
    sponsor: "Northwind Analytics",
    blurb: "Five-minute scalper battles on index-derivative replays. Ranked purely on Composite Arena Score.",
    teams: 740,
    format: "scalper",
    startsInMinutes: -60 * 20,
    durationDays: 5,
    rewards: ["Series champion badge", "Verified scorecard boost", "Mentor AMA with desk traders"],
  },
];

export const GLOBAL_CASH: CashTournament[] = [
  {
    id: "gl-gold-rush",
    title: "Gold Rush Championship",
    sponsor: "Northwind FX",
    pool: 25_000,
    entry: "Free",
    assets: ["XAU/USD"],
    format: "macro",
    startsInMinutes: 60 * 2 + 35,
    durationDays: 14,
    minTrades: 10,
    registered: 3412,
    payout: [
      { place: "1st", share: 0.4 },
      { place: "2nd", share: 0.22 },
      { place: "3rd", share: 0.13 },
      { place: "4th–10th", share: 0.25 },
    ],
  },
  {
    id: "gl-majors-cup",
    title: "Major Pairs Cup",
    sponsor: "Contoso Markets",
    pool: 10_000,
    entry: "Pro subscribers",
    assets: ["EUR/USD", "GBP/USD"],
    format: "blitz",
    startsInMinutes: 60 * 30,
    durationDays: 7,
    minTrades: 10,
    registered: 918,
    payout: [
      { place: "1st", share: 0.5 },
      { place: "2nd", share: 0.3 },
      { place: "3rd", share: 0.2 },
    ],
  },
  {
    id: "gl-weekend-sprint",
    title: "Weekend Index Sprint",
    sponsor: "Fabrikam Brokers",
    pool: 5_000,
    entry: "Free",
    assets: ["US100"],
    format: "scalper",
    startsInMinutes: -60 * 5,
    durationDays: 2,
    minTrades: 10,
    registered: 2177,
    payout: [
      { place: "1st", share: 0.45 },
      { place: "2nd", share: 0.25 },
      { place: "3rd–5th", share: 0.3 },
    ],
  },
];

export const PROP_CHALLENGES: PropChallenge[] = [
  {
    id: "gl-prop-50k",
    title: "Funded Evaluation · Phase 1",
    sponsor: "Contoso Prop Partners",
    account: 50_000,
    profitTargetPct: 8,
    maxDrawdownPct: 5,
    minBattles: 5,
    minTrades: 15,
  },
  {
    id: "gl-prop-100k",
    title: "Funded Evaluation · Pro Track",
    sponsor: "Northwind Funding",
    account: 100_000,
    profitTargetPct: 10,
    maxDrawdownPct: 4,
    minBattles: 10,
    minTrades: 30,
  },
];

export const PIPELINE_RULES = {
  minElo: 1600,
  minBattles: 30,
  maxAvgDrawdown: 6,
} as const;
