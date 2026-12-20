"use client";

import { create } from "zustand";
import { atrAt } from "@/lib/engine/generator";
import { barIntervalMs, FORMATS, formatDurationMs, PREFILL_BARS, type MatchFormatId, type Speed } from "@/lib/engine/formats";
import { ghostProfile, ghostStep, type GhostProfile } from "@/lib/engine/ghost";
import {
  applyAction,
  cloneState,
  createMatch,
  equityAt,
  finishMatch,
  maxQtyAt,
  processBar,
  qtyForPct,
  type EngineContext,
} from "@/lib/engine/portfolio";
import { getMarket } from "@/lib/market/config";
import type { AssetClass, Candle, Difficulty, MarketMode, MatchAction, MatchState, ScoreResponse, Side } from "@/lib/types/domain";

/**
 * Live match state for the blind replay terminal.
 *
 * Time model (chess clock): once the bell rings the match clock always runs,
 * even while the replay is paused. Speed and pause only control how fast
 * candles are revealed. The match ends when the clock hits zero or the last
 * bar prints, whichever comes first.
 *
 * Fills happen at the close of the latest fully printed bar, which is the
 * last price the player can see. Bars print whole, so there is no hidden
 * intra-bar information to exploit.
 */

export interface MatchSetup {
  matchId: string;
  publicId: string;
  market: MarketMode;
  assetClass: AssetClass;
  maskedLabel: string;
  difficulty: Difficulty;
  precision: number;
  candles: Candle[];
  formatId: MatchFormatId;
  room: string;
  duel: boolean;
}

export type Phase = "ready" | "live" | "scoring" | "scored" | "error";

export interface TicketState {
  sizePct: number;
  /** Stop-loss distance in % of entry price; null = no stop attached. */
  slPct: number | null;
  /** Take-profit distance in % of entry price; null = no target attached. */
  tpPct: number | null;
}

export interface Toast {
  id: number;
  tone: "profit" | "loss" | "neutral" | "warn";
  text: string;
}

interface MatchStore {
  setup: MatchSetup | null;
  ctx: EngineContext | null;
  phase: Phase;
  me: MatchState | null;
  ghost: MatchState | null;
  ghostProfile: GhostProfile | null;
  actions: MatchAction[];
  /** Index of the latest fully printed bar. */
  cursor: number;
  playing: boolean;
  speed: Speed;
  elapsedMs: number;
  barAccMs: number;
  token: string | null;
  ticket: TicketState;
  toasts: Toast[];
  result: ScoreResponse | null;
  error: string | null;

  init: (setup: MatchSetup, rating: number) => void;
  start: (token: string) => void;
  tick: (dtMs: number) => void;
  togglePlay: () => void;
  setSpeed: (s: Speed) => void;
  stepBar: () => void;
  setTicket: (patch: Partial<TicketState>) => void;
  market: (side: Side) => void;
  closePosition: () => void;
  flatten: () => void;
  updateBrackets: (stop: number | null, target: number | null) => void;
  endMatch: () => void;
  setScoring: () => void;
  setResult: (r: ScoreResponse) => void;
  setError: (e: string) => void;
  dismissToast: (id: number) => void;
}

let toastSeq = 1;

function pushToast(toasts: Toast[], tone: Toast["tone"], text: string): Toast[] {
  return [...toasts.slice(-3), { id: toastSeq++, tone, text }];
}

export function durationMs(setup: MatchSetup): number {
  return formatDurationMs(FORMATS[setup.formatId]);
}

export function lastBarIndex(setup: MatchSetup): number {
  return setup.candles.length - 1;
}

const round = (v: number, p: number) => Number(v.toFixed(p));

