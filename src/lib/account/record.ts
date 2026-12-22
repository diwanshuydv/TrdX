import type { MatchFormatId } from "@/lib/engine/formats";
import type { Grade, MarketMode, ScoreResponse } from "@/lib/types/domain";

/** One scored battle as stored against a player's account. */
export interface MatchRecord {
  matchId: string;
  playedAt: string;
  market: MarketMode;
  format: MatchFormatId;
  scenarioTitle: string;
  assetName: string;
  netPnl: number;
  netReturnPct: number;
  score: number;
  grade: Grade;
  outcome: 0 | 0.5 | 1;
  eloDelta: number;
  eloAfter: number;
  maxDrawdownPct: number;
  trades: number;
  wins: number;
  longTrades: number;
  longWins: number;
  shortTrades: number;
  shortWins: number;
  archetype: string;
  behaviorScore: number;
  integrity: "verified" | "review" | "flagged";
}

/** Condense a server score response into a history record. */
export function buildRecord(
  r: ScoreResponse,
  setup: { market: MarketMode; formatId: MatchFormatId },
  playedAt: string,
): MatchRecord {
  const longs = r.trades.filter((t) => t.direction === "long");
  const shorts = r.trades.filter((t) => t.direction === "short");
  return {
    matchId: r.matchId,
    playedAt,
    market: setup.market,
    format: setup.formatId,
    scenarioTitle: r.reveal.title,
    assetName: r.reveal.assetName,
    netPnl: r.stats.netPnl,
    netReturnPct: r.stats.netReturnPct,
    score: r.score.total,
    grade: r.score.grade,
    outcome: r.outcome,
    eloDelta: r.elo.delta,
    eloAfter: r.elo.after,
    maxDrawdownPct: r.stats.maxDrawdownPct,
    trades: r.stats.tradeCount,
    wins: r.stats.wins,
    longTrades: longs.length,
    longWins: longs.filter((t) => t.netPnl > 0).length,
    shortTrades: shorts.length,
    shortWins: shorts.filter((t) => t.netPnl > 0).length,
    archetype: r.postMortem.archetype,
    behaviorScore: r.postMortem.behaviorScore,
    integrity: r.integrity.status,
  };
}
