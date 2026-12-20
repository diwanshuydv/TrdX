/* =====================================================================
   TrdX domain model.
   Shared by the client (instant feedback) and the server (authoritative
   recompute). Everything here is plain serialisable data.
   ===================================================================== */

/* ---------- Markets & assets ---------- */

export type MarketMode = "india" | "global";
export type Currency = "INR" | "USD";
export type AssetClass = "index-future" | "equity" | "fx" | "commodity" | "index-cfd";

export interface Asset {
  symbol: string;
  displayName: string;
  /** Shown while a blind match is running. */
  maskedName: string;
  class: AssetClass;
  /** Price increment of the real instrument. */
  tickSize: number;
  pricePrecision: number;
  /** FX / CFD only: size of one pip in quote units. */
  pipSize?: number;
  /** Instruments in the same group move together (used by anti-hedging). */
  correlationGroup?: string;
}

/* ---------- Candles & scenarios ---------- */

export interface Candle {
  /** UTC seconds. Real time on the server; masked time on blind clients. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type ScenarioEventKind =
  | "gap"
  | "spike-reverse"
  | "vacuum"
  | "v-recovery"
  | "squeeze"
  | "trend-burst";

export interface ScenarioEvent {
  /** Bar offset inside the segment. */
  at: number;
  kind: ScenarioEventKind;
  /** Signed fractional move, e.g. -0.012 for a 1.2% drop. */
  magnitude: number;
  /** Bars the event plays out over (defaults per kind). */
  duration?: number;
}

export interface ScenarioSegment {
  bars: number;
  /** Mean per-bar log return. */
  drift: number;
  /** Target per-bar volatility (stdev of log return). */
  vol: number;
  volumeMult?: number;
  events?: ScenarioEvent[];
}

export type Difficulty = "Medium" | "Hard" | "Extreme";

export interface ScenarioReveal {
  title: string;
  /** Human label: either a calendar date or a composite description. */
  eventDateLabel: string;
  /** ISO date when the scenario models a single session, otherwise null. */
  eventDateISO: string | null;
  narrative: string;
  keyMoments: string[];
  /** Price context of the real instrument for the reveal card. */
  realPriceNote: string;
  sourceNote: string;
}

export interface ScenarioPack {
  id: string;
  title: string;
  blurb: string;
}

export interface ScenarioScript {
  id: string;
  market: MarketMode;
  assetSymbol: string;
  packId: string;
  difficulty: Difficulty;
  seed: number;
  /** Real-instrument starting price (used for reveal only). */
  startPrice: number;
  baseVolume: number;
  timeframeSec: number;
  /** Real session start, UTC seconds. */
  startTime: number;
  segments: ScenarioSegment[];
  reveal: ScenarioReveal;
}

export interface Scenario {
  /** Internal id: never sent to blind clients. */
  id: string;
  /** Opaque id safe to expose while a match is blind. */
  publicId: string;
  market: MarketMode;
  asset: Asset;
  pack: ScenarioPack;
  difficulty: Difficulty;
  seed: number;
  timeframeSec: number;
  maskedLabel: string;
  candles: Candle[];
  reveal: ScenarioReveal;
}

/** What a blind client receives: no asset, no dates, rebased prices. */
export interface MaskedScenario {
  /** Public (opaque) id. */
  id: string;
  market: MarketMode;
  maskedLabel: string;
  difficulty: Difficulty;
  timeframeSec: number;
  pricePrecision: number;
  /** Prices rebased to a neutral level, times shifted to a neutral epoch. */
  candles: Candle[];
  barCount: number;
}

export interface ScenarioSummary {
  id: string;
  market: MarketMode;
  maskedLabel: string;
  difficulty: Difficulty;
  pack: ScenarioPack;
  barCount: number;
  /** Only populated when blind mode is off. */
  title?: string;
}

/* ---------- Orders, fills, positions ---------- */

