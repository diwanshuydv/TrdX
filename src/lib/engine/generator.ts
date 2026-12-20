import type { Candle, ScenarioEvent, ScenarioScript } from "@/lib/types/domain";
import { gaussian, mulberry32 } from "./rng";

/**
 * Regime-script OHLCV synthesiser.
 *
 * A scenario is a list of segments (drift, volatility, volume level) plus
 * discrete events (gaps, fakeouts, liquidity vacuums, squeezes…). Each bar:
 *   1. volatility follows a GARCH(1,1) recursion around the segment target,
 *      so calm and violent stretches cluster like real tape;
 *   2. events add deterministic drift / vol / wick / volume overlays;
 *   3. wicks scale with conditional volatility, volume scales with |return|.
 * The output is fully determined by the script seed.
 */

const GARCH_ALPHA = 0.1;
const GARCH_BETA = 0.84;

interface BarOverlay {
  driftAdd: number;
  volMult: number;
  wickMult: number;
  volumeMult: number;
  gap: number;
}

function emptyOverlay(): BarOverlay {
  return { driftAdd: 0, volMult: 1, wickMult: 1, volumeMult: 1, gap: 0 };
}

const DEFAULT_DURATION: Record<ScenarioEvent["kind"], number> = {
  gap: 1,
  "spike-reverse": 10,
  vacuum: 2,
  "v-recovery": 24,
  squeeze: 30,
  "trend-burst": 16,
};

function applyEvent(overlays: BarOverlay[], start: number, ev: ScenarioEvent): void {
  const d = Math.max(1, ev.duration ?? DEFAULT_DURATION[ev.kind]);
  const at = (i: number): BarOverlay | undefined => overlays[start + i];
  const m = ev.magnitude;

  switch (ev.kind) {
    case "gap": {
      const o = at(0);
      if (o) {
        o.gap += m;
        o.volMult *= 2.2;
        o.wickMult *= 1.8;
        o.volumeMult *= 3.5;
      }
      for (let i = 1; i < 6; i++) {
        const t = at(i);
        if (t) {
          t.volMult *= 1 + 1.2 * (1 - i / 6);
          t.volumeMult *= 1 + 1.8 * (1 - i / 6);
        }
      }
      break;
    }
    case "spike-reverse": {
      // Sharp thrust in one direction, then a full give-back: the classic fakeout.
      const up = Math.max(1, Math.floor(d * 0.4));
      const down = d - up;
      for (let i = 0; i < up; i++) {
        const t = at(i);
        if (t) {
          t.driftAdd += m / up;
          t.volMult *= 1.6;
          t.volumeMult *= 2.4;
        }
      }
      for (let i = up; i < d; i++) {
        const t = at(i);
        if (t) {
          t.driftAdd -= (m * 1.08) / Math.max(1, down);
          t.volMult *= 1.8;
          t.wickMult *= 1.4;
          t.volumeMult *= 2.8;
        }
      }
      break;
    }
    case "vacuum": {
      // Liquidity air-pocket: one or two bars of violent displacement, long wicks.
      for (let i = 0; i < d; i++) {
        const t = at(i);
        if (t) {
          t.driftAdd += m / d;
          t.volMult *= 3;
          t.wickMult *= 2.6;
          t.volumeMult *= 5;
        }
      }
      for (let i = d; i < d + 8; i++) {
        const t = at(i);
        if (t) {
          t.volMult *= 1.8;
          t.volumeMult *= 2;
        }
      }
      break;
    }
    case "v-recovery": {
      const half = Math.max(1, Math.floor(d / 2));
      for (let i = 0; i < half; i++) {
        const t = at(i);
        if (t) {
          t.driftAdd += m / half;
          t.volMult *= 1.7;
          t.volumeMult *= 2.6;
        }
      }
      for (let i = half; i < d; i++) {
        const t = at(i);
        if (t) {
          t.driftAdd -= (m * 0.85) / Math.max(1, d - half);
          t.volMult *= 1.4;
          t.volumeMult *= 1.9;
        }
      }
      break;
    }
    case "squeeze": {
      // Compression, then expansion in the direction of the magnitude.
      const coil = Math.max(1, Math.floor(d * 0.6));
      for (let i = 0; i < coil; i++) {
        const t = at(i);
        if (t) {
          t.volMult *= 0.35;
          t.wickMult *= 0.6;
          t.volumeMult *= 0.55;
        }
      }
      for (let i = coil; i < d; i++) {
        const t = at(i);
        if (t) {
          t.driftAdd += m / Math.max(1, d - coil);
          t.volMult *= 2.4;
          t.volumeMult *= 3.2;
        }
      }
      break;
    }
    case "trend-burst": {
      for (let i = 0; i < d; i++) {
        const t = at(i);
        if (t) {
          t.driftAdd += m / d;
          t.volMult *= 1.35;
          t.volumeMult *= 1.7;
        }
      }
      break;
    }
  }
}

