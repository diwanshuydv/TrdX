import type {
  Candle,
  ClosedTrade,
  Direction,
  ExposureLeg,
  Fill,
  FillReason,
  MatchAction,
  MatchConfig,
  MatchState,
  MatchStats,
  Side,
} from "@/lib/types/domain";
import { applySlippage, computeFees, slippageBps } from "./fees";

/**
 * Deterministic single-instrument match engine (netting book).
 *
 * Timeline for bar k:
 *   1. processBar(k): resting stop / target orders are checked against
 *      bar k's OHLC (gaps fill at the open, stop wins ties), then the book
 *      is marked to bar k's close.
 *   2. Player actions stamped with barIndex k execute at close[k] ± slippage.
 *   3. Equity and position are recorded for bar k.
 *
 * The same functions run on the client for instant feedback and on the
 * server for the authoritative recompute, so results always agree.
 */

export interface EngineContext {
  candles: Candle[];
  symbol: string;
}

const EPS = 1e-9;
const round2 = (v: number) => Math.round(v * 100) / 100;

export function createMatch(config: MatchConfig): MatchState {
  return {
    config,
    barIndex: -1,
    cash: config.startingCapital,
    position: { qty: 0, avgPrice: 0, openedBar: -1, stopLoss: null, takeProfit: null },
    fills: [],
    trades: [],
    equityCurve: [],
    positionCurve: [],
    exposedBars: 0,
    peakEquity: config.startingCapital,
    maxDrawdownPct: 0,
    realizedPnl: 0,
    feesPaid: 0,
    slippagePaid: 0,
    nextFillId: 1,
    nextTradeId: 1,
    openTrade: null,
    rejections: [],
    finished: false,
  };
}

/** Structural clone suitable for immutable state containers. */
export function cloneState(s: MatchState): MatchState {
  return {
    ...s,
    position: { ...s.position },
    fills: s.fills.slice(),
    trades: s.trades.slice(),
    equityCurve: s.equityCurve.slice(),
    positionCurve: s.positionCurve.slice(),
    rejections: s.rejections.slice(),
    openTrade: s.openTrade ? { ...s.openTrade } : null,
  };
}

export function equityAt(state: MatchState, mark: number): number {
  return state.cash + state.position.qty * mark;
}

export function unrealizedPnl(state: MatchState, mark: number): number {
  const p = state.position;
  return p.qty === 0 ? 0 : p.qty * (mark - p.avgPrice);
}

/** Largest absolute quantity the book may hold at `price`. */
export function maxQtyAt(state: MatchState, price: number): number {
  const equity = equityAt(state, price);
  if (price <= 0 || equity <= 0) return 0;
  return Math.floor((equity * state.config.maxLeverage) / price);
}

/** Quantity for a "% of capital" sizing preset, honouring the leverage cap. */
export function qtyForPct(state: MatchState, price: number, pct: number): number {
  const equity = equityAt(state, price);
  if (price <= 0 || equity <= 0) return 0;
  return Math.max(0, Math.floor((equity * state.config.maxLeverage * pct) / price));
}

/* ------------------------------------------------------------------ */
/* Fill accounting                                                     */
/* ------------------------------------------------------------------ */

function directionOf(qty: number): Direction {
  return qty > 0 ? "long" : "short";
}

function openTracker(state: MatchState, direction: Direction, bar: number, price: number, stop: number | null) {
  state.openTrade = {
    id: state.nextTradeId++,
    direction,
    entryBar: bar,
    entryPrice: price,
    maxQty: 0,
    realizedGross: 0,
    fees: 0,
    initialStop: stop,
    currentStop: stop,
    hadStop: stop !== null,
    stopWidened: false,
    stopRemoved: false,
    worstPrice: price,
    bestPrice: price,
    peakNotional: 0,
    exitQty: 0,
    exitNotional: 0,
  };
}

