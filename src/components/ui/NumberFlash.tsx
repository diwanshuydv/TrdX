"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Wraps a live number and flashes a green/red tint for 400 ms whenever the
 * underlying value moves. Uses tabular mono digits so nothing shifts.
 */
export function NumberFlash({
  value,
  children,
  className,
}: {
  value: number;
  children: ReactNode;
  className?: string;
}) {
  const prev = useRef(value);
  const [flash, setFlash] = useState<{ dir: "up" | "down"; key: number } | null>(null);

  useEffect(() => {
    if (value === prev.current) return;
    const dir = value > prev.current ? "up" : "down";
    prev.current = value;
    setFlash((f) => ({ dir, key: (f?.key ?? 0) + 1 }));
  }, [value]);

  return (
    <span
      key={flash?.key}
      className={cn(
        "num -mx-1 rounded px-1",
        flash?.dir === "up" && "animate-flash-up",
        flash?.dir === "down" && "animate-flash-down",
        className,
      )}
    >
      {children}
    </span>
  );
}
