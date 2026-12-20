"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/design/motion";
import { useMatchStore, type Toast } from "@/store/useMatchStore";

const TONE: Record<Toast["tone"], string> = {
  profit: "border-profit/30 text-profit",
  loss: "border-loss/30 text-loss",
  neutral: "border-line-strong text-hi",
  warn: "border-gold/30 text-gold",
};

function ToastItem({ t }: { t: Toast }) {
  const dismiss = useMatchStore((s) => s.dismissToast);
  useEffect(() => {
    const id = window.setTimeout(() => dismiss(t.id), 2600);
    return () => window.clearTimeout(id);
  }, [t.id, dismiss]);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -12, transition: { duration: 0.15 } }}
      transition={spring}
      className={cn("rounded-lg border bg-surface-2/95 px-3 py-2 text-xs font-medium shadow-pop backdrop-blur", TONE[t.tone])}
    >
      {t.text}
    </motion.li>
  );
}

export function Toasts() {
  const toasts = useMatchStore((s) => s.toasts);
  return (
    <ul aria-live="polite" className="pointer-events-none fixed top-16 left-1/2 z-40 flex w-72 -translate-x-1/2 flex-col items-stretch gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} t={t} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
