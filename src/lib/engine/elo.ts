import type { EloResult, EloStakes, Tier, TierId } from "@/lib/types/domain";

/**
 * Elo rating for 1v1 battles (vs a live rival or a ghost replay).
 *
 *   E  = 1 / (1 + 10^((Rb − Ra) / 400))
 *   K  = 32 during placement (first 30 games), 24 below 2100, 16 above
 *   ΔR = K · (S − E),  S ∈ {1, ½, 0}
 */

export const TIERS: readonly Tier[] = [
  { id: "bronze", label: "Bronze", min: 0, max: 1000, color: "#B87333" },
  { id: "silver", label: "Silver", min: 1000, max: 1200, color: "#B8C0CC" },
  { id: "gold", label: "Gold", min: 1200, max: 1400, color: "#E5B143" },
  { id: "platinum", label: "Platinum", min: 1400, max: 1600, color: "#7DD3C8" },
  { id: "diamond", label: "Diamond", min: 1600, max: 1900, color: "#8AB4F8" },
  { id: "grandmaster", label: "Grandmaster", min: 1900, max: Number.POSITIVE_INFINITY, color: "#F59E0B" },
];

export const PLACEMENT_GAMES = 30;

export function tierFor(rating: number): Tier {
  for (let i = TIERS.length - 1; i >= 0; i--) if (rating >= TIERS[i].min) return TIERS[i];
  return TIERS[0];
}

export function tierById(id: TierId): Tier {
  return TIERS.find((t) => t.id === id) ?? TIERS[0];
}

/** Progress (0–1) through the current tier band. Grandmaster caps at 1. */
export function tierProgress(rating: number): number {
  const t = tierFor(rating);
  if (!Number.isFinite(t.max)) return 1;
  return Math.min(1, Math.max(0, (rating - t.min) / (t.max - t.min)));
}

export function expectedScore(ra: number, rb: number): number {
  return 1 / (1 + Math.pow(10, (rb - ra) / 400));
}

export function kFactor(rating: number, gamesPlayed: number): number {
  if (gamesPlayed < PLACEMENT_GAMES) return 32;
  return rating < 2100 ? 24 : 16;
}

export function eloStakes(ra: number, rb: number, gamesPlayed: number): EloStakes {
  const e = expectedScore(ra, rb);
  const k = kFactor(ra, gamesPlayed);
  return {
    win: Math.round(k * (1 - e)),
    loss: -Math.round(k * e),
    draw: Math.round(k * (0.5 - e)),
    expected: e,
    k,
  };
}

export function applyElo(ra: number, rb: number, score: 0 | 0.5 | 1, gamesPlayed: number): EloResult {
  const e = expectedScore(ra, rb);
  const k = kFactor(ra, gamesPlayed);
  const delta = Math.round(k * (score - e));
  const after = Math.max(100, ra + delta);
  const tb = tierFor(ra);
  const ta = tierFor(after);
  const order = (id: TierId) => TIERS.findIndex((t) => t.id === id);
  return {
    before: ra,
    after,
    delta: after - ra,
    tierBefore: tb.id,
    tierAfter: ta.id,
    promoted: order(ta.id) > order(tb.id),
    demoted: order(ta.id) < order(tb.id),
  };
}

/** Battle outcome from two composite scores (within 1% = draw). */
export function outcomeFromScores(mine: number, theirs: number): 0 | 0.5 | 1 {
  const tol = Math.max(5, Math.max(mine, theirs) * 0.01);
  if (Math.abs(mine - theirs) <= tol) return 0.5;
  return mine > theirs ? 1 : 0;
}
