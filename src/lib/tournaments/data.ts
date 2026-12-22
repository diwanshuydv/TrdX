import type { MatchFormatId } from "@/lib/engine/formats";
import type { MarketMode } from "@/lib/types/domain";

/**
 * Competitions we intend to run. None are open, so there are no dates,
 * sponsors, entrant counts or prizes here. Add those only once they are real.
 */
export interface PlannedEvent {
  id: string;
  title: string;
  kind: "team" | "individual";
  blurb: string;
  format: MatchFormatId;
}

export const PLANNED_EVENTS: Record<MarketMode, PlannedEvent[]> = {
  india: [
    {
      id: "in-college-league",
      title: "Inter-College League",
      kind: "team",
      blurb: "Campus teams play the same blind scenario and add up their Composite Arena Scores.",
      format: "blitz",
    },
    {
      id: "in-freshers",
      title: "Freshers' Blitz Cup",
      kind: "individual",
      blurb: "Ten-minute blind battles for new traders, no experience needed.",
      format: "blitz",
    },
    {
      id: "in-expiry-week",
      title: "Expiry Week Scalper Series",
      kind: "individual",
      blurb: "Five-minute battles on fast index sessions.",
      format: "scalper",
    },
  ],
  global: [
    {
      id: "gl-gold",
      title: "Gold Championship",
      kind: "individual",
      blurb: "Slower fifteen-minute sessions built around macro events.",
      format: "macro",
    },
    {
      id: "gl-majors",
      title: "Major Pairs Cup",
      kind: "individual",
      blurb: "Ten-minute battles on the big currency pairs.",
      format: "blitz",
    },
    {
      id: "gl-index-sprint",
      title: "Weekend Index Sprint",
      kind: "individual",
      blurb: "Five-minute battles on fast index sessions.",
      format: "scalper",
    },
  ],
};
