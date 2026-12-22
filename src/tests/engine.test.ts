import { describe, expect, it } from "vitest";
import { eloStakes, applyElo, tierFor, expectedScore, outcomeFromScores } from "@/lib/engine/elo";
import { computeFees, indiaFees } from "@/lib/engine/fees";
import { assessIntegrity, pearson } from "@/lib/engine/integrity";
import { computeStats, createMatch, processBar, applyAction, replayMatch } from "@/lib/engine/portfolio";
import { mulberry32 } from "@/lib/engine/rng";
import {
  getMaskedScenario,
  getScenario,
  listScripts,
  listSummaries,
  MASK_BASE_PRICE,
  publicIdFor,
} from "@/lib/engine/scenarios";
import { computeCompositeScore, returnScore, drawdownScore } from "@/lib/engine/scoring";
import { scoreMatch, sanitizeActions, ScoreError } from "@/lib/engine/service";
import { encodeMatchId, parseMatchId } from "@/lib/engine/formats";
import { ghostProfile } from "@/lib/engine/ghost";
import { analyzeMatch } from "@/lib/engine/postmortem";
import { issueMatchToken, verifyMatchToken } from "@/lib/engine/token";
import type { Candle, MatchConfig } from "@/lib/types/domain";

const flatCandles = (n: number, price = 100): Candle[] =>
  Array.from({ length: n }, (_, i) => ({
    time: i * 60,
    open: price,
    high: price,
    low: price,
    close: price,
    volume: 100,
  }));

const cfg = (over: Partial<MatchConfig> = {}): MatchConfig => ({
  market: "india",
  assetClass: "index-future",
  startingCapital: 500_000,
  maxLeverage: 2,
  minTrades: 3,
  ...over,
});

