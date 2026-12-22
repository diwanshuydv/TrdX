import type { Metadata } from "next";
import { PricingPage } from "@/components/pricing/PricingPage";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Everything live on TrdX today is free. Pro is planned and not on sale yet.",
};

export default function Page() {
  return <PricingPage />;
}
