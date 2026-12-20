"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight, OctagonX, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Kbd, Tooltip } from "@/components/ui/misc";
import { NumberFlash } from "@/components/ui/NumberFlash";
import { cn } from "@/lib/cn";
import { fade } from "@/lib/design/motion";
import { equityAt, maxQtyAt, qtyForPct, unrealizedPnl } from "@/lib/engine/portfolio";
import { getMarket } from "@/lib/market/config";
import { formatMoney, formatNumber, formatPct, formatPrice, signClass } from "@/lib/market/format";
import type { FeeBreakdown } from "@/lib/types/domain";
import { markPrice, useMatchStore } from "@/store/useMatchStore";

const SIZE_PRESETS = [0.1, 0.25, 0.5, 1] as const;
const SL_CHIPS = [0.25, 0.5, 1, 2];
const TP_CHIPS = [0.5, 1, 2, 4];
const DD_LIMIT = 6;

export function ExecutionPanel() {
  const setup = useMatchStore((s) => s.setup);
  const me = useMatchStore((s) => s.me);
  const phase = useMatchStore((s) => s.phase);
  const ticket = useMatchStore((s) => s.ticket);
  const setTicket = useMatchStore((s) => s.setTicket);
  const market = useMatchStore((s) => s.market);
  const closePosition = useMatchStore((s) => s.closePosition);
  const flatten = useMatchStore((s) => s.flatten);
  const mark = useMatchStore(markPrice);
  if (!setup || !me) return null;

  const m = getMarket(setup.market);
  const money = (v: number, signed = false, decimals = 0) => formatMoney(v, m.currency, { signed, decimals });
  const p = setup.precision;
  const live = phase === "live";
  const equity = equityAt(me, mark);
  const net = equity - me.config.startingCapital;
  const netPct = (net / me.config.startingCapital) * 100;
  const unreal = unrealizedPnl(me, mark);
  const realized = me.realizedPnl - me.feesPaid;
  const qty = qtyForPct(me, mark, ticket.sizePct);
  const notional = qty * mark;
  const usedLev = Math.abs(me.position.qty * mark) / Math.max(1, equity);
  const curDD = me.peakEquity > 0 ? Math.max(0, ((me.peakEquity - equity) / me.peakEquity) * 100) : 0;
  const pos = me.position;

  return (
    <aside className="flex min-h-0 flex-col overflow-y-auto border-line lg:border-l" aria-label="Order entry and risk">
      {/* Account */}
      <section className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-line p-4">
        <div className="col-span-2 flex items-end justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-lo">Equity</span>
            <NumberFlash value={Math.round(equity)} className="text-xl font-semibold text-hi">
              {money(equity)}
            </NumberFlash>
          </div>
          <span className={cn("num rounded-md px-2 py-0.5 text-sm font-medium", net >= 0 ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss")}>
            {formatPct(netPct)}
          </span>
        </div>
        <Metric label="Unrealized" value={money(unreal, true)} tone={unreal} flash={Math.round(unreal)} />
        <Metric label="Realized (net)" value={money(realized, true)} tone={realized} />
        <Metric label="Fees + slippage" value={money(me.feesPaid + me.slippagePaid)} />
        <Metric label="Leverage used" value={`${usedLev.toFixed(2)}× / ${m.maxLeverage}×`} />
      </section>

      {/* Drawdown */}
      <section className="border-b border-line px-4 py-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="text-lo">Max drawdown</span>
          <span className="num text-mid">
            now {curDD.toFixed(2)}% · max <span className={me.maxDrawdownPct > DD_LIMIT ? "text-loss" : "text-hi"}>{me.maxDrawdownPct.toFixed(2)}%</span>
          </span>
        </div>
        <div className="relative h-2 overflow-hidden rounded-full bg-white/[0.05]">
          <motion.div
            className={cn("absolute inset-y-0 left-0 rounded-full", me.maxDrawdownPct > DD_LIMIT * 0.66 ? "bg-loss" : me.maxDrawdownPct > DD_LIMIT * 0.33 ? "bg-gold" : "bg-profit")}
            animate={{ width: `${Math.min(100, (me.maxDrawdownPct / DD_LIMIT) * 100)}%` }}
            transition={{ type: "spring", stiffness: 200, damping: 30 }}
          />
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full bg-white/30"
            animate={{ width: `${Math.min(100, (curDD / DD_LIMIT) * 100)}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-faint">
          <span>0%</span>
          <span>Score penalty grows past 1.5%</span>
          <span>{DD_LIMIT}%</span>
        </div>
      </section>

      {/* Ticket */}
      <section className="flex flex-col gap-4 border-b border-line p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Size</span>
            <span className="num text-[11px] text-lo">
              {formatNumber(qty)} units · {money(notional, false)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Position size">
            {SIZE_PRESETS.map((s, i) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={ticket.sizePct === s}
                onClick={() => setTicket({ sizePct: s })}
                className={cn(
                  "num flex h-8 items-center justify-center gap-1 rounded-md border text-xs transition-colors",
                  ticket.sizePct === s ? "border-line-strong bg-surface-3 text-hi" : "border-line text-lo hover:text-mid",
                )}
              >
                {s * 100}%
                <span className="hidden text-[9px] text-faint xl:inline">{i + 1}</span>
              </button>
            ))}
          </div>
          <p className="text-[10px] leading-snug text-faint">
            % of buying power (equity × {m.maxLeverage}× leverage cap). Max {formatNumber(maxQtyAt(me, mark))} units.
          </p>
        </div>

        <BracketField
          label="Stop-loss"
          value={ticket.slPct}
          onChange={(v) => setTicket({ slPct: v })}
          chips={SL_CHIPS}
          mark={mark}
          precision={p}
          kind="sl"
        />
        <BracketField
          label="Take-profit"
          value={ticket.tpPct}
          onChange={(v) => setTicket({ tpPct: v })}
          chips={TP_CHIPS}
          mark={mark}
          precision={p}
          kind="tp"
        />

        <div className="grid grid-cols-2 gap-2">
          <Button variant="profit" size="lg" disabled={!live} onClick={() => market("buy")} className="flex-col gap-0 py-1.5 leading-tight">
            <span className="flex items-center gap-1.5">
              <ArrowUpRight className="size-4" />
              Buy / Long
            </span>
            <span className="num text-[11px] font-normal opacity-80">{formatPrice(mark, p)} · B</span>
          </Button>
          <Button variant="loss" size="lg" disabled={!live} onClick={() => market("sell")} className="flex-col gap-0 py-1.5 leading-tight">
            <span className="flex items-center gap-1.5">
              <ArrowDownRight className="size-4" />
              Sell / Short
            </span>
            <span className="num text-[11px] font-normal opacity-80">{formatPrice(mark, p)} · S</span>
          </Button>
        </div>
        <p className="text-[10px] leading-snug text-faint">
          Market orders fill at the last printed close, plus modelled slippage. Selling while long reverses the position.
        </p>
      </section>

      {/* Position */}
      <section className="flex flex-col gap-3 border-b border-line p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Open position</span>
          <Tooltip content={<>Panic button: close everything <Kbd>F</Kbd></>}>
            <button
              type="button"
              onClick={flatten}
              disabled={!live}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-loss/30 px-2 text-[11px] font-medium text-loss transition-colors hover:bg-loss-soft disabled:opacity-40"
            >
              <OctagonX className="size-3.5" />
              Flatten all
            </button>
          </Tooltip>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          {pos.qty === 0 ? (
            <motion.p key="flat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade} className="text-xs text-lo">
              Flat. Press <Kbd>B</Kbd> or <Kbd>S</Kbd> to enter.
            </motion.p>
          ) : (
            <motion.div key={`pos-${pos.openedBar}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={fade} className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-semibold", pos.qty > 0 ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss")}>
                  {pos.qty > 0 ? "LONG" : "SHORT"} {formatNumber(Math.abs(pos.qty))}
                </span>
                <NumberFlash value={Math.round(unreal)} className={cn("text-sm font-medium", signClass(unreal))}>
                  {money(unreal, true)}
                </NumberFlash>
              </div>
              <div className="num grid grid-cols-2 gap-1 text-[11px] text-lo">
                <span>Avg {formatPrice(pos.avgPrice, p)}</span>
                <span className="text-right">Mark {formatPrice(mark, p)}</span>
              </div>
              <BracketEditor key={`${pos.openedBar}-${pos.stopLoss}-${pos.takeProfit}`} precision={p} />
              <Button size="sm" variant="secondary" onClick={closePosition} disabled={!live}>
                <X className="size-3.5" />
                Close position <Kbd className="ml-1">X</Kbd>
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <FeeLedger currency={m.currency} market={setup.market} />
    </aside>
  );
}

function Metric({ label, value, tone, flash }: { label: string; value: string; tone?: number; flash?: number }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-lo">{label}</span>
      {flash !== undefined ? (
        <NumberFlash value={flash} className={cn("text-[13px]", tone !== undefined ? signClass(tone) : "text-hi")}>
          {value}
        </NumberFlash>
      ) : (
        <span className={cn("num text-[13px]", tone !== undefined ? signClass(tone) : "text-hi")}>{value}</span>
      )}
    </div>
  );
}

function BracketField({
  label,
  value,
  onChange,
  chips,
  mark,
  precision,
  kind,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  chips: number[];
  mark: number;
  precision: number;
  kind: "sl" | "tp";
}) {
  const on = value !== null;
  const d = (value ?? 0) / 100;
  const longPx = kind === "sl" ? mark * (1 - d) : mark * (1 + d);
  const shortPx = kind === "sl" ? mark * (1 + d) : mark * (1 - d);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-lo">
          <input
            type="checkbox"
            checked={on}
            onChange={(e) => onChange(e.target.checked ? chips[1] : null)}
            className="size-3.5 accent-[#10B981]"
          />
          {label}
        </label>
        {on && (
          <span className="num text-[10px] text-faint">
            L {formatPrice(longPx, precision)} · S {formatPrice(shortPx, precision)}
          </span>
        )}
      </div>
      <div className={cn("flex items-center gap-1.5", !on && "pointer-events-none opacity-40")}>
        <div className="relative w-20">
          <input
            type="number"
            inputMode="decimal"
            min={0.05}
            step={0.05}
            value={value ?? ""}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange(Number.isFinite(v) && v > 0 ? v : null);
            }}
            aria-label={`${label} distance in percent`}
            className="num h-7 w-full rounded-md border border-line bg-canvas pr-5 pl-2 text-xs text-hi outline-none focus:border-line-strong"
          />
          <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[10px] text-lo">%</span>
        </div>
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={cn(
              "num h-7 flex-1 rounded-md border text-[11px] transition-colors",
              value === c ? (kind === "sl" ? "border-loss/40 text-loss" : "border-profit/40 text-profit") : "border-line text-lo hover:text-mid",
            )}
          >
            {c}%
          </button>
        ))}
      </div>
    </div>
  );
}

