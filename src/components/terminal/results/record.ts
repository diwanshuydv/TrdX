import type { ScoreResponse } from "@/lib/types/domain";
import type { MatchRecord } from "@/store/useAppStore";
import type { MatchSetup } from "@/store/useMatchStore";

/** Condense a server score response into a persisted history record. */
export function buildRecord(r: ScoreResponse, setup: MatchSetup, playedAt: string): MatchRecord {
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
