import type { LucideIcon } from "lucide-react";
import { Swords, Trophy, Medal, CreditCard } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Path prefix that marks the item active. */
  match: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/arena", label: "Arena", icon: Swords, match: "/arena" },
  { href: "/leaderboard", label: "Leaderboard", icon: Medal, match: "/leaderboard" },
  { href: "/tournaments", label: "Tournaments", icon: Trophy, match: "/tournaments" },
  { href: "/pricing", label: "Pricing", icon: CreditCard, match: "/pricing" },
];
