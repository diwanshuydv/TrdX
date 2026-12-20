"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight, EyeOff, RotateCcw, Swords, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CandleChart, type CandleChartHandle, type ChartMarker, type ChartPriceLine } from "@/components/charts/CandleChart";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Kbd } from "@/components/ui/misc";
import { NumberFlash } from "@/components/ui/NumberFlash";
import { cn } from "@/lib/cn";
import { fade, spring } from "@/lib/design/motion";
import { atrAt } from "@/lib/engine/generator";
import {
  applyAction,
  computeStats,
  createMatch,
  equityAt,
  finishMatch,
  processBar,
  qtyForPct,
  type EngineContext,
} from "@/lib/engine/portfolio";
import { getMarket } from "@/lib/market/config";
import { formatClock, formatMoney, formatPct, formatPrice, signClass } from "@/lib/market/format";
import type { Candle, Fill, MarketMode, MatchConfig, MatchState } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

export interface PreviewData {
  candles: Candle[];
  label: string;
  precision: number;
}

const PREFILL = 48;
const SESSION_BARS = 140;
const TICKS_PER_BAR = 4;
const TICK_MS = 65;
const SIZE_PCT = 0.5;
const RIVAL_ELO = 1312;

type Status = "running" | "done";

interface View {
  status: Status;
  bar: number;
  mark: number;
  equity: number;
  pnl: number;
  qty: number;
  avgPrice: number;
  rivalPnl: number;
  lastFill: Fill | null;
  fees: number;
}

function matchConfig(mode: MarketMode): MatchConfig {
  const m = getMarket(mode);
  return {
    market: mode,
    assetClass: mode === "india" ? "index-future" : "fx",
    startingCapital: m.startingCapital,
    maxLeverage: m.maxLeverage,
    minTrades: m.minTradesBlitz,
  };
}

/** Price of a partially formed bar at sub-tick `k` (1…TICKS_PER_BAR). */
function partialBar(c: Candle, k: number): Candle {
  const bull = c.close >= c.open;
  const path = bull ? [c.open, c.low, c.high, c.close] : [c.open, c.high, c.low, c.close];
  const points =
    k >= TICKS_PER_BAR
      ? path
      : k === 3
        ? [path[0], path[1], path[2], (path[2] + c.close) / 2]
        : path.slice(0, k + 1);
  const price = points[points.length - 1];
  return {
    time: c.time,
    open: c.open,
    high: Math.max(...points),
    low: Math.min(...points),
    close: price,
    volume: Math.round((c.volume * k) / TICKS_PER_BAR),
  };
}

function sma(candles: Candle[], end: number, n: number): number {
  let s = 0;
  for (let i = end - n + 1; i <= end; i++) s += candles[Math.max(0, i)].close;
  return s / n;
}

/** Deterministic rival: an 8/21 moving-average crossover trader. */
function rivalStep(state: MatchState, ctx: EngineContext, bar: number) {
  if (bar < 22) return;
  const f0 = sma(ctx.candles, bar, 8);
  const s0 = sma(ctx.candles, bar, 21);
  const f1 = sma(ctx.candles, bar - 1, 8);
  const s1 = sma(ctx.candles, bar - 1, 21);
  const crossUp = f1 <= s1 && f0 > s0;
  const crossDown = f1 >= s1 && f0 < s0;
  if (!crossUp && !crossDown) return;
  const price = ctx.candles[bar].close;
  if (state.position.qty !== 0) applyAction(state, ctx, { type: "close", barIndex: bar });
  const qty = qtyForPct(state, price, 0.4);
  if (qty > 0) applyAction(state, ctx, { type: "market", barIndex: bar, side: crossUp ? "buy" : "sell", qty });
}

