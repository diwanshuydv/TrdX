import type { Candle, MatchConfig, MatchState } from "@/lib/types/domain";
import { atrAt } from "./generator";
import { applyAction, createMatch, finishMatch, processBar, qtyForPct, type EngineContext } from "./portfolio";
import { hashString, mulberry32 } from "./rng";

/**
 * Deterministic opponent ghosts. A ghost is fully defined by the match
 * room and scenario, so the client can stream it live and the server can
 * re-simulate it bar for bar when scoring.
 */

export type GhostStyle = "momentum" | "reversion" | "breakout";

export interface GhostProfile {
  name: string;
  style: GhostStyle;
  rating: number;
  sizePct: number;
  stopAtr: number;
  targetAtr: number;
}

const HANDLES = [
  "thetaQueen",
  "gammaGhost",
  "deltaNeutral",
  "tapeReader",
  "vwapVandal",
  "orderflowOm",
  "pinBarPriya",
  "scalpSensei",
  "rangeRaider",
  "wickHunter",
  "macroMira",
  "fadeTheFomo",
];

const STYLE_LABEL: Record<GhostStyle, string> = {
  momentum: "Momentum rider",
  reversion: "Mean-reversion fader",
  breakout: "Breakout hunter",
};

export function ghostStyleLabel(s: GhostStyle): string {
  return STYLE_LABEL[s];
}

export function ghostProfile(seedKey: string, playerRating: number, duel = false): GhostProfile {
  const rng = mulberry32(hashString(`ghost:${seedKey}`));
  const styles: GhostStyle[] = ["momentum", "reversion", "breakout"];
  const style = styles[Math.floor(rng() * styles.length)];
  const offset = Math.round((rng() - 0.45) * 160);
  return {
    name: duel ? "Friend (ghost run)" : HANDLES[Math.floor(rng() * HANDLES.length)],
    style,
    rating: Math.max(600, Math.round(playerRating + offset)),
    sizePct: 0.3 + rng() * 0.25,
    stopAtr: 1.3 + rng() * 0.8,
    targetAtr: 2.4 + rng() * 1.4,
  };
}

function sma(c: Candle[], end: number, n: number): number {
  let s = 0;
  for (let i = end - n + 1; i <= end; i++) s += c[Math.max(0, i)].close;
  return s / n;
}

function stdev(c: Candle[], end: number, n: number): number {
  const m = sma(c, end, n);
  let v = 0;
  for (let i = end - n + 1; i <= end; i++) v += (c[Math.max(0, i)].close - m) ** 2;
  return Math.sqrt(v / n);
}

function signal(style: GhostStyle, c: Candle[], bar: number): "buy" | "sell" | null {
  if (bar < 25) return null;
  switch (style) {
    case "momentum": {
      const f0 = sma(c, bar, 8);
      const s0 = sma(c, bar, 21);
      const f1 = sma(c, bar - 1, 8);
      const s1 = sma(c, bar - 1, 21);
      if (f1 <= s1 && f0 > s0) return "buy";
      if (f1 >= s1 && f0 < s0) return "sell";
      return null;
    }
    case "reversion": {
      const m = sma(c, bar, 20);
      const sd = stdev(c, bar, 20);
      if (sd <= 0) return null;
      const z = (c[bar].close - m) / sd;
      const zPrev = (c[bar - 1].close - sma(c, bar - 1, 20)) / Math.max(1e-9, stdev(c, bar - 1, 20));
      if (zPrev < -2 && z >= -2) return "buy";
      if (zPrev > 2 && z <= 2) return "sell";
      return null;
    }
    case "breakout": {
      let hi = -Infinity;
      let lo = Infinity;
      for (let i = bar - 20; i < bar; i++) {
        hi = Math.max(hi, c[i].high);
        lo = Math.min(lo, c[i].low);
      }
      if (c[bar].close > hi) return "buy";
      if (c[bar].close < lo) return "sell";
      return null;
    }
  }
}

/** Apply the ghost's decision for `bar` (after processBar). Mutates. */
export function ghostStep(state: MatchState, ctx: EngineContext, bar: number, g: GhostProfile): void {
  const side = signal(g.style, ctx.candles, bar);
  if (!side) return;
  const pos = state.position.qty;
  if ((side === "buy" && pos > 0) || (side === "sell" && pos < 0)) return;
  if (pos !== 0) applyAction(state, ctx, { type: "close", barIndex: bar });
  const price = ctx.candles[bar].close;
  const atr = atrAt(ctx.candles, bar);
  const qty = qtyForPct(state, price, g.sizePct);
  if (qty <= 0) return;
  const long = side === "buy";
  applyAction(state, ctx, {
    type: "market",
    barIndex: bar,
    side,
    qty,
    stopLoss: round2(long ? price - g.stopAtr * atr : price + g.stopAtr * atr),
    takeProfit: round2(long ? price + g.targetAtr * atr : price - g.targetAtr * atr),
  });
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Full deterministic ghost run through `lastBar` (server scoring). */
export function simulateGhost(
  config: MatchConfig,
  ctx: EngineContext,
  g: GhostProfile,
  firstTradeBar: number,
  lastBar: number,
): MatchState {
  const s = createMatch(config);
  for (let b = 0; b <= lastBar; b++) {
    processBar(s, ctx, b);
    if (b >= firstTradeBar) ghostStep(s, ctx, b, g);
  }
  finishMatch(s, ctx);
  return s;
}
