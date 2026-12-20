"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, EyeOff, Play, ShieldCheck, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ModeSwitcher } from "@/components/shell/ModeSwitcher";
import { easeOut, fade, fadeUp, stagger } from "@/lib/design/motion";
import { useMarket } from "@/store/useMarket";
import { useAppStore } from "@/store/useAppStore";
import { MiniReplay, type PreviewData } from "./MiniReplay";
import type { MarketMode } from "@/lib/types/domain";

const PILLARS = [
  { icon: EyeOff, label: "Blind replays", sub: "Ticker & date hidden" },
  { icon: Sparkles, label: "AI post-mortem", sub: "30-second debrief" },
  { icon: ShieldCheck, label: "Fair-play score", sub: "Not raw P&L" },
];

export function Hero({ previews }: { previews: Record<MarketMode, PreviewData> }) {
  const m = useMarket();
  // Persisted mode arrives after hydration; hold mode-specific copy invisible until then so it never flashes.
  const hydrated = useAppStore((s) => s.hydrated);
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden className="bg-grid mask-fade-radial absolute inset-0 -z-10 opacity-80" />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(255,255,255,0.06),transparent_70%)]"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pt-12 pb-20 sm:px-8 lg:grid-cols-[1fr_1.08fr] lg:gap-14 lg:pt-20 lg:pb-28">
        <motion.div variants={stagger(0.05, 0.07)} initial="hidden" animate="show" className="flex flex-col gap-7">
          <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-3">
            <ModeSwitcher />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={m.mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
                <Badge tone="profit">
                  <ShieldCheck className="size-3" />
                  {m.compliance.badge}
                </Badge>
              </motion.span>
            </AnimatePresence>
          </motion.div>

          <motion.div
            variants={fadeUp}
            className={`flex min-h-[220px] flex-col gap-5 transition-opacity duration-300 sm:min-h-[200px] ${hydrated ? "opacity-100" : "opacity-0"}`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={m.mode}
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                transition={{ duration: 0.32, ease: easeOut }}
                className="flex flex-col gap-5"
              >
                <span className="text-xs font-medium uppercase tracking-[0.14em] text-lo">{m.hero.eyebrow}</span>
                <h1 className="text-balance text-[40px] font-semibold leading-[1.04] tracking-[-0.04em] text-hi sm:text-[56px] lg:text-[62px]">
                  {m.hero.headline}
                </h1>
                <p className="max-w-xl text-balance text-[16px] leading-relaxed text-mid sm:text-[17px]">{m.hero.sub}</p>
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-3">
            <ButtonLink href="/arena" size="lg">
              <Play className="size-4 fill-current" />
              Start a blind battle
            </ButtonLink>
            <ButtonLink href="/arena#duel" size="lg" variant="secondary">
              Challenge a friend
              <ArrowRight className="size-4" />
            </ButtonLink>
          </motion.div>

          <motion.p variants={fadeUp} className="text-xs text-lo">
            {m.hero.capitalLabel} · {m.freeBattlesPerDay} free battles daily · No card required
          </motion.p>

          <motion.ul variants={fadeUp} className="grid max-w-lg grid-cols-3 gap-3 border-t border-line pt-6">
            {PILLARS.map((p) => (
              <li key={p.label} className="flex flex-col gap-1.5">
                <p.icon className="size-4 text-mid" />
                <span className="text-[13px] font-medium text-hi">{p.label}</span>
                <span className="text-xs text-lo">{p.sub}</span>
              </li>
            ))}
          </motion.ul>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, ease: easeOut, delay: 0.15 }}
          className="relative"
        >
          <div aria-hidden className="absolute -inset-px -z-10 rounded-[18px] bg-gradient-to-b from-white/10 to-transparent" />
          <MiniReplay previews={previews} />
          <p className="mt-3 text-center text-xs text-lo">
            Try it now: this is a real blind replay. Go long or short, then beat the rival ghost.
          </p>
        </motion.div>
      </div>
    </section>
  );
}
