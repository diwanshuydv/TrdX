import type { ScenarioPack } from "@/lib/types/domain";

export const PACKS: Record<string, ScenarioPack> = {
  "event-shock": {
    id: "event-shock",
    title: "Event Shock",
    blurb: "Binary news, gap opens and the first hour of chaos.",
  },
  "policy-day": {
    id: "policy-day",
    title: "Budget Day Whiplash",
    blurb: "Headline-driven two-way swings during a policy speech.",
  },
  expiry: {
    id: "expiry",
    title: "Expiry Gamma Squeeze",
    blurb: "Pinned ranges that snap violently into the close.",
  },
  "macro-print": {
    id: "macro-print",
    title: "Macro Prints",
    blurb: "CPI and payrolls: the release candle and the fake that follows.",
  },
  "flash-crash": {
    id: "flash-crash",
    title: "Flash Crash Recovery",
    blurb: "Liquidity vanishes. Survive the air pocket, trade the snap-back.",
  },
  "risk-off": {
    id: "risk-off",
    title: "Risk-Off Cascade",
    blurb: "Cross-asset deleveraging and the reflex rally.",
  },
};
