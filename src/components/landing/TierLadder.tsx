"use client";

import { motion } from "motion/react";
import { Section } from "@/components/ui/misc";
import { TierCrest } from "@/components/ui/TierBadge";
import { cn } from "@/lib/cn";
import { easeOut } from "@/lib/design/motion";
import { TIERS, tierFor } from "@/lib/engine/elo";
import type { TierId } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

/** Target season distribution used for matchmaking bands. */
const DISTRIBUTION: Record<TierId, number> = {
  bronze: 31,
  silver: 27,
  gold: 21,
  platinum: 12,
  diamond: 7,
  grandmaster: 2,
};

export function TierLadder() {
  const elo = useAppStore((s) => s.user.elo);
  const hydrated = useAppStore((s) => s.hydrated);
  const mine = tierFor(elo).id;

  return (
    <Section
      id="tiers"
      eyebrow="Live Elo tiers"
      title="From Bronze to Grandmaster."
      sub="Every ranked battle moves your rating. Tiers set your matchmaking band, league eligibility and access to partner pipelines."
      className="py-24"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {TIERS.map((t, i) => {
          const gm = t.id === "grandmaster";
          const you = hydrated && t.id === mine;
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.5, delay: i * 0.06, ease: easeOut }}
              className={cn(
                "relative flex flex-col gap-4 overflow-hidden rounded-xl border p-4",
                gm ? "border-gold/30 bg-gradient-to-b from-gold/[0.08] to-surface" : "border-line bg-surface",
                you && "ring-1 ring-hi/30",
              )}
            >
              {you && (
                <span className="absolute top-3 right-3 rounded-full bg-hi px-1.5 py-0.5 text-[10px] font-semibold text-canvas">
                  YOU
                </span>
              )}
              <TierCrest tier={t.id} size={40} />
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold" style={{ color: t.color }}>
                  {t.label}
                </span>
                <span className="num text-xs text-lo">
                  {Number.isFinite(t.max) ? `${t.min}–${t.max - 1}` : `${t.min}+`}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="h-1 overflow-hidden rounded-full bg-white/[0.05]">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: t.color }}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${(DISTRIBUTION[t.id] / 31) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: 0.2 + i * 0.05, ease: easeOut }}
                  />
                </div>
                <span className="num text-[11px] text-lo">{DISTRIBUTION[t.id]}% of players</span>
              </div>
            </motion.div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-faint">Distribution shows the target season curve used for matchmaking bands.</p>
    </Section>
  );
}
