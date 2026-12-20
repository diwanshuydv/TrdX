"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, CreditCard, Loader2, Lock, Minus, ShieldCheck, Smartphone, Sparkles, Wallet, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Pricing } from "@/components/landing/Pricing";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Section } from "@/components/ui/misc";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/cn";
import { easeOut, fade, spring } from "@/lib/design/motion";
import { useAppStore, type BillingPeriod } from "@/store/useAppStore";
import { useMarket } from "@/store/useMarket";

const COMPARE: { group: string; rows: [string, boolean | string, boolean | string][] }[] = [
  {
    group: "Compete",
    rows: [
      ["Ranked blitz battles", "2 / day", "Unlimited"],
      ["1v1 friend duels", true, true],
      ["Leaderboards & leagues", true, true],
      ["Pro-only sponsored arenas", false, true],
    ],
  },
  {
    group: "Learn",
    rows: [
      ["AI post-mortem", "Headline + top issue", "Full behavioural breakdown"],
      ["Scenario replay & rewind", false, true],
      ["Advanced packs (F&O chains / macro & metals)", false, true],
      ["Profile analytics history", "Last 10 battles", "Full history"],
    ],
  },
  {
    group: "Career",
    rows: [
      ["Verified skill scorecard", "View only", "Shareable link + PNG"],
      ["Pipeline / prop-evaluation priority", false, true],
    ],
  },
];

const FAQ: [string, string][] = [
  ["Is this real-money trading or gambling?", "No. Every trade uses virtual capital on historical data. There are no deposits, wagers or cash-out mechanics. Pro is a learning subscription, like any EdTech product."],
  ["What happens when I hit the free daily limit?", "Ranked blitz battles reset at local midnight. Friend duels are always free and unlimited."],
  ["Can I cancel anytime?", "Yes. Cancel from this page and Pro stays active until the end of the period you paid for."],
  ["How are Global prize tournaments funded?", "Entirely by sponsoring brokers. Entry to free tournaments never requires a purchase, and Pro-only arenas are a subscriber perk, not a buy-in."],
];

