"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  Download,
  Lightbulb,
  MessageCircle,
  Repeat,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { TierBadge } from "@/components/ui/TierBadge";
import { cn } from "@/lib/cn";
import { easeOut, fade, spring } from "@/lib/design/motion";
import { tierFor } from "@/lib/engine/elo";
import { encodeMatchId, randomRoom } from "@/lib/engine/formats";
import { getMarket } from "@/lib/market/config";
import { formatMoney, formatPct, signClass } from "@/lib/market/format";
import { canvasToBlob, downloadBlob, renderFlexCard, type FlexCardData } from "@/lib/share/flexCard";
import type { CheckStatus, InsightSeverity, ScoreResponse } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";
import { useMatchStore } from "@/store/useMatchStore";

type Step = "reveal" | "score" | "debrief" | "share";
const STEPS: { id: Step; label: string }[] = [
  { id: "reveal", label: "Reveal" },
  { id: "score", label: "Scorecard" },
  { id: "debrief", label: "AI post-mortem" },
  { id: "share", label: "Flex card" },
];

export function ResultModal() {
  const result = useMatchStore((s) => s.result);
  const setup = useMatchStore((s) => s.setup);
  const [step, setStep] = useState<Step>("reveal");
  const [open, setOpen] = useState(true);
  const router = useRouter();
  if (!result || !setup) return null;

  const idx = STEPS.findIndex((s) => s.id === step);
  const next = STEPS[idx + 1];

  const rematch = () => {
    // Same format, new room → new ghost; scenario rotates through the lobby.
    router.push(`/arena?rematch=${setup.formatId}`);
  };
  const runItBack = () => {
    router.push(`/arena/play/${encodeMatchId(setup.publicId, setup.formatId, randomRoom())}`);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-2 px-4 py-2 text-sm font-medium shadow-pop hover:bg-surface-3"
      >
        <Sparkles className="size-4 text-gold" />
        Open results
      </button>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={fade}
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-canvas/80 backdrop-blur-md sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Match results"
    >
      <motion.div
        initial={{ y: 32, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={spring}
        className="flex max-h-[100dvh] w-full max-w-3xl flex-col overflow-hidden border border-line-strong bg-surface shadow-pop sm:max-h-[92dvh] sm:rounded-2xl"
      >
        <nav className="flex items-center gap-1 overflow-x-auto border-b border-line px-3 py-2" aria-label="Result steps">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={cn(
                "relative flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
                step === s.id ? "text-hi" : "text-lo hover:text-mid",
              )}
            >
              {step === s.id && <motion.span layoutId="result-step" transition={spring} className="absolute inset-0 rounded-md bg-white/[0.06]" />}
              <span className="num relative text-faint">{i + 1}</span>
              <span className="relative">{s.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="ml-auto inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs text-lo hover:text-hi"
          >
            Review chart
            <ChevronDown className="size-3.5" />
          </button>
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: easeOut }}
            >
              {step === "reveal" && <RevealStep r={result} maskedLabel={setup.maskedLabel} />}
              {step === "score" && <ScoreStep r={result} market={setup.market} />}
              {step === "debrief" && <DebriefStep r={result} />}
              {step === "share" && <ShareStep r={result} market={setup.market} />}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => router.push("/arena")}>
              Lobby
            </Button>
            <Button size="sm" variant="secondary" onClick={runItBack}>
              <Repeat className="size-3.5" />
              Replay scenario
            </Button>
            <Button size="sm" variant="secondary" onClick={rematch} className="hidden sm:inline-flex">
              <Swords className="size-3.5" />
              New battle
            </Button>
          </div>
          {next ? (
            <Button size="sm" onClick={() => setStep(next.id)}>
              {next.label}
              <ArrowRight className="size-3.5" />
            </Button>
          ) : (
            <Button size="sm" onClick={rematch}>
              <Swords className="size-3.5" />
              Play again
            </Button>
          )}
        </footer>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- Step 1: Reveal ---------------- */

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&";

function useScramble(target: string, from: string, ms = 1400): string {
  const [text, setText] = useState(from);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const len = Math.max(from.length, target.length);
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const fixed = Math.floor(p * len);
      let out = "";
      for (let i = 0; i < len; i++) {
        if (i < fixed) out += target[i] ?? "";
        else if (target[i] === " ") out += " ";
        else out += GLYPHS[(i * 7 + Math.floor(now / 40)) % GLYPHS.length];
      }
      setText(out.trimEnd());
      if (p < 1) raf = requestAnimationFrame(tick);
      else setText(target);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, from, ms]);
  return text;
}

