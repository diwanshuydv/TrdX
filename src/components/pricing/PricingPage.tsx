"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Pricing } from "@/components/landing/Pricing";
import { Section } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { easeOut } from "@/lib/design/motion";

const FAQ: [string, string][] = [
  ["Is this real-money trading or gambling?", "No. Every trade uses virtual capital on reconstructed past sessions. There are no deposits, wagers, prizes or cash-out mechanics."],
  ["What happens when I hit the free daily limit?", "Ranked battles reset at your local midnight. Friend duels are free and unlimited."],
  ["When can I buy Pro?", "It is not on sale yet, and nothing on this site takes a payment. The price shown is a plan and may change before launch."],
];

export function PricingPage() {
  return (
    <>
      <div className="pt-4">
        <Pricing />
      </div>
      <Section title="Questions" className="pb-8">
        <div className="glass flex max-w-3xl flex-col divide-y divide-line rounded-2xl border border-line">
          {FAQ.map(([q, a]) => (
            <FaqItem key={q} q={q} a={a} />
          ))}
        </div>
      </Section>
    </>
  );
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
