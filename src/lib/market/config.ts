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
    eyebrow: string;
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
      eyebrow: "Trading e-sports · Skill-based · Zero real money",
      headline: "Out-trade India's sharpest minds. Blind.",
      sub: "Ten-minute battles on lagged historical Nifty, Bank Nifty and large-cap replays. The ticker and date stay hidden until the bell. Climb the Elo ladder and unlock prop-desk interviews.",
      capitalLabel: "₹5,00,000 paper capital per match",
    },
    aspiration: {
      title: "Prop-Desk Talent Pipeline",
      body: "Consistent performers earn a verified skill scorecard and fast-track interview invitations from partner registered prop trading desks.",
      bullets: [
        "Elo 1,600+ sustained over 30 verified battles",
        "Average max drawdown under 6%",
        "Shareable, tamper-proof skill scorecard",
      ],
    },
    community: {
      title: "Inter-College Trading Leagues",
      body: "Represent your campus in seasonal team leagues across IITs, IIMs, NITs and commerce colleges. Team Elo, weekly fixtures and a national final.",
      bullets: ["Seasonal team ladders", "Branded league sponsorships", "Campus leaderboards"],
    },
    compliance: {
      badge: "Non-RMG · EdTech",
      short:
        "Skill-based educational simulation. No real money is deposited, wagered or won. Market data is historical and lagged by 90+ days.",
      long: [
        "TrdX is an educational, skill-based trading simulation. It is not an online real-money game: no deposits, entry fees, wagers or cash prizes exist on the India platform.",
        "All market data is historical, lagged by at least 90 days, and presented as synthetic reconstructions modelled on past sessions. Nothing on this platform is investment advice or a solicitation to trade securities.",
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
      eyebrow: "Forex & commodity arena · Broker-sponsored",
      headline: "Trade the replay. Win the arena.",
      sub: "Blind historical battles on EUR/USD, GBP/USD, Gold and US100. Fair-play ranking blends return, drawdown, consistency and an anti-hedging integrity check. Pure profit doesn't win here, skill does.",
      capitalLabel: "$100,000 virtual capital per tournament",
    },
    aspiration: {
      title: "Partner Prop-Evaluation Arenas",
      body: "Top finishers earn funded evaluation challenges from partner prop firms. Scored on the Composite Arena Score, not a lucky all-in.",
      bullets: [
        "Funded evaluation challenges for winners",
        "Composite score: return, drawdown, consistency",
        "Anti-hedging and correlated-trade detection",
      ],
    },
    community: {
      title: "Broker-Sponsored USD Arenas",
      body: "Free and subscriber-entry tournaments with prize pools funded entirely by partner brokers. No deposits, no buy-ins, no house edge.",
      bullets: ["Sponsor-funded prize pools", "Transparent payout tables", "Fair-play integrity badge"],
    },
    compliance: {
      badge: "Virtual capital",
      short:
        "Virtual capital only. Prize pools are funded by sponsoring brokers. No deposits or purchases are needed to compete.",
      long: [
        "All trading on TrdX uses virtual capital. Users never deposit funds, and tournament entry never requires a purchase. Prize pools are funded entirely by sponsoring partners.",
        "Historical scenarios are synthetic reconstructions modelled on past market sessions. Past performance in simulation does not indicate future results.",
        "Nothing on this platform is investment advice. Eligibility for prizes and partner evaluations varies by jurisdiction.",
      ],
    },
  },
};

export function getMarket(mode: MarketMode): MarketConfig {
  return MARKETS[mode];
}
