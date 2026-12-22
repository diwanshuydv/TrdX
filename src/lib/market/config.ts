import type { Asset, AssetClass, Currency, MarketMode } from "@/lib/types/domain";

/* ---------- Asset universe ---------- */

export const ASSETS: Record<string, Asset> = {
  NIFTY: {
    symbol: "NIFTY",
    displayName: "Nifty 50 Futures",
    maskedName: "Index Future α",
    class: "index-future",
    tickSize: 0.05,
    pricePrecision: 2,
    correlationGroup: "in-index",
  },
  BANKNIFTY: {
    symbol: "BANKNIFTY",
    displayName: "Bank Nifty Futures",
    maskedName: "Index Future β",
    class: "index-future",
    tickSize: 0.05,
    pricePrecision: 2,
    correlationGroup: "in-index",
  },
  INFY: {
    symbol: "INFY",
    displayName: "Infosys Ltd",
    maskedName: "Large-Cap Equity",
    class: "equity",
    tickSize: 0.05,
    pricePrecision: 2,
    correlationGroup: "in-it",
  },
  RELIANCE: {
    symbol: "RELIANCE",
    displayName: "Reliance Industries",
    maskedName: "Large-Cap Equity",
    class: "equity",
    tickSize: 0.05,
    pricePrecision: 2,
    correlationGroup: "in-energy",
  },
  EURUSD: {
    symbol: "EURUSD",
    displayName: "EUR/USD",
    maskedName: "Major FX Pair",
    class: "fx",
    tickSize: 0.00001,
    pricePrecision: 5,
    pipSize: 0.0001,
    correlationGroup: "usd-short",
  },
  GBPUSD: {
    symbol: "GBPUSD",
    displayName: "GBP/USD",
    maskedName: "Major FX Pair",
    class: "fx",
    tickSize: 0.00001,
    pricePrecision: 5,
    pipSize: 0.0001,
    correlationGroup: "usd-short",
  },
  XAUUSD: {
    symbol: "XAUUSD",
    displayName: "XAU/USD · Gold",
    maskedName: "Metal Spot",
    class: "commodity",
    tickSize: 0.01,
    pricePrecision: 2,
    pipSize: 0.1,
    correlationGroup: "metals",
  },
  US100: {
    symbol: "US100",
    displayName: "US100 · Nasdaq 100",
    maskedName: "Equity Index CFD",
    class: "index-cfd",
    tickSize: 0.1,
    pricePrecision: 1,
    pipSize: 1,
    correlationGroup: "us-equity",
  },
};

/**
 * Static correlation matrix used by the anti-hedging engine.
 * Values are long-run intraday correlations rounded to two decimals.
 */
export const CORRELATIONS: Record<string, Record<string, number>> = {
  EURUSD: { GBPUSD: 0.86, XAUUSD: 0.42, US100: 0.18 },
  GBPUSD: { EURUSD: 0.86, XAUUSD: 0.35, US100: 0.21 },
  XAUUSD: { EURUSD: 0.42, GBPUSD: 0.35, US100: -0.08 },
  US100: { EURUSD: 0.18, GBPUSD: 0.21, XAUUSD: -0.08 },
  NIFTY: { BANKNIFTY: 0.91, RELIANCE: 0.71, INFY: 0.58 },
  BANKNIFTY: { NIFTY: 0.91, RELIANCE: 0.55, INFY: 0.41 },
  RELIANCE: { NIFTY: 0.71, BANKNIFTY: 0.55, INFY: 0.38 },
  INFY: { NIFTY: 0.58, BANKNIFTY: 0.41, RELIANCE: 0.38 },
};

export function correlation(a: string, b: string): number {
  if (a === b) return 1;
  return CORRELATIONS[a]?.[b] ?? CORRELATIONS[b]?.[a] ?? 0;
}

/* ---------- Market configuration ---------- */

export interface PricingPlan {
  monthly: number;
  annualPerMonth: number;
}

export interface MarketConfig {
  mode: MarketMode;
  label: string;
  shortLabel: string;
  currency: Currency;
  locale: string;
  startingCapital: number;
  maxLeverage: number;
  sizePresets: readonly number[];
  assets: readonly string[];
  slippage: { baseBps: number; rangeK: number };
  /**
   * Global-only: round-trip spread by asset class and per-side commission,
   * in bps of notional. Keyed by class (not symbol) so blind clients can
   * compute exact costs without learning the instrument.
   */
  spreadBps: Partial<Record<AssetClass, number>>;
  commissionBpsPerSide: number;
  pro: PricingPlan;
  freeBattlesPerDay: number;
  minTradesBlitz: number;
  minTradesTournament: number;
  hero: {
    headline: string;
    sub: string;
    capitalLabel: string;
  };
  aspiration: {
    title: string;
    body: string;
    bullets: string[];
  };
  community: {
    title: string;
    body: string;
    bullets: string[];
  };
  compliance: {
    badge: string;
    short: string;
    long: string[];
  };
}

