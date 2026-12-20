import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { DualMarket } from "@/components/landing/DualMarket";
import { ScoreExplainer } from "@/components/landing/ScoreExplainer";
import { TierLadder } from "@/components/landing/TierLadder";
import { SocialProof } from "@/components/landing/SocialProof";
import { Pricing } from "@/components/landing/Pricing";
import { FinalCTA } from "@/components/landing/FinalCTA";
import type { PreviewData } from "@/components/landing/MiniReplay";
import { featuredScenarioId, getMaskedScenario } from "@/lib/engine/scenarios";
import type { MarketMode } from "@/lib/types/domain";

/**
 * Landing page. The hero preview receives only masked candles generated on
 * the server; scenario scripts and reveals never reach the client bundle.
 */
function loadPreviews(): Record<MarketMode, PreviewData> {
  const pick = (mode: MarketMode): PreviewData => {
    const s = getMaskedScenario(featuredScenarioId(mode));
    if (!s) throw new Error(`Missing featured scenario for ${mode}`);
    return { candles: s.candles, label: `${s.maskedLabel} · Blind`, precision: s.pricePrecision };
  };
  return { india: pick("india"), global: pick("global") };
}

export default function Home() {
  const previews = loadPreviews();
  return (
    <>
      <Hero previews={previews} />
      <SocialProof />
      <HowItWorks />
      <DualMarket />
      <ScoreExplainer />
      <TierLadder />
      <Pricing />
      <FinalCTA />
    </>
  );
}
