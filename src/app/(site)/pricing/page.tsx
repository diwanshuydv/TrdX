import type { Metadata } from "next";
import { PricingPage } from "@/components/pricing/PricingPage";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Free to compete, Pro to master. ₹199/month in India, $19/month globally.",
};

export default function Page() {
  return <PricingPage />;
}
