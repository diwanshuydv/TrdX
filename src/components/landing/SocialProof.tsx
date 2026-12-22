"use client";

import { cn } from "@/lib/cn";
import { useMarket } from "@/store/useMarket";

/**
 * Proof band. Unverified figures stay as visible slots until real numbers
 * exist; replace each `[ … ]` value with a sourced figure before launch.
 */
export function SocialProof() {
  const m = useMarket();
  const items = [
    { value: "[battles played]", label: "Blind battles played", slot: true },
    { value: "[campus teams]", label: "Campus teams in leagues", slot: true },
    { value: "10 min", label: "One ranked blitz battle", slot: false },
    { value: m.money(0), label: "Real money at risk, ever", slot: false },
  ];
  return (
    <section aria-label="TrdX in numbers" className="mx-auto w-full max-w-7xl px-5 sm:px-8">
      <dl className="glass grid grid-cols-2 gap-y-8 rounded-2xl border border-line px-6 py-8 sm:px-8 lg:grid-cols-4">
        {items.map((it) => (
          <div key={it.label} className="flex flex-col gap-2 pr-6">
            <dt className="order-2 text-sm text-lo">{it.label}</dt>
            <dd className={cn("order-1 num text-[28px] leading-none font-medium", it.slot ? "text-faint" : "text-hi")}>{it.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
