"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X, Play } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { TierBadge } from "@/components/ui/TierBadge";
import { cn } from "@/lib/cn";
import { fade, spring } from "@/lib/design/motion";
import { useAppStore } from "@/store/useAppStore";
import { ModeSwitcher } from "./ModeSwitcher";
import { NAV_ITEMS } from "./nav";

function NavLinksView({ pathname }: { pathname: string | null }) {
  return (
    <ul className="hidden items-center gap-0.5 md:flex">
      {NAV_ITEMS.map((item) => {
        const active = pathname?.startsWith(item.match) ?? false;
        return (
          <li key={item.href} className="relative">
            <Link
              href={item.href}
              className={cn(
                "relative inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium transition-colors",
                active ? "text-hi" : "text-lo hover:text-hi",
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  transition={spring}
                  className="absolute inset-0 -z-10 rounded-md bg-white/[0.05]"
                />
              )}
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function NavLinksLive() {
  const pathname = usePathname();
  return <NavLinksView pathname={pathname} />;
}

/** The landing hero carries its own market switch, so the navbar copy hides there. */
function NavModeSwitch() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <ModeSwitcher size="sm" />;
}

function UserChip() {
  const elo = useAppStore((s) => s.user.elo);
  const hydrated = useAppStore((s) => s.hydrated);
  return (
    <Link
      href="/profile"
      aria-label="Your trader profile"
      className={cn("hidden transition-opacity lg:inline-flex", hydrated ? "opacity-100" : "opacity-0")}
    >
      <TierBadge rating={elo} className="hover:border-line-strong" />
    </Link>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-[background-color,border-color] duration-200",
        scrolled || open
          ? "border-line bg-canvas/80 backdrop-blur-xl backdrop-saturate-150"
          : "border-transparent bg-transparent",
      )}
    >
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-5 sm:px-8">
        <Logo />
        <div className="ml-4 flex-1">
          <Suspense fallback={<NavLinksView pathname={null} />}>
            <NavLinksLive />
          </Suspense>
        </div>
        <div className="hidden sm:block">
          <Suspense fallback={null}>
            <NavModeSwitch />
          </Suspense>
        </div>
        <UserChip />
        <ButtonLink href="/arena" size="sm" variant="primary" className="hidden sm:inline-flex">
          <Play className="size-3.5 fill-current" />
          Play now
        </ButtonLink>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="inline-flex size-9 items-center justify-center rounded-md text-mid hover:bg-white/[0.05] hover:text-hi md:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={fade}
            className="absolute inset-x-0 top-14 h-[calc(100dvh-3.5rem)] border-t border-line bg-canvas/95 backdrop-blur-xl md:hidden"
          >
            <div className="flex flex-col gap-6 px-5 py-6">
              <ModeSwitcher className="self-start" />
              <ul className="flex flex-col">
                {NAV_ITEMS.map((item, i) => (
                  <motion.li
                    key={item.href}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ ...fade, delay: 0.03 * i }}
                  >
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 border-b border-line py-4 text-[15px] font-medium text-hi"
                    >
                      <item.icon className="size-4 text-lo" />
                      {item.label}
                    </Link>
                  </motion.li>
                ))}
                <li>
                  <Link
                    href="/profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between border-b border-line py-4 text-[15px] font-medium text-hi"
                  >
                    Profile
                    <MobileTier />
                  </Link>
                </li>
              </ul>
              <ButtonLink href="/arena" size="lg" onClick={() => setOpen(false)}>
                <Play className="size-4 fill-current" />
                Play a blind battle
              </ButtonLink>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function MobileTier() {
  const elo = useAppStore((s) => s.user.elo);
  return <TierBadge rating={elo} />;
}
