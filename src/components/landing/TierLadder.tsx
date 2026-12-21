"use client";

import { motion } from "motion/react";
import { Section } from "@/components/ui/misc";
import { TierCrest } from "@/components/ui/TierBadge";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/design/motion";
import { TIERS, tierFor } from "@/lib/engine/elo";
import { useAppStore } from "@/store/useAppStore";

/** The ladder runs from 800 to 2100 Elo so every band has visible width. */
const LO = 800;
const HI = 2100;
const pos = (elo: number) => Math.min(1, Math.max(0, (elo - LO) / (HI - LO)));

export function TierLadder() {
  const elo = useAppStore((s) => s.user.elo);
  const hydrated = useAppStore((s) => s.hydrated);
  const mine = tierFor(elo);

  return (
    <Section
      id="tiers"
      title="From Bronze to Grandmaster"
      sub="Every ranked battle moves your Elo. Your tier sets your matchmaking band, your league eligibility and your access to partner pipelines."
      className="py-16 lg:py-20"
    >
      <div className="relative pt-10">
        {hydrated && (
          <motion.div
            className="absolute top-0 flex -translate-x-1/2 flex-col items-center gap-1"
            initial={{ left: `${pos(LO) * 100}%`, opacity: 0 }}
            animate={{ left: `${pos(elo) * 100}%`, opacity: 1 }}
            transition={spring}
          >
            <span className="num rounded-md bg-hi px-1.5 py-0.5 text-[11px] font-medium text-canvas">You · {elo}</span>
            <span aria-hidden className="h-3 w-px bg-hi" />
          </motion.div>
        )}

        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          {TIERS.map((t) => {
            const start = Math.max(LO, t.min);
            const end = Number.isFinite(t.max) ? t.max : HI;
            return (
              <div
                key={t.id}
                className={cn("h-full", t.id === mine.id && hydrated ? "opacity-100" : "opacity-40")}
                style={{ width: `${((end - start) / (HI - LO)) * 100}%`, backgroundColor: t.color }}
              />
            );
          })}
        </div>

        <ol className="mt-6 grid grid-cols-3 gap-y-6 sm:grid-cols-6">
          {TIERS.map((t) => (
            <li key={t.id} className="flex flex-col gap-2">
              <TierCrest tier={t.id} size={28} />
              <span className={cn("text-sm font-medium", t.id === "grandmaster" ? "text-gold" : "text-hi")}>{t.label}</span>
              <span className="num text-xs text-lo">{Number.isFinite(t.max) ? `${t.min}–${t.max - 1}` : `${t.min}+`}</span>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