export type Side = "buy" | "sell";
export type Direction = "long" | "short";

export type MatchAction =
  | {
      type: "market";
      barIndex: number;
      side: Side;
      qty: number;
      stopLoss?: number | null;
      takeProfit?: number | null;
    }
  | { type: "close"; barIndex: number }
  | { type: "set-brackets"; barIndex: number; stopLoss: number | null; takeProfit: number | null };

export type FillReason = "market" | "close" | "stop" | "target" | "session-end";

export interface FeeBreakdown {
  brokerage: number;
  stt: number;
  exchange: number;
  sebi: number;
  gst: number;
  stamp: number;
  spread: number;
  commission: number;
  total: number;
}

export interface Fill {
  id: number;
  barIndex: number;
  time: number;
  side: Side;
  qty: number;
  /** Executed price including slippage. */
  price: number;
  /** Reference price before slippage. */
  refPrice: number;
  /** Slippage cost in account currency (always ≥ 0). */
  slippageCost: number;
  fees: FeeBreakdown;
  reason: FillReason;
  /** Signed position after this fill (+ long, − short). */
  positionAfter: number;
}

export interface Position {
  /** Signed quantity. 0 = flat. */
  qty: number;
  avgPrice: number;
  openedBar: number;
  stopLoss: number | null;
  takeProfit: number | null;
}

export type ExitReason = FillReason;

export interface ClosedTrade {
  id: number;
  direction: Direction;
  entryBar: number;
  exitBar: number;
  entryPrice: number;
  exitPrice: number;
  /** Peak absolute quantity held during the trade. */
  maxQty: number;
  grossPnl: number;
  fees: number;
  netPnl: number;
  /** Net P&L divided by initial risk (needs an initial stop). */
  rMultiple: number | null;
  /** Net P&L as % of peak notional, a stop-independent fallback. */
  returnOnNotionalPct: number;
  initialStop: number | null;
  hadStop: boolean;
  stopWidened: boolean;
  stopRemoved: boolean;
  exitReason: ExitReason;
  /** Max adverse excursion as a fraction of entry price. */
  mae: number;
  /** Max favourable excursion as a fraction of entry price. */
  mfe: number;
}

/** One position leg for integrity analysis (supports hedge-mode books). */
export interface ExposureLeg {
  symbol: string;
  direction: Direction;
  notional: number;
  openBar: number;
  closeBar: number;
}

/* ---------- Match state & results ---------- */

export interface MatchConfig {
  market: MarketMode;
  assetClass: AssetClass;
  startingCapital: number;
  maxLeverage: number;
  minTrades: number;
}

export interface MatchState {
  config: MatchConfig;
  barIndex: number;
  cash: number;
  position: Position;
  fills: Fill[];
  trades: ClosedTrade[];
  /** Equity marked at each processed bar close. */
  equityCurve: number[];
  /** Signed position quantity at each processed bar close. */
  positionCurve: number[];
  /** Bars that closed with a non-zero position. */
  exposedBars: number;
  peakEquity: number;
  maxDrawdownPct: number;
  realizedPnl: number;
  feesPaid: number;
  slippagePaid: number;
  nextFillId: number;
  nextTradeId: number;
  /** Internal tracker for the open trade. */
  openTrade: OpenTradeTracker | null;
  /** Rejections, so the UI can surface them. */
  rejections: { barIndex: number; reason: string }[];
  finished: boolean;
}

export interface OpenTradeTracker {
  id: number;
  direction: Direction;
  entryBar: number;
  entryPrice: number;
  maxQty: number;
  realizedGross: number;
  fees: number;
  initialStop: number | null;
  currentStop: number | null;
  hadStop: boolean;
  stopWidened: boolean;
  stopRemoved: boolean;
  worstPrice: number;
  bestPrice: number;
  peakNotional: number;
  exitQty: number;
  exitNotional: number;
}

