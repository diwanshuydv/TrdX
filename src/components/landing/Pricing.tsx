"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Minus } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Section } from "@/components/ui/misc";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/cn";
import { fade } from "@/lib/design/motion";
import { useAppStore, type BillingPeriod } from "@/store/useAppStore";
import { useMarket } from "@/store/useMarket";

interface Feature {
  label: string;
  free: boolean | string;
  pro: boolean | string;
}

function features(freePerDay: number): Feature[] {
  return [
    { label: "Ranked blind battles", free: `${freePerDay} / day`, pro: "Unlimited" },
    { label: "Elo rating and leaderboard", free: true, pro: true },
    { label: "Friend duels", free: true, pro: true },
    { label: "Full post-match debrief", free: true, pro: true },
    { label: "Public profile and scorecard image", free: true, pro: true },
    { label: "Scenario rewind", free: false, pro: "Planned" },
    { label: "Advanced scenario packs", free: false, pro: "Planned" },
  ];
}

function Cell({ v }: { v: boolean | string }) {
  if (v === true) return <Check className="size-4 text-profit" aria-label="Included" />;
  if (v === false) return <Minus className="size-4 text-faint" aria-label="Not included" />;
  return <span className="text-xs text-mid">{v}</span>;
}

export function Pricing() {
  const m = useMarket();
  const billing = useAppStore((s) => s.billing);
  const setBilling = useAppStore((s) => s.setBilling);
  const price = m.proPrice(billing);
  const saving = Math.round((1 - m.pro.annualPerMonth / m.pro.monthly) * 100);
  const list = features(m.freeBattlesPerDay);

  return (
    <Section
      id="pricing"
      title="Free while we build Pro"
      sub={`Everything live today is free. Pro is not on sale yet; the price below is what we plan to charge, in ${m.currency}.`}
      className="py-16 lg:py-20"
    >
      <div className="mb-8 flex items-center gap-3">
        <SegmentedControl<BillingPeriod>
          label="Billing period"
          value={billing}
          onChange={setBilling}
          options={[
            { value: "monthly", label: "Monthly" },
            {
              value: "annual",
              label: (
                <>
                  Annual
                  <span className="num text-[11px] text-lo">−{saving}%</span>
                </>
              ),
            },
          ]}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Free */}
        <div className="glass card flex flex-col rounded-2xl p-6">
          <span className="text-sm font-medium text-mid">Free</span>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="num text-4xl font-medium tracking-tight">{m.money(0)}</span>
            <span className="text-sm text-lo">forever</span>
          </div>
          <p className="mt-2 text-sm text-lo">Everything you need to start climbing.</p>
          <ButtonLink href="/arena" variant="secondary" className="mt-8">
            Start playing
          </ButtonLink>
          <ul className="mt-6 flex flex-col">
            {list.map((f) => (
              <li key={f.label} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-sm last:border-b-0">
                <span className={cn(f.free === false ? "text-lo" : "text-mid")}>{f.label}</span>
                <Cell v={f.free} />
              </li>
            ))}
          </ul>
        </div>

        {/* Pro */}
        <div className="relative flex flex-col overflow-hidden glass rounded-2xl border border-line-strong p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-hi">Pro</span>
            <span className="text-xs text-lo">Coming later</span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${m.mode}-${billing}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={fade}
                className="num text-4xl font-medium tracking-tight"
              >
                {m.money(price)}
              </motion.span>
            </AnimatePresence>
            <span className="text-sm text-lo">/ month</span>
          </div>
          <p className="mt-2 text-sm text-lo">
            {billing === "annual"
              ? `Planned price, ${m.money(m.pro.annualPerMonth * 12)} billed yearly.`
              : "Planned price, billed monthly."}
          </p>
          <Button className="mt-8" variant="secondary" disabled>
            Not on sale yet
          </Button>
          <ul className="mt-6 flex flex-col">
            {list.map((f) => (
              <li key={f.label} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-sm last:border-b-0">
                <span className="text-hi">{f.label}</span>
                <Cell v={f.pro} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
