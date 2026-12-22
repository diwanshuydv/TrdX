"use client";

import { useMarket } from "@/store/useMarket";

/** Facts about the product itself. Add usage numbers here only once they are real. */
export function SocialProof() {
  const m = useMarket();
  const items = [
    { value: "10 min", label: "One ranked blitz battle" },
    { value: m.money(m.startingCapital, { compact: true }), label: "Virtual capital per match" },
    { value: "0–1000", label: "Composite score, re-run on the server" },
    { value: m.money(0), label: "Real money at risk, ever" },
  ];
  return (
    <section aria-label="TrdX in numbers" className="mx-auto w-full max-w-7xl px-5 sm:px-8">
      <dl className="glass grid grid-cols-2 gap-y-8 rounded-2xl border border-line px-6 py-8 sm:px-8 lg:grid-cols-4">
        {items.map((it) => (
          <div key={it.label} className="flex flex-col gap-2 pr-6">
            <dt className="order-2 text-sm text-lo">{it.label}</dt>
            <dd className="order-1 num text-[28px] leading-none font-medium text-hi">{it.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