function roundTo(value: number, step: number): number {
  const r = Math.round(value / step) * step;
  // Kill float noise such as 1.0812300000000001.
  const decimals = Math.max(0, Math.ceil(-Math.log10(step)) + 1);
  return Number(r.toFixed(decimals));
}

export function totalBars(script: ScenarioScript): number {
  return script.segments.reduce((n, s) => n + s.bars, 0);
}

export function generateCandles(script: ScenarioScript, tickSize: number): Candle[] {
  const rng = mulberry32(script.seed);
  const n = totalBars(script);
  const overlays: BarOverlay[] = Array.from({ length: n }, emptyOverlay);
  const segVol: number[] = new Array(n);
  const segDrift: number[] = new Array(n);
  const segVolume: number[] = new Array(n);

  let cursor = 0;
  for (const seg of script.segments) {
    for (let i = 0; i < seg.bars; i++) {
      segVol[cursor + i] = seg.vol;
      segDrift[cursor + i] = seg.drift;
      segVolume[cursor + i] = seg.volumeMult ?? 1;
    }
    for (const ev of seg.events ?? []) applyEvent(overlays, cursor + ev.at, ev);
    cursor += seg.bars;
  }

  const candles: Candle[] = [];
  let prevClose = script.startPrice;
  let h = segVol[0] * segVol[0];
  let prevShock = 0;

  for (let i = 0; i < n; i++) {
    const o = overlays[i];
    const target = segVol[i] * o.volMult;
    const omega = target * target * (1 - GARCH_ALPHA - GARCH_BETA);
    h = omega + GARCH_ALPHA * prevShock * prevShock + GARCH_BETA * h;
    // Keep conditional variance from collapsing far below the regime target.
    h = Math.max(h, target * target * 0.25);
    const sigma = Math.sqrt(h);

    const shock = gaussian(rng) * sigma;
    prevShock = shock;
    const logRet = segDrift[i] + o.driftAdd + shock;

    const open = prevClose * (1 + o.gap);
    const close = open * Math.exp(logRet);

    const wickScale = sigma * 0.65 * o.wickMult;
    const upWick = Math.abs(gaussian(rng)) * wickScale;
    const downWick = Math.abs(gaussian(rng)) * wickScale;
    const high = Math.max(open, close) * (1 + upWick);
    const low = Math.min(open, close) * (1 - downWick);

    const moveRatio = Math.abs(logRet) / Math.max(segVol[i], 1e-9);
    const volume =
      script.baseVolume *
      segVolume[i] *
      o.volumeMult *
      (1 + 0.9 * moveRatio) *
      Math.exp(0.32 * gaussian(rng));

    const ro = roundTo(open, tickSize);
    const rc = roundTo(close, tickSize);
    candles.push({
      time: script.startTime + i * script.timeframeSec,
      open: ro,
      high: Math.max(roundTo(high, tickSize), ro, rc),
      low: Math.min(roundTo(low, tickSize), ro, rc),
      close: rc,
      volume: Math.max(1, Math.round(volume)),
    });
    prevClose = close;
  }

  return candles;
}

/**
 * Rebase candles so the first open equals `base`, and shift time onto a
 * neutral epoch. Blind clients see shape and volatility but cannot infer
 * the instrument from its price level or the date from the time axis.
 */
export const MASK_EPOCH = 946_717_200; // 2000-01-01 09:00 UTC, never displayed as a date

export function maskCandles(candles: Candle[], base: number, precision: number): Candle[] {
  if (candles.length === 0) return [];
  const k = base / candles[0].open;
  const t0 = candles[0].time;
  const r = (v: number) => Number((v * k).toFixed(precision));
  return candles.map((c) => ({
    time: MASK_EPOCH + (c.time - t0),
    open: r(c.open),
    high: r(c.high),
    low: r(c.low),
    close: r(c.close),
    volume: c.volume,
  }));
}

/** Average true range over the trailing `period` bars ending at `index`. */
export function atrAt(candles: Candle[], index: number, period = 14): number {
  const start = Math.max(1, index - period + 1);
  let sum = 0;
  let count = 0;
  for (let i = start; i <= index; i++) {
    const c = candles[i];
    const pc = candles[i - 1].close;
    sum += Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    count++;
  }
  if (count === 0) {
    const c = candles[Math.max(0, index)];
    return Math.max(c.high - c.low, c.close * 1e-5);
  }
  return sum / count;
}
