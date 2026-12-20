import type { CompositeScore, Grade, IntegrityReport, MatchStats } from "@/lib/types/domain";

/**
 * Composite Arena Score (0–1000).
 *
 *   S_ret  = 50 + 50·tanh(R / 8)                       R = net return %
 *   S_dd   = 100·exp(−max(0, MDD − 1.5) / 5)           MDD = max drawdown %
 *   S_rr   = 60·min(1, PF / 2.5) + 40·consistency      PF = profit factor
 *   S_disc = 100 · stopUsage · (1 − stopWidenRate)
 *
 *   base   = 0.40·S_ret + 0.25·S_dd + 0.20·S_rr + 0.15·S_disc
 *   total  = round(10 · base · activity · integrity)
 *
 * activity  = min(1, trades / minTrades): you cannot win by sitting out.
 * integrity = 1.0 verified · 0.85 review · 0.5 flagged.
 *
 * Consistency is 1 − min(1, CV) over per-trade R-multiples (or return on
 * notional when no stop was set), and is zero when the mean is ≤ 0, so a
 * trader who loses consistently gets no credit for it.
 */

export const SCORE_WEIGHTS = { return: 0.4, drawdown: 0.25, riskReward: 0.2, discipline: 0.15 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function returnScore(netReturnPct: number): number {
  return clamp(50 + 50 * Math.tanh(netReturnPct / 8), 0, 100);
}

export function drawdownScore(maxDrawdownPct: number): number {
  return clamp(100 * Math.exp(-Math.max(0, maxDrawdownPct - 1.5) / 5), 0, 100);
}

export function consistency(samples: number[]): number {
  if (samples.length < 2) return samples.length === 1 && samples[0] > 0 ? 0.5 : 0;
  const mean = samples.reduce((s, v) => s + v, 0) / samples.length;
  if (mean <= 0) return 0;
  const variance = samples.reduce((s, v) => s + (v - mean) ** 2, 0) / (samples.length - 1);
  const cv = Math.sqrt(variance) / mean;
  return clamp(1 - Math.min(1, cv), 0, 1);
}

export function riskRewardScore(profitFactor: number, samples: number[]): number {
  return clamp(60 * Math.min(1, profitFactor / 2.5) + 40 * consistency(samples), 0, 100);
}

export function disciplineScore(stopUsageRate: number, stopWidenRate: number): number {
  return clamp(100 * stopUsageRate * (1 - stopWidenRate), 0, 100);
}

export function gradeFor(total: number): Grade {
  if (total >= 800) return "S";
  if (total >= 650) return "A";
  if (total >= 500) return "B";
  if (total >= 350) return "C";
  return "D";
}

export interface ScoreSamples {
  /** R-multiples where available, otherwise return-on-notional per trade. */
  perTrade: number[];
}

export function computeCompositeScore(
  stats: MatchStats,
  integrity: Pick<IntegrityReport, "multiplier">,
  options: { minTrades: number; samples?: ScoreSamples },
): CompositeScore {
  const samples =
    options.samples?.perTrade ?? (stats.rMultiples.length >= 2 ? stats.rMultiples : []);

  const components = {
    returnScore: returnScore(stats.netReturnPct),
    drawdownScore: drawdownScore(stats.maxDrawdownPct),
    riskRewardScore: stats.tradeCount ? riskRewardScore(stats.profitFactor, samples) : 0,
    disciplineScore: stats.tradeCount ? disciplineScore(stats.stopUsageRate, stats.stopWidenRate) : 0,
  };
  const base =
    SCORE_WEIGHTS.return * components.returnScore +
    SCORE_WEIGHTS.drawdown * components.drawdownScore +
    SCORE_WEIGHTS.riskReward * components.riskRewardScore +
    SCORE_WEIGHTS.discipline * components.disciplineScore;
  const activity = clamp(stats.tradeCount / Math.max(1, options.minTrades), 0, 1);
  const total = Math.round(10 * base * activity * integrity.multiplier);
  return {
    components,
    weights: { ...SCORE_WEIGHTS },
    base,
    multipliers: { activity, integrity: integrity.multiplier },
    total,
    grade: gradeFor(total),
  };
}

/** Per-trade samples: R-multiple when a stop existed, else return on notional. */
export function perTradeSamples(trades: { rMultiple: number | null; returnOnNotionalPct: number }[]): number[] {
  const allR = trades.every((t) => t.rMultiple !== null);
  return trades.map((t) => (allR ? (t.rMultiple as number) : t.returnOnNotionalPct));
}
