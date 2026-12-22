"use client";

import { Section } from "@/components/ui/misc";
import { SCORE_WEIGHTS } from "@/lib/engine/scoring";

const COMPONENTS = [
  {
    key: "return",
    label: "Net return",
    weight: SCORE_WEIGHTS.return,
    formula: "50 + 50·tanh(R / 8)",
    note: "After brokerage, taxes, spread and slippage. It saturates, so one all-in gamble cannot dominate",
  },
  {
    key: "drawdown",
    label: "Drawdown control",
    weight: SCORE_WEIGHTS.drawdown,
    formula: "100·e^(−(MDD − 1.5) / 5)",
    note: "Deep equity dips decay the score exponentially",
  },
  {
    key: "rr",
    label: "Risk-reward consistency",
    weight: SCORE_WEIGHTS.riskReward,
    formula: "60·min(1, PF / 2.5) + 40·(1 − CV)",
    note: "Profit factor, plus how repeatable your R-multiples are",
  },
  {
    key: "discipline",
    label: "Discipline",
    weight: SCORE_WEIGHTS.discipline,
    formula: "stops used × (1 − stops widened)",
    note: "Defined risk earns points. Moving or deleting a stop costs them",
  },
];

export function ScoreExplainer() {
  return (
    <Section
      title="Ranked on skill, not on raw profit"
      sub="Every battle is scored from 0 to 1000. The server re-runs every fill from your orders instead of trusting a score sent by the browser."
      className="py-16 lg:py-20"
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-6">
          <code className="num block glass rounded-xl border border-line px-5 py-6 text-[15px] leading-relaxed text-hi">
            score = 10 × base
            <br />
            <span className="text-mid">&nbsp;&nbsp;× activity × integrity</span>
          </code>
          <dl className="flex flex-col gap-4 text-sm">
            <div className="flex flex-col gap-1">
              <dt className="text-hi">Activity</dt>
              <dd className="text-lo">Trades divided by the format minimum, capped at 1. Sitting out cannot protect a lead</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-hi">Integrity</dt>
              <dd className="text-lo">×1.00 when verified, ×0.85 under review, ×0.50 when flagged</dd>
            </div>
          </dl>
        </div>

        <ul className="flex flex-col">
          {COMPONENTS.map((c) => (
            <li key={c.key} className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 border-b border-line py-5 first:pt-0 last:border-b-0">
              <span className="text-[15px] text-hi">{c.label}</span>
              <span className="num text-[15px] text-hi">{Math.round(c.weight * 100)}%</span>
              <div className="col-span-2 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                <div className="h-full rounded-full bg-hi/50" style={{ width: `${c.weight * 250}%` }} />
              </div>
              <p className="col-span-2 text-sm text-lo">{c.note}</p>
              <code className="num col-span-2 text-xs text-faint">{c.formula}</code>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
