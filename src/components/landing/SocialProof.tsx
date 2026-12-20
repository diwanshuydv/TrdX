"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { easeOut } from "@/lib/design/motion";

/**
 * Launch targets shown on the landing page. Wire these to live analytics
 * (battles played, active teams, median post-mortem latency) post-launch.
 */
const METRICS = [
  { value: 1_000_000, suffix: "+", label: "Blind battles targeted in season one", format: "compact" as const },
  { value: 250, suffix: "+", label: "Campus teams in the inter-college pipeline", format: "int" as const },
  { value: 30, suffix: "s", label: "AI post-mortem delivered after the bell", format: "int" as const },
  { value: 0, suffix: "", label: "Real money deposited, wagered or at risk", format: "int" as const, prefix: "₹0 / $" },
];

function Counter({ to, format, prefix = "", suffix }: { to: number; format: "compact" | "int"; prefix?: string; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => {
    const n =
      format === "compact"
        ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Math.round(v))
        : Math.round(v).toLocaleString("en-US");
    return `${prefix}${n}${suffix}`;
  });
  useEffect(() => {
    if (!inView) return;
    const c = animate(mv, to, { duration: 1.6, ease: easeOut });
    return () => c.stop();
  }, [inView, mv, to]);
  return (
    <motion.span ref={ref} className="num">
      {text}
    </motion.span>
  );
}

export function SocialProof() {
  return (
    <section aria-label="Platform metrics" className="mx-auto w-full max-w-7xl px-5 sm:px-8">
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line lg:grid-cols-4">
        {METRICS.map((m, i) => (
          <div
            key={m.label}
            className={cn(
              "flex flex-col gap-2 bg-surface/60 p-6 sm:p-8",
              i % 2 === 0 && "border-r border-line",
              i < 2 && "border-b border-line lg:border-b-0",
              i === 1 && "lg:border-r",
            )}
          >
            <span className="text-3xl font-semibold tracking-tight text-hi sm:text-4xl">
              <Counter to={m.value} format={m.format} prefix={m.prefix} suffix={m.suffix} />
            </span>
            <span className="text-sm leading-snug text-lo">{m.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-faint">Season-one launch targets.</p>
    </section>
  );
}
