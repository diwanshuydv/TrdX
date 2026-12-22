"use client";

import { ArrowRight, Play } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { useMarket } from "@/store/useMarket";

export function FinalCTA() {
  const m = useMarket();
  return (
    <section className="mx-auto w-full max-w-7xl px-5 pt-8 pb-8 sm:px-8">
      <div className="glass flex flex-col gap-8 rounded-3xl border border-line p-8 sm:p-12 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex max-w-2xl flex-col gap-4">
          <h2 className="text-balance text-3xl font-medium tracking-[-0.025em] sm:text-[40px] sm:leading-[1.1]">
            Your first blind battle takes ten minutes
          </h2>
          <p className="text-base text-mid">
            {m.hero.capitalLabel}. No deposit and no card, just a hidden chart and a simulated rival on the same tape.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/arena" size="lg">
            <Play className="size-4 fill-current" />
            Enter the arena
          </ButtonLink>
          <ButtonLink href="/arena#duel" size="lg" variant="ghost">
            Duel a friend
            <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