export const MARKETS: Record<MarketMode, MarketConfig> = {
  india: {
    mode: "india",
    label: "India",
    shortLabel: "IN",
    currency: "INR",
    locale: "en-IN",
    startingCapital: 500_000,
    maxLeverage: 2,
    sizePresets: [0.1, 0.25, 0.5, 1],
    assets: ["NIFTY", "BANKNIFTY", "INFY", "RELIANCE"],
    slippage: { baseBps: 0.5, rangeK: 0.6 },
    spreadBps: {},
    commissionBpsPerSide: 0,
    pro: { monthly: 199, annualPerMonth: 149 },
    freeBattlesPerDay: 2,
    minTradesBlitz: 3,
    minTradesTournament: 10,
    hero: {
      headline: "Ten-minute trading battles on hidden Indian market history",
      sub: "Trade a past Nifty, Bank Nifty or large-cap session with the ticker and date hidden, against a simulated rival on the same chart. Your Elo moves on return, drawdown and discipline, not one lucky trade.",
      capitalLabel: "₹5,00,000 paper capital per match",
    },
    aspiration: {
      title: "Verified skill scorecard",
      body: "Consistent players earn a verified badge on their public profile and a scorecard image to share.",
      bullets: ["30 or more ranked battles", "Average max drawdown under 6%", "No flagged battles"],
    },
    community: {
      title: "College teams",
      body: "Pick a college team in Settings and your rating counts toward its average on the leaderboard.",
      bullets: ["Team standings by average Elo", "Friend duels on the same hidden chart", "Free to join"],
    },
    compliance: {
      badge: "Non-RMG · EdTech",
      short:
        "Skill-based educational simulation. No real money is deposited, wagered or won. Scenarios are reconstructions of past sessions.",
      long: [
        "TrdX is an educational, skill-based trading simulation. It is not an online real-money game: no deposits, entry fees, wagers or cash prizes exist on the India platform.",
        "Scenarios are synthetic reconstructions modelled on past sessions, not exchange data and not live prices. Nothing on this platform is investment advice or a solicitation to trade securities.",
        "Brokerage, STT, exchange charges, GST and stamp duty are simulated for realism and do not reflect any particular broker's tariff.",
      ],
    },
  },
  global: {
    mode: "global",
    label: "Global",
    shortLabel: "GL",
    currency: "USD",
    locale: "en-US",
    startingCapital: 100_000,
    maxLeverage: 10,
    sizePresets: [0.1, 0.25, 0.5, 1],
    assets: ["EURUSD", "GBPUSD", "XAUUSD", "US100"],
    slippage: { baseBps: 0.2, rangeK: 0.4 },
    // Typical retail ECN spreads converted to bps of notional at reference prices.
    spreadBps: { fx: 0.8, commodity: 1.3, "index-cfd": 0.7 },
    commissionBpsPerSide: 0.35,
    pro: { monthly: 19, annualPerMonth: 14 },
    freeBattlesPerDay: 2,
    minTradesBlitz: 3,
    minTradesTournament: 10,
    hero: {
      headline: "Ten-minute trading battles on hidden forex and gold history",
      sub: "Trade a past EUR/USD, GBP/USD, gold or US100 session with the ticker and date hidden. Rankings weigh return against drawdown and consistency, not one lucky trade.",
      capitalLabel: "$100,000 virtual capital per match",
    },
    aspiration: {
      title: "Fair-play checks",
      body: "Every battle is re-run on the server and checked before it moves a rating.",
      bullets: ["Fills recomputed from your orders", "Rapid flip trading flagged", "Reduced score for sitting out"],
    },
    community: {
      title: "Realistic trading costs",
      body: "Spread, commission and slippage are charged on every fill, so overtrading costs you here too.",
      bullets: ["Spread by asset class", "Commission on each side", "Slippage that grows with volatility"],
    },
    compliance: {
      badge: "Virtual capital",
      short:
        "Virtual capital only. No deposits, wagers or prizes, and no purchase is needed to compete.",
      long: [
        "All trading on TrdX uses virtual capital. There are no deposits, entry fees, wagers or cash prizes.",
        "Historical scenarios are synthetic reconstructions modelled on past market sessions. Past performance in simulation does not indicate future results.",
        "Nothing on this platform is investment advice or an offer to trade any instrument.",
      ],
    },
  },
};

export function getMarket(mode: MarketMode): MarketConfig {
  return MARKETS[mode];
}
