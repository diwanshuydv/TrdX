"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { getMarket } from "@/lib/market/config";
import { formatMoney, formatNumber, formatPrice, signClass } from "@/lib/market/format";
import { unrealizedPnl } from "@/lib/engine/portfolio";
import { markPrice, useMatchStore } from "@/store/useMatchStore";

type Tab = "position" | "tape" | "trades";

const REASON: Record<string, string> = {
  market: "Market",
  close: "Close",
  stop: "Stop-loss",
  target: "Take-profit",
  "session-end": "Final bell",
};

export function elapsedLabel(time: number, origin: number): string {
  const s = Math.max(0, time - origin);
  const m = Math.floor(s / 60);
  return `T+${String(Math.floor(m / 60)).padStart(1, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function BottomPanel() {
  const [tab, setTab] = useState<Tab>("tape");
  const setup = useMatchStore((s) => s.setup);
  const me = useMatchStore((s) => s.me);
  const mark = useMatchStore(markPrice);
  const closePosition = useMatchStore((s) => s.closePosition);
  const phase = useMatchStore((s) => s.phase);
  if (!setup || !me) return null;
  const m = getMarket(setup.market);
  const money = (v: number, signed = false, d = 0) => formatMoney(v, m.currency, { signed, decimals: d });
  const origin = setup.candles[0].time;
  const p = setup.precision;
  const pos = me.position;
  const unreal = unrealizedPnl(me, mark);

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "position", label: "Positions", count: pos.qty !== 0 ? 1 : 0 },
    { id: "tape", label: "Trade tape", count: me.fills.length },
    { id: "trades", label: "Closed trades", count: me.trades.length },
  ];

  return (
    <section className="flex h-[200px] shrink-0 flex-col border-t border-line lg:h-[210px]" aria-label="Positions and trade log">
      <div role="tablist" className="flex items-center gap-1 border-b border-line px-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "relative h-9 px-3 text-xs font-medium transition-colors",
              tab === t.id ? "text-hi" : "text-lo hover:text-mid",
            )}
          >
            {t.label}
            {t.count ? <span className="num ml-1.5 text-faint">{t.count}</span> : null}
            {tab === t.id && <span className="absolute inset-x-2 bottom-0 h-px bg-hi/70" />}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === "position" &&
          (pos.qty === 0 ? (
            <Empty text="No open positions." />
          ) : (
            <table className="w-full text-xs">
              <Head cols={["Side", "Qty", "Avg", "Mark", "SL", "TP", "Unrealized", ""]} />
              <tbody>
                <tr className="border-b border-line">
                  <td className={cn("px-3 py-2 font-medium", pos.qty > 0 ? "text-profit" : "text-loss")}>{pos.qty > 0 ? "LONG" : "SHORT"}</td>
                  <Num>{formatNumber(Math.abs(pos.qty))}</Num>
                  <Num>{formatPrice(pos.avgPrice, p)}</Num>
                  <Num>{formatPrice(mark, p)}</Num>
                  <Num className="text-loss">{pos.stopLoss !== null ? formatPrice(pos.stopLoss, p) : "—"}</Num>
                  <Num className="text-profit">{pos.takeProfit !== null ? formatPrice(pos.takeProfit, p) : "—"}</Num>
                  <Num className={signClass(unreal)}>{money(unreal, true)}</Num>
                  <td className="px-3 py-1.5 text-right">
                    <button
                      type="button"
                      onClick={closePosition}
                      disabled={phase !== "live"}
                      className="rounded border border-line px-2 py-0.5 text-[11px] text-mid hover:border-line-strong hover:text-hi disabled:opacity-40"
                    >
                      Close
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          ))}

        {tab === "tape" &&
          (me.fills.length === 0 ? (
            <Empty text="Every fill shows up here with its fees and slippage." />
          ) : (
            <table className="w-full text-xs">
              <Head cols={["Time", "Side", "Qty", "Price", "Slippage", "Fees", "Type", "Position"]} />
              <tbody>
                {me.fills
                  .slice()
                  .reverse()
                  .map((f) => (
                    <tr key={f.id} className="border-b border-line last:border-b-0">
                      <Num className="text-lo">{elapsedLabel(f.time, origin)}</Num>
                      <td className={cn("px-3 py-1.5 font-medium", f.side === "buy" ? "text-profit" : "text-loss")}>{f.side.toUpperCase()}</td>
                      <Num>{formatNumber(f.qty)}</Num>
                      <Num>{formatPrice(f.price, p)}</Num>
                      <Num className="text-lo">{money(f.slippageCost, false, 2)}</Num>
                      <Num className="text-lo">{money(f.fees.total, false, 2)}</Num>
                      <td className="px-3 py-1.5 text-lo">{REASON[f.reason]}</td>
                      <Num className="text-mid">{f.positionAfter === 0 ? "Flat" : formatNumber(f.positionAfter)}</Num>
                    </tr>
                  ))}
              </tbody>
            </table>
          ))}

        {tab === "trades" &&
          (me.trades.length === 0 ? (
            <Empty text="Closed round trips appear here with net P&L and R-multiple." />
          ) : (
            <table className="w-full text-xs">
              <Head cols={["#", "Side", "Entry", "Exit", "Max qty", "Net P&L", "R", "Exit"]} />
              <tbody>
                {me.trades
                  .slice()
                  .reverse()
                  .map((t) => (
                    <tr key={t.id} className="border-b border-line last:border-b-0">
                      <Num className="text-lo">{t.id}</Num>
                      <td className={cn("px-3 py-1.5 font-medium", t.direction === "long" ? "text-profit" : "text-loss")}>{t.direction.toUpperCase()}</td>
                      <Num>{formatPrice(t.entryPrice, p)}</Num>
                      <Num>{formatPrice(t.exitPrice, p)}</Num>
                      <Num>{formatNumber(t.maxQty)}</Num>
                      <Num className={signClass(t.netPnl)}>{money(t.netPnl, true)}</Num>
                      <Num className={t.rMultiple !== null ? signClass(t.rMultiple) : "text-faint"}>
                        {t.rMultiple !== null ? `${t.rMultiple >= 0 ? "+" : ""}${t.rMultiple.toFixed(2)}R` : "—"}
                      </Num>
                      <td className="px-3 py-1.5 text-lo">{REASON[t.exitReason]}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          ))}
      </div>
    </section>
  );
}

function Head({ cols }: { cols: string[] }) {
  return (
    <thead className="sticky top-0 bg-canvas">
      <tr className="border-b border-line">
        {cols.map((c, i) => (
          <th key={`${c}-${i}`} className="px-3 py-1.5 text-left text-[10px] font-medium uppercase tracking-[0.1em] text-lo">
            {c}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function Num({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn("num px-3 py-1.5 text-hi", className)}>{children}</td>;
}

function Empty({ text }: { text: string }) {
  return <p className="px-4 py-6 text-xs text-lo">{text}</p>;
}