function closeTracker(state: MatchState, bar: number, reason: FillReason) {
  const t = state.openTrade;
  if (!t) return;
  const exitPrice = t.exitQty > 0 ? t.exitNotional / t.exitQty : t.entryPrice;
  const netPnl = round2(t.realizedGross - t.fees);
  const risk = t.initialStop !== null ? Math.abs(t.entryPrice - t.initialStop) * t.maxQty : 0;
  const sign = t.direction === "long" ? 1 : -1;
  const mae = Math.max(0, (sign * (t.entryPrice - t.worstPrice)) / t.entryPrice);
  const mfe = Math.max(0, (sign * (t.bestPrice - t.entryPrice)) / t.entryPrice);
  const trade: ClosedTrade = {
    id: t.id,
    direction: t.direction,
    entryBar: t.entryBar,
    exitBar: bar,
    entryPrice: t.entryPrice,
    exitPrice,
    maxQty: t.maxQty,
    grossPnl: round2(t.realizedGross),
    fees: round2(t.fees),
    netPnl,
    rMultiple: risk > EPS ? netPnl / risk : null,
    returnOnNotionalPct: t.peakNotional > 0 ? (netPnl / t.peakNotional) * 100 : 0,
    initialStop: t.initialStop,
    hadStop: t.hadStop,
    stopWidened: t.stopWidened,
    stopRemoved: t.stopRemoved,
    exitReason: reason,
    mae,
    mfe,
  };
  state.trades.push(trade);
  state.openTrade = null;
}

/** Record a stop change on the open trade for discipline scoring. */
function trackStopChange(state: MatchState, next: number | null) {
  const t = state.openTrade;
  if (!t) return;
  const prev = t.currentStop;
  if (next === null) {
    if (prev !== null) t.stopRemoved = true;
  } else {
    if (prev === null) {
      if (t.initialStop === null) t.initialStop = next;
    } else {
      const widened = t.direction === "long" ? next < prev - EPS : next > prev + EPS;
      if (widened) t.stopWidened = true;
    }
    t.hadStop = true;
  }
  t.currentStop = next;
}

function validBrackets(
  direction: Direction,
  ref: number,
  stop: number | null | undefined,
  target: number | null | undefined,
): { stop: number | null; target: number | null; error: string | null } {
  let s = stop ?? null;
  let tp = target ?? null;
  let error: string | null = null;
  if (s !== null && (!Number.isFinite(s) || s <= 0)) s = null;
  if (tp !== null && (!Number.isFinite(tp) || tp <= 0)) tp = null;
  if (direction === "long") {
    if (s !== null && s >= ref) {
      error = "Stop-loss must sit below the price for a long";
      s = null;
    }
    if (tp !== null && tp <= ref) {
      error = "Take-profit must sit above the price for a long";
      tp = null;
    }
  } else {
    if (s !== null && s <= ref) {
      error = "Stop-loss must sit above the price for a short";
      s = null;
    }
    if (tp !== null && tp >= ref) {
      error = "Take-profit must sit below the price for a short";
      tp = null;
    }
  }
  return { stop: s, target: tp, error };
}

/**
 * Execute a fill of `qty` (> 0) on `side` at a reference price.
 * Handles opening, adding, reducing and reversing.
 */