export function PricingPage() {
  const isPro = useAppStore((s) => s.user.isPro);
  const setPro = useAppStore((s) => s.setPro);
  const [open, setOpen] = useState(false);
  const m = useMarket();

  return (
    <>
      <div className="pt-4">
        <Pricing onUpgrade={isPro ? undefined : () => setOpen(true)} />
      </div>

      <div className="mx-auto -mt-10 mb-16 flex max-w-7xl justify-center px-5 sm:px-8">
        {isPro ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gold/25 bg-gold-soft px-4 py-3 text-sm">
            <Sparkles className="size-4 text-gold" />
            <span className="text-hi">You&apos;re on Pro.</span>
            <button type="button" onClick={() => setPro(false)} className="text-xs text-lo underline-offset-2 hover:text-mid hover:underline">
              Cancel subscription (demo)
            </button>
          </div>
        ) : (
          <Button size="lg" variant="gold" onClick={() => setOpen(true)}>
            <Sparkles className="size-4" />
            Upgrade to Pro · {m.money(m.pro.monthly)}/mo
          </Button>
        )}
      </div>

      <Section eyebrow="Compare plans" title="Everything in Pro, line by line." className="pb-16">
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-surface">
              <tr className="border-b border-line text-left">
                <th className="px-5 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-lo">Feature</th>
                <th className="px-5 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-lo">Free</th>
                <th className="px-5 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-gold">Pro</th>
              </tr>
            </thead>
            {COMPARE.map((g) => (
              <tbody key={g.group}>
                <tr className="border-b border-line bg-canvas">
                  <td colSpan={3} className="px-5 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-faint">
                    {g.group}
                  </td>
                </tr>
                {g.rows.map(([label, free, pro]) => (
                  <tr key={label} className="border-b border-line last:border-b-0">
                    <td className="px-5 py-3 text-mid">{label}</td>
                    <td className="px-5 py-3">
                      <Cell v={free} />
                    </td>
                    <td className="px-5 py-3">
                      <Cell v={pro} pro />
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Section>

      <Section eyebrow="FAQ" title="Questions, answered." className="pb-8">
        <div className="flex max-w-3xl flex-col divide-y divide-line rounded-2xl border border-line">
          {FAQ.map(([q, a]) => (
            <FaqItem key={q} q={q} a={a} />
          ))}
        </div>
      </Section>

      <AnimatePresence>{open && <Checkout onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function Cell({ v, pro }: { v: boolean | string; pro?: boolean }) {
  if (v === true) return <Check className={cn("size-4", pro ? "text-gold" : "text-profit")} aria-label="Included" />;
  if (v === false) return <Minus className="size-4 text-faint" aria-label="Not included" />;
  return <span className={cn("text-xs", pro ? "text-hi" : "text-mid")}>{v}</span>;
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left">
        <span className="text-[15px] text-hi">{q}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-lo transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.22, ease: easeOut }} className="overflow-hidden">
            <p className="px-5 pb-4 text-sm leading-relaxed text-mid">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type Method = "upi" | "card" | "netbanking" | "wallet";

function Checkout({ onClose }: { onClose: () => void }) {
  const m = useMarket();
  const billing = useAppStore((s) => s.billing);
  const setBilling = useAppStore((s) => s.setBilling);
  const setPro = useAppStore((s) => s.setPro);
  const [method, setMethod] = useState<Method>(m.mode === "india" ? "upi" : "card");
  const [stage, setStage] = useState<"review" | "processing" | "done">("review");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stage !== "processing" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, stage]);

  const months = billing === "annual" ? 12 : 1;
  const subtotal = m.proPrice(billing) * months;
  const gst = m.mode === "india" ? Math.round(subtotal * 0.18 * 100) / 100 : 0;
  const total = subtotal + gst;
  const methods: { id: Method; label: string; icon: typeof CreditCard }[] =
    m.mode === "india"
      ? [
          { id: "upi", label: "UPI", icon: Smartphone },
          { id: "card", label: "Card", icon: CreditCard },
          { id: "netbanking", label: "Net banking", icon: Wallet },
        ]
      : [
          { id: "card", label: "Card", icon: CreditCard },
          { id: "wallet", label: "Wallet", icon: Wallet },
        ];

  const pay = () => {
    setStage("processing");
    window.setTimeout(() => {
      setPro(true);
      setStage("done");
    }, 1400);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={fade}
      className="fixed inset-0 z-50 flex items-end justify-center bg-canvas/80 backdrop-blur-md sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
      onClick={(e) => e.target === e.currentTarget && stage !== "processing" && onClose()}
    >
      <motion.div
        initial={{ y: 24, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 16, opacity: 0 }}
        transition={spring}
        className="w-full max-w-md overflow-hidden border border-line-strong bg-surface shadow-pop sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="checkout-title" className="flex items-center gap-2 text-[15px] font-semibold">
            <Sparkles className="size-4 text-gold" />
            {stage === "done" ? "Welcome to Pro" : "Upgrade to TrdX Pro"}
          </h2>
          {stage !== "processing" && (
            <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-lo hover:text-hi">
              <X className="size-4" />
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">
          {stage === "done" ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="flex flex-col items-center gap-4 p-8 text-center">
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.1 }}
                className="flex size-14 items-center justify-center rounded-full bg-gold-soft"
              >
                <Check className="size-7 text-gold" />
              </motion.span>
              <p className="text-lg font-semibold">You&apos;re Pro.</p>
              <p className="text-sm text-mid">Unlimited ranked battles, full post-mortems and advanced packs are unlocked.</p>
              <Button onClick={onClose} variant="gold" className="w-full">
                Start trading
              </Button>
            </motion.div>
          ) : (
            <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-5 p-5">
              <SegmentedControl<BillingPeriod>
                label="Billing period"
                value={billing}
                onChange={setBilling}
                className="w-full [&>button]:flex-1"
                options={[
                  { value: "monthly", label: `Monthly · ${m.money(m.pro.monthly)}` },
                  { value: "annual", label: `Annual · ${m.money(m.pro.annualPerMonth)}/mo` },
                ]}
              />
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Payment method</span>
                <div className={cn("grid gap-2", methods.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
                  {methods.map((mt) => (
                    <button
                      key={mt.id}
                      type="button"
                      onClick={() => setMethod(mt.id)}
                      aria-pressed={method === mt.id}
                      className={cn(
                        "flex h-16 flex-col items-center justify-center gap-1 rounded-lg border text-xs transition-colors",
                        method === mt.id ? "border-line-strong bg-surface-3 text-hi" : "border-line text-lo hover:text-mid",
                      )}
                    >
                      <mt.icon className="size-4" />
                      {mt.label}
                    </button>
                  ))}
                </div>
                <p className="flex items-start gap-1.5 text-[11px] leading-snug text-faint">
                  <Lock className="mt-px size-3 shrink-0" />
                  In production, payment details are entered on the payment provider&apos;s secure hosted page. TrdX never sees or stores them.
                </p>
              </div>
              <dl className="num flex flex-col gap-1.5 rounded-xl border border-line bg-canvas/50 p-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-lo">Pro · {billing === "annual" ? "12 months" : "1 month"}</dt>
                  <dd className="text-hi">{m.money(subtotal, { decimals: 2 })}</dd>
                </div>
                {m.mode === "india" ? (
                  <div className="flex justify-between">
                    <dt className="text-lo">GST (18%)</dt>
                    <dd className="text-hi">{m.money(gst, { decimals: 2 })}</dd>
                  </div>
                ) : (
                  <div className="flex justify-between">
                    <dt className="text-lo">Taxes</dt>
                    <dd className="text-lo">Calculated by region</dd>
                  </div>
                )}
                <div className="mt-1 flex justify-between border-t border-line pt-2">
                  <dt className="text-mid">Total due today</dt>
                  <dd className="font-semibold text-hi">{m.money(total, { decimals: 2 })}</dd>
                </div>
              </dl>
              <Button variant="gold" size="lg" onClick={pay} disabled={stage === "processing"}>
                {stage === "processing" ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                {stage === "processing" ? "Confirming…" : "Simulate payment (demo)"}
              </Button>
              <p className="text-center text-[11px] text-faint">
                Demo checkout: no charge is made. <Badge tone="neutral" className="ml-1 h-5 px-2 text-[10px]">Test mode</Badge>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
