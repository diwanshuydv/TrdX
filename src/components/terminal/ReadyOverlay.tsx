"use client";

import { motion } from "motion/react";
import { EyeOff, Keyboard, Lock, Play, ShieldCheck, Timer } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/misc";
import { TierBadge } from "@/components/ui/TierBadge";
import { spring } from "@/lib/design/motion";
import { eloStakes } from "@/lib/engine/elo";
import { FORMATS } from "@/lib/engine/formats";
import { ghostStyleLabel } from "@/lib/engine/ghost";
import { getMarket } from "@/lib/market/config";
import { formatMoney } from "@/lib/market/format";
import { freeBattlesLeft, useAppStore } from "@/store/useAppStore";
import { useMatchStore } from "@/store/useMatchStore";
import { Redacted } from "@/components/ui/Redacted";
import { todayKey } from "@/lib/util/date";


const SHORTCUTS: [string, string][] = [
  ["B", "Buy / long"],
  ["S", "Sell / short"],
  ["X", "Close position"],
  ["F", "Flatten all"],
  ["Space", "Play / pause"],
  ["→", "Next candle"],
  ["1–4", "Size preset"],
];

export function ReadyOverlay() {
  const setup = useMatchStore((s) => s.setup);
  const gp = useMatchStore((s) => s.ghostProfile);
  const start = useMatchStore((s) => s.start);
  const user = useAppStore((s) => s.user);
  const hydrated = useAppStore((s) => s.hydrated);
  const recordBattle = useAppStore((s) => s.recordBattle);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!setup || !gp) return null;

  const m = getMarket(setup.market);
  const format = FORMATS[setup.formatId];
  const stakes = eloStakes(user.elo, gp.rating, user.gamesPlayed);
  // Duels with friends are always free; ranked blitz uses the daily allowance.
  const left = setup.duel ? Infinity : hydrated ? freeBattlesLeft(user, todayKey(), m.freeBattlesPerDay) : 1;
  const blocked = left <= 0;

  const onStart = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/match/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ matchId: setup.matchId }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) throw new Error(data.error ?? "Could not start the match");
      if (!setup.duel && !user.isPro) recordBattle(todayKey());
      start(data.token);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not start the match");
      setBusy(false);
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-canvas/75 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={spring}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-pop"
        role="dialog"
        aria-labelledby="ready-title"
      >
        <div className="flex flex-col gap-1 border-b border-line p-6">
          <h1 id="ready-title" className="num text-2xl font-medium tracking-tight">
            {setup.maskedLabel}
          </h1>
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-mid">
            {setup.duel ? `Friend duel, room ${setup.room.toUpperCase()}` : "Ranked"} · {format.label} · {setup.difficulty} · Asset
            <Redacted label="Asset" width={44} /> · Date <Redacted label="Date" width={36} />
          </p>
          <p className="text-sm text-lo">
            {formatMoney(m.startingCapital, m.currency)} virtual capital, up to {m.maxLeverage}× leverage
          </p>
        </div>

        <div className="grid gap-px bg-line sm:grid-cols-2">
          <div className="flex flex-col gap-3 bg-surface p-6">
            <span className="text-[11px] font-medium text-lo">Your opponent</span>
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-medium text-hi">{gp.name}</span>
              <TierBadge rating={gp.rating} />
            </div>
            <span className="text-xs text-lo">{ghostStyleLabel(gp.style)} · trades the identical tape</span>
            <div className="mt-1 flex items-center gap-3 text-sm">
              <span className="text-lo">Elo stakes</span>
              <span className="num text-profit">+{stakes.win}</span>
              <span className="num text-loss">{stakes.loss}</span>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 bg-surface p-6 text-xs text-mid">
            <span className="text-[11px] font-medium text-lo">Rules</span>
            <p className="flex gap-2">
              <Timer className="mt-0.5 size-3.5 shrink-0 text-lo" />
              The {format.minutes}-minute clock never stops. Pause freezes candles, not time.
            </p>
            <p className="flex gap-2">
              <EyeOff className="mt-0.5 size-3.5 shrink-0 text-lo" />
              Ticker, date and price level are hidden until the final bell.
            </p>
            <p className="flex gap-2">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-lo" />
              Ranked on the Composite Arena Score. At least {m.minTradesBlitz} trades for full activity credit.
            </p>
          </div>
        </div>

        <div className="border-t border-line p-6">
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-lo">
            <Keyboard className="size-3.5" />
            {SHORTCUTS.map(([k, label]) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <Kbd>{k}</Kbd>
                {label}
              </span>
            ))}
          </div>

          {blocked ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-gold/25 bg-gold-soft p-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="flex items-center gap-2 text-sm text-gold">
                <Lock className="size-4" />
                You&apos;ve used today&apos;s {m.freeBattlesPerDay} free ranked battles.
              </span>
              <div className="flex gap-2">
                <ButtonLink href="/arena#duel" size="sm" variant="secondary">
                  Duel a friend (free)
                </ButtonLink>
                <ButtonLink href="/pricing" size="sm" variant="gold">
                  Go Pro · {formatMoney(m.pro.monthly, m.currency)}/mo
                </ButtonLink>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-lo">
                {setup.duel
                  ? "Friend duels don't use your daily allowance."
                  : user.isPro
                    ? "Pro: unlimited ranked battles."
                    : `${Number.isFinite(left) ? left : "∞"} free ranked battle${left === 1 ? "" : "s"} left today.`}
              </span>
              <Button size="lg" onClick={onStart} disabled={busy}>
                <Play className="size-4 fill-current" />
                {busy ? "Ringing the bell…" : "Start the clock"}
              </Button>
            </div>
          )}
          {err && <p className="mt-3 text-xs text-loss">{err}</p>}
        </div>
      </motion.div>
    </div>
  );
}
