import { getMarket } from "@/lib/market/config";
import type { AssetClass, Candle, FeeBreakdown, MarketMode, Side } from "@/lib/types/domain";
import { atrAt } from "./generator";

/**
 * Transaction-cost models.
 *
 * India (NSE intraday, per order):
 *   brokerage  min(₹20, 0.03% of turnover)
 *   STT        sell side: 0.025% equity intraday · 0.02% index futures
 *   exchange   0.00297% equity · 0.00173% futures
 *   SEBI       ₹10 per crore of turnover
 *   GST        18% on (brokerage + exchange + SEBI)
 *   stamp      buy side: 0.003% equity · 0.002% futures
 *
 * Global (FX / metals / index CFDs, per side):
 *   spread     half the round-trip spread for the asset class, in bps of notional
 *   commission fixed bps of notional (≈ $3.50 per $100k per side)
 *
 * Costs are always ≥ 0 and expressed in account currency.
 */

export const INDIA_RATES = {
  brokeragePct: 0.0003,
  brokerageCap: 20,
  stt: { equity: 0.00025, future: 0.0002 },
  exchange: { equity: 0.0000297, future: 0.0000173 },
  sebiPerCrore: 10,
  gst: 0.18,
  stamp: { equity: 0.00003, future: 0.00002 },
} as const;

export function zeroFees(): FeeBreakdown {
  return { brokerage: 0, stt: 0, exchange: 0, sebi: 0, gst: 0, stamp: 0, spread: 0, commission: 0, total: 0 };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

function finalize(f: Omit<FeeBreakdown, "total">): FeeBreakdown {
  const r = {
    brokerage: round2(f.brokerage),
    stt: round2(f.stt),
    exchange: round2(f.exchange),
    sebi: round2(f.sebi),
    gst: round2(f.gst),
    stamp: round2(f.stamp),
    spread: round2(f.spread),
    commission: round2(f.commission),
  };
  return {
    ...r,
    total: round2(r.brokerage + r.stt + r.exchange + r.sebi + r.gst + r.stamp + r.spread + r.commission),
  };
}

export function indiaFees(assetClass: AssetClass, side: Side, notional: number): FeeBreakdown {
  const kind = assetClass === "equity" ? "equity" : "future";
  const brokerage = Math.min(INDIA_RATES.brokerageCap, notional * INDIA_RATES.brokeragePct);
  const stt = side === "sell" ? notional * INDIA_RATES.stt[kind] : 0;
  const exchange = notional * INDIA_RATES.exchange[kind];
  const sebi = (notional / 1e7) * INDIA_RATES.sebiPerCrore;
  const gst = INDIA_RATES.gst * (brokerage + exchange + sebi);
  const stamp = side === "buy" ? notional * INDIA_RATES.stamp[kind] : 0;
  return finalize({ brokerage, stt, exchange, sebi, gst, stamp, spread: 0, commission: 0 });
}

export function globalFees(assetClass: AssetClass, notional: number): FeeBreakdown {
  const m = getMarket("global");
  const spreadBps = m.spreadBps[assetClass] ?? 1;
  const spread = (notional * spreadBps) / 2 / 10_000;
  const commission = (notional * m.commissionBpsPerSide) / 10_000;
  return finalize({ brokerage: 0, stt: 0, exchange: 0, sebi: 0, gst: 0, stamp: 0, spread, commission });
}

export function computeFees(params: {
  market: MarketMode;
  assetClass: AssetClass;
  symbol: string;
  side: Side;
  notional: number;
}): FeeBreakdown {
  const notional = Math.abs(params.notional);
  if (notional === 0) return zeroFees();
  return params.market === "india"
    ? indiaFees(params.assetClass, params.side, notional)
    : globalFees(params.assetClass, notional);
}

/**
 * Deterministic slippage: base bps plus a component proportional to how
 * stretched the current bar is relative to ATR. Always against the trader.
 */
export function slippageBps(market: MarketMode, candles: Candle[], index: number): number {
  const { baseBps, rangeK } = getMarket(market).slippage;
  const c = candles[index];
  const atr = atrAt(candles, index);
  const stretch = atr > 0 ? (c.high - c.low) / atr : 1;
  return baseBps + rangeK * Math.min(stretch, 6);
}

export function applySlippage(refPrice: number, side: Side, bps: number): number {
  const adj = refPrice * (bps / 10_000);
  return side === "buy" ? refPrice + adj : refPrice - adj;
}

export function addFees(a: FeeBreakdown, b: FeeBreakdown): FeeBreakdown {
  return finalize({
    brokerage: a.brokerage + b.brokerage,
    stt: a.stt + b.stt,
    exchange: a.exchange + b.exchange,
    sebi: a.sebi + b.sebi,
    gst: a.gst + b.gst,
    stamp: a.stamp + b.stamp,
    spread: a.spread + b.spread,
    commission: a.commission + b.commission,
  });
}
