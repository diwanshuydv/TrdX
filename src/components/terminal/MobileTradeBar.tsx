"use client";

import { ArrowDownRight, ArrowUpRight, OctagonX } from "lucide-react";
import { cn } from "@/lib/cn";
import { unrealizedPnl } from "@/lib/engine/portfolio";
import { getMarket } from "@/lib/market/config";
import { formatMoney, signClass } from "@/lib/market/format";
import { markPrice, useMatchStore } from "@/store/useMatchStore";

/** Thumb-reach order bar for phones; the full ticket stays in the scrolling panel. */
export function MobileTradeBar() {
  const setup = useMatchStore((s) => s.setup);
  const me = useMatchStore((s) => s.me);
  const phase = useMatchStore((s) => s.phase);
  const market = useMatchStore((s) => s.market);
  const flatten = useMatchStore((s) => s.flatten);
  const mark = useMatchStore(markPrice);
  if (!setup || !me || phase !== "live") return null;
  const unreal = unrealizedPnl(me, mark);
  const currency = getMarket(setup.market).currency;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-line bg-surface/95 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      <button
        type="button"
        onClick={() => market("buy")}
        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-profit text-sm font-semibold text-[#04140E] active:scale-[0.98]"
      >
        <ArrowUpRight className="size-4" />
        Buy
      </button>
      <button
        type="button"
        onClick={() => market("sell")}
        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-loss text-sm font-semibold text-white active:scale-[0.98]"
      >
        <ArrowDownRight className="size-4" />
        Sell
      </button>
      <div className="flex min-w-[84px] flex-col items-end px-1">
        <span className="text-[9px] uppercase tracking-[0.1em] text-lo">{me.position.qty === 0 ? "Flat" : "Open P&L"}</span>
        <span className={cn("num text-xs font-medium", signClass(unreal))}>{formatMoney(unreal, currency, { signed: true })}</span>
      </div>
      <button
        type="button"
        onClick={flatten}
        aria-label="Flatten all positions"
        className="flex size-11 items-center justify-center rounded-lg border border-loss/30 text-loss"
      >
        <OctagonX className="size-4" />
      </button>
    </div>
  );
}
