import type { ScenarioScript } from "@/lib/types/domain";

/**
 * India scenario scripts. Every session modelled here is at least 90 days
 * old. Candles are synthetic reconstructions shaped on the session's
 * documented path, not exchange tick data.
 */

const utc = (y: number, mo: number, d: number, h: number, mi: number) =>
  Date.UTC(y, mo - 1, d, h, mi) / 1000;

export const INDIA_SCRIPTS: ScenarioScript[] = [
  {
    id: "in-election-2024",
    market: "india",
    assetSymbol: "NIFTY",
    packId: "event-shock",
    difficulty: "Extreme",
    seed: 240604,
    startPrice: 23179,
    baseVolume: 18_000,
    timeframeSec: 60,
    startTime: utc(2024, 6, 4, 3, 45),
    segments: [
      { bars: 30, drift: -0.0003, vol: 0.0011, volumeMult: 1.6, events: [{ at: 0, kind: "gap", magnitude: -0.004 }] },
      {
        bars: 50,
        drift: -0.0005,
        vol: 0.0013,
        volumeMult: 1.8,
        events: [
          { at: 18, kind: "vacuum", magnitude: -0.01, duration: 2 },
          { at: 34, kind: "spike-reverse", magnitude: 0.007, duration: 12 },
        ],
      },
      {
        bars: 70,
        drift: -0.0002,
        vol: 0.0012,
        volumeMult: 1.5,
        events: [{ at: 40, kind: "vacuum", magnitude: -0.012, duration: 3 }],
      },
      {
        bars: 90,
        drift: 0.0002,
        vol: 0.001,
        volumeMult: 1.2,
        events: [
          { at: 10, kind: "trend-burst", magnitude: 0.015, duration: 30 },
          { at: 55, kind: "spike-reverse", magnitude: -0.006, duration: 12 },
        ],
      },
    ],
    reveal: {
      title: "General Election Result Shock",
      eventDateLabel: "4 June 2024 · Nifty 50",
      eventDateISO: "2024-06-04",
      narrative:
        "Exit polls had priced in a landslide. As counting showed a far narrower mandate, the Nifty suffered one of its sharpest intraday falls in four years before dip-buyers stepped in late in the session.",
      keyMoments: [
        "Gap-down open as early counting trends diverged from exit polls",
        "Liquidity air-pockets on PSU and banking heavyweights",
        "Sharp reflex rally off the lows into the afternoon",
      ],
      realPriceNote: "Nifty 50 fell roughly 8% intraday and closed near 21,884 (−5.9%).",
      sourceNote: "Synthetic reconstruction modelled on the NSE session of 4 Jun 2024.",
    },
  },
  {
    id: "in-budget-2025",
    market: "india",
    assetSymbol: "NIFTY",
    packId: "policy-day",
    difficulty: "Hard",
    seed: 250201,
    startPrice: 23528,
    baseVolume: 12_000,
    timeframeSec: 60,
    startTime: utc(2025, 2, 1, 3, 45),
    segments: [
      { bars: 60, drift: 0.00003, vol: 0.00045, volumeMult: 0.9 },
      {
        bars: 45,
        drift: 0,
        vol: 0.00035,
        volumeMult: 0.8,
        events: [{ at: 5, kind: "squeeze", magnitude: 0.004, duration: 40 }],
      },
      {
        bars: 60,
        drift: -0.00002,
        vol: 0.0008,
        volumeMult: 1.7,
        events: [
          { at: 4, kind: "spike-reverse", magnitude: 0.006, duration: 14 },
          { at: 26, kind: "vacuum", magnitude: -0.007, duration: 3 },
          { at: 40, kind: "spike-reverse", magnitude: -0.004, duration: 12 },
        ],
      },
      {
        bars: 75,
        drift: 0.00002,
        vol: 0.0006,
        volumeMult: 1.2,
        events: [{ at: 20, kind: "trend-burst", magnitude: 0.004, duration: 20 }],
      },
    ],
    reveal: {
      title: "Union Budget Day Whiplash",
      eventDateLabel: "1 February 2025 · Nifty 50 (special Saturday session)",
      eventDateISO: "2025-02-01",
      narrative:
        "Markets opened for a rare Saturday session for the Union Budget. Headline tax relief sparked a rally that faded within the hour, and the index chopped through both sides before closing almost unchanged.",
      keyMoments: [
        "Quiet, compressed range ahead of the Finance Minister's speech",
        "Upside thrust on income-tax headlines, then a full reversal",
        "Two-way whipsaw that punished late breakout chasers",
      ],
      realPriceNote: "Nifty 50 swung roughly 300 points intraday and closed near 23,482, almost flat.",
      sourceNote: "Synthetic reconstruction modelled on the NSE special session of 1 Feb 2025.",
    },
  },
  {
    id: "in-expiry-gamma",
    market: "india",
    assetSymbol: "BANKNIFTY",
    packId: "expiry",
    difficulty: "Hard",
    seed: 240327,
    startPrice: 47_800,
    baseVolume: 9_500,
    timeframeSec: 60,
    startTime: utc(2024, 3, 27, 5, 45),
    segments: [
      { bars: 50, drift: 0, vol: 0.0006, volumeMult: 1 },
      {
        bars: 80,
        drift: 0,
        vol: 0.0005,
        volumeMult: 0.9,
        events: [{ at: 10, kind: "squeeze", magnitude: 0.011, duration: 60 }],
      },
      {
        bars: 50,
        drift: 0,
        vol: 0.0011,
        volumeMult: 1.8,
        events: [
          { at: 6, kind: "spike-reverse", magnitude: -0.008, duration: 16 },
          { at: 30, kind: "vacuum", magnitude: 0.005, duration: 2 },
        ],
      },
      {
        bars: 60,
        drift: 0.00004,
        vol: 0.0009,
        volumeMult: 2.2,
        events: [{ at: 20, kind: "trend-burst", magnitude: 0.006, duration: 26 }],
      },
    ],
    reveal: {
      title: "Weekly Expiry Gamma Squeeze",
      eventDateLabel: "Bank Nifty weekly expiry · 2024 composite",
      eventDateISO: null,
      narrative:
        "Option writers pinned Bank Nifty near a heavy open-interest strike for most of the afternoon. When the pin broke, short-gamma hedging flows turned a quiet tape into a violent squeeze into the close.",
      keyMoments: [
        "Hours of range compression around the max-pain strike",
        "Pin break and hedging cascade through two strikes",
        "False reversal before the final-hour squeeze",
      ],
      realPriceNote: "Composite path; typical expiry-day range of 1.5–2.5% on Bank Nifty.",
      sourceNote: "Synthetic composite modelled on multiple Bank Nifty weekly-expiry afternoons in H1 2024.",
    },
  },
  {
    id: "in-infy-results-2023",
    market: "india",
    assetSymbol: "INFY",
    packId: "event-shock",
    difficulty: "Extreme",
    seed: 230417,
    startPrice: 1_390,
    baseVolume: 42_000,
    timeframeSec: 60,
    startTime: utc(2023, 4, 17, 3, 45),
    segments: [
      { bars: 30, drift: 0.00002, vol: 0.0006, volumeMult: 0.7 },
      {
        bars: 60,
        drift: -0.0004,
        vol: 0.0028,
        volumeMult: 3.2,
        events: [
          { at: 0, kind: "gap", magnitude: -0.1 },
          { at: 8, kind: "vacuum", magnitude: -0.025, duration: 3 },
          { at: 24, kind: "spike-reverse", magnitude: 0.02, duration: 14 },
        ],
      },
      {
        bars: 70,
        drift: 0.0001,
        vol: 0.0016,
        volumeMult: 1.8,
        events: [{ at: 15, kind: "v-recovery", magnitude: -0.015, duration: 30 }],
      },
      {
        bars: 80,
        drift: 0.00008,
        vol: 0.0011,
        volumeMult: 1.3,
        events: [{ at: 35, kind: "trend-burst", magnitude: 0.012, duration: 25 }],
      },
    ],
    reveal: {
      title: "Results-Day Gap Fade",
      eventDateLabel: "13 & 17 April 2023 · Infosys",
      eventDateISO: "2023-04-17",
      narrative:
        "Infosys missed revenue estimates and guided below the Street after the close. The scenario opens on the calm final half-hour before results, then drops you straight into the post-results gap and the fight over a bottom.",
      keyMoments: [
        "Calm pre-results tape with no hint of what was coming",
        "Double-digit gap-down and immediate liquidity vacuum",
        "Dead-cat bounce, retest, and a grinding afternoon recovery",
      ],
      realPriceNote: "Infosys gapped down over 10% and closed about 9% lower near ₹1,259.",
      sourceNote: "Synthetic reconstruction modelled on NSE sessions of 13 and 17 Apr 2023.",
    },
  },
];
