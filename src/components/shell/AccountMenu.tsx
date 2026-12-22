"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TierCrest } from "@/components/ui/TierBadge";
import { initials } from "@/lib/account/types";
import { cn } from "@/lib/cn";
import { fade } from "@/lib/design/motion";
import { tierFor } from "@/lib/engine/elo";
import { useAppStore } from "@/store/useAppStore";

export function Avatar({ name, elo, size = 32, className }: { name: string; elo: number; size?: number; className?: string }) {
  const tier = tierFor(elo);
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-white/[0.06] font-medium text-hi",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials(name)}
      <span className="absolute -right-1 -bottom-1">
        <TierCrest tier={tier.id} size={Math.round(size * 0.5)} />
      </span>
    </span>
  );
}

/** Signed-in menu in the navbar: identity, market, profile, settings, log out. */
export function AccountMenu() {
  const account = useAppStore((s) => s.account);
  const mode = useAppStore((s) => s.mode);
  const logout = useAppStore((s) => s.logout);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!account) return null;
  const tier = tierFor(account.elo);

  const item = "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-mid transition-colors hover:bg-white/[0.06] hover:text-hi";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="flex items-center gap-1.5 rounded-full p-0.5 pr-1.5 transition-colors hover:bg-white/[0.06]"
      >
        <Avatar name={account.displayName} elo={account.elo} size={30} />
        <ChevronDown className={cn("size-3.5 text-lo transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={fade}
            className="glass-strong absolute top-[calc(100%+10px)] right-0 w-64 origin-top-right rounded-2xl border border-line p-1.5"
          >
            <div className="flex items-center gap-3 px-2.5 pt-2 pb-3">
              <Avatar name={account.displayName} elo={account.elo} size={38} />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium text-hi">{account.displayName}</span>
                <span className="truncate text-xs text-lo">{account.email}</span>
              </div>
            </div>
            <div className="mx-1 mb-1.5 grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line text-xs">
              <div className="flex flex-col gap-0.5 bg-canvas/50 px-2.5 py-2">
                <span className="text-lo">Rating</span>
                <span className="num font-medium" style={{ color: tier.color }}>
                  {account.elo} <span className="text-lo">{tier.label}</span>
                </span>
              </div>
              <Link
                href="/settings#market"
                onClick={() => setOpen(false)}
                className="flex flex-col gap-0.5 bg-canvas/50 px-2.5 py-2 transition-colors hover:bg-canvas/30"
              >
                <span className="text-lo">Market</span>
                <span className="font-medium text-hi">{mode === "india" ? "India · ₹" : "Global · $"}</span>
              </Link>
            </div>
            <Link role="menuitem" href="/profile" onClick={() => setOpen(false)} className={item}>
              <UserRound className="size-4" />
              Profile and records
            </Link>
            <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className={item}>
              <Settings className="size-4" />
              Settings
            </Link>
            <div className="mx-2.5 my-1 h-px bg-line" />
            <button
              role="menuitem"
              type="button"
              onClick={async () => {
                setOpen(false);
                await logout();
                router.push("/");
              }}
              className={cn(item, "w-full")}
            >
              <LogOut className="size-4" />
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
