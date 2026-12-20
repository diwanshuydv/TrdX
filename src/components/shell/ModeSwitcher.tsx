"use client";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useAppStore } from "@/store/useAppStore";
import type { MarketMode } from "@/lib/types/domain";
import { cn } from "@/lib/cn";

const OPTIONS = [
  {
    value: "india" as const,
    ariaLabel: "India mode: NSE replays in rupees",
    label: (
      <>
        <span className="num text-[11px] text-lo">₹</span>
        India
      </>
    ),
  },
  {
    value: "global" as const,
    ariaLabel: "Global mode: forex and commodities in dollars",
    label: (
      <>
        <span className="num text-[11px] text-lo">$</span>
        Global
      </>
    ),
  },
];

export function ModeSwitcher({ size = "md", className }: { size?: "sm" | "md"; className?: string }) {
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);
  return (
    <SegmentedControl<MarketMode>
      label="Market mode"
      value={mode}
      onChange={setMode}
      options={OPTIONS}
      size={size}
      className={cn(className)}
    />
  );
}
