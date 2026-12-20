import type { Metadata } from "next";
import { Profile } from "@/components/profile/Profile";

export const metadata: Metadata = {
  title: "Trader Profile",
  description: "Elo history, equity curve, behavioural heatmap and your verified skill scorecard.",
};

export default function ProfilePage() {
  return <Profile />;
}