export function MiniReplay({ previews }: { previews: Record<MarketMode, PreviewData> }) {
  const mode = useAppStore((s) => s.mode);
  const preview = previews[mode];
  const market = getMarket(mode);
  const money = useCallback(
    (v: number, signed = false) => formatMoney(v, market.currency, { signed, decimals: 0 }),
    [market.currency],
  );

  const chartRef = useRef<CandleChartHandle | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const engine = useRef<{ me: MatchState; rival: MatchState; ctx: EngineContext; bar: number; sub: number } | null>(null);
  const markers = useRef<ChartMarker[]>([]);
  const visible = useRef(true);
  const endBar = Math.min(preview.candles.length - 1, PREFILL + SESSION_BARS);

  const [runId, setRunId] = useState(0);
  const [chartReady, setChartReady] = useState(0);
  const [view, setView] = useState<View>(() => ({
    status: "running",
    bar: PREFILL - 1,
    mark: preview.candles[PREFILL - 1]?.close ?? 0,
    equity: market.startingCapital,
    pnl: 0,
    qty: 0,
    avgPrice: 0,
    rivalPnl: 0,
    lastFill: null,
    fees: 0,
  }));

  const syncLines = useCallback(() => {
    const e = engine.current;
    const chart = chartRef.current;
    if (!e || !chart) return;
    const p = e.me.position;
    const lines: ChartPriceLine[] = [];
    if (p.qty !== 0) {
      lines.push({ id: "entry", kind: "entry", price: p.avgPrice, title: p.qty > 0 ? "LONG" : "SHORT" });
      if (p.stopLoss !== null) lines.push({ id: "sl", kind: "stop", price: p.stopLoss });
      if (p.takeProfit !== null) lines.push({ id: "tp", kind: "target", price: p.takeProfit });
    }
    chart.setPriceLines(lines);
  }, []);

  const recordFills = useCallback((fromIndex: number) => {
    const e = engine.current;
    if (!e) return null;
    const fills = e.me.fills.slice(fromIndex);
    for (const f of fills) {
      const isEntry = f.reason === "market" && f.positionAfter !== 0;
      let kind: ChartMarker["kind"];
      if (isEntry) kind = f.side === "buy" ? "buy" : "sell";
      else if (f.reason === "stop") kind = "stop";
      else {
        const t = e.me.trades[e.me.trades.length - 1];
        kind = t && t.netPnl >= 0 ? "exit-profit" : "exit-loss";
      }
      markers.current.push({
        id: `f${f.id}`,
        time: f.time,
        kind,
        text: isEntry ? (f.side === "buy" ? "B" : "S") : f.reason === "target" ? "TP" : f.reason === "stop" ? "SL" : "X",
      });
    }
    if (fills.length) chartRef.current?.setMarkers(markers.current);
    return fills.length ? fills[fills.length - 1] : null;
  }, []);

  // (Re)start a session whenever the market, the run or the chart instance changes.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const candles = preview.candles;
    const ctx: EngineContext = { candles, symbol: mode === "india" ? "NIFTY" : "GBPUSD" };
    const cfg = matchConfig(mode);
    const me = createMatch(cfg);
    const rival = createMatch(cfg);
    for (let b = 0; b < PREFILL; b++) {
      processBar(me, ctx, b);
      processBar(rival, ctx, b);
    }
    engine.current = { me, rival, ctx, bar: PREFILL, sub: 0 };
    markers.current = [];
    chart.setData(candles.slice(0, PREFILL));
    chart.setMarkers([]);
    chart.setPriceLines([]);
    chart.scrollToRealTime();
    const last = candles[PREFILL - 1];
    setView({
      status: "running",
      bar: PREFILL - 1,
      mark: last.close,
      equity: cfg.startingCapital,
      pnl: 0,
      qty: 0,
      avgPrice: 0,
      rivalPnl: 0,
      lastFill: null,
      fees: 0,
    });

    const id = window.setInterval(() => {
      const e = engine.current;
      if (!e || !visible.current || document.hidden) return;
      if (e.bar > endBar) return;
      e.sub += 1;
      const c = candles[e.bar];
      const partial = partialBar(c, e.sub);
      chart.update(partial);

      let lastFill: Fill | null = null;
      if (e.sub >= TICKS_PER_BAR) {
        const before = e.me.fills.length;
        processBar(e.me, ctx, e.bar);
        processBar(e.rival, ctx, e.bar);
        rivalStep(e.rival, ctx, e.bar);
        lastFill = recordFills(before);
        if (lastFill) syncLines();
        e.bar += 1;
        e.sub = 0;
      }

      const mark = partial.close;
      const done = e.bar > endBar;
      if (done) {
        const before = e.me.fills.length;
        finishMatch(e.me, ctx);
        finishMatch(e.rival, ctx);
        lastFill = recordFills(before) ?? lastFill;
        syncLines();
      }
      const equity = done ? computeStats(e.me).endingEquity : equityAt(e.me, mark);
      const rivalEquity = done ? computeStats(e.rival).endingEquity : equityAt(e.rival, mark);
      setView((v) => ({
        status: done ? "done" : "running",
        bar: e.bar - 1,
        mark,
        equity,
        pnl: equity - cfg.startingCapital,
        qty: e.me.position.qty,
        avgPrice: e.me.position.avgPrice,
        rivalPnl: rivalEquity - cfg.startingCapital,
        lastFill: lastFill ?? v.lastFill,
        fees: e.me.feesPaid,
      }));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [mode, preview, runId, chartReady, endBar, recordFills, syncLines]);

  // Pause streaming while the preview is off-screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const trade = useCallback(
    (side: "buy" | "sell") => {
      const e = engine.current;
      if (!e || e.me.finished) return;
      const bar = e.me.barIndex;
      const price = e.ctx.candles[bar].close;
      const atr = atrAt(e.ctx.candles, bar);
      const pos = e.me.position.qty;
      // Opposite click while in a trade flips the position.
      if ((side === "buy" && pos > 0) || (side === "sell" && pos < 0)) return;
      const before = e.me.fills.length;
      if (pos !== 0) applyAction(e.me, e.ctx, { type: "close", barIndex: bar });
      const qty = qtyForPct(e.me, price, SIZE_PCT);
      const long = side === "buy";
      applyAction(e.me, e.ctx, {
        type: "market",
        barIndex: bar,
        side,
        qty,
        stopLoss: Number((long ? price - 1.6 * atr : price + 1.6 * atr).toFixed(2)),
        takeProfit: Number((long ? price + 3.2 * atr : price - 3.2 * atr).toFixed(2)),
      });
      const fill = recordFills(before);
      syncLines();
      setView((v) => ({
        ...v,
        qty: e.me.position.qty,
        avgPrice: e.me.position.avgPrice,
        lastFill: fill ?? v.lastFill,
        fees: e.me.feesPaid,
        equity: equityAt(e.me, v.mark),
        pnl: equityAt(e.me, v.mark) - e.me.config.startingCapital,
      }));
    },
    [recordFills, syncLines],
  );

  const close = useCallback(() => {
    const e = engine.current;
    if (!e || e.me.finished || e.me.position.qty === 0) return;
    const before = e.me.fills.length;
    applyAction(e.me, e.ctx, { type: "close", barIndex: e.me.barIndex });
    const fill = recordFills(before);
    syncLines();
    setView((v) => ({
      ...v,
      qty: 0,
      avgPrice: 0,
      lastFill: fill ?? v.lastFill,
      fees: e.me.feesPaid,
      equity: equityAt(e.me, v.mark),
      pnl: equityAt(e.me, v.mark) - e.me.config.startingCapital,
    }));
  }, [recordFills, syncLines]);

  const remaining = Math.max(0, (endBar - view.bar) * TICKS_PER_BAR * TICK_MS) / 1000;
  const progress = Math.min(1, Math.max(0, (view.bar - PREFILL + 1) / (endBar - PREFILL + 1)));
  const unreal = view.qty !== 0 ? view.qty * (view.mark - view.avgPrice) : 0;
  const pnlPct = (view.pnl / market.startingCapital) * 100;
  const rivalPct = (view.rivalPnl / market.startingCapital) * 100;
  const span = Math.max(0.5, Math.abs(pnlPct), Math.abs(rivalPct));
  const won = view.pnl > view.rivalPnl;

  return (
    <div
      ref={rootRef}
      className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
      aria-label="Interactive blind replay preview"
    >
      {/* HUD */}
      <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5 sm:gap-3">
        <Badge tone="live" dot>
          LIVE
        </Badge>
        <span className="num truncate text-xs text-mid">{preview.label}</span>
        <span className="hidden items-center gap-1 text-xs text-lo sm:inline-flex">
          <EyeOff className="size-3" />
          Asset hidden
        </span>
        <div className="ml-auto flex items-center gap-3">
          <span className="num hidden text-xs text-lo sm:inline">1m · 4x</span>
          <span className="num rounded-md border border-line bg-surface-2 px-2 py-0.5 text-[13px] font-medium text-hi">
            {formatClock(remaining)}
          </span>
        </div>
      </div>
      <div className="h-0.5 w-full bg-white/[0.04]">
        <motion.div className="h-full bg-hi/60" style={{ width: `${progress * 100}%` }} />
      </div>

      {/* Chart */}
      <div className="relative h-[260px] sm:h-[300px]">
        <CandleChart
          ref={chartRef}
          onReady={() => setChartReady((n) => n + 1)}
          precision={preview.precision}
          timeOrigin={preview.candles[0]?.time}
          rightOffset={8}
          barSpacing={6}
        />
        <AnimatePresence>
          {view.status === "done" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={fade}
              className="absolute inset-0 z-10 flex items-center justify-center bg-canvas/70 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.96, y: 8 }}
                animate={{ scale: 1, y: 0 }}
                transition={spring}
                className="mx-4 flex w-full max-w-xs flex-col items-center gap-3 rounded-xl border border-line-strong bg-surface-2 p-5 text-center shadow-pop"
              >
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-lo">Final bell</span>
                <span className={cn("num text-2xl font-semibold", signClass(view.pnl))}>{money(view.pnl, true)}</span>
                <span className="text-sm text-mid">
                  {view.lastFill === null
                    ? "No trades placed. The arena rewards action."
                    : won
                      ? "You beat the rival ghost."
                      : "The rival ghost edged you this time."}
                </span>
                <div className="mt-1 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setRunId((n) => n + 1)}>
                    <RotateCcw className="size-3.5" />
                    Run it back
                  </Button>
                  <ButtonLink size="sm" href="/arena">
                    <Swords className="size-3.5" />
                    Full battle
                  </ButtonLink>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Rival race */}
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1.5 border-t border-line px-3.5 py-2.5 text-[11px]">
        <span className="text-mid">You</span>
        <RaceBar pct={pnlPct} span={span} />
        <span className={cn("num w-16 text-right", signClass(pnlPct))}>{formatPct(pnlPct)}</span>
        <span className="text-lo">
          Rival <span className="num">{RIVAL_ELO}</span>
        </span>
        <RaceBar pct={rivalPct} span={span} muted />
        <span className={cn("num w-16 text-right", signClass(rivalPct))}>{formatPct(rivalPct)}</span>
      </div>

      {/* Execution */}
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/40 px-3.5 py-3">
        <Button
          size="sm"
          variant="profit"
          onClick={() => trade("buy")}
          disabled={view.status === "done" || view.qty > 0}
          aria-label="Buy (go long)"
        >
          <ArrowUpRight className="size-4" />
          Long
        </Button>
        <Button
          size="sm"
          variant="loss"
          onClick={() => trade("sell")}
          disabled={view.status === "done" || view.qty < 0}
          aria-label="Sell (go short)"
        >
          <ArrowDownRight className="size-4" />
          Short
        </Button>
        <Button size="sm" variant="secondary" onClick={close} disabled={view.qty === 0 || view.status === "done"}>
          <X className="size-3.5" />
          Close
        </Button>
        <div className="ml-auto flex items-baseline gap-4 text-right">
          <div className="hidden flex-col sm:flex">
            <span className="text-[10px] uppercase tracking-[0.1em] text-lo">Last</span>
            <span className="num text-[13px] text-hi">{formatPrice(view.mark, preview.precision)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.1em] text-lo">
              {view.qty === 0 ? "Flat" : view.qty > 0 ? "Long · open P&L" : "Short · open P&L"}
            </span>
            <NumberFlash value={Math.round(unreal)} className={cn("text-[13px] font-medium", signClass(unreal))}>
              {money(unreal, true)}
            </NumberFlash>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.1em] text-lo">Net P&L</span>
            <NumberFlash value={Math.round(view.pnl)} className={cn("text-[13px] font-medium", signClass(view.pnl))}>
              {money(view.pnl, true)}
            </NumberFlash>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-line px-3.5 py-2 text-[11px] text-lo">
        <span>
          {market.hero.capitalLabel}
          {view.fees > 0 && (
            <>
              {" · "}
              <span className="num">fees {money(view.fees)}</span>
            </>
          )}
        </span>
        <span className="hidden items-center gap-1.5 sm:inline-flex">
          Auto SL/TP at 1.6× / 3.2× ATR
          <Kbd>B</Kbd>
          <Kbd>S</Kbd>
          in full terminal
        </span>
      </div>
    </div>
  );
}

function RaceBar({ pct, span, muted = false }: { pct: number; span: number; muted?: boolean }) {
  const w = Math.min(50, (Math.abs(pct) / span) * 50);
  return (
    <div className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
      <div aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
      <motion.div
        className={cn(
          "absolute inset-y-0 rounded-full",
          pct >= 0 ? "left-1/2 bg-profit" : "right-1/2 bg-loss",
          muted && "opacity-45",
        )}
        animate={{ width: `${w}%` }}
        transition={{ type: "spring", stiffness: 200, damping: 30 }}
      />
    </div>
  );
}