function RevealStep({ r, maskedLabel }: { r: ScoreResponse; maskedLabel: string }) {
  const title = useScramble(r.reveal.title, maskedLabel);
  const verdict = r.outcome === 1 ? "Victory" : r.outcome === 0 ? "Defeat" : "Draw";
  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={r.outcome === 1 ? "profit" : r.outcome === 0 ? "loss" : "gold"} dot>
            {verdict} vs {r.opponent.name}
          </Badge>
          <Badge tone="neutral">{r.reveal.packTitle}</Badge>
        </div>
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-lo">The scenario was</span>
        <h2 className="num text-balance text-3xl font-semibold tracking-tight text-hi sm:text-4xl">{title}</h2>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.3, duration: 0.4 }}
          className="text-[15px] text-mid"
        >
          {r.reveal.assetName} · {r.reveal.eventDateLabel}
        </motion.p>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: 0.5, ease: easeOut }}
        className="flex flex-col gap-5"
      >
        <p className="text-[15px] leading-relaxed text-mid">{r.reveal.narrative}</p>
        <ol className="flex flex-col gap-2">
          {r.reveal.keyMoments.map((k, i) => (
            <li key={k} className="flex gap-3 text-sm text-hi">
              <span className="num mt-0.5 text-xs text-lo">0{i + 1}</span>
              {k}
            </li>
          ))}
        </ol>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-canvas/50 p-4">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Real market context</span>
            <p className="mt-1.5 text-sm text-mid">{r.reveal.realPriceNote}</p>
          </div>
          <div className="rounded-xl border border-line bg-canvas/50 p-4">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Your result</span>
            <p className={cn("num mt-1.5 text-2xl font-semibold", signClass(r.stats.netPnl))}>{formatPct(r.stats.netReturnPct)}</p>
          </div>
        </div>
        <p className="text-[11px] text-faint">{r.reveal.sourceNote}</p>
      </motion.div>
    </div>
  );
}

/* ---------------- Step 2: Scorecard ---------------- */

function Count({ to, from = 0, className, prefix = "" }: { to: number; from?: number; className?: string; prefix?: string }) {
  const mv = useMotionValue(from);
  const txt = useTransform(mv, (v) => `${prefix}${Math.round(v)}`);
  useEffect(() => {
    const c = animate(mv, to, { duration: 1.2, ease: easeOut });
    return () => c.stop();
  }, [mv, to]);
  return <motion.span className={cn("num", className)}>{txt}</motion.span>;
}

const CHECK_ICON: Record<CheckStatus, React.ReactNode> = {
  pass: <CheckCircle2 className="size-4 text-profit" />,
  warn: <AlertTriangle className="size-4 text-gold" />,
  fail: <XCircle className="size-4 text-loss" />,
};