function BracketEditor({ precision }: { precision: number }) {
  const me = useMatchStore((s) => s.me);
  const updateBrackets = useMatchStore((s) => s.updateBrackets);
  const [sl, setSl] = useState(me?.position.stopLoss?.toFixed(precision) ?? "");
  const [tp, setTp] = useState(me?.position.takeProfit?.toFixed(precision) ?? "");
  if (!me) return null;
  const parse = (v: string) => {
    const n = Number(v);
    return v.trim() === "" || !Number.isFinite(n) || n <= 0 ? null : n;
  };
  const dirty =
    parse(sl) !== me.position.stopLoss || parse(tp) !== me.position.takeProfit;
  return (
    <form
      className="grid grid-cols-[1fr_1fr_auto] items-end gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        updateBrackets(parse(sl), parse(tp));
      }}
    >
      <label className="flex flex-col gap-1 text-[10px] text-loss">
        SL price
        <input
          value={sl}
          onChange={(e) => setSl(e.target.value)}
          inputMode="decimal"
          placeholder="none"
          className="num h-7 rounded-md border border-line bg-canvas px-2 text-xs text-hi outline-none focus:border-loss/40"
        />
      </label>
      <label className="flex flex-col gap-1 text-[10px] text-profit">
        TP price
        <input
          value={tp}
          onChange={(e) => setTp(e.target.value)}
          inputMode="decimal"
          placeholder="none"
          className="num h-7 rounded-md border border-line bg-canvas px-2 text-xs text-hi outline-none focus:border-profit/40"
        />
      </label>
      <button
        type="submit"
        disabled={!dirty}
        className="h-7 rounded-md border border-line px-2 text-[11px] text-mid hover:border-line-strong hover:text-hi disabled:opacity-40"
      >
        Update
      </button>
    </form>
  );
}

