"use client";

import { motion } from "motion/react";
import { Briefcase, Check, GraduationCap, Landmark, ShieldCheck, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Section } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { easeOut, spring } from "@/lib/design/motion";
import { MARKETS } from "@/lib/market/config";
import { formatMoney } from "@/lib/market/format";
import type { MarketMode } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

const PIPELINE = [
  { label: "Elo 1,600+", have: 1284, need: 1600, unit: "" },
  { label: "Verified battles", have: 12, need: 30, unit: "" },
  { label: "Avg max drawdown < 6%", have: 4.2, need: 6, unit: "%", inverse: true },
];

const LEAGUE = [
  { team: "Mumbai Quant Society", city: "Mumbai", elo: 1842 },
  { team: "Delhi Commerce Traders", city: "New Delhi", elo: 1796 },
  { team: "Bengaluru Tech Alpha", city: "Bengaluru", elo: 1751 },
  { team: "Pune Engineering Desk", city: "Pune", elo: 1688 },
];

const PAYOUT = [
  { place: "1st", share: 0.4 },
  { place: "2nd", share: 0.22 },
  { place: "3rd", share: 0.13 },
  { place: "4th–10th", share: 0.25 },
];

const POOL = 25_000;

export function DualMarket() {
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);

  return (
    <Section
      id="markets"
      eyebrow="One engine, two markets"
      title="Built for India's campuses and the world's trading floors."
      sub="The same deterministic replay engine powers both arenas. Only the assets, currency, rules and rewards change."
      className="py-24"
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <MarketCard market="india" active={mode === "india"} onSelect={setMode}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Panel icon={Briefcase} title={MARKETS.india.aspiration.title}>
              <ul className="flex flex-col gap-3">
                {PIPELINE.map((p) => {
                  const pct = p.inverse ? (p.have <= p.need ? 1 : p.need / p.have) : Math.min(1, p.have / p.need);
                  const done = pct >= 1;
                  return (
                    <li key={p.label} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-mid">
                          {done && <Check className="size-3 text-profit" />}
                          {p.label}
                        </span>
                        <span className="num text-lo">
                          {p.have.toLocaleString("en-IN")}
                          {p.unit}
                        </span>
                      </div>
                      <div className="h-1 overflow-hidden rounded-full bg-white/[0.05]">
                        <motion.div
                          className={cn("h-full rounded-full", done ? "bg-profit" : "bg-gold")}
                          initial={{ width: 0 }}
                          whileInView={{ width: `${pct * 100}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.9, ease: easeOut }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs leading-relaxed text-lo">{MARKETS.india.aspiration.body}</p>
            </Panel>
            <Panel icon={GraduationCap} title={MARKETS.india.community.title}>
              <ol className="flex flex-col">
                {LEAGUE.map((t, i) => (
                  <li key={t.team} className="flex items-center gap-2.5 border-b border-line py-2 text-xs last:border-b-0">
                    <span className={cn("num w-4", i === 0 ? "text-gold" : "text-lo")}>{i + 1}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-hi">{t.team}</span>
                      <span className="text-[11px] text-lo">{t.city}</span>
                    </span>
                    <span className="num text-mid">{t.elo}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs leading-relaxed text-lo">Season 3 · team Elo · national final</p>
            </Panel>
          </div>
        </MarketCard>

        <MarketCard market="global" active={mode === "global"} onSelect={setMode}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Panel icon={Trophy} title={MARKETS.global.community.title}>
              <div className="flex items-baseline justify-between">
                <span className="num text-2xl font-semibold text-hi">{formatMoney(POOL, "USD")}</span>
                <Badge tone="info" className="h-5 px-2 text-[10px]">
                  <Landmark className="size-2.5" />
                  Sponsor-funded
                </Badge>
              </div>
              <ul className="mt-3 flex flex-col">
                {PAYOUT.map((p) => (
                  <li key={p.place} className="flex justify-between border-b border-line py-1.5 text-xs last:border-b-0">
                    <span className="text-mid">{p.place}</span>
                    <span className="num text-hi">{formatMoney(POOL * p.share, "USD")}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs leading-relaxed text-lo">Free entry · Partner-broker prize pool · No deposits</p>
            </Panel>
            <Panel icon={ShieldCheck} title="Anti-hedging fair play" id="fair-play">
              <ul className="flex flex-col gap-2.5 text-xs">
                {[
                  ["Same-instrument hedges", "pass"],
                  ["Correlated-pair offsets", "pass"],
                  ["Flip churn", "pass"],
                  ["Mirror-account detection", "pass"],
                ].map(([label]) => (
                  <li key={label} className="flex items-center justify-between">
                    <span className="text-mid">{label}</span>
                    <span className="inline-flex items-center gap-1 text-profit">
                      <Check className="size-3" />
                      Clear
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-profit/20 bg-profit-soft px-3 py-2">
                <ShieldCheck className="size-4 text-profit" />
                <span className="text-xs font-medium text-profit">Integrity verified · ×1.00</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-lo">{MARKETS.global.aspiration.body}</p>
            </Panel>
          </div>
        </MarketCard>
      </div>
    </Section>
  );
}

function MarketCard({
  market,
  active,
  onSelect,
  children,
}: {
  market: MarketMode;
  active: boolean;
  onSelect: (m: MarketMode) => void;
  children: React.ReactNode;
}) {
  const m = MARKETS[market];
  return (
    <motion.div
      layout
      transition={spring}
      className={cn(
        "relative flex flex-col gap-5 rounded-2xl border p-5 transition-[border-color,background-color,opacity] duration-300 sm:p-6",
        active ? "border-line-strong bg-surface shadow-pop" : "border-line bg-surface/50 opacity-80 hover:opacity-100",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="num flex size-7 items-center justify-center rounded-md border border-line bg-surface-2 text-xs text-mid">
              {m.currency === "INR" ? "₹" : "$"}
            </span>
            <h3 className="text-lg font-semibold tracking-tight">{m.label} Mode</h3>
            {active && (
              <Badge tone="profit" dot className="h-5 px-2 text-[10px]">
                Active
              </Badge>
            )}
          </div>
          <p className="text-sm text-mid">
            {market === "india"
              ? "Gamified EdTech & trading e-sports. 100% non-RMG."
              : "Forex & commodity arena for SEA, Africa, MENA and LATAM."}
          </p>
        </div>
        {!active && (
          <button
            type="button"
            onClick={() => onSelect(market)}
            className="rounded-md border border-line px-2.5 py-1 text-xs text-mid transition-colors hover:border-line-strong hover:text-hi"
          >
            Switch to {m.label}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {m.assets.map((a) => (
          <span key={a} className="num rounded-md border border-line bg-white/[0.02] px-2 py-0.5 text-[11px] text-mid">
            {a}
          </span>
        ))}
        <span className="num rounded-md border border-line bg-white/[0.02] px-2 py-0.5 text-[11px] text-lo">
          {formatMoney(m.startingCapital, m.currency)} virtual
        </span>
      </div>
      {children}
    </motion.div>
  );
}

function Panel({
  icon: Icon,
  title,
  children,
  id,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <div id={id} className="scroll-mt-24 rounded-xl border border-line bg-canvas/60 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Icon className="size-4 text-mid" />
        <h4 className="text-[13px] font-medium text-hi">{title}</h4>
      </div>
      {children}
    </div>
  );
}