export interface MatchStats {
  startingCapital: number;
  endingEquity: number;
  netPnl: number;
  netReturnPct: number;
  grossPnl: number;
  totalFees: number;
  totalSlippage: number;
  maxDrawdownPct: number;
  tradeCount: number;
  wins: number;
  losses: number;
  winRate: number;
  profitFactor: number;
  avgWin: number;
  avgLoss: number;
  rMultiples: number[];
  stopUsageRate: number;
  stopWidenRate: number;
  longTrades: number;
  shortTrades: number;
  exposureRatio: number;
}

/* ---------- Scoring ---------- */

export type IntegrityStatus = "verified" | "review" | "flagged";
export type CheckStatus = "pass" | "warn" | "fail";

export interface IntegrityCheck {
  id: "self-hedge" | "churn" | "correlated-opposite" | "mirror-account";
  label: string;
  status: CheckStatus;
  detail: string;
  metric: number | null;
}

export interface IntegrityReport {
  status: IntegrityStatus;
  multiplier: number;
  checks: IntegrityCheck[];
}

export type Grade = "S" | "A" | "B" | "C" | "D";

export interface CompositeScore {
  components: {
    /** 0–100 each. */
    returnScore: number;
    drawdownScore: number;
    riskRewardScore: number;
    disciplineScore: number;
  };
  weights: { return: number; drawdown: number; riskReward: number; discipline: number };
  base: number;
  multipliers: { activity: number; integrity: number };
  /** 0–1000. */
  total: number;
  grade: Grade;
}

/* ---------- Elo ---------- */

export type TierId = "bronze" | "silver" | "gold" | "platinum" | "diamond" | "grandmaster";

export interface Tier {
  id: TierId;
  label: string;
  min: number;
  /** Exclusive upper bound; Infinity for the top tier. */
  max: number;
  color: string;
}

export interface EloStakes {
  win: number;
  loss: number;
  draw: number;
  expected: number;
  k: number;
}

export interface EloResult {
  before: number;
  after: number;
  delta: number;
  tierBefore: TierId;
  tierAfter: TierId;
  promoted: boolean;
  demoted: boolean;
}

/* ---------- Post-mortem ---------- */

export type InsightSeverity = "critical" | "warning" | "good";

export interface Insight {
  id:
    | "no-trades"
    | "overtrading"
    | "revenge"
    | "cut-winners"
    | "let-losers-run"
    | "poor-rr"
    | "no-stop"
    | "moved-stop"
    | "chasing"
    | "held-to-bell"
    | "fee-drag"
    | "disciplined-stops"
    | "good-rr"
    | "tight-risk"
    | "patient";
  severity: InsightSeverity;
  title: string;
  detail: string;
}

export interface PostMortem {
  archetype: string;
  headline: string;
  behaviorScore: number;
  insights: Insight[];
  coachTip: string;
}

/* ---------- Server API contracts ---------- */

export interface ScoreRequest {
  matchId: string;
  actions: MatchAction[];
  /** Last bar the client revealed before the match ended. */
  lastBar: number;
  rating?: number;
  gamesPlayed?: number;
  duel?: boolean;
}

export interface OpponentResult {
  name: string;
  style: string;
  rating: number;
  stats: MatchStats;
  score: CompositeScore;
  equityCurve: number[];
}

export interface ScoreResponse {
  matchId: string;
  scenarioId: string;
  formatLabel: string;
  lastBar: number;
  /** Revealed only once the match has been scored. */
  reveal: ScenarioReveal & { assetName: string; assetSymbol: string; packTitle: string };
  stats: MatchStats;
  score: CompositeScore;
  integrity: IntegrityReport;
  fills: Fill[];
  trades: ClosedTrade[];
  equityCurve: number[];
  opponent: OpponentResult;
  outcome: 0 | 0.5 | 1;
  stakes: EloStakes;
  elo: EloResult;
  postMortem: PostMortem;
}
