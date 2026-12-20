import type { ScenarioScript } from "@/lib/types/domain";

/**
 * Global scenario scripts. Candles are synthetic reconstructions shaped on
 * each session's documented path, not broker or exchange tick data.
 */

const utc = (y: number, mo: number, d: number, h: number, mi: number) =>
  Date.UTC(y, mo - 1, d, h, mi) / 1000;

export const GLOBAL_SCRIPTS: ScenarioScript[] = [
  {
    id: "gl-cpi-gold-2022",
    market: "global",
    assetSymbol: "XAUUSD",
    packId: "macro-print",
    difficulty: "Hard",
    seed: 220913,
    startPrice: 1_724.4,
    baseVolume: 3_200,
    timeframeSec: 60,
    startTime: utc(2022, 9, 13, 11, 0),
    segments: [
      {
        bars: 90,
        drift: 0.000005,
        vol: 0.00022,
        volumeMult: 0.7,
        events: [{ at: 50, kind: "squeeze", magnitude: 0.0012, duration: 38 }],
      },
      {
        bars: 60,
        drift: -0.00004,
        vol: 0.0007,
        volumeMult: 2.6,
        events: [
          { at: 0, kind: "vacuum", magnitude: -0.0095, duration: 2 },
          { at: 9, kind: "spike-reverse", magnitude: 0.0045, duration: 14 },
          { at: 34, kind: "trend-burst", magnitude: -0.004, duration: 16 },
        ],
      },
      {
        bars: 90,
        drift: 0.00001,
        vol: 0.0004,
        volumeMult: 1.3,
        events: [{ at: 30, kind: "spike-reverse", magnitude: 0.003, duration: 18 }],
      },
    ],
    reveal: {
      title: "Hot US CPI: Gold Liquidation",
      eventDateLabel: "13 September 2022 · XAU/USD",
      eventDateISO: "2022-09-13",
      narrative:
        "August US inflation came in above every forecast. The dollar ripped, real yields jumped and gold dropped through support in two candles. A sharp relief bounce trapped dip-buyers before the selling resumed.",
      keyMoments: [
        "Pre-release compression with spreads widening into 12:30 UTC",
        "Release-candle air pocket of nearly 1%",
        "Relief-rally fakeout, then trend continuation",
      ],
      realPriceNote: "Gold fell from about $1,725 to below $1,700 within the hour.",
      sourceNote: "Synthetic reconstruction modelled on the US CPI release session of 13 Sep 2022.",
    },
  },
  {
    id: "gl-gbp-flash-2016",
    market: "global",
    assetSymbol: "GBPUSD",
    packId: "flash-crash",
    difficulty: "Extreme",
    seed: 161007,
    startPrice: 1.2605,
    baseVolume: 1_800,
    timeframeSec: 60,
    startTime: utc(2016, 10, 6, 22, 0),
    segments: [
      { bars: 66, drift: -0.000004, vol: 0.00018, volumeMult: 0.6 },
      {
        bars: 40,
        drift: 0,
        vol: 0.0012,
        volumeMult: 3,
        events: [
          { at: 0, kind: "vacuum", magnitude: -0.058, duration: 2 },
          { at: 3, kind: "trend-burst", magnitude: 0.036, duration: 12 },
          { at: 20, kind: "spike-reverse", magnitude: 0.006, duration: 12 },
        ],
      },
      {
        bars: 134,
        drift: -0.000008,
        vol: 0.0005,
        volumeMult: 1.4,
        events: [
          { at: 30, kind: "spike-reverse", magnitude: -0.005, duration: 16 },
          { at: 80, kind: "trend-burst", magnitude: 0.004, duration: 30 },
        ],
      },
    ],
    reveal: {
      title: "The Sterling Flash Crash",
      eventDateLabel: "7 October 2016 · GBP/USD (Asian session)",
      eventDateISO: "2016-10-07",
      narrative:
        "In thin Asian liquidity, sterling collapsed about 6% in two minutes on algorithmic selling and hard-Brexit headlines, then snapped back most of the move almost as fast. Stops were filled far from their trigger prices.",
      keyMoments: [
        "Quiet pre-crash drift with almost no depth on the book",
        "Two-minute 6% air pocket that blew through every stop",
        "Violent snap-back, then a choppy, lower range",
      ],
      realPriceNote: "GBP/USD traded from about 1.2600 to a reported low near 1.1840 before recovering above 1.2400.",
      sourceNote: "Synthetic reconstruction modelled on the GBP/USD flash crash of 7 Oct 2016.",
    },
  },
  {
    id: "gl-nfp-eur-2024",
    market: "global",
    assetSymbol: "EURUSD",
    packId: "macro-print",
    difficulty: "Medium",
    seed: 240802,
    startPrice: 1.0792,
    baseVolume: 2_400,
    timeframeSec: 60,
    startTime: utc(2024, 8, 2, 11, 30),
    segments: [
      {
        bars: 60,
        drift: 0,
        vol: 0.00012,
        volumeMult: 0.7,
        events: [{ at: 20, kind: "squeeze", magnitude: -0.0006, duration: 36 }],
      },
      {
        bars: 50,
        drift: 0.00002,
        vol: 0.00045,
        volumeMult: 2.8,
        events: [
          { at: 0, kind: "vacuum", magnitude: 0.004, duration: 2 },
          { at: 4, kind: "spike-reverse", magnitude: -0.0032, duration: 12 },
          { at: 22, kind: "trend-burst", magnitude: 0.004, duration: 24 },
        ],
      },
      {
        bars: 130,
        drift: 0.000012,
        vol: 0.00022,
        volumeMult: 1.3,
        events: [
          { at: 25, kind: "spike-reverse", magnitude: -0.0018, duration: 14 },
          { at: 70, kind: "trend-burst", magnitude: 0.0022, duration: 30 },
        ],
      },
    ],
    reveal: {
      title: "Payrolls Miss: Dollar Unwind",
      eventDateLabel: "2 August 2024 · EUR/USD",
      eventDateISO: "2024-08-02",
      narrative:
        "July non-farm payrolls badly undershot expectations and unemployment ticked up, triggering recession fears. EUR/USD spiked, faked lower as the market digested revisions, then trended higher all afternoon.",
      keyMoments: [
        "Coiled pre-release range",
        "Release spike and immediate give-back that stopped out early longs",
        "Sustained dollar selling into the US afternoon",
      ],
      realPriceNote: "EUR/USD rallied roughly 1%, from near 1.0790 to above 1.0900.",
      sourceNote: "Synthetic reconstruction modelled on the US NFP release session of 2 Aug 2024.",
    },
  },
  {
    id: "gl-us100-carry-2024",
    market: "global",
    assetSymbol: "US100",
    packId: "risk-off",
    difficulty: "Extreme",
    seed: 240805,
    startPrice: 17_820,
    baseVolume: 5_600,
    timeframeSec: 60,
    startTime: utc(2024, 8, 5, 12, 30),
    segments: [
      { bars: 60, drift: -0.00008, vol: 0.0009, volumeMult: 1.2 },
      {
        bars: 60,
        drift: 0,
        vol: 0.0018,
        volumeMult: 3,
        events: [
          { at: 0, kind: "vacuum", magnitude: -0.018, duration: 3 },
          { at: 8, kind: "v-recovery", magnitude: -0.01, duration: 36 },
        ],
      },
      {
        bars: 120,
        drift: 0.00005,
        vol: 0.0011,
        volumeMult: 1.6,
        events: [
          { at: 10, kind: "trend-burst", magnitude: 0.016, duration: 50 },
          { at: 80, kind: "spike-reverse", magnitude: -0.008, duration: 16 },
        ],
      },
    ],
    reveal: {
      title: "Yen Carry-Trade Unwind",
      eventDateLabel: "5 August 2024 · US100",
      eventDateISO: "2024-08-05",
      narrative:
        "A violent unwinding of yen-funded carry trades rolled from Tokyo through Europe into the US open. Nasdaq futures were limit-down-like premarket, flushed again at the cash open, then staged a large reflex rally.",
      keyMoments: [
        "Heavy premarket drift after the Nikkei's historic drop",
        "Cash-open liquidation flush and VIX spike",
        "Reflex rally that squeezed late shorts",
      ],
      realPriceNote: "Nasdaq 100 futures traded roughly 6% below the prior close at worst and closed about 3% lower.",
      sourceNote: "Synthetic reconstruction modelled on the US session of 5 Aug 2024.",
    },
  },
];
