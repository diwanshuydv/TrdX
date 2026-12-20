"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { Brain, EyeOff, Swords, TrendingUp, AlertTriangle, Scissors, Repeat, ShieldOff } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Section } from "@/components/ui/misc";
import { TierCrest } from "@/components/ui/TierBadge";
import { cn } from "@/lib/cn";
import { easeOut, fade, spring } from "@/lib/design/motion";
import { tierFor, tierProgress } from "@/lib/engine/elo";
import { formatPct } from "@/lib/market/format";
import { useMarket } from "@/store/useMarket";

const STEPS = [
  {
    id: "play",
    icon: EyeOff,
    title: "Play",
    lede: "Ten minutes. One masked chart.",
    body: "You get a historical session with the ticker, date and price level hidden. Read the tape, size the risk and execute with realistic fees and slippage.",
  },
  {
    id: "compete",
    icon: Swords,
    title: "Compete",
    lede: "Same chart, same seconds, a live rival.",
    body: "Your opponent trades the identical scenario in real time, or you face a ghost of their best run. Their P&L and drawdown stream beside yours.",
  },
  {
    id: "postmortem",
    icon: Brain,
    title: "AI Post-Mortem",
    lede: "The reveal, then the truth.",
    body: "At the bell the event and date are unmasked. An algorithmic coach replays your fills and flags overtrading, revenge entries, early exits and stop tampering.",
  },
  {
    id: "climb",
    icon: TrendingUp,
    title: "Climb Elo",
    lede: "Ranked on skill, not luck.",
    body: "The Composite Arena Score decides the winner and moves your Elo. Climb from Bronze to Grandmaster and unlock leagues, prizes and partner pipelines.",
  },
] as const;

type StepId = (typeof STEPS)[number]["id"];
const CYCLE_MS = 5200;