function executeFill(
  state: MatchState,
  ctx: EngineContext,
  bar: number,
  side: Side,
  qty: number,
  refPrice: number,
  reason: FillReason,
  slip: boolean,
  brackets?: { stop: number | null; target: number | null },
): Fill | null {
  if (qty <= 0) return null;
  const candle = ctx.candles[bar];
  const bps = slip ? slippageBps(state.config.market, ctx.candles, bar) : 0;
  const price = applySlippage(refPrice, side, bps);
  const notional = qty * price;
  const fees = computeFees({
    market: state.config.market,
    assetClass: state.config.assetClass,
    symbol: ctx.symbol,
    side,
    notional,
  });
  const slippageCost = Math.abs(price - refPrice) * qty;
  const signed = side === "buy" ? qty : -qty;
  const pos = state.position;
  const prevQty = pos.qty;

  // Cash moves by the traded notional and the fees.
  state.cash += side === "buy" ? -notional : notional;
  state.cash -= fees.total;
  state.feesPaid += fees.total;
  state.slippagePaid += slippageCost;

  const sameDirection = prevQty === 0 || Math.sign(prevQty) === Math.sign(signed);

  if (sameDirection) {
    const newQty = prevQty + signed;
    if (prevQty === 0) {
      pos.avgPrice = price;
      pos.openedBar = bar;
      pos.stopLoss = brackets?.stop ?? null;
      pos.takeProfit = brackets?.target ?? null;
      openTracker(state, directionOf(newQty), bar, price, pos.stopLoss);
    } else {
      pos.avgPrice = (Math.abs(prevQty) * pos.avgPrice + qty * price) / Math.abs(newQty);
      if (brackets) {
        if (brackets.stop !== pos.stopLoss) trackStopChange(state, brackets.stop);
        pos.stopLoss = brackets.stop;
        pos.takeProfit = brackets.target;
      }
    }
    pos.qty = newQty;
    const t = state.openTrade;
    if (t) {
      t.fees += fees.total;
      t.entryPrice = pos.avgPrice;
      t.maxQty = Math.max(t.maxQty, Math.abs(newQty));
      t.peakNotional = Math.max(t.peakNotional, Math.abs(newQty) * pos.avgPrice);
    }
  } else {
    const closingQty = Math.min(Math.abs(prevQty), qty);
    const openingQty = qty - closingQty;
    const dir = Math.sign(prevQty);
    const gross = closingQty * (price - pos.avgPrice) * dir;
    state.realizedPnl += gross;
    const t = state.openTrade;
    const closeShare = closingQty / qty;
    if (t) {
      t.realizedGross += gross;
      t.fees += fees.total * closeShare;
      t.exitQty += closingQty;
      t.exitNotional += closingQty * price;
    }
    const remaining = prevQty + dir * -closingQty;
    if (Math.abs(remaining) < EPS) {
      pos.qty = 0;
      pos.avgPrice = 0;
      pos.stopLoss = null;
      pos.takeProfit = null;
      pos.openedBar = -1;
      closeTracker(state, bar, reason);
    } else {
      pos.qty = remaining;
    }
    if (openingQty > 0) {
      // Reversal: the remainder opens a fresh trade in the other direction.
      pos.qty = side === "buy" ? openingQty : -openingQty;
      pos.avgPrice = price;
      pos.openedBar = bar;
      pos.stopLoss = brackets?.stop ?? null;
      pos.takeProfit = brackets?.target ?? null;
      openTracker(state, directionOf(pos.qty), bar, price, pos.stopLoss);
      const nt = state.openTrade;
      if (nt) {
        nt.fees += fees.total * (1 - closeShare);
        nt.maxQty = openingQty;
        nt.peakNotional = openingQty * price;
      }
    }
  }

  const fill: Fill = {
    id: state.nextFillId++,
    barIndex: bar,
    time: candle.time,
    side,
    qty,
    price,
    refPrice,
    slippageCost: round2(slippageCost),
    fees,
    reason,
    positionAfter: state.position.qty,
  };
  state.fills.push(fill);
  return fill;
}

/* ------------------------------------------------------------------ */
/* Bar processing & actions                                            */
/* ------------------------------------------------------------------ */

function recordBar(state: MatchState, bar: number, mark: number) {
  const equity = equityAt(state, mark);
  state.equityCurve[bar] = round2(equity);
  state.positionCurve[bar] = state.position.qty;
  state.peakEquity = Math.max(state.peakEquity, equity);
  const dd = state.peakEquity > 0 ? ((state.peakEquity - equity) / state.peakEquity) * 100 : 0;
  state.maxDrawdownPct = Math.max(state.maxDrawdownPct, dd);
}

