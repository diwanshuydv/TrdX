import type { MatchFormatId } from "@/lib/engine/formats";
import { gaussian, hashString, mulberry32 } from "@/lib/engine/rng";
import type { MarketMode } from "@/lib/types/domain";
import type { MatchRecord } from "@/store/useAppStore";

/**
 * Placement history shown until the player has ranked battles of their own.
 * Deterministic, and always labelled as sample data in the UI.
 */
// Sample titles deliberately use events outside the playable catalogue, so
// nothing here hints at which sessions a blind match might contain.
const TITLES: Record<MarketMode, [string, string][]> = {
  india: [
    ["Demonetisation Open", "Nifty 50 Futures"],
    ["COVID Circuit-Breaker Day", "Nifty 50 Futures"],
    ["RBI Surprise Rate Hike", "Bank Nifty Futures"],
    ["Corporate Tax Cut Rally", "Nifty 50 Futures"],
  ],
  global: [
    ["SNB Franc Unpeg", "EUR/CHF"],
    ["Brexit Referendum Night", "GBP/USD"],
    ["Fed Emergency Cut", "US100 · Nasdaq 100"],
    ["Gold Taper Tantrum", "XAU/USD · Gold"],
  ],
};
const ARCHETYPES = ["The Disciplined", "The Sniper", "The Nervous Banker", "The Machine Gunner", "The Technician", "On Tilt"];
const FORMATS: MatchFormatId[] = ["scalper", "blitz", "macro"];

export function sampleHistory(mode: MarketMode, finalElo: number): MatchRecord[] {
  const rng = mulberry32(hashString(`sample:${mode}`));
  const n = 12;
  const out: MatchRecord[] = [];
  const deltas: number[] = [];
  for (let i = 0; i < n; i++) deltas.push(Math.round(gaussian(rng) * 14 + 3));
  let elo = finalElo - deltas.reduce((s, d) => s + d, 0);
  for (let i = 0; i < n; i++) {
    const [title, asset] = TITLES[mode][i % 4];
    const delta = deltas[i];
    elo += delta;
    const ret = Number((gaussian(rng) * 1.6 + delta / 18).toFixed(2));
    const trades = 2 + Math.floor(rng() * 7);
    const longTrades = Math.floor(trades * (0.3 + rng() * 0.5));
    const shortTrades = trades - longTrades;
    const longWins = Math.round(longTrades * (0.35 + rng() * 0.4));
    const shortWins = Math.round(shortTrades * (0.3 + rng() * 0.4));
    const outcome: 0 | 0.5 | 1 = delta > 3 ? 1 : delta < -3 ? 0 : 0.5;
    const score = Math.round(Math.max(150, Math.min(880, 520 + delta * 9 + gaussian(rng) * 40)));
    out.push({
      matchId: `sample-${mode}-${i}`,
      playedAt: `2026-12-${String(4 + i).padStart(2, "0")}T1${i % 10}:00:00.000Z`,
      market: mode,
      format: FORMATS[i % 3],
      scenarioTitle: title,
      assetName: asset,
      netPnl: 0,
      netReturnPct: ret,
      score,
      grade: score >= 800 ? "S" : score >= 650 ? "A" : score >= 500 ? "B" : score >= 350 ? "C" : "D",
      outcome,
      eloDelta: delta,
      eloAfter: elo,
      maxDrawdownPct: Number(Math.max(0.4, 2.6 + gaussian(rng) * 1.1).toFixed(2)),
      trades,
      wins: longWins + shortWins,
      longTrades,
      longWins,
      shortTrades,
      shortWins,
      archetype: ARCHETYPES[Math.floor(rng() * ARCHETYPES.length)],
      behaviorScore: Math.round(55 + rng() * 35),
      integrity: "verified",
    });
  }
  return out.reverse();
}
