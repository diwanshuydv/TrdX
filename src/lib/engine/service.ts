import { getMarket } from "@/lib/market/config";
import type { MatchAction, MatchConfig, Scenario, ScoreRequest, ScoreResponse } from "@/lib/types/domain";
import { applyElo, eloStakes, outcomeFromScores } from "./elo";
import { barIntervalMs, MAX_SPEED, parseMatchId, PREFILL_BARS, type MatchFormat } from "./formats";
import { ghostProfile, ghostStyleLabel, simulateGhost } from "./ghost";
import { assessIntegrity } from "./integrity";
import { computeStats, exposureSeries, legsFromTrades, replayMatch } from "./portfolio";
import { analyzeMatch } from "./postmortem";
import { getMaskedScenario, getScenario } from "./scenarios";
import { computeCompositeScore, perTradeSamples } from "./scoring";

/**
 * Server-authoritative match service. Route handlers call this; it can sit
 * unchanged behind a queue worker or a FastAPI bridge later. Clients submit
 * only their actions; the server re-derives every candle, fill, fee, the
 * ghost opponent, the score and the debrief from the deterministic seed.
 */

export const MAX_ACTIONS = 600;

export class ScoreError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export function matchConfigFor(scenario: Pick<Scenario, "market" | "asset">, tournament = false): MatchConfig {
  const m = getMarket(scenario.market);
  return {
    market: scenario.market,
    assetClass: scenario.asset.class,
    startingCapital: m.startingCapital,
    maxLeverage: m.maxLeverage,
    minTrades: tournament ? m.minTradesTournament : m.minTradesBlitz,
  };
}

/** Everything a client needs to render a blind match, and nothing more. */
export function loadMatchSetup(matchId: string) {
  const parsed = parseMatchId(matchId);
  if (!parsed) return null;
  const scenario = getScenario(parsed.publicId);
  const masked = getMaskedScenario(parsed.publicId);
  if (!scenario || !masked) return null;
  const lastBar = Math.min(masked.candles.length - 1, PREFILL_BARS - 1 + parsed.format.tradingBars);
  return {
    matchId,
    publicId: masked.id,
    market: masked.market,
    /** Fee schedule needs the asset class; the class alone does not identify the instrument. */
    assetClass: scenario.asset.class,
    maskedLabel: masked.maskedLabel,
    difficulty: masked.difficulty,
    precision: masked.pricePrecision,
    candles: masked.candles.slice(0, lastBar + 1),
    formatId: parsed.format.id,
    room: parsed.room,
  };
}

export type MatchSetupPayload = NonNullable<ReturnType<typeof loadMatchSetup>>;

function isFiniteOrNull(v: unknown): boolean {
  return v === null || v === undefined || (typeof v === "number" && Number.isFinite(v));
}

/** Runtime validation for untrusted action payloads. */
export function sanitizeActions(raw: unknown): MatchAction[] {
  if (!Array.isArray(raw)) throw new ScoreError("actions must be an array", 400);
  if (raw.length > MAX_ACTIONS) throw new ScoreError(`at most ${MAX_ACTIONS} actions allowed`, 400);
  return raw.map((a, i): MatchAction => {
    if (typeof a !== "object" || a === null) throw new ScoreError(`action ${i} is not an object`, 400);
    const o = a as Record<string, unknown>;
    const barIndex = o.barIndex;
    if (typeof barIndex !== "number" || !Number.isInteger(barIndex) || barIndex < 0) {
      throw new ScoreError(`action ${i} has an invalid barIndex`, 400);
    }
    switch (o.type) {
      case "market": {
        if (o.side !== "buy" && o.side !== "sell") throw new ScoreError(`action ${i} has an invalid side`, 400);
        if (typeof o.qty !== "number" || !Number.isFinite(o.qty) || o.qty <= 0) {
          throw new ScoreError(`action ${i} has an invalid qty`, 400);
        }
        if (!isFiniteOrNull(o.stopLoss) || !isFiniteOrNull(o.takeProfit)) {
          throw new ScoreError(`action ${i} has invalid brackets`, 400);
        }
        return {
          type: "market",
          barIndex,
          side: o.side,
          qty: o.qty,
          stopLoss: (o.stopLoss as number | null | undefined) ?? null,
          takeProfit: (o.takeProfit as number | null | undefined) ?? null,
        };
      }
      case "close":
        return { type: "close", barIndex };
      case "set-brackets":
        if (!isFiniteOrNull(o.stopLoss) || !isFiniteOrNull(o.takeProfit)) {
          throw new ScoreError(`action ${i} has invalid brackets`, 400);
        }
        return {
          type: "set-brackets",
          barIndex,
          stopLoss: (o.stopLoss as number | null | undefined) ?? null,
          takeProfit: (o.takeProfit as number | null | undefined) ?? null,
        };
      default:
        throw new ScoreError(`action ${i} has an unknown type`, 400);
    }
  });
}

