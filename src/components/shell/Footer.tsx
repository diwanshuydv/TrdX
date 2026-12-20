"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ShieldCheck } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { Badge } from "@/components/ui/Badge";
import { BRAND } from "@/lib/brand";
import { fade } from "@/lib/design/motion";
import { useMarket } from "@/store/useMarket";

const COLUMNS = [
  {
    title: "Compete",
    links: [
      { href: "/arena", label: "Blitz arena" },
      { href: "/arena#duel", label: "1v1 friend duel" },
      { href: "/leaderboard", label: "Leaderboards" },
      { href: "/tournaments", label: "Tournaments" },
    ],
  },
  {
    title: "Improve",
    links: [
      { href: "/profile", label: "Trader analytics" },
      { href: "/#how-it-works", label: "AI post-mortems" },
      { href: "/#tiers", label: "Elo tiers" },
      { href: "/pricing", label: "Pro" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/#markets", label: "Partners & sponsors" },
      { href: "/#fair-play", label: "Fair-play policy" },
      { href: "/#markets", label: "Campus leagues" },
      { href: "/#pricing", label: "Pricing" },
    ],
  },
];

export function Footer() {
  const m = useMarket();
  return (
    <footer className="relative mt-24 border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="flex max-w-sm flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <LogoMark size={24} />
            <span className="text-sm font-semibold tracking-tight">{BRAND.name}</span>
          </div>
          <p className="text-sm leading-relaxed text-lo">{BRAND.description}</p>
          <Badge tone="profit" className="self-start">
            <ShieldCheck className="size-3" />
            {m.compliance.badge}
          </Badge>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title} className="flex flex-col gap-3">
            <h4 className="text-xs font-medium uppercase tracking-[0.12em] text-lo">{col.title}</h4>
            <ul className="flex flex-col gap-2">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-sm text-mid transition-colors hover:text-hi">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-line">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={m.mode}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={fade}
              className="grid gap-3 text-xs leading-relaxed text-lo md:grid-cols-3"
            >
              {m.compliance.long.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </motion.div>
          </AnimatePresence>
          <div className="mt-8 flex flex-col items-start justify-between gap-3 text-xs text-faint sm:flex-row sm:items-center">
            <span>© 2026 {BRAND.name} Technologies. All rights reserved.</span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href="https://www.tradingview.com/lightweight-charts/"
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-mid"
              >
                Charts by TradingView Lightweight Charts™
              </a>
              <span className="num">
                {m.label} mode · {m.currency}
              </span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
