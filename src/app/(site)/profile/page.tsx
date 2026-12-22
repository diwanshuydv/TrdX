import type { Metadata } from "next";
import { OwnProfile } from "@/components/profile/OwnProfile";

export const metadata: Metadata = {
  title: "Your profile",
  description: "Your rating, full battle records, equity curve, behavioural heatmap and verified skill scorecard.",
};

export default function ProfilePage() {
  return <OwnProfile />;
}
