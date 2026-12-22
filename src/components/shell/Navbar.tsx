"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { LogOut, Menu, Play, Settings, UserRound, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { fade, spring } from "@/lib/design/motion";
import { useAppStore } from "@/store/useAppStore";
import { AccountMenu, Avatar } from "./AccountMenu";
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

/** Right side of the navbar: sign-in links for guests, play and account menu when signed in. */
function AccountArea() {
  const status = useAppStore((s) => s.authStatus);
  if (status === "loading") return <span aria-hidden className="hidden h-8 w-36 sm:block" />;
  if (status === "guest") {
    return (
      <div className="hidden items-center gap-1 sm:flex">
        <ButtonLink href="/login" size="sm" variant="ghost">
          Log in
        </ButtonLink>
        <ButtonLink href="/signup" size="sm" variant="primary">
          Sign up
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="hidden items-center gap-3 sm:flex">
      <ButtonLink href="/arena" size="sm" variant="primary">
        <Play className="size-3.5 fill-current" />
        Play now
      </ButtonLink>
      <AccountMenu />
    </div>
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
    <header className="sticky top-0 z-40 w-full px-3 pt-3 sm:px-5">
      <nav
        aria-label="Main"
        className={cn(
          "mx-auto flex h-14 max-w-7xl items-center gap-4 rounded-2xl border border-line px-4 transition-[background-color] duration-300 sm:px-5",
          scrolled || open ? "glass-strong" : "glass",
        )}
      >
        <Logo />
        <div className="ml-4 flex-1">
          <Suspense fallback={<NavLinksView pathname={null} />}>
            <NavLinksLive />
          </Suspense>
        </div>
        <AccountArea />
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
            className="glass-strong absolute inset-x-3 top-[4.75rem] max-h-[calc(100dvh-5.75rem)] overflow-y-auto rounded-2xl border border-line md:hidden"
          >
            <MobileMenu onClose={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function MobileMenu({ onClose }: { onClose: () => void }) {
  const status = useAppStore((s) => s.authStatus);
  const account = useAppStore((s) => s.account);
  const logout = useAppStore((s) => s.logout);
  const router = useRouter();
  const row = "flex items-center gap-3 border-b border-line py-3.5 text-[15px] font-medium text-hi";
  return (
    <div className="flex flex-col gap-6 px-5 py-6">
      {account && (
        <div className="flex items-center gap-3">
          <Avatar name={account.displayName} elo={account.elo} size={40} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[15px] font-medium text-hi">{account.displayName}</span>
            <span className="truncate text-xs text-lo">{account.email}</span>
          </div>
        </div>
      )}
      <ul className="flex flex-col">
        {NAV_ITEMS.map((item, i) => (
          <motion.li
            key={item.href}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...fade, delay: 0.03 * i }}
          >
            <Link href={item.href} onClick={onClose} className={row}>
              <item.icon className="size-4 text-lo" />
              {item.label}
            </Link>
          </motion.li>
        ))}
        {status === "authed" && (
          <>
            <li>
              <Link href="/profile" onClick={onClose} className={row}>
                <UserRound className="size-4 text-lo" />
                Profile and records
              </Link>
            </li>
            <li>
              <Link href="/settings" onClick={onClose} className={row}>
                <Settings className="size-4 text-lo" />
                Settings
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={async () => {
                  onClose();
                  await logout();
                  router.push("/");
                }}
                className={cn(row, "w-full border-b-0 text-mid")}
              >
                <LogOut className="size-4 text-lo" />
                Log out
              </button>
            </li>
          </>
        )}
      </ul>
      {status === "guest" ? (
        <div className="grid grid-cols-2 gap-2">
          <ButtonLink href="/login" size="lg" variant="secondary" onClick={onClose}>
            Log in
          </ButtonLink>
          <ButtonLink href="/signup" size="lg" onClick={onClose}>
            Sign up
          </ButtonLink>
        </div>
      ) : (
        <ButtonLink href="/arena" size="lg" onClick={onClose}>
          <Play className="size-4 fill-current" />
          Play a blind battle
        </ButtonLink>
      )}
    </div>
  );
}
