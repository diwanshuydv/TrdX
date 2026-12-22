"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Play } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { ModeSwitcher } from "@/components/shell/ModeSwitcher";
import { easeOut } from "@/lib/design/motion";
import { useAppStore } from "@/store/useAppStore";
import { useMarket } from "@/store/useMarket";
import { MiniReplay, type PreviewData } from "./MiniReplay";
import type { MarketMode } from "@/lib/types/domain";

export function Hero({ previews }: { previews: Record<MarketMode, PreviewData> }) {
  const m = useMarket();
  // Persisted mode arrives after hydration; keep mode-specific copy hidden until then so it never flashes.
  const hydrated = useAppStore((s) => s.hydrated);

  return (
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pt-12 pb-24 sm:px-8 lg:min-h-[calc(100dvh-4.25rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pt-8 lg:pb-16">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: easeOut }}
        className="flex flex-col gap-8"
      >
        <ModeSwitcher className="self-start" />

        <div className={`flex min-h-[248px] flex-col gap-5 transition-opacity duration-300 ${hydrated ? "opacity-100" : "opacity-0"}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={m.mode}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: easeOut }}
              className="flex flex-col gap-5"
            >
              <h1 className="text-balance text-[40px] font-medium leading-[1.06] tracking-[-0.03em] text-hi sm:text-[52px]">
                {m.hero.headline}
              </h1>
              <p className="max-w-[34rem] text-lg leading-[1.6] text-mid">{m.hero.sub}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/arena" size="lg">
            <Play className="size-4 fill-current" />
            Start a blind battle
          </ButtonLink>
          <ButtonLink href="/arena#duel" size="lg" variant="ghost">
            Challenge a friend
            <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: easeOut, delay: 0.08 }}
      >
        <MiniReplay previews={previews} />
      </motion.div>
    </section>
  );
}