/**
 * Minimum wall-clock time needed to reveal bars up to `lastBar`, assuming
 * the player ran the whole replay at maximum speed (with 20% tolerance).
 */
export function minElapsedMs(format: MatchFormat, lastBar: number): number {
  const bars = Math.max(0, lastBar - (PREFILL_BARS - 1));
  return (bars * barIntervalMs(format) * 0.8) / MAX_SPEED;
}

export function scoreMatch(req: ScoreRequest, elapsedMs?: number): ScoreResponse {
  const parsed = parseMatchId(req.matchId);
  if (!parsed) throw new ScoreError("Invalid match id", 400);
  const scenario = getScenario(parsed.publicId);
  const masked = getMaskedScenario(parsed.publicId);
  if (!scenario || !masked) throw new ScoreError("Unknown scenario", 404);

  const maxBar = Math.min(masked.candles.length - 1, PREFILL_BARS - 1 + parsed.format.tradingBars);
  const lastBar = Math.max(PREFILL_BARS - 1, Math.min(maxBar, Math.floor(req.lastBar)));
  if (elapsedMs !== undefined && elapsedMs < minElapsedMs(parsed.format, lastBar)) {
    throw new ScoreError("Match ended faster than the replay allows", 409);
  }
  const firstTradeBar = PREFILL_BARS - 1;
  const actions = req.actions.filter((a) => a.barIndex >= firstTradeBar && a.barIndex <= lastBar);

  const config = matchConfigFor(scenario);
  const ctx = { candles: masked.candles, symbol: scenario.asset.symbol };
  const state = replayMatch(config, ctx, actions, lastBar);
  const stats = computeStats(state);

  const rating = Math.round(req.rating ?? 1200);
  const ghost = ghostProfile(req.matchId, rating, req.duel);
  const ghostState = simulateGhost(config, ctx, ghost, PREFILL_BARS, lastBar);
  const ghostStats = computeStats(ghostState);

  const integrity = assessIntegrity({
    legs: legsFromTrades(state.trades, scenario.asset.symbol),
    exposure: exposureSeries(state, masked.candles),
    peers: [exposureSeries(ghostState, masked.candles)],
  });
  const score = computeCompositeScore(stats, integrity, {
    minTrades: config.minTrades,
    samples: { perTrade: perTradeSamples(state.trades) },
  });
  const ghostScore = computeCompositeScore(
    ghostStats,
    { multiplier: 1 },
    { minTrades: config.minTrades, samples: { perTrade: perTradeSamples(ghostState.trades) } },
  );

  const games = Math.max(0, Math.floor(req.gamesPlayed ?? 0));
  const outcome = outcomeFromScores(score.total, ghostScore.total);
  const stakes = eloStakes(rating, ghost.rating, games);
  const elo = applyElo(rating, ghost.rating, outcome, games);

  const postMortem = analyzeMatch({
    trades: state.trades,
    actions,
    candles: masked.candles,
    stats,
    currency: getMarket(scenario.market).currency,
    tradingBars: Math.max(1, lastBar - firstTradeBar),
  });

  return {
    matchId: req.matchId,
    scenarioId: scenario.publicId,
    formatLabel: parsed.format.label,
    lastBar,
    reveal: {
      ...scenario.reveal,
      assetName: scenario.asset.displayName,
      assetSymbol: scenario.asset.symbol,
      packTitle: scenario.pack.title,
    },
    stats,
    score,
    integrity,
    fills: state.fills,
    trades: state.trades,
    equityCurve: state.equityCurve,
    opponent: {
      name: ghost.name,
      style: ghostStyleLabel(ghost.style),
      rating: ghost.rating,
      stats: ghostStats,
      score: ghostScore,
      equityCurve: ghostState.equityCurve,
    },
    outcome,
    stakes,
    elo,
    postMortem,
  };
}
