import type { Metadata } from "next";
import { Leaderboard } from "@/components/leaderboard/Leaderboard";

export const metadata: Metadata = {
  title: "Leaderboards",
  description: "Player and college team rankings by Elo and Composite Arena Score.",
};

export default function LeaderboardPage() {
  return <Leaderboard />;
}
