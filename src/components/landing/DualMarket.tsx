"use client";

import { motion } from "motion/react";
import { Check } from "lucide-react";
import { Section } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { easeOut } from "@/lib/design/motion";
import { MARKETS } from "@/lib/market/config";
import { formatMoney } from "@/lib/market/format";
import type { MarketMode } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

const PIPELINE = [
  { label: "Elo 1,600 or higher", have: 1284, need: 1600 },
  { label: "30 verified battles", have: 12, need: 30 },
  { label: "Average max drawdown under 6%", have: 6, need: 6, done: true },
];

const LEAGUE = [
  { team: "Mumbai Quant Society", elo: 1842 },
  { team: "Delhi Commerce Traders", elo: 1796 },
  { team: "Bengaluru Tech Alpha", elo: 1751 },
];

const PAYOUT = [
  { place: "1st", share: 0.4 },
  { place: "2nd", share: 0.22 },
  { place: "3rd", share: 0.13 },
  { place: "4th to 10th", share: 0.25 },
];
const POOL = 25_000;

const CHECKS = ["Same-instrument hedges", "Correlated-pair offsets", "Flip churn", "Mirror accounts"];

export function DualMarket() {
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);

  return (
    <Section
      id="markets"
      title="One engine, two markets"
      sub="The same replay engine runs both arenas. Assets, currency, rules and rewards change with the market."
      className="py-16 lg:py-20"
    >
      <div className="glass grid gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-2">
        <MarketColumn market="india" active={mode === "india"} onSelect={setMode}>
          <Block title={MARKETS.india.aspiration.title} body={MARKETS.india.aspiration.body}>
            <ul className="flex flex-col gap-3">
              {PIPELINE.map((p) => {
                const pct = p.done ? 1 : Math.min(1, p.have / p.need);
                return (
                  <li key={p.label} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-mid">
                        {pct >= 1 && <Check className="size-3.5 text-profit" />}
                        {p.label}
                      </span>
                      {!p.done && <span className="num text-xs text-lo">{p.have.toLocaleString("en-IN")}</span>}
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-white/[0.05]">
                      <motion.div
                        className="h-full rounded-full bg-hi/60"
                        initial={{ width: 0 }}
                        whileInView={{ width: `${pct * 100}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6, ease: easeOut }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Block>
          <Block title={MARKETS.india.community.title} body="Five-trader campus teams play weekly blind fixtures. The top eight reach the national final.">
            <ol className="flex flex-col">
              {LEAGUE.map((t, i) => (
                <li key={t.team} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-b-0">
                  <span className="num w-4 text-lo">{i + 1}</span>
                  <span className="flex-1 truncate text-hi">{t.team}</span>
                  <span className="num text-mid">{t.elo}</span>
                </li>
              ))}
            </ol>
          </Block>
        </MarketColumn>

        <MarketColumn market="global" active={mode === "global"} onSelect={setMode}>
          <Block title={MARKETS.global.community.title} body="Prize pools are funded by partner brokers. Entry never needs a deposit or a purchase.">
            <div className="flex items-baseline justify-between border-b border-line pb-3">
              <span className="text-sm text-mid">Example prize pool</span>
              <span className="num text-xl font-medium text-hi">{formatMoney(POOL, "USD")}</span>
            </div>
            <ul className="flex flex-col">
              {PAYOUT.map((p) => (
                <li key={p.place} className="flex justify-between border-b border-line py-2 text-sm last:border-b-0">
                  <span className="text-lo">{p.place}</span>
                  <span className="num text-mid">{formatMoney(POOL * p.share, "USD")}</span>
                </li>
              ))}
            </ul>
          </Block>
          <Block id="fair-play" title="Anti-hedging checks" body={MARKETS.global.aspiration.body}>
            <ul className="flex flex-col gap-2.5 text-sm">
              {CHECKS.map((label) => (
                <li key={label} className="flex items-center gap-2 text-mid">
                  <Check className="size-3.5 shrink-0 text-lo" />
                  {label}
                </li>
              ))}
            </ul>
          </Block>
        </MarketColumn>
      </div>
    </Section>
  );
}

function MarketColumn({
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
    <div className={cn("flex flex-col gap-10 bg-canvas/30 p-6 transition-colors duration-300 sm:p-8", !active && "bg-canvas/60")}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-medium tracking-tight text-hi">{m.label}</h3>
          {active ? (
            <span className="text-xs text-lo">Current market</span>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(market)}
              className="text-xs text-mid underline-offset-4 transition-colors hover:text-hi hover:underline"
            >
              Switch to {m.label}
            </button>
          )}
        </div>
        <p className="text-sm text-mid">
          {market === "india"
            ? "Skill-based trading education. No real money, ever."
            : "Forex and commodities for South-East Asia, Africa, the Middle East and Latin America."}
        </p>
        <p className="num text-xs text-lo">
          {m.assets.join(" · ")} · {formatMoney(m.startingCapital, m.currency)} virtual
        </p>
      </div>
      <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{children}</div>
    </div>
  );
}

function Block({ title, body, children, id }: { title: string; body: string; children: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="flex scroll-mt-24 flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h4 className="text-[15px] font-medium text-hi">{title}</h4>
        <p className="text-sm leading-relaxed text-lo">{body}</p>
      </div>
      {children}
    </div>
  );
}