function ScoreStep({ r, market }: { r: ScoreResponse; market: "india" | "global" }) {
  const m = getMarket(market);
  const comps = [
    { label: "Net return", value: r.score.components.returnScore, w: r.score.weights.return },
    { label: "Drawdown control", value: r.score.components.drawdownScore, w: r.score.weights.drawdown },
    { label: "Risk-reward consistency", value: r.score.components.riskRewardScore, w: r.score.weights.riskReward },
    { label: "Discipline", value: r.score.components.disciplineScore, w: r.score.weights.discipline },
  ];
  const tierAfter = tierFor(r.elo.after);
  return (
    <div className="flex flex-col gap-6 p-6 sm:p-8">
      <div className="grid grid-cols-2 gap-3">
        {[
          { who: "You", score: r.score.total, grade: r.score.grade, pnl: r.stats.netPnl, ret: r.stats.netReturnPct, win: r.outcome === 1 },
          {
            who: `${r.opponent.name} · ${r.opponent.rating}`,
            score: r.opponent.score.total,
            grade: r.opponent.score.grade,
            pnl: r.opponent.stats.netPnl,
            ret: r.opponent.stats.netReturnPct,
            win: r.outcome === 0,
          },
        ].map((p) => (
          <div
            key={p.who}
            className={cn("flex flex-col gap-1 rounded-xl border p-4", p.win ? "border-profit/30 bg-profit-soft" : "border-line bg-canvas/50")}
          >
            <span className="truncate text-xs text-mid">{p.who}</span>
            <span className="flex items-baseline gap-2">
              <Count to={p.score} className="text-3xl font-semibold text-hi" />
              <span className="num text-sm text-gold">{p.grade}</span>
            </span>
            <span className={cn("num text-xs", signClass(p.pnl))}>
              {formatMoney(p.pnl, m.currency, { signed: true })} · {formatPct(p.ret)}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Composite Arena Score breakdown</span>
        {comps.map((c, i) => (
          <div key={c.label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
            <span className="text-sm text-mid">
              {c.label} <span className="num text-xs text-faint">×{c.w.toFixed(2)}</span>
            </span>
            <span className="num text-sm text-hi">{c.value.toFixed(0)}</span>
            <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
              <motion.div
                className="h-full rounded-full bg-hi/70"
                initial={{ width: 0 }}
                animate={{ width: `${c.value}%` }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.08, ease: easeOut }}
              />
            </div>
          </div>
        ))}
        <div className="num flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-line bg-canvas/50 px-3 py-2 text-xs text-mid">
          <span>base {r.score.base.toFixed(1)}</span>
          <span>× activity {r.score.multipliers.activity.toFixed(2)}</span>
          <span>× integrity {r.score.multipliers.integrity.toFixed(2)}</span>
          <span className="text-hi">= {r.score.total}</span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-line p-4">
          <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-lo">
            {r.integrity.status === "verified" ? <ShieldCheck className="size-3.5 text-profit" /> : <ShieldAlert className="size-3.5 text-gold" />}
            Anti-hedging integrity · {r.integrity.status}
          </span>
          {r.integrity.checks.map((c) => (
            <div key={c.id} className="flex gap-2 text-xs">
              {CHECK_ICON[c.status]}
              <span className="flex flex-col">
                <span className="text-hi">{c.label}</span>
                <span className="text-lo">{c.detail}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-line p-4 text-center">
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Elo</span>
          <Count to={r.elo.after} from={r.elo.before} className="text-4xl font-semibold text-hi" />
          <span className={cn("num text-sm", signClass(r.elo.delta))}>
            {r.elo.delta > 0 ? "+" : ""}
            {r.elo.delta} ({r.stakes.win > 0 ? `+${r.stakes.win}` : r.stakes.win} / {r.stakes.loss} at stake)
          </span>
          <TierBadge rating={r.elo.after} />
          {r.elo.promoted && <Badge tone="gold">Promoted to {tierAfter.label}</Badge>}
          {r.elo.demoted && <Badge tone="loss">Dropped to {tierAfter.label}</Badge>}
        </div>
      </div>

      <div className="num grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        {[
          ["Trades", `${r.stats.tradeCount}`],
          ["Win rate", `${Math.round(r.stats.winRate * 100)}%`],
          ["Max drawdown", `${r.stats.maxDrawdownPct.toFixed(2)}%`],
          ["Costs", formatMoney(r.stats.totalFees + r.stats.totalSlippage, m.currency)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line px-3 py-2">
            <div className="text-lo">{k}</div>
            <div className="text-sm text-hi">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Step 3: Debrief ---------------- */

const SEV: Record<InsightSeverity, { icon: React.ReactNode; ring: string }> = {
  critical: { icon: <XCircle className="size-4 text-loss" />, ring: "border-loss/25" },
  warning: { icon: <AlertTriangle className="size-4 text-gold" />, ring: "border-gold/25" },
  good: { icon: <CheckCircle2 className="size-4 text-profit" />, ring: "border-profit/25" },
};

function DebriefStep({ r }: { r: ScoreResponse }) {
  const pm = r.postMortem;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= pm.insights.length) return;
    const id = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 500 : 650);
    return () => window.clearTimeout(id);
  }, [shown, pm.insights.length]);
  const done = shown >= pm.insights.length;

  return (
    <div className="flex flex-col gap-5 p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-lo">
            <Brain className="size-3.5" />
            30-second behavioural post-mortem
          </span>
          <h3 className="text-2xl font-semibold tracking-tight text-hi">{pm.archetype}</h3>
          <p className="text-sm text-mid">{pm.headline}</p>
        </div>
        <div className="flex shrink-0 flex-col items-center rounded-xl border border-line px-4 py-2">
          <Count to={pm.behaviorScore} className="text-2xl font-semibold text-hi" />
          <span className="text-[10px] uppercase tracking-[0.1em] text-lo">Behaviour</span>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {pm.insights.slice(0, shown).map((i) => (
          <motion.li
            key={i.id}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={fade}
            className={cn("flex gap-3 rounded-xl border bg-canvas/40 p-3.5", SEV[i.severity].ring)}
          >
            <span className="mt-0.5">{SEV[i.severity].icon}</span>
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-hi">{i.title}</span>
              <span className="text-xs leading-relaxed text-mid">{i.detail}</span>
            </span>
          </motion.li>
        ))}
        {!done && (
          <li className="flex items-center gap-2 px-1 text-xs text-lo">
            <span className="size-1.5 animate-pulse-dot rounded-full bg-mid" />
            Analysing fills…
          </li>
        )}
      </ul>

      <AnimatePresence>
        {done && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-3 rounded-xl border border-gold/25 bg-gold-soft p-4"
          >
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-gold" />
            <span className="flex flex-col gap-0.5">
              <span className="text-xs font-medium uppercase tracking-[0.1em] text-gold">Next-battle drill</span>
              <span className="text-sm text-hi">{pm.coachTip}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Step 4: Flex card ---------------- */

function ShareStep({ r, market }: { r: ScoreResponse; market: "india" | "global" }) {
  const user = useAppStore((s) => s.user);
  const m = getMarket(market);
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);

  const data: FlexCardData = useMemo(() => {
    const tier = tierFor(r.elo.after);
    return {
      variant: r.outcome === 1 ? "flex" : r.outcome === 0 ? "tilt" : "draw",
      handle: user.displayName.replace(/\s+/g, "").toLowerCase() || "trader",
      tierLabel: tier.label,
      tierColor: tier.color,
      elo: r.elo.after,
      eloDelta: r.elo.delta,
      returnPct: r.stats.netReturnPct,
      pnlLabel: formatMoney(r.stats.netPnl, m.currency, { signed: true }),
      score: r.score.total,
      grade: r.score.grade,
      scenarioTitle: r.reveal.title,
      scenarioDate: r.reveal.eventDateLabel,
      archetype: r.postMortem.archetype,
      trades: r.stats.tradeCount,
      winRate: r.stats.winRate,
      maxDrawdownPct: r.stats.maxDrawdownPct,
      opponent: r.opponent.name,
      equity: r.equityCurve.slice(39),
      url: "trdx.app",
    };
  }, [r, user.displayName, m.currency]);

  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    renderFlexCard(data)
      .then(canvasToBlob)
      .then((b) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(b);
        setBlob(b);
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [data]);

  const verb = r.outcome === 1 ? "won" : r.outcome === 0 ? "lost" : "drew";
  const text = `I ${verb} a blind replay battle on TrdX: ${formatPct(r.stats.netReturnPct)} on "${r.reveal.title}", Arena Score ${r.score.total} (${r.score.grade}). Think you can read the tape blind?`;
  const site = typeof window !== "undefined" ? window.location.origin : "https://trdx.app";
  const shareUrl = `${site}/arena`;
  const file = blob ? new File([blob], "trdx-flex-card.png", { type: "image/png" }) : null;
  const canNativeShare = typeof navigator !== "undefined" && !!navigator.canShare && !!file && navigator.canShare({ files: [file] });

  return (
    <div className="grid gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:p-8">
      <div className="overflow-hidden rounded-xl border border-line bg-canvas">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Your shareable match card" className="block h-auto w-full" />
        ) : (
          <div className="flex aspect-[4/5] items-center justify-center text-xs text-lo">Rendering card…</div>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">
            {r.outcome === 1 ? "Flex card" : r.outcome === 0 ? "Tilt card" : "Draw card"}
          </span>
          <p className="text-sm text-mid">A 1080×1350 card sized for Instagram, LinkedIn and X.</p>
        </div>
        <Button onClick={() => blob && downloadBlob(blob, "trdx-flex-card.png")} disabled={!blob}>
          <Download className="size-4" />
          Download PNG
        </Button>
        {canNativeShare && file && (
          <Button
            variant="secondary"
            onClick={() => {
              void navigator.share({ files: [file], text, title: "TrdX battle result" }).catch(() => undefined);
            }}
          >
            <Share2 className="size-4" />
            Share image…
          </Button>
        )}
        <div className="grid grid-cols-3 gap-2">
          <a
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line text-xs text-mid hover:border-line-strong hover:text-hi"
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="font-semibold">𝕏</span> Post
          </a>
          <a
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line text-xs text-mid hover:border-line-strong hover:text-hi"
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="font-semibold">in</span> LinkedIn
          </a>
          <a
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line text-xs text-mid hover:border-line-strong hover:text-hi"
            href={`https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle className="size-3.5" /> WhatsApp
          </a>
        </div>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(`${text} ${shareUrl}`).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            });
          }}
          className="rounded-lg border border-dashed border-line-strong p-3 text-left text-xs leading-relaxed text-mid hover:text-hi"
        >
          {copied ? "Copied to clipboard ✓" : text}
        </button>
        <p className="text-[11px] text-faint">For Instagram, download the PNG and post it to your feed or story.</p>
      </div>
    </div>
  );
}