export function HowItWorks() {
  const [active, setActive] = useState<StepId>("play");
  const [paused, setPaused] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });

  useEffect(() => {
    if (paused || !inView) return;
    const t = window.setTimeout(() => {
      const i = STEPS.findIndex((s) => s.id === active);
      setActive(STEPS[(i + 1) % STEPS.length].id);
    }, CYCLE_MS);
    return () => window.clearTimeout(t);
  }, [active, paused, inView]);

  return (
    <Section
      id="how-it-works"
      eyebrow="How a 10-minute blind battle works"
      title="Four steps. Zero luck."
      sub="Every battle follows the same loop. Each pass teaches you something the market would have charged you real money to learn."
      className="py-24"
    >
      <div
        ref={ref}
        className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div role="tablist" aria-label="Battle steps" className="flex flex-col gap-2">
          {STEPS.map((s, i) => {
            const on = s.id === active;
            return (
              <button
                key={s.id}
                role="tab"
                aria-selected={on}
                aria-controls={`step-panel-${s.id}`}
                id={`step-tab-${s.id}`}
                onClick={() => setActive(s.id)}
                className={cn(
                  "group relative flex gap-4 overflow-hidden rounded-xl border p-4 text-left transition-colors duration-200",
                  on ? "border-line-strong bg-surface" : "border-transparent hover:bg-white/[0.02]",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                    on ? "border-line-strong bg-surface-3 text-hi" : "border-line text-lo",
                  )}
                >
                  <s.icon className="size-4" />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="flex items-center gap-2">
                    <span className="num text-xs text-lo">0{i + 1}</span>
                    <span className={cn("text-[15px] font-medium", on ? "text-hi" : "text-mid")}>{s.title}</span>
                  </span>
                  <span className="text-sm text-mid">{s.lede}</span>
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.span
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: easeOut }}
                        className="overflow-hidden text-sm leading-relaxed text-lo"
                      >
                        <span className="block pt-1">{s.body}</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                {on && !paused && inView && (
                  <motion.span
                    key={`${s.id}-bar`}
                    aria-hidden
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: CYCLE_MS / 1000, ease: "linear" }}
                    className="absolute inset-x-0 bottom-0 h-px origin-left bg-hi/40"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="card relative min-h-[380px] overflow-hidden rounded-2xl">
          <div aria-hidden className="bg-grid absolute inset-0 opacity-40" />
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              id={`step-panel-${active}`}
              role="tabpanel"
              aria-labelledby={`step-tab-${active}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: easeOut }}
              className="relative flex h-full min-h-[380px] items-center justify-center p-6 sm:p-10"
            >
              {active === "play" && <PlayPanel />}
              {active === "compete" && <CompetePanel />}
              {active === "postmortem" && <PostMortemPanel />}
              {active === "climb" && <ClimbPanel />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </Section>
  );
}

/* ---------------- Panels ---------------- */

function PanelFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("w-full max-w-md rounded-xl border border-line-strong bg-surface-2 shadow-pop", className)}>
      {children}
    </div>
  );
}

function PlayPanel() {
  const m = useMarket();
  const bars = [38, 44, 41, 52, 49, 58, 63, 55, 47, 40, 46, 57, 66, 72, 69, 78];
  return (
    <PanelFrame>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="num text-xs text-mid">SCN-7F3A-K2 · Blind</span>
        <span className="num rounded border border-line bg-surface px-2 py-0.5 text-sm">09:42</span>
      </div>
      <div className="flex h-36 items-end gap-1.5 px-4 pt-4 pb-3">
        {bars.map((h, i) => {
          const up = i === 0 || h >= bars[i - 1];
          return (
            <motion.span
              key={i}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.03 * i, ...spring }}
              style={{ height: `${h}%` }}
              className={cn("w-full origin-bottom rounded-[2px]", up ? "bg-profit/80" : "bg-loss/80")}
            />
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-line p-3">
        <span className="flex h-9 items-center justify-center rounded-lg bg-profit text-sm font-medium text-[#04140E]">Buy · Long</span>
        <span className="flex h-9 items-center justify-center rounded-lg bg-loss text-sm font-medium text-white">Sell · Short</span>
      </div>
      <div className="flex justify-between border-t border-line px-4 py-2.5 text-xs text-lo">
        <span>Asset ▒▒▒▒▒ · Date ▒▒/▒▒/▒▒</span>
        <span className="num">{m.money(m.startingCapital, { compact: true })} capital</span>
      </div>
    </PanelFrame>
  );
}

function CompetePanel() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setT((v) => v + 1), 900);
    return () => window.clearInterval(id);
  }, []);
  const you = [0.4, 0.9, 0.7, 1.4, 1.9, 1.6, 2.3, 2.8, 2.5, 3.1];
  const rival = [0.2, -0.3, 0.5, 0.9, 0.6, 1.2, 1.0, 1.7, 2.1, 1.8];
  const i = t % you.length;
  const rows = [
    { name: "You", pct: you[i], dd: 0.8, tone: "text-hi" },
    { name: "Rival · 1312", pct: rival[i], dd: 1.9, tone: "text-mid" },
  ];
  return (
    <PanelFrame className="p-5">
      <div className="mb-5 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-lo">Live opponent ghost</span>
        <span className="num text-xs text-gold">+18 / −14 Elo</span>
      </div>
      <div className="flex flex-col gap-5">
        {rows.map((r) => (
          <div key={r.name} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <span className={cn("text-sm font-medium", r.tone)}>{r.name}</span>
              <span className="num text-sm text-profit">{formatPct(r.pct)}</span>
            </div>
            <div className="relative h-2 overflow-hidden rounded-full bg-white/[0.05]">
              <motion.div
                className={cn("absolute inset-y-0 left-0 rounded-full", r.name === "You" ? "bg-profit" : "bg-profit/40")}
                animate={{ width: `${Math.max(2, (Math.max(0, r.pct) / 3.5) * 100)}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 20 }}
              />
            </div>
            <span className="num text-[11px] text-lo">max drawdown {r.dd.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </PanelFrame>
  );
}

const MISTAKES = [
  { icon: Repeat, tone: "text-loss", title: "Revenge entry", body: "Re-entered 34s after a −0.6R loss, at 2× size." },
  { icon: Scissors, tone: "text-gold", title: "Cut a winner early", body: "Exited at +0.4R; the move ran to 2.1R within 6 bars." },
  { icon: ShieldOff, tone: "text-loss", title: "Stop widened twice", body: "Moving stops turned a planned −1R into −1.8R." },
  { icon: AlertTriangle, tone: "text-gold", title: "Overtrading", body: "9 trades in 4 minutes; fees ate 31% of gross P&L." },
];

function PostMortemPanel() {
  const m = useMarket();
  // Example reveals deliberately use events outside the playable catalogue.
  const example = m.mode === "india" ? "Demonetisation Open · 9 Nov 2016" : "SNB Franc Unpeg · 15 Jan 2015";
  return (
    <PanelFrame className="overflow-hidden">
      <div className="border-b border-line bg-surface px-4 py-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-lo">Scenario revealed</span>
        <p className="mt-1 text-sm font-medium text-hi">{example}</p>
      </div>
      <ul className="flex flex-col">
        {MISTAKES.map((mk, i) => (
          <motion.li
            key={mk.title}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...fade, delay: 0.12 * i }}
            className="flex gap-3 border-b border-line px-4 py-3 last:border-b-0"
          >
            <mk.icon className={cn("mt-0.5 size-4 shrink-0", mk.tone)} />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-hi">{mk.title}</span>
              <span className="text-xs leading-relaxed text-mid">{mk.body}</span>
            </span>
          </motion.li>
        ))}
      </ul>
    </PanelFrame>
  );
}

function ClimbPanel() {
  const from = 1284;
  const to = 1302;
  const [elo, setElo] = useState(from);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1400);
      const eased = 1 - Math.pow(1 - p, 3);
      setElo(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const tier = tierFor(elo);
  return (
    <PanelFrame className="flex flex-col items-center gap-4 p-7 text-center">
      <TierCrest tier={tier.id} size={56} />
      <span className="text-sm font-medium" style={{ color: tier.color }}>
        {tier.label}
      </span>
      <span className="num text-5xl font-semibold tracking-tight text-hi">{elo}</span>
      <span className="num inline-flex items-center gap-1 rounded-full bg-profit-soft px-2.5 py-1 text-xs text-profit">
        +{to - from} Elo · Composite 742 (A)
      </span>
      <div className="w-full">
        <div className="mb-1.5 flex justify-between text-[11px] text-lo">
          <span className="num">{tier.min}</span>
          <span>to Platinum</span>
          <span className="num">{tier.max}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: tier.color }}
            animate={{ width: `${tierProgress(elo) * 100}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 22 }}
          />
        </div>
      </div>
    </PanelFrame>
  );
}
