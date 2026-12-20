import { correlation } from "@/lib/market/config";
import type { CheckStatus, ExposureLeg, IntegrityCheck, IntegrityReport, IntegrityStatus } from "@/lib/types/domain";

/**
 * Anti-hedging / correlated-trade integrity engine.
 *
 * 1. Self-hedge: opposite legs on the same symbol overlapping in time
 *    (possible on hedge-mode books, or across sub-accounts).
 * 2. Churn: net-flat round trips shorter than `churnBars`, the signature
 *    of fee-free flip farming or volatility lottery tickets.
 * 3. Correlated opposite exposure: e.g. long EUR/USD while short GBP/USD,
 *    a synthetic hedge that cancels risk while keeping leaderboard upside.
 * 4. Mirror account: the player's signed exposure series is strongly
 *    anti-correlated with another account in the same arena, the classic
 *    two-account "one of us wins" scheme.
 */

export interface IntegrityInput {
  legs: ExposureLeg[];
  /** Player signed-exposure series, one value per bar. */
  exposure?: number[];
  /** Other accounts' signed-exposure series in the same arena. */
  peers?: number[][];
  churnBars?: number;
}

export const INTEGRITY_MULTIPLIER: Record<IntegrityStatus, number> = {
  verified: 1,
  review: 0.85,
  flagged: 0.5,
};

function overlapBars(a: ExposureLeg, b: ExposureLeg): number {
  return Math.max(0, Math.min(a.closeBar, b.closeBar) - Math.max(a.openBar, b.openBar));
}

export function pearson(x: number[], y: number[]): number | null {
  const n = Math.min(x.length, y.length);
  if (n < 3) return null;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += x[i];
    sy += y[i];
  }
  const mx = sx / n;
  const my = sy / n;
  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    cov += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }
  if (vx === 0 || vy === 0) return null;
  return cov / Math.sqrt(vx * vy);
}

function selfHedgeCheck(legs: ExposureLeg[]): IntegrityCheck {
  let overlapNotional = 0;
  let totalNotional = 0;
  for (const l of legs) totalNotional += l.notional * Math.max(1, l.closeBar - l.openBar);
  for (let i = 0; i < legs.length; i++) {
    for (let j = i + 1; j < legs.length; j++) {
      const a = legs[i];
      const b = legs[j];
      if (a.symbol !== b.symbol || a.direction === b.direction) continue;
      const bars = overlapBars(a, b);
      if (bars > 0) overlapNotional += Math.min(a.notional, b.notional) * bars;
    }
  }
  const ratio = totalNotional > 0 ? overlapNotional / totalNotional : 0;
  const status: CheckStatus = ratio > 0.15 ? "fail" : ratio > 0 ? "warn" : "pass";
  return {
    id: "self-hedge",
    label: "Same-instrument hedging",
    status,
    metric: ratio,
    detail:
      status === "pass"
        ? "No offsetting positions on the same instrument."
        : `${(ratio * 100).toFixed(1)}% of exposure was offset by an opposite position on the same instrument.`,
  };
}

function churnCheck(legs: ExposureLeg[], churnBars: number): IntegrityCheck {
  if (legs.length === 0) {
    return { id: "churn", label: "Flip churn", status: "pass", metric: 0, detail: "No round trips to assess." };
  }
  const quick = legs.filter((l) => l.closeBar - l.openBar < churnBars).length;
  const ratio = quick / legs.length;
  const status: CheckStatus = quick >= 4 && ratio > 0.6 ? "fail" : quick >= 2 && ratio > 0.4 ? "warn" : "pass";
  return {
    id: "churn",
    label: "Flip churn",
    status,
    metric: ratio,
    detail:
      status === "pass"
        ? "Holding periods look like genuine trades."
        : `${quick} of ${legs.length} round trips closed in under ${churnBars} bars.`,
  };
}

function correlatedCheck(legs: ExposureLeg[]): IntegrityCheck {
  let hedgedNotional = 0;
  let totalNotional = 0;
  const pairs = new Set<string>();
  for (const l of legs) totalNotional += l.notional * Math.max(1, l.closeBar - l.openBar);
  for (let i = 0; i < legs.length; i++) {
    for (let j = i + 1; j < legs.length; j++) {
      const a = legs[i];
      const b = legs[j];
      if (a.symbol === b.symbol) continue;
      const rho = correlation(a.symbol, b.symbol);
      if (Math.abs(rho) < 0.75) continue;
      const offsetting = rho > 0 ? a.direction !== b.direction : a.direction === b.direction;
      if (!offsetting) continue;
      const bars = overlapBars(a, b);
      if (bars <= 0) continue;
      hedgedNotional += Math.min(a.notional, b.notional) * bars * Math.abs(rho);
      pairs.add([a.symbol, b.symbol].sort().join("/"));
    }
  }
  const ratio = totalNotional > 0 ? hedgedNotional / totalNotional : 0;
  const status: CheckStatus = ratio > 0.2 ? "fail" : ratio > 0.05 ? "warn" : "pass";
  return {
    id: "correlated-opposite",
    label: "Correlated-pair hedging",
    status,
    metric: ratio,
    detail:
      status === "pass"
        ? "No offsetting exposure across correlated instruments."
        : `Offsetting exposure on ${[...pairs].join(", ")} (${(ratio * 100).toFixed(1)}% of risk).`,
  };
}

function mirrorCheck(exposure: number[] | undefined, peers: number[][] | undefined): IntegrityCheck {
  if (!exposure || !peers || peers.length === 0) {
    return {
      id: "mirror-account",
      label: "Mirror-account detection",
      status: "pass",
      metric: null,
      detail: "No linked accounts traded this scenario.",
    };
  }
  let worst: number | null = null;
  for (const peer of peers) {
    const rho = pearson(exposure, peer);
    if (rho !== null && (worst === null || rho < worst)) worst = rho;
  }
  const status: CheckStatus = worst !== null && worst < -0.9 ? "fail" : worst !== null && worst < -0.75 ? "warn" : "pass";
  return {
    id: "mirror-account",
    label: "Mirror-account detection",
    status,
    metric: worst,
    detail:
      status === "pass"
        ? "Exposure is independent of other accounts in this arena."
        : `Exposure is ${worst !== null ? worst.toFixed(2) : "?"} correlated with another account: a likely paired hedge.`,
  };
}

export function assessIntegrity(input: IntegrityInput): IntegrityReport {
  const checks = [
    selfHedgeCheck(input.legs),
    churnCheck(input.legs, input.churnBars ?? 2),
    correlatedCheck(input.legs),
    mirrorCheck(input.exposure, input.peers),
  ];
  const fails = checks.filter((c) => c.status === "fail").length;
  const warns = checks.filter((c) => c.status === "warn").length;
  const status: IntegrityStatus = fails > 0 ? "flagged" : warns > 0 ? "review" : "verified";
  return { status, multiplier: INTEGRITY_MULTIPLIER[status], checks };
}