/** Process resting orders for bar `bar` and mark the book to its close. Mutates. */
export function processBar(state: MatchState, ctx: EngineContext, bar: number): void {
  if (state.finished || bar <= state.barIndex) return;
  const c = ctx.candles[bar];
  if (!c) return;
  const pos = state.position;

  if (pos.qty !== 0) {
    const long = pos.qty > 0;
    const qty = Math.abs(pos.qty);
    const exitSide: Side = long ? "sell" : "buy";
    const stop = pos.stopLoss;
    const target = pos.takeProfit;

    const stopHit = stop !== null && (long ? c.low <= stop : c.high >= stop);
    const targetHit = target !== null && (long ? c.high >= target : c.low <= target);
    const stopGapped = stop !== null && (long ? c.open <= stop : c.open >= stop);
    const targetGapped = target !== null && (long ? c.open >= target : c.open <= target);

    if (stopHit && stop !== null && (stopGapped || !targetGapped)) {
      // Stops are market orders once triggered: gaps fill at the open, with slippage.
      executeFill(state, ctx, bar, exitSide, qty, stopGapped ? c.open : stop, "stop", true);
    } else if (targetHit && target !== null) {
      // Take-profits are resting limits: price improvement on gaps, no slippage.
      executeFill(state, ctx, bar, exitSide, qty, targetGapped ? c.open : target, "target", false);
    }
  }

  const t = state.openTrade;
  if (t && state.position.qty !== 0) {
    if (t.direction === "long") {
      t.worstPrice = Math.min(t.worstPrice, c.low);
      t.bestPrice = Math.max(t.bestPrice, c.high);
    } else {
      t.worstPrice = Math.max(t.worstPrice, c.high);
      t.bestPrice = Math.min(t.bestPrice, c.low);
    }
  }

  state.barIndex = bar;
  if (state.position.qty !== 0) state.exposedBars += 1;
  recordBar(state, bar, c.close);
}

/** Apply a player action at the current bar's close. Mutates. */
export function applyAction(state: MatchState, ctx: EngineContext, action: MatchAction): void {
  if (state.finished) return;
  const bar = action.barIndex;
  if (bar !== state.barIndex) {
    state.rejections.push({ barIndex: bar, reason: "Action is not for the current bar" });
    return;
  }
  const c = ctx.candles[bar];
  const ref = c.close;
  const pos = state.position;

  if (action.type === "close") {
    if (pos.qty === 0) return;
    executeFill(state, ctx, bar, pos.qty > 0 ? "sell" : "buy", Math.abs(pos.qty), ref, "close", true);
    recordBar(state, bar, ref);
    return;
  }

  if (action.type === "set-brackets") {
    if (pos.qty === 0) {
      state.rejections.push({ barIndex: bar, reason: "No open position for brackets" });
      return;
    }
    const v = validBrackets(directionOf(pos.qty), ref, action.stopLoss, action.takeProfit);
    if (v.error) state.rejections.push({ barIndex: bar, reason: v.error });
    if (v.stop !== pos.stopLoss) trackStopChange(state, v.stop);
    pos.stopLoss = v.stop;
    pos.takeProfit = v.target;
    return;
  }

  // Market order
  let qty = Math.floor(Math.abs(action.qty));
  if (qty <= 0) {
    state.rejections.push({ barIndex: bar, reason: "Quantity must be positive" });
    return;
  }
  const signed = action.side === "buy" ? qty : -qty;
  const resulting = pos.qty + signed;
  const cap = maxQtyAt(state, ref);
  // Orders that only reduce exposure are always allowed.
  if (Math.abs(resulting) > cap && Math.abs(resulting) > Math.abs(pos.qty)) {
    // Clamp to the leverage cap rather than rejecting outright.
    const allowedResulting = Math.sign(resulting) * cap;
    const delta = allowedResulting - pos.qty;
    if (delta === 0 || Math.sign(delta) !== Math.sign(signed)) {
      state.rejections.push({ barIndex: bar, reason: "Order exceeds leverage cap" });
      return;
    }
    state.rejections.push({ barIndex: bar, reason: "Order reduced to fit leverage cap" });
    qty = Math.min(qty, Math.abs(delta));
  }

  const finalSigned = action.side === "buy" ? qty : -qty;
  const nextQty = pos.qty + finalSigned;
  let brackets: { stop: number | null; target: number | null } | undefined;
  const wantsBrackets = action.stopLoss !== undefined || action.takeProfit !== undefined;
  if (nextQty !== 0 && (wantsBrackets || Math.sign(nextQty) !== Math.sign(pos.qty))) {
    const v = validBrackets(directionOf(nextQty), ref, action.stopLoss, action.takeProfit);
    if (v.error) state.rejections.push({ barIndex: bar, reason: v.error });
    brackets = { stop: v.stop, target: v.target };
  }
  executeFill(state, ctx, bar, action.side, qty, ref, "market", true, brackets);
  recordBar(state, bar, ref);
}

