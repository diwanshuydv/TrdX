"use client";

import { motion } from "motion/react";
import { Play, Users } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { easeOut } from "@/lib/design/motion";
import { useMarket } from "@/store/useMarket";

export function FinalCTA() {
  const m = useMarket();
  return (
    <section className="mx-auto w-full max-w-7xl px-5 pt-8 sm:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.6, ease: easeOut }}
        className="relative isolate overflow-hidden rounded-3xl border border-line-strong bg-surface px-6 py-16 text-center shadow-pop sm:px-12"
      >
        <div aria-hidden className="bg-grid mask-fade-radial absolute inset-0 -z-10 opacity-70" />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-[radial-gradient(ellipse_50%_60%_at_50%_100%,rgba(16,185,129,0.10),transparent_70%)]"
        />
        <span className="text-xs font-medium uppercase tracking-[0.14em] text-lo">The bell is about to ring</span>
        <h2 className="mx-auto mt-4 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-5xl">
          Your first blind battle takes ten minutes.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-balance text-[15px] text-mid">
          {m.hero.capitalLabel}. No deposit, no card, no luck. Just you, a masked chart and a rival who wants your Elo.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/arena" size="lg">
            <Play className="size-4 fill-current" />
            Enter the arena
          </ButtonLink>
          <ButtonLink href="/arena#duel" size="lg" variant="secondary">
            <Users className="size-4" />
            Duel a friend
          </ButtonLink>
        </div>
      </motion.div>
    </section>
  );
}
