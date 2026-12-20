"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ChevronLeft, EyeOff, Flag, Pause, Play, SkipForward } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { Badge } from "@/components/ui/Badge";
import { Kbd, Tooltip } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/design/motion";
import { eloStakes } from "@/lib/engine/elo";
import { FORMATS, SPEEDS } from "@/lib/engine/formats";
import { ghostStyleLabel } from "@/lib/engine/ghost";
import { formatClock, formatPct, signClass } from "@/lib/market/format";
import { useAppStore } from "@/store/useAppStore";
import { durationMs, markPrice, useMatchStore } from "@/store/useMatchStore";
import { equityAt } from "@/lib/engine/portfolio";

export function Hud({ onExit }: { onExit: () => void }) {
  const setup = useMatchStore((s) => s.setup);
  const phase = useMatchStore((s) => s.phase);
  const playing = useMatchStore((s) => s.playing);
  const speed = useMatchStore((s) => s.speed);
  const elapsed = useMatchStore((s) => s.elapsedMs);
  const togglePlay = useMatchStore((s) => s.togglePlay);
  const setSpeed = useMatchStore((s) => s.setSpeed);
  const stepBar = useMatchStore((s) => s.stepBar);
  const endMatch = useMatchStore((s) => s.endMatch);
  const result = useMatchStore((s) => s.result);
  if (!setup) return null;

  const format = FORMATS[setup.formatId];
  const remaining = Math.max(0, durationMs(setup) - elapsed) / 1000;
  const live = phase === "live";
  const low = live && remaining <= 60;

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface/60 px-3 py-2 backdrop-blur sm:px-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex size-8 items-center justify-center rounded-md text-lo hover:bg-white/[0.05] hover:text-hi"
          aria-label="Leave match"
        >
          <ChevronLeft className="size-4" />
        </button>
        <Link href="/" aria-label="TrdX home" className="hidden sm:block">
          <LogoMark size={22} />
        </Link>
        <div className="flex flex-col leading-tight">
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-hi">
            {result ? result.reveal.title : setup.maskedLabel}
            {!result && <EyeOff className="size-3 text-lo" />}
          </span>
          <span className="text-[11px] text-lo">
            {result ? `${result.reveal.assetName} · ${result.reveal.eventDateLabel}` : `${format.label} · ${setup.difficulty}`}
            {setup.duel && " · Friend duel"}
          </span>
        </div>
      </div>

      <div className="order-last flex w-full items-center gap-2 sm:order-none sm:w-auto">
        <span
          className={cn(
            "num min-w-[76px] rounded-md border px-2.5 py-1 text-center text-lg font-semibold tabular-nums",
            low ? "animate-pulse-dot border-loss/40 bg-loss-soft text-loss" : "border-line bg-surface-2 text-hi",
          )}
          aria-label="Time remaining"
          role="timer"
        >
          {formatClock(remaining)}
        </span>
        <Tooltip content={<>Play / pause the replay <Kbd>Space</Kbd>. The match clock keeps running.</>}>
          <button
            type="button"
            onClick={togglePlay}
            disabled={!live}
            aria-label={playing ? "Pause replay" : "Play replay"}
            className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-hi hover:bg-surface-3 disabled:opacity-40"
          >
            {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
          </button>
        </Tooltip>
        <Tooltip content={<>Next candle <Kbd>→</Kbd></>}>
          <button
            type="button"
            onClick={stepBar}
            disabled={!live}
            aria-label="Step to next candle"
            className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-hi hover:bg-surface-3 disabled:opacity-40"
          >
            <SkipForward className="size-3.5" />
          </button>
        </Tooltip>
        <div role="radiogroup" aria-label="Replay speed" className="flex rounded-md border border-line bg-surface-2 p-0.5">
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              type="button"
              role="radio"
              aria-checked={speed === sp}
              onClick={() => setSpeed(sp)}
              className={cn(
                "num relative h-7 rounded px-2 text-xs transition-colors",
                speed === sp ? "text-hi" : "text-lo hover:text-mid",
              )}
            >
              {speed === sp && (
                <motion.span layoutId="speed-pill" transition={spring} className="absolute inset-0 -z-0 rounded bg-surface-3" />
              )}
              <span className="relative">{sp}x</span>
            </button>
          ))}
        </div>
      </div>

      <GhostTracker />

      <div className="ml-auto flex items-center gap-2">
        <Stakes />
        {live && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("End the match now? Your open position closes at the current price.")) endMatch();
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-mid hover:border-line-strong hover:text-hi"
          >
            <Flag className="size-3.5" />
            <span className="hidden sm:inline">End match</span>
          </button>
        )}
      </div>
    </header>
  );
}

function Stakes() {
  const elo = useAppStore((s) => s.user.elo);
  const games = useAppStore((s) => s.user.gamesPlayed);
  const gp = useMatchStore((s) => s.ghostProfile);
  if (!gp) return null;
  const st = eloStakes(elo, gp.rating, games);
  return (
    <Tooltip content="Elo you win or lose against this opponent's rating">
      <span className="num hidden items-center gap-1.5 rounded-md border border-gold/25 bg-gold-soft px-2 py-1 text-xs md:inline-flex">
        <span className="text-profit">+{st.win}</span>
        <span className="text-faint">/</span>
        <span className="text-loss">{st.loss}</span>
      </span>
    </Tooltip>
  );
}

function GhostTracker() {
  const me = useMatchStore((s) => s.me);
  const ghost = useMatchStore((s) => s.ghost);
  const gp = useMatchStore((s) => s.ghostProfile);
  const mark = useMatchStore(markPrice);
  if (!me || !ghost || !gp) return null;
  const cap = me.config.startingCapital;
  const myPct = ((equityAt(me, mark) - cap) / cap) * 100;
  const ghostPct = ((equityAt(ghost, mark) - cap) / cap) * 100;
  const span = Math.max(0.5, Math.abs(myPct), Math.abs(ghostPct));
  const rows = [
    { label: "You", pct: myPct, dd: me.maxDrawdownPct, muted: false },
    { label: `${gp.name} · ${gp.rating}`, pct: ghostPct, dd: ghost.maxDrawdownPct, muted: true },
  ];
  return (
    <div className="hidden min-w-[260px] flex-1 flex-col gap-1 lg:flex xl:max-w-md" aria-label="Opponent ghost tracker">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[110px_1fr_58px_62px] items-center gap-2 text-[11px]">
          <Tooltip content={r.muted ? ghostStyleLabel(gp.style) : "Your live return"}>
            <span className={cn("truncate", r.muted ? "text-lo" : "text-mid")}>{r.label}</span>
          </Tooltip>
          <div className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
            <div aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
            <motion.div
              className={cn(
                "absolute inset-y-0 rounded-full",
                r.pct >= 0 ? "left-1/2 bg-profit" : "right-1/2 bg-loss",
                r.muted && "opacity-50",
              )}
              animate={{ width: `${Math.min(50, (Math.abs(r.pct) / span) * 50)}%` }}
              transition={{ type: "spring", stiffness: 220, damping: 30 }}
            />
          </div>
          <span className={cn("num text-right", signClass(r.pct))}>{formatPct(r.pct)}</span>
          <span className="num text-right text-lo">DD {r.dd.toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

export function LiveBadge() {
  return (
    <Badge tone="live" dot>
      LIVE
    </Badge>
  );
}
