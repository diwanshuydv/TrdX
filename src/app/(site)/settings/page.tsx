import type { Metadata } from "next";
import { Settings } from "@/components/settings/Settings";

export const metadata: Metadata = {
  title: "Settings",
  description: "Profile, market (India or Global), trading preferences, privacy, password and devices.",
  robots: { index: false },
};

export default function SettingsPage() {
  return <Settings />;
}
