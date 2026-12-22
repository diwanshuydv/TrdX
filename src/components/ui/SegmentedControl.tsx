"use client";

import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/design/motion";

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentOption<T>[];
  size?: "sm" | "md";
  className?: string;
  /** Optional accent class for the active pill. */
  pillClassName?: string;
  label: string;
}

/** Radio-group style switcher with a shared-layout sliding pill. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  size = "md",
  className,
  pillClassName,
  label,
}: SegmentedControlProps<T>) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "glass inline-flex items-center rounded-xl border border-line p-1",
        className,
      )}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const i = options.findIndex((o) => o.value === value);
        const next = (i + (e.key === "ArrowRight" ? 1 : -1) + options.length) % options.length;
        onChange(options[next].value);
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.ariaLabel}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative z-0 inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-150",
              size === "sm" ? "h-7 rounded-lg px-2.5 text-xs" : "h-8 rounded-lg px-3.5 text-[13px]",
              active ? "text-hi" : "text-lo hover:text-mid",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={spring}
                className={cn(
                  "absolute inset-0 -z-10 rounded-lg border border-white/[0.14] bg-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_4px_12px_-4px_rgba(0,0,0,0.55)]",
                  pillClassName,
                )}
              />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