describe("rng & scenarios", () => {
  it("is deterministic per seed", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it("generates identical candles for the same scenario", () => {
    const s1 = getScenario("in-election-2024")!;
    const s2 = getScenario("in-election-2024")!;
    expect(s1.candles).toEqual(s2.candles);
  });

  it("ships at least 3 rich scenarios per market with 200+ valid candles", () => {
    for (const market of ["india", "global"] as const) {
      const scripts = listScripts(market);
      expect(scripts.length).toBeGreaterThanOrEqual(3);
      for (const script of scripts) {
        const s = getScenario(script.id)!;
        expect(s.candles.length).toBeGreaterThanOrEqual(200);
        for (const c of s.candles) {
          expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
          expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
          expect(c.low).toBeGreaterThan(0);
          expect(c.volume).toBeGreaterThan(0);
        }
      }
    }
  });

  it("masks price level, time and identity for blind clients", () => {
    const m = getMaskedScenario("gl-gbp-flash-2016")!;
    expect(m.candles[0].open).toBe(MASK_BASE_PRICE);
    const json = JSON.stringify(m);
    expect(json).not.toContain("GBPUSD");
    expect(json).not.toContain("Sterling");
    expect(json).not.toContain("2016");
    const summaries = listSummaries("global", true);
    expect(summaries.every((s) => s.title === undefined)).toBe(true);
  });
});

describe("fees", () => {
  it("matches a hand-computed ₹5L Nifty futures round trip", () => {
    const buy = indiaFees("index-future", "buy", 500_000);
    const sell = indiaFees("index-future", "sell", 500_000);
    // buy: brokerage 20 + exch 8.65 + sebi 0.50 + gst 5.25 + stamp 10
    expect(buy.brokerage).toBe(20);
    expect(buy.exchange).toBe(8.65);
    expect(buy.sebi).toBe(0.5);
    expect(buy.gst).toBe(5.25);
    expect(buy.stamp).toBe(10);
    expect(buy.stt).toBe(0);
    expect(buy.total).toBe(44.4);
    // sell: brokerage 20 + STT 100 + exch 8.65 + sebi 0.50 + gst 5.25
    expect(sell.stt).toBe(100);
    expect(sell.total).toBe(134.4);
  });

  it("caps brokerage at ₹20 and uses 0.03% below the cap", () => {
    expect(indiaFees("equity", "buy", 10_000).brokerage).toBe(3);
    expect(indiaFees("equity", "buy", 10_000_000).brokerage).toBe(20);
  });

  it("charges global spread and commission in bps of notional", () => {
    const f = computeFees({ market: "global", assetClass: "fx", symbol: "EURUSD", side: "buy", notional: 100_000 });
    expect(f.commission).toBe(3.5);
    expect(f.spread).toBe(4);
    expect(f.stt).toBe(0);
  });
});

describe("portfolio engine", () => {
  it("realises P&L, fees and a closed trade on a long round trip", () => {
    const candles = flatCandles(10);
    candles[5] = { ...candles[5], open: 100, high: 111, low: 100, close: 110 };
    for (let i = 6; i < 10; i++) candles[i] = { ...candles[i], open: 110, high: 110, low: 110, close: 110 };
    const ctx = { candles, symbol: "NIFTY" };
    const s = replayMatch(cfg(), ctx, [
      { type: "market", barIndex: 1, side: "buy", qty: 1000, stopLoss: 95, takeProfit: null },
      { type: "close", barIndex: 7 },
    ]);
    expect(s.trades).toHaveLength(1);
    const t = s.trades[0];
    expect(t.direction).toBe("long");
    expect(t.grossPnl).toBeGreaterThan(9_900);
    expect(t.netPnl).toBeLessThan(t.grossPnl);
    expect(t.rMultiple).not.toBeNull();
    expect(s.position.qty).toBe(0);
    const stats = computeStats(s);
    expect(stats.tradeCount).toBe(1);
    expect(stats.netPnl).toBeCloseTo(t.netPnl, 0);
  });

  it("triggers a stop and fills at the open on a gap", () => {
    const candles = flatCandles(6);
    candles[3] = { time: 180, open: 90, high: 91, low: 89, close: 90, volume: 100 };
    const s = replayMatch(cfg(), { candles, symbol: "NIFTY" }, [
      { type: "market", barIndex: 1, side: "buy", qty: 100, stopLoss: 95 },
    ]);
    const stopFill = s.fills.find((f) => f.reason === "stop");
    expect(stopFill).toBeDefined();
    expect(stopFill!.refPrice).toBe(90);
    expect(stopFill!.barIndex).toBe(3);
  });

  it("detects a widened stop", () => {
    const candles = flatCandles(6);
    const ctx = { candles, symbol: "NIFTY" };
    const s = createMatch(cfg());
    processBar(s, ctx, 0);
    applyAction(s, ctx, { type: "market", barIndex: 0, side: "buy", qty: 10, stopLoss: 98 });
    processBar(s, ctx, 1);
    applyAction(s, ctx, { type: "set-brackets", barIndex: 1, stopLoss: 95, takeProfit: null });
    processBar(s, ctx, 2);
    applyAction(s, ctx, { type: "close", barIndex: 2 });
    expect(s.trades[0].stopWidened).toBe(true);
  });

  it("clamps orders to the leverage cap", () => {
    const candles = flatCandles(4);
    const s = replayMatch(cfg(), { candles, symbol: "NIFTY" }, [
      { type: "market", barIndex: 0, side: "buy", qty: 1_000_000 },
    ]);
    // 5L × 2x / 100 = 10,000 max
    expect(Math.max(...s.fills.map((f) => f.qty))).toBeLessThanOrEqual(10_000);
    expect(s.rejections.some((r) => r.reason.includes("leverage"))).toBe(true);
  });

  it("handles a reversal as close + new trade", () => {
    const candles = flatCandles(6);
    const s = replayMatch(cfg(), { candles, symbol: "NIFTY" }, [
      { type: "market", barIndex: 0, side: "buy", qty: 10 },
      { type: "market", barIndex: 2, side: "sell", qty: 30 },
      { type: "close", barIndex: 4 },
    ]);
    expect(s.trades.map((t) => t.direction)).toEqual(["long", "short"]);
    expect(s.trades[1].maxQty).toBe(20);
  });
});

describe("composite score", () => {
  it("scores a flat book at 50 on return and zero overall", () => {
    const s = replayMatch(cfg(), { candles: flatCandles(10), symbol: "NIFTY" }, []);
    const stats = computeStats(s);
    expect(returnScore(stats.netReturnPct)).toBe(50);
    const score = computeCompositeScore(stats, { multiplier: 1 }, { minTrades: 3 });
    expect(score.multipliers.activity).toBe(0);
    expect(score.total).toBe(0);
  });

  it("penalises drawdown and rewards return monotonically", () => {
    expect(drawdownScore(1)).toBe(100);
    expect(drawdownScore(6)).toBeLessThan(drawdownScore(3));
    expect(returnScore(5)).toBeGreaterThan(returnScore(1));
    expect(returnScore(-5)).toBeLessThan(50);
  });

  it("scores a real match end to end on the server", () => {
    const matchId = encodeMatchId(publicIdFor("in-budget-2025"), "blitz", "test01");
    const req = {
      matchId,
      actions: [
        { type: "market" as const, barIndex: 50, side: "buy" as const, qty: 200, stopLoss: 990 },
        { type: "close" as const, barIndex: 80 },
        { type: "market" as const, barIndex: 110, side: "sell" as const, qty: 200, stopLoss: 1030 },
        { type: "close" as const, barIndex: 150 },
        { type: "market" as const, barIndex: 180, side: "buy" as const, qty: 200, stopLoss: 980 },
      ],
      lastBar: 239,
      rating: 1284,
      gamesPlayed: 12,
    };
    const res = scoreMatch(req);
    expect(res.score.total).toBeGreaterThanOrEqual(0);
    expect(res.score.total).toBeLessThanOrEqual(1000);
    expect(res.stats.tradeCount).toBe(3);
    expect(res.reveal.assetSymbol).toBe("NIFTY");
    expect(res.postMortem.insights.length).toBeGreaterThan(0);
    expect([0, 0.5, 1]).toContain(res.outcome);
    // Deterministic: the same request always gives the same result.
    expect(scoreMatch(req).score.total).toBe(res.score.total);
    expect(scoreMatch(req).opponent.score.total).toBe(res.opponent.score.total);
  });

  it("rejects reveals requested faster than the replay allows", () => {
    const matchId = encodeMatchId(publicIdFor("in-budget-2025"), "blitz", "fast01");
    expect(() => scoreMatch({ matchId, actions: [], lastBar: 239 }, 1_000)).toThrow(ScoreError);
    expect(() => scoreMatch({ matchId, actions: [], lastBar: 239 }, 60_000)).not.toThrow();
  });

  it("rejects malformed actions", () => {
    expect(() => sanitizeActions([{ type: "market", barIndex: -1, side: "buy", qty: 1 }])).toThrow(ScoreError);
    expect(() => sanitizeActions("nope")).toThrow(ScoreError);
    expect(() => scoreMatch({ matchId: "nope", actions: [], lastBar: 50 })).toThrow(ScoreError);
  });
});

describe("integrity", () => {
  it("flags a same-instrument self-hedge", () => {
    const r = assessIntegrity({
      legs: [
        { symbol: "EURUSD", direction: "long", notional: 100_000, openBar: 0, closeBar: 100 },
        { symbol: "EURUSD", direction: "short", notional: 100_000, openBar: 5, closeBar: 100 },
      ],
    });
    expect(r.status).toBe("flagged");
    expect(r.multiplier).toBe(0.5);
  });

  it("flags correlated-pair hedging", () => {
    const r = assessIntegrity({
      legs: [
        { symbol: "EURUSD", direction: "long", notional: 100_000, openBar: 0, closeBar: 80 },
        { symbol: "GBPUSD", direction: "short", notional: 100_000, openBar: 0, closeBar: 80 },
      ],
    });
    expect(r.checks.find((c) => c.id === "correlated-opposite")!.status).toBe("fail");
  });

  it("flags a mirror account and verifies clean play", () => {
    const mine = Array.from({ length: 50 }, (_, i) => Math.sin(i / 4) * 1000);
    const mirror = mine.map((v) => -v + 3);
    expect(pearson(mine, mirror)!).toBeLessThan(-0.99);
    const bad = assessIntegrity({ legs: [], exposure: mine, peers: [mirror] });
    expect(bad.status).toBe("flagged");
    const clean = assessIntegrity({
      legs: [{ symbol: "XAUUSD", direction: "long", notional: 50_000, openBar: 0, closeBar: 30 }],
    });
    expect(clean.status).toBe("verified");
  });
});

describe("elo", () => {
  it("has symmetric stakes for equal ratings", () => {
    const s = eloStakes(1500, 1500, 50);
    expect(s.win).toBe(-s.loss);
    expect(s.expected).toBeCloseTo(0.5);
  });

  it("maps ratings to tiers and detects promotion", () => {
    expect(tierFor(950).id).toBe("bronze");
    expect(tierFor(1200).id).toBe("gold");
    expect(tierFor(2050).id).toBe("grandmaster");
    const r = applyElo(1395, 1400, 1, 10);
    expect(r.promoted).toBe(true);
    expect(r.tierAfter).toBe("platinum");
  });

  it("is zero-sum in expectation", () => {
    expect(expectedScore(1400, 1600) + expectedScore(1600, 1400)).toBeCloseTo(1);
    expect(outcomeFromScores(700, 702)).toBe(0.5);
    expect(outcomeFromScores(700, 500)).toBe(1);
  });
});

describe("matches, ghosts, tokens & post-mortem", () => {
  it("round-trips match ids", () => {
    const id = encodeMatchId("sabc123def", "scalper", "room42");
    expect(parseMatchId(id)).toEqual(expect.objectContaining({ publicId: "sabc123def", room: "room42" }));
    expect(parseMatchId(id)!.format.id).toBe("scalper");
    expect(parseMatchId("bad-id")).toBeNull();
  });

  it("builds the same ghost for the same room", () => {
    expect(ghostProfile("m1", 1300)).toEqual(ghostProfile("m1", 1300));
  });

  it("signs and verifies match tokens", () => {
    const t = issueMatchToken("sabc123def-b-room42", "user-1", 1000);
    expect(verifyMatchToken(t)).toEqual({ matchId: "sabc123def-b-room42", userId: "user-1", startedAt: 1000 });
    expect(verifyMatchToken(t.slice(0, -2) + "xx")).toBeNull();
  });

  it("detects revenge trading and missing stops", () => {
    const candles = flatCandles(30);
    const s = replayMatch(cfg(), { candles, symbol: "NIFTY" }, []);
    const base = {
      direction: "long" as const,
      entryPrice: 100,
      exitPrice: 99,
      grossPnl: -100,
      fees: 10,
      rMultiple: null,
      returnOnNotionalPct: -1,
      initialStop: null,
      hadStop: false,
      stopWidened: false,
      stopRemoved: false,
      exitReason: "close" as const,
      mae: 0.01,
      mfe: 0,
    };
    const trades = [
      { ...base, id: 1, entryBar: 2, exitBar: 5, maxQty: 100, netPnl: -110 },
      { ...base, id: 2, entryBar: 6, exitBar: 9, maxQty: 300, netPnl: -330 },
    ];
    const pm = analyzeMatch({
      trades,
      actions: [],
      candles,
      stats: { ...computeStats(s), tradeCount: 2, netPnl: -440, grossPnl: -200 },
      currency: "INR",
      tradingBars: 30,
    });
    const ids = pm.insights.map((i) => i.id);
    expect(ids).toContain("revenge");
    expect(ids).toContain("no-stop");
    expect(pm.archetype).toBe("On Tilt");
  });
});
