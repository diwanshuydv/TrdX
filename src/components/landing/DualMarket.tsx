"use client";

import { Check } from "lucide-react";
import { Section } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { MARKETS } from "@/lib/market/config";
import { formatMoney } from "@/lib/market/format";
import type { MarketMode } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

export function DualMarket() {
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);

  return (
    <Section
      id="markets"
      title="One engine, two markets"
      sub="The same replay engine runs both arenas. Assets, currency, leverage and trading costs change with the market."
      className="py-16 lg:py-20"
    >
      <div className="glass grid gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-2">
        {(["india", "global"] as const).map((mk) => (
          <MarketColumn key={mk} market={mk} active={mode === mk} onSelect={setMode}>
            {[MARKETS[mk].aspiration, MARKETS[mk].community].map((b) => (
              <Block key={b.title} id={b.title === "Fair-play checks" ? "fair-play" : undefined} title={b.title} body={b.body}>
                <ul className="flex flex-col gap-2.5 text-sm">
                  {b.bullets.map((label) => (
                    <li key={label} className="flex items-center gap-2 text-mid">
                      <Check className="size-3.5 shrink-0 text-lo" />
                      {label}
                    </li>
                  ))}
                </ul>
              </Block>
            ))}
          </MarketColumn>
        ))}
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
            : "Forex, gold and index sessions with virtual dollars."}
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