export const useMatchStore = create<MatchStore>()((set, get) => {
  /** Reveal the next bar for both books. Returns updated slices. */
  function revealNext(s: MatchStore, me: MatchState, ghost: MatchState): { cursor: number; toasts: Toast[] } {
    const { ctx, setup, ghostProfile: gp } = s;
    if (!ctx || !setup || !gp) return { cursor: s.cursor, toasts: s.toasts };
    const bar = s.cursor + 1;
    const fillsBefore = me.fills.length;
    processBar(me, ctx, bar);
    processBar(ghost, ctx, bar);
    ghostStep(ghost, ctx, bar, gp);
    let toasts = s.toasts;
    for (const f of me.fills.slice(fillsBefore)) {
      const t = me.trades[me.trades.length - 1];
      const pnl = t ? t.netPnl : 0;
      const label = f.reason === "stop" ? "Stop-loss hit" : "Take-profit hit";
      toasts = pushToast(
        toasts,
        pnl >= 0 ? "profit" : "loss",
        `${label} · ${pnl >= 0 ? "+" : ""}${Math.round(pnl).toLocaleString(setup.market === "india" ? "en-IN" : "en-US")}`,
      );
    }
    return { cursor: bar, toasts };
  }

  function endInternal(me: MatchState, ghost: MatchState) {
    const { ctx } = get();
    if (!ctx) return;
    finishMatch(me, ctx);
    finishMatch(ghost, ctx);
  }

  function act(action: MatchAction, okText?: string) {
    const s = get();
    if (s.phase !== "live" || !s.me || !s.ctx) return;
    const me = cloneState(s.me);
    const rejectionsBefore = me.rejections.length;
    const fillsBefore = me.fills.length;
    applyAction(me, s.ctx, action);
    let toasts = s.toasts;
    for (const r of me.rejections.slice(rejectionsBefore)) toasts = pushToast(toasts, "warn", r.reason);
    const filled = me.fills.length > fillsBefore;
    if (filled && okText) toasts = pushToast(toasts, "neutral", okText);
    const changed = filled || action.type === "set-brackets";
    set({ me, toasts, actions: changed ? [...s.actions, action] : s.actions });
  }

  return {
    setup: null,
    ctx: null,
    phase: "ready",
    me: null,
    ghost: null,
    ghostProfile: null,
    actions: [],
    cursor: PREFILL_BARS - 1,
    playing: false,
    speed: 1,
    elapsedMs: 0,
    barAccMs: 0,
    token: null,
    ticket: { sizePct: 0.25, slPct: 0.5, tpPct: 1.0 },
    toasts: [],
    result: null,
    error: null,

    init: (setup, rating) => {
      const m = getMarket(setup.market);
      const config = {
        market: setup.market,
        assetClass: setup.assetClass,
        startingCapital: m.startingCapital,
        maxLeverage: m.maxLeverage,
        minTrades: m.minTradesBlitz,
      };
      const ctx: EngineContext = { candles: setup.candles, symbol: "MASKED" };
      const me = createMatch(config);
      const ghost = createMatch(config);
      for (let b = 0; b < PREFILL_BARS; b++) {
        processBar(me, ctx, b);
        processBar(ghost, ctx, b);
      }
      set({
        setup,
        ctx,
        phase: "ready",
        me,
        ghost,
        ghostProfile: ghostProfile(setup.matchId, rating, setup.duel),
        actions: [],
        cursor: PREFILL_BARS - 1,
        playing: false,
        speed: 1,
        elapsedMs: 0,
        barAccMs: 0,
        token: null,
        toasts: [],
        result: null,
        error: null,
      });
    },

    start: (token) => set({ phase: "live", playing: true, token, elapsedMs: 0, barAccMs: 0 }),

    tick: (dtMs) => {
      const s = get();
      if (s.phase !== "live" || !s.setup || !s.me || !s.ghost) return;
      const dt = Math.min(dtMs, 1000);
      const elapsedMs = s.elapsedMs + dt;
      const total = durationMs(s.setup);
      const interval = barIntervalMs(FORMATS[s.setup.formatId]) / s.speed;
      let barAccMs = s.playing ? s.barAccMs + dt : s.barAccMs;
      const last = lastBarIndex(s.setup);

      let me = s.me;
      let ghost = s.ghost;
      let cursor = s.cursor;
      let toasts = s.toasts;
      if (barAccMs >= interval && cursor < last) {
        me = cloneState(me);
        ghost = cloneState(ghost);
        while (barAccMs >= interval && cursor < last) {
          barAccMs -= interval;
          const r = revealNext({ ...s, cursor, toasts }, me, ghost);
          cursor = r.cursor;
          toasts = r.toasts;
        }
      }

      const timeUp = elapsedMs >= total;
      const barsDone = cursor >= last;
      if (timeUp || barsDone) {
        if (me === s.me) me = cloneState(me);
        if (ghost === s.ghost) ghost = cloneState(ghost);
        endInternal(me, ghost);
        set({
          me,
          ghost,
          cursor,
          toasts: pushToast(toasts, "neutral", timeUp ? "Time! Final bell." : "Final bar printed. Final bell."),
          elapsedMs: Math.min(elapsedMs, total),
          barAccMs: 0,
          playing: false,
          phase: "scoring",
        });
        return;
      }
      set({ me, ghost, cursor, toasts, elapsedMs, barAccMs });
    },

    togglePlay: () => {
      const s = get();
      if (s.phase !== "live") return;
      set({ playing: !s.playing });
    },

    setSpeed: (speed) => set((s) => ({ speed, barAccMs: s.barAccMs * (s.speed / speed) })),

    stepBar: () => {
      const s = get();
      if (s.phase !== "live" || !s.setup || !s.me || !s.ghost) return;
      if (s.cursor >= lastBarIndex(s.setup)) return;
      const me = cloneState(s.me);
      const ghost = cloneState(s.ghost);
      const r = revealNext(s, me, ghost);
      set({ me, ghost, cursor: r.cursor, toasts: r.toasts, barAccMs: 0, playing: false });
    },

    setTicket: (patch) => set((s) => ({ ticket: { ...s.ticket, ...patch } })),

    market: (side) => {
      const s = get();
      if (s.phase !== "live" || !s.me || !s.ctx || !s.setup) return;
      const bar = s.cursor;
      const price = s.ctx.candles[bar].close;
      const pos = s.me.position.qty;
      const { sizePct, slPct, tpPct } = s.ticket;
      const long = side === "buy";
      let qty = qtyForPct(s.me, price, sizePct);
      // Reducing or flipping uses the ticket size on top of the existing position.
      if ((long && pos < 0) || (!long && pos > 0)) qty += Math.abs(pos);
      if (qty <= 0) {
        set({ toasts: pushToast(s.toasts, "warn", "Not enough buying power") });
        return;
      }
      const cap = maxQtyAt(s.me, price);
      const opensOrFlips = Math.sign(pos + (long ? qty : -qty)) !== Math.sign(pos) || pos === 0;
      const p = s.setup.precision;
      const stopLoss = slPct ? round(long ? price * (1 - slPct / 100) : price * (1 + slPct / 100), p) : null;
      const takeProfit = tpPct ? round(long ? price * (1 + tpPct / 100) : price * (1 - tpPct / 100), p) : null;
      const fmt = qty.toLocaleString("en-US");
      act(
        {
          type: "market",
          barIndex: bar,
          side,
          qty,
          ...(opensOrFlips ? { stopLoss, takeProfit } : {}),
        },
        `${long ? "Bought" : "Sold"} ${fmt} @ ${price.toFixed(p)}${cap < Math.abs(pos + (long ? qty : -qty)) ? " (capped)" : ""}`,
      );
    },

    closePosition: () => {
      const s = get();
      if (!s.me || s.me.position.qty === 0) return;
      act({ type: "close", barIndex: s.cursor }, "Position closed");
    },

    flatten: () => {
      const s = get();
      if (!s.me) return;
      if (s.me.position.qty === 0) {
        set({ toasts: pushToast(s.toasts, "neutral", "Already flat") });
        return;
      }
      act({ type: "close", barIndex: s.cursor }, "Flattened: all positions closed");
    },

    updateBrackets: (stop, target) => {
      const s = get();
      if (!s.me || s.me.position.qty === 0) return;
      act({ type: "set-brackets", barIndex: s.cursor, stopLoss: stop, takeProfit: target });
      const after = get().me;
      if (after && after.rejections.length === s.me.rejections.length) {
        set({ toasts: pushToast(get().toasts, "neutral", "Brackets updated") });
      }
    },

    endMatch: () => {
      const s = get();
      if (s.phase !== "live" || !s.me || !s.ghost) return;
      const me = cloneState(s.me);
      const ghost = cloneState(s.ghost);
      endInternal(me, ghost);
      set({ me, ghost, phase: "scoring", playing: false, toasts: pushToast(s.toasts, "neutral", "Match ended early") });
    },

    setScoring: () => set({ phase: "scoring" }),
    setResult: (result) => set({ result, phase: "scored" }),
    setError: (error) => set({ error, phase: "error" }),
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  };
});

/* ---------------- Derived selectors ---------------- */

export function markPrice(s: Pick<MatchStore, "ctx" | "cursor">): number {
  return s.ctx?.candles[s.cursor]?.close ?? 0;
}

export function liveEquity(state: MatchState | null, mark: number): number {
  return state ? equityAt(state, mark) : 0;
}

export function atrNow(s: Pick<MatchStore, "ctx" | "cursor">): number {
  return s.ctx ? atrAt(s.ctx.candles, Math.max(1, s.cursor)) : 0;
}
