import { formatMoney, formatPct } from "@/lib/market/format";
import type { Candle, ClosedTrade, Currency, Insight, InsightSeverity, MatchAction, MatchStats, PostMortem } from "@/lib/types/domain";
import { atrAt } from "./generator";

/**
 * Algorithmic behavioural post-mortem.
 *
 * Reads the player's actual fills, trades and order actions from one
 * match and turns recognisable behavioural patterns into concrete,
 * numbers-backed feedback. Runs on the server as part of scoring, so the
 * debrief can't be edited by the client.
 */

interface Input {
  trades: ClosedTrade[];
  actions: MatchAction[];
  candles: Candle[];
  stats: MatchStats;
  currency: Currency;
  tradingBars: number;
}

const PENALTY: Record<InsightSeverity, number> = { critical: 18, warning: 9, good: -4 };

export function analyzeMatch({ trades, actions, candles, stats, currency, tradingBars }: Input): PostMortem {
  const insights: Insight[] = [];
  const money = (v: number) => formatMoney(v, currency, { decimals: 0 });
  const n = trades.length;

  if (n === 0) {
    return {
      archetype: "The Spectator",
      headline: "You watched the whole battle without pulling the trigger.",
      behaviorScore: 20,
      insights: [
        {
          id: "no-trades",
          severity: "critical",
          title: "No trades placed",
          detail:
            "The activity multiplier was zero, so your Composite Arena Score was zero. Even one well-defined trade with a stop beats sitting out.",
        },
      ],
      coachTip: "Pick one clear setup next time, define your stop before entry, and take it.",
    };
  }

  // --- Overtrading: trades per 100 bars and fee drag
  const perHundred = (n / Math.max(1, tradingBars)) * 100;
  if (perHundred > 9) {
    insights.push({
      id: "overtrading",
      severity: perHundred > 15 ? "critical" : "warning",
      title: "Overtrading",
      detail: `${n} trades in ${tradingBars} bars (${perHundred.toFixed(1)} per 100). Fees and slippage cost ${money(
        stats.totalFees + stats.totalSlippage,
      )}.`,
    });
  }
  const gross = stats.grossPnl;
  if (gross > 0 && stats.totalFees / gross > 0.3) {
    insights.push({
      id: "fee-drag",
      severity: "warning",
      title: "Costs ate your edge",
      detail: `Fees consumed ${Math.round((stats.totalFees / gross) * 100)}% of gross profit. Fewer, larger-conviction trades keep more of it.`,
    });
  }

  // --- Revenge trading: quick, bigger re-entry right after a loss
  let revenge = 0;
  let revengeExample = "";
  for (let i = 1; i < n; i++) {
    const prev = trades[i - 1];
    const cur = trades[i];
    if (prev.netPnl >= 0) continue;
    const gap = cur.entryBar - prev.exitBar;
    const bigger = cur.maxQty >= prev.maxQty * 1.25;
    const flipped = cur.direction !== prev.direction;
    if (gap <= 3 && (bigger || flipped)) {
      revenge++;
      if (!revengeExample) {
        revengeExample = `Re-entered ${gap === 0 ? "on the same bar" : `${gap} bar${gap > 1 ? "s" : ""}`} after a ${money(
          prev.netPnl,
        )} loss${bigger ? ` at ${(cur.maxQty / prev.maxQty).toFixed(1)}× the size` : ", flipping direction"}.`;
      }
    }
  }
  if (revenge > 0) {
    insights.push({
      id: "revenge",
      severity: revenge >= 2 ? "critical" : "warning",
      title: revenge >= 2 ? `Revenge trading ×${revenge}` : "Revenge entry",
      detail: revengeExample,
    });
  }

  // --- Cutting winners early
  const winners = trades.filter((t) => t.netPnl > 0);
  const cutEarly = winners.filter((t) => {
    const realized = Math.abs(t.exitPrice - t.entryPrice) / t.entryPrice;
    return t.exitReason === "close" && t.mfe > 0 && realized < t.mfe * 0.4;
  });
  if (cutEarly.length > 0) {
    const ex = cutEarly.reduce((a, b) => (b.mfe > a.mfe ? b : a));
    const realized = (Math.abs(ex.exitPrice - ex.entryPrice) / ex.entryPrice) * 100;
    insights.push({
      id: "cut-winners",
      severity: cutEarly.length >= 2 ? "warning" : "warning",
      title: "Cut winners early",
      detail: `Banked ${formatPct(realized, 2, false)} on a trade that ran ${formatPct(ex.mfe * 100, 2, false)} in your favour. ${
        cutEarly.length > 1 ? `${cutEarly.length} winners` : "This winner"
      } closed with under 40% of the available move.`,
    });
  }

  // --- Letting losers run
  const losers = trades.filter((t) => t.netPnl <= 0);
  const avgWin = winners.length ? winners.reduce((s, t) => s + t.netPnl, 0) / winners.length : 0;
  const bigLosers = losers.filter((t) => avgWin > 0 && Math.abs(t.netPnl) > avgWin * 1.8);
  const ranLosers = bigLosers.filter((t) => !t.hadStop || t.stopWidened || t.stopRemoved);
  const cappedLosers = bigLosers.filter((t) => t.hadStop && !t.stopWidened && !t.stopRemoved);
  if (ranLosers.length > 0) {
    const worst = ranLosers.reduce((a, b) => (b.netPnl < a.netPnl ? b : a));
    insights.push({
      id: "let-losers-run",
      severity: "critical",
      title: "Let a loser run",
      detail: `Your worst unprotected loss (${money(worst.netPnl)}) was ${(Math.abs(worst.netPnl) / avgWin).toFixed(
        1,
      )}× your average win. Asymmetric losses erase many good trades.`,
    });
  } else if (cappedLosers.length > 0) {
    const worst = cappedLosers.reduce((a, b) => (b.netPnl < a.netPnl ? b : a));
    insights.push({
      id: "poor-rr",
      severity: "warning",
      title: "Risk bigger than reward",
      detail: `A full stop-out cost ${money(worst.netPnl)} while your average win was only ${money(
        avgWin,
      )}. Set targets at least 1.5× your stop distance, or let winners reach them.`,
    });
  }

  // --- Stop discipline
  const noStop = trades.filter((t) => !t.hadStop).length;
  if (noStop > 0) {
    insights.push({
      id: "no-stop",
      severity: noStop / n > 0.5 ? "critical" : "warning",
      title: "Traded without a stop",
      detail: `${noStop} of ${n} trades had no stop-loss. That cost you discipline points and exposed you to the full move.`,
    });
  }
  const moved = trades.filter((t) => t.stopWidened || t.stopRemoved);
  if (moved.length > 0) {
    insights.push({
      id: "moved-stop",
      severity: "critical",
      title: moved.some((t) => t.stopRemoved) ? "Removed a stop mid-trade" : "Widened a stop",
      detail: `${moved.length} trade${moved.length > 1 ? "s" : ""} had the stop moved further away after entry. Planned risk silently became bigger risk.`,
    });
  }

  // --- Chasing: entering in the direction of an outsized bar
  let chased = 0;
  for (const a of actions) {
    if (a.type !== "market") continue;
    const c = candles[a.barIndex];
    if (!c) continue;
    const atr = atrAt(candles, Math.max(1, a.barIndex - 1));
    const range = c.high - c.low;
    const up = c.close > c.open;
    if (range > atr * 2.2 && ((a.side === "buy" && up) || (a.side === "sell" && !up))) chased++;
  }
  if (chased > 0) {
    insights.push({
      id: "chasing",
      severity: chased >= 2 ? "warning" : "warning",
      title: "Chased extended candles",
      detail: `${chased} entr${chased > 1 ? "ies" : "y"} came right after a bar over 2× the average range. Waiting for a pullback usually gives a better price and a tighter stop.`,
    });
  }

  if (trades.some((t) => t.exitReason === "session-end")) {
    insights.push({
      id: "held-to-bell",
      severity: "warning",
      title: "Held into the final bell",
      detail: "A position was force-closed at the bell. Plan your exit instead of letting the clock decide.",
    });
  }

  // --- Positives
  if (noStop === 0 && moved.length === 0) {
    insights.push({
      id: "disciplined-stops",
      severity: "good",
      title: "Every trade had a fixed stop",
      detail: "Full discipline score: stops were set on every trade and never widened.",
    });
  }
  if (stats.profitFactor >= 1.8 && n >= 2) {
    insights.push({
      id: "good-rr",
      severity: "good",
      title: "Strong reward-to-risk",
      detail: `Profit factor ${stats.profitFactor >= 10 ? "10+" : stats.profitFactor.toFixed(2)}: winners paid for losers comfortably.`,
    });
  }
  if (stats.maxDrawdownPct < 1.5) {
    insights.push({
      id: "tight-risk",
      severity: "good",
      title: "Tight drawdown control",
      detail: `Max drawdown held to ${formatPct(stats.maxDrawdownPct, 2, false)}. That's prop-desk-grade risk control.`,
    });
  }
  if (perHundred <= 4 && stats.netPnl > 0) {
    insights.push({
      id: "patient",
      severity: "good",
      title: "Patient, selective execution",
      detail: `Only ${n} trade${n > 1 ? "s" : ""} and still net positive. Quality over quantity.`,
    });
  }

  const order: Record<InsightSeverity, number> = { critical: 0, warning: 1, good: 2 };
  insights.sort((a, b) => order[a.severity] - order[b.severity]);

  const penalty = insights.reduce((s, i) => s + PENALTY[i.severity], 0);
  const behaviorScore = Math.max(0, Math.min(100, Math.round(88 - penalty)));

  const has = (id: Insight["id"]) => insights.some((i) => i.id === id);
  let archetype = "The Technician";
  if (has("revenge")) archetype = "On Tilt";
  else if (has("overtrading")) archetype = "The Machine Gunner";
  else if (has("moved-stop") || has("let-losers-run")) archetype = "The Hopeful Holder";
  else if (has("cut-winners")) archetype = "The Nervous Banker";
  else if (has("patient") && has("disciplined-stops")) archetype = "The Sniper";
  else if (has("disciplined-stops")) archetype = "The Disciplined";

  const firstBad = insights.find((i) => i.severity !== "good");
  const headline =
    stats.netPnl > 0
      ? firstBad
        ? `Profitable, but ${firstBad.title.toLowerCase()} left money on the table.`
        : "Clean, disciplined and profitable. This is how ranked games are won."
      : firstBad
        ? `${firstBad.title} drove most of the damage this round.`
        : "Solid process, unlucky tape. Keep doing exactly this.";

  const TIPS: Partial<Record<Insight["id"], string>> = {
    revenge: "After any loss, wait two full bars and halve your next size. Let the tilt pass before you trade.",
    overtrading: "Cap yourself at three trades per battle. Only take setups you could explain out loud.",
    "moved-stop": "Treat your stop as a contract: you may tighten it, never widen it.",
    "no-stop": "Set the SL% before pressing Buy or Sell. The terminal attaches it automatically.",
    "let-losers-run": "Size so a full stop-out costs no more than your average win.",
    "poor-rr": "Before entering, check the target is at least 1.5× further away than the stop.",
    "cut-winners": "Use a take-profit at 2R and trail the stop instead of clicking Close on the first wiggle.",
    chasing: "When a candle is twice its usual size, wait one bar for the retest before you enter.",
    "fee-drag": "Fewer, higher-conviction trades keep more of your gross edge.",
    "held-to-bell": "Decide your exit, by price or by time, the moment you enter.",
  };
  const coachTip = (firstBad && TIPS[firstBad.id]) ?? "Repeat this process for five battles. Consistency is what moves Elo.";

  return { archetype, headline, behaviorScore, insights, coachTip };
}