const FEE_LABELS: Record<keyof Omit<FeeBreakdown, "total">, string> = {
  brokerage: "Brokerage",
  stt: "STT",
  exchange: "Exchange txn",
  sebi: "SEBI fee",
  gst: "GST (18%)",
  stamp: "Stamp duty",
  spread: "Spread",
  commission: "Commission",
};

function FeeLedger({ currency, market }: { currency: "INR" | "USD"; market: "india" | "global" }) {
  const me = useMatchStore((s) => s.me);
  if (!me) return null;
  const totals: Record<string, number> = {};
  for (const f of me.fills) {
    for (const k of Object.keys(FEE_LABELS) as (keyof typeof FEE_LABELS)[]) totals[k] = (totals[k] ?? 0) + f.fees[k];
  }
  const keys = (market === "india"
    ? ["brokerage", "stt", "exchange", "sebi", "gst", "stamp"]
    : ["spread", "commission"]) as (keyof typeof FEE_LABELS)[];
  const last = me.fills[me.fills.length - 1];
  return (
    <section className="flex flex-col gap-2 p-4">
      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Cost ledger</span>
      <ul className="flex flex-col gap-1 text-[11px]">
        {keys.map((k) => (
          <li key={k} className="flex justify-between">
            <span className="text-lo">{FEE_LABELS[k]}</span>
            <span className="num text-mid">{formatMoney(totals[k] ?? 0, currency, { decimals: 2 })}</span>
          </li>
        ))}
        <li className="flex justify-between">
          <span className="text-lo">Slippage</span>
          <span className="num text-mid">{formatMoney(me.slippagePaid, currency, { decimals: 2 })}</span>
        </li>
        <li className="mt-1 flex justify-between border-t border-line pt-1.5">
          <span className="text-mid">Total costs</span>
          <span className="num text-hi">{formatMoney(me.feesPaid + me.slippagePaid, currency, { decimals: 2 })}</span>
        </li>
      </ul>
      {last && (
        <p className="num text-[10px] text-faint">
          Last fill: {formatMoney(last.fees.total, currency, { decimals: 2 })} fees on {formatMoney(last.qty * last.price, currency)}
        </p>
      )}
    </section>
  );
}
