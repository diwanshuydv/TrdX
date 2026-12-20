"use client";

import { AnimatePresence, motion } from "motion/react";
import { Building, Check, Minus, Sparkles } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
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

function features(mode: "india" | "global", freePerDay: number): Feature[] {
  return [
    { label: "Blitz blind battles", free: `${freePerDay} / day`, pro: "Unlimited" },
    { label: "Ranked Elo & leaderboards", free: true, pro: true },
    { label: "1v1 friend duels", free: true, pro: true },
    { label: "AI post-mortem", free: "Summary", pro: "Deep mistake breakdown" },
    {
      label: mode === "india" ? "F&O option-chain scenarios" : "Macro-event & metals packs",
      free: false,
      pro: true,
    },
    { label: "Unlimited replays & scenario rewind", free: false, pro: true },
    { label: "Verified skill scorecard link", free: false, pro: true },
    {
      label: mode === "india" ? "Prop-desk pipeline priority review" : "Priority prop-evaluation seeding",
      free: false,
      pro: true,
    },
  ];
}

function Cell({ v }: { v: boolean | string }) {
  if (v === true) return <Check className="size-4 text-profit" aria-label="Included" />;
  if (v === false) return <Minus className="size-4 text-faint" aria-label="Not included" />;
  return <span className="text-xs text-mid">{v}</span>;
}

export function Pricing({ onUpgrade }: { onUpgrade?: () => void } = {}) {
  const m = useMarket();
  const billing = useAppStore((s) => s.billing);
  const setBilling = useAppStore((s) => s.setBilling);
  const price = m.proPrice(billing);
  const saving = Math.round((1 - m.pro.annualPerMonth / m.pro.monthly) * 100);
  const list = features(m.mode, m.freeBattlesPerDay);

  return (
    <Section
      id="pricing"
      eyebrow="Pricing"
      title="Free to compete. Pro to master."
      sub={`Transparent pricing in ${m.currency}. No deposits, no entry fees, no wagering. Pro is a learning subscription, nothing more.`}
      className="py-24"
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
                  <span className="num text-[10px] text-profit">−{saving}%</span>
                </>
              ),
            },
          ]}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr_0.8fr]">
        {/* Free */}
        <div className="card flex flex-col rounded-2xl p-6">
          <span className="text-sm font-medium text-mid">Free</span>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="num text-4xl font-semibold tracking-tight">{m.money(0)}</span>
            <span className="text-sm text-lo">forever</span>
          </div>
          <p className="mt-2 text-sm text-lo">Everything you need to start climbing.</p>
          <ButtonLink href="/arena" variant="secondary" className="mt-6">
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
        <div className="relative flex flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface p-6 shadow-pop">
          <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-hi">
              <Sparkles className="size-4 text-gold" />
              Pro
            </span>
            <Badge tone="gold">Most popular</Badge>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${m.mode}-${billing}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={fade}
                className="num text-4xl font-semibold tracking-tight"
              >
                {m.money(price)}
              </motion.span>
            </AnimatePresence>
            <span className="text-sm text-lo">/ month</span>
          </div>
          <p className="mt-2 text-sm text-lo">
            {billing === "annual"
              ? `Billed ${m.money(m.pro.annualPerMonth * 12)} yearly. Cancel anytime.`
              : "Billed monthly. Cancel anytime."}
          </p>
          {onUpgrade ? (
            <Button variant="gold" className="mt-6" onClick={onUpgrade}>
              Upgrade to Pro
            </Button>
          ) : (
            <ButtonLink href="/pricing" variant="gold" className="mt-6">
              Upgrade to Pro
            </ButtonLink>
          )}
          <ul className="mt-6 flex flex-col">
            {list.map((f) => (
              <li key={f.label} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-sm last:border-b-0">
                <span className="text-hi">{f.label}</span>
                <Cell v={f.pro} />
              </li>
            ))}
          </ul>
        </div>

        {/* Sponsors */}
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-dashed border-line-strong p-6">
          <div className="flex flex-col gap-3">
            <Building className="size-5 text-mid" />
            <span className="text-sm font-medium text-hi">
              {m.mode === "india" ? "Campuses & league sponsors" : "Brokers & prop firms"}
            </span>
            <p className="text-sm leading-relaxed text-lo">
              {m.mode === "india"
                ? "Run branded inter-college leagues, scout verified talent and host hiring challenges for your desk."
                : "Sponsor USD arenas, fund prize pools and run white-label prop-evaluation challenges with built-in integrity checks."}
            </p>
          </div>
          <ButtonLink href="/tournaments" variant="outline">
            Partner with us
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
