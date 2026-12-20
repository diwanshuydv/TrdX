import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "profit" | "loss" | "gold" | "info" | "live";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-white/[0.04] text-mid border-line",
  profit: "bg-profit-soft text-profit border-profit/20",
  loss: "bg-loss-soft text-loss border-loss/20",
  gold: "bg-gold-soft text-gold border-gold/25",
  info: "bg-info-soft text-info border-info/20",
  live: "bg-loss-soft text-loss border-loss/25",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({ tone = "neutral", dot = false, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium tracking-wide",
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden
          className={cn("size-1.5 rounded-full bg-current", tone === "live" && "animate-pulse-dot")}
        />
      )}
      {children}
    </span>
  );
}