/** Close any open position at the final close and lock the match. Mutates. */
export function finishMatch(state: MatchState, ctx: EngineContext): void {
  if (state.finished) return;
  const last = Math.min(state.barIndex, ctx.candles.length - 1);
  if (last >= 0 && state.position.qty !== 0) {
    const c = ctx.candles[last];
    executeFill(
      state,
      ctx,
      last,
      state.position.qty > 0 ? "sell" : "buy",
      Math.abs(state.position.qty),
      c.close,
      "session-end",
      true,
    );
    recordBar(state, last, c.close);
  }
  state.finished = true;
}

/**
 * Authoritative replay: run every bar and every action from scratch.
 * Actions are applied in their submitted order within a bar.
 */
export function replayMatch(
  config: MatchConfig,
  ctx: EngineContext,
  actions: MatchAction[],
  untilBar = ctx.candles.length - 1,
): MatchState {
  const state = createMatch(config);
  const sorted = actions
    .map((a, i) => ({ a, i }))
    .filter(({ a }) => Number.isInteger(a.barIndex) && a.barIndex >= 0 && a.barIndex <= untilBar)
    .sort((x, y) => x.a.barIndex - y.a.barIndex || x.i - y.i)
    .map(({ a }) => a);
  let p = 0;
  for (let bar = 0; bar <= untilBar; bar++) {
    processBar(state, ctx, bar);
    while (p < sorted.length && sorted[p].barIndex === bar) {
      applyAction(state, ctx, sorted[p]);
      p++;
    }
  }
  finishMatch(state, ctx);
  return state;
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

export function computeStats(state: MatchState): MatchStats {
  const trades = state.trades;
  const capital = state.config.startingCapital;
  const lastEquity = state.equityCurve.length
    ? state.equityCurve[state.equityCurve.length - 1]
    : capital;
  const endingEquity = state.position.qty === 0 ? round2(state.cash) : lastEquity;
  const wins = trades.filter((t) => t.netPnl > 0);
  const losses = trades.filter((t) => t.netPnl <= 0);
  const grossWin = wins.reduce((s, t) => s + t.netPnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.netPnl, 0));
  let profitFactor = 0;
  if (grossLoss > EPS) profitFactor = Math.min(10, grossWin / grossLoss);
  else if (grossWin > 0) profitFactor = 10;
  const n = trades.length;
  const processed = Math.max(1, state.barIndex + 1);
  return {
    startingCapital: capital,
    endingEquity,
    netPnl: round2(endingEquity - capital),
    netReturnPct: ((endingEquity - capital) / capital) * 100,
    grossPnl: round2(trades.reduce((s, t) => s + t.grossPnl, 0)),
    totalFees: round2(state.feesPaid),
    totalSlippage: round2(state.slippagePaid),
    maxDrawdownPct: state.maxDrawdownPct,
    tradeCount: n,
    wins: wins.length,
    losses: losses.length,
    winRate: n ? wins.length / n : 0,
    profitFactor,
    avgWin: wins.length ? grossWin / wins.length : 0,
    avgLoss: losses.length ? -grossLoss / losses.length : 0,
    rMultiples: trades.map((t) => t.rMultiple).filter((r): r is number => r !== null),
    stopUsageRate: n ? trades.filter((t) => t.hadStop).length / n : 0,
    stopWidenRate: n ? trades.filter((t) => t.stopWidened || t.stopRemoved).length / n : 0,
    longTrades: trades.filter((t) => t.direction === "long").length,
    shortTrades: trades.filter((t) => t.direction === "short").length,
    exposureRatio: state.exposedBars / processed,
  };
}

/** Convert closed trades into exposure legs for the integrity engine. */
export function legsFromTrades(trades: ClosedTrade[], symbol: string): ExposureLeg[] {
  return trades.map((t) => ({
    symbol,
    direction: t.direction,
    notional: t.maxQty * t.entryPrice,
    openBar: t.entryBar,
    closeBar: t.exitBar,
  }));
}

/** Signed notional exposure per bar (for mirror-account correlation). */
export function exposureSeries(state: MatchState, candles: Candle[]): number[] {
  return state.positionCurve.map((q, i) => (q ?? 0) * (candles[i]?.close ?? 0));
}
