"use client";

import { useEffect, useRef } from "react";
import { CandleChart, type CandleChartHandle, type ChartMarker, type ChartPriceLine } from "@/components/charts/CandleChart";
import { formatPrice, formatPct } from "@/lib/market/format";
import { cn } from "@/lib/cn";
import type { Fill, MatchState } from "@/lib/types/domain";
import { useMatchStore } from "@/store/useMatchStore";

function markersFrom(state: MatchState): ChartMarker[] {
  const out: ChartMarker[] = [];
  // Walk fills with the trade list to colour exits by outcome.
  let tradeIdx = 0;
  for (const f of state.fills) {
    const entry = f.reason === "market" && f.positionAfter !== 0 && Math.sign(f.positionAfter) === (f.side === "buy" ? 1 : -1);
    if (entry) {
      out.push({ id: `f${f.id}`, time: f.time, kind: f.side === "buy" ? "buy" : "sell", text: f.side === "buy" ? "B" : "S" });
      continue;
    }
    const t = state.trades.find((tr, i) => i >= tradeIdx && tr.exitBar === f.barIndex);
    if (t) tradeIdx = state.trades.indexOf(t) + 1;
    out.push(exitMarker(f, t ? t.netPnl : 0));
  }
  return out;
}

function exitMarker(f: Fill, pnl: number): ChartMarker {
  if (f.reason === "stop") return { id: `f${f.id}`, time: f.time, kind: "stop", text: "SL" };
  return {
    id: `f${f.id}`,
    time: f.time,
    kind: pnl >= 0 ? "exit-profit" : "exit-loss",
    text: f.reason === "target" ? "TP" : f.reason === "session-end" ? "BELL" : "X",
  };
}

export function ChartPanel() {
  const chartRef = useRef<CandleChartHandle | null>(null);
  const shown = useRef(-1);
  const setup = useMatchStore((s) => s.setup);
  const cursor = useMatchStore((s) => s.cursor);
  const me = useMatchStore((s) => s.me);
  const ready = useRef(false);

  // Initial data + streaming bars.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !setup) return;
    if (!ready.current || shown.current > cursor) {
      chart.setData(setup.candles.slice(0, cursor + 1));
      chart.scrollToRealTime();
      shown.current = cursor;
      ready.current = true;
      return;
    }
    for (let i = shown.current + 1; i <= cursor; i++) chart.update(setup.candles[i]);
    shown.current = cursor;
  }, [setup, cursor]);

  // Markers and bracket lines follow the book.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !me) return;
    chart.setMarkers(markersFrom(me));
    const p = me.position;
    const lines: ChartPriceLine[] = [];
    if (p.qty !== 0) {
      lines.push({ id: "entry", kind: "entry", price: p.avgPrice, title: p.qty > 0 ? "LONG" : "SHORT" });
      if (p.stopLoss !== null) lines.push({ id: "sl", kind: "stop", price: p.stopLoss });
      if (p.takeProfit !== null) lines.push({ id: "tp", kind: "target", price: p.takeProfit });
    }
    chart.setPriceLines(lines);
  }, [me]);

  if (!setup) return null;
  const c = setup.candles[cursor];
  const prev = setup.candles[Math.max(0, cursor - 1)];
  const chg = prev ? ((c.close - prev.close) / prev.close) * 100 : 0;
  const p = setup.precision;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="pointer-events-none absolute top-2 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
        <span className="font-medium text-mid">{setup.maskedLabel}</span>
        <span className="text-lo">1m</span>
        {(["open", "high", "low", "close"] as const).map((k) => (
          <span key={k} className="num text-lo">
            {k[0].toUpperCase()} <span className="text-mid">{formatPrice(c[k], p)}</span>
          </span>
        ))}
        <span className={cn("num", chg >= 0 ? "text-profit" : "text-loss")}>{formatPct(chg)}</span>
      </div>
      <div className="min-h-[280px] flex-1">
        <CandleChart
          ref={chartRef}
          onReady={() => {
            ready.current = false;
            shown.current = -1;
            const s = useMatchStore.getState();
            if (s.setup && chartRef.current) {
              chartRef.current.setData(s.setup.candles.slice(0, s.cursor + 1));
              shown.current = s.cursor;
              ready.current = true;
              if (s.me) chartRef.current.setMarkers(markersFrom(s.me));
            }
          }}
          precision={p}
          timeOrigin={setup.candles[0].time}
          rightOffset={10}
          barSpacing={8}
        />
      </div>
    </div>
  );
}
