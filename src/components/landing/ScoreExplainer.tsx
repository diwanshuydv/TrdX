"use client";

import { motion } from "motion/react";
import { Activity, Gauge, Scale, ShieldCheck, TrendingUp, Target } from "lucide-react";
import { Section } from "@/components/ui/misc";
import { easeOut } from "@/lib/design/motion";
import { SCORE_WEIGHTS } from "@/lib/engine/scoring";

const COMPONENTS = [
  {
    key: "return",
    icon: TrendingUp,
    label: "Net return",
    weight: SCORE_WEIGHTS.return,
    formula: "50 + 50·tanh(R / 8)",
    note: "After brokerage, taxes, spread and slippage. Saturates, so one all-in gamble can't dominate.",
    color: "#10B981",
  },
  {
    key: "drawdown",
    icon: Gauge,
    label: "Drawdown control",
    weight: SCORE_WEIGHTS.drawdown,
    formula: "100·e^(−(MDD − 1.5) / 5)",
    note: "Deep equity dips decay your score exponentially.",
    color: "#7C8DB5",
  },
  {
    key: "rr",
    icon: Scale,
    label: "Risk-reward consistency",
    weight: SCORE_WEIGHTS.riskReward,
    formula: "60·PF/2.5 + 40·(1 − CV)",
    note: "Profit factor plus how repeatable your R-multiples are.",
    color: "#F59E0B",
  },
  {
    key: "discipline",
    icon: Target,
    label: "Discipline",
    weight: SCORE_WEIGHTS.discipline,
    formula: "stops used × (1 − stops widened)",
    note: "Rewards defined risk. Penalises moving or deleting stops.",
    color: "#A3ABBD",
  },
];

export function ScoreExplainer() {
  return (
    <Section
      eyebrow="Composite Arena Score"
      title="Raw profit doesn't win. Skill does."
      sub="Every battle and tournament is ranked on a 0–1000 composite that blends four skill measures, then applies activity and integrity multipliers. The server recomputes every fill, so no one can fake a score."
      className="py-24"
    >
      <div className="card overflow-hidden rounded-2xl">
        <div className="flex h-2 w-full">
          {COMPONENTS.map((c, i) => (
            <motion.div
              key={c.key}
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: i * 0.08, ease: easeOut }}
              style={{ width: `${c.weight * 100}%`, backgroundColor: c.color }}
              className="origin-left"
            />
          ))}
        </div>
        <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          {COMPONENTS.map((c) => (
            <div key={c.key} className="flex flex-col gap-3 bg-surface p-5">
              <div className="flex items-center justify-between">
                <c.icon className="size-4" style={{ color: c.color }} />
                <span className="num text-2xl font-semibold text-hi">{Math.round(c.weight * 100)}%</span>
              </div>
              <span className="text-sm font-medium text-hi">{c.label}</span>
              <code className="num w-fit rounded-md border border-line bg-canvas px-2 py-1 text-[11px] text-mid">{c.formula}</code>
              <p className="text-xs leading-relaxed text-lo">{c.note}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 border-t border-line bg-canvas/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <code className="num text-[13px] text-mid">
            score = round(10 × base × <span className="text-hi">activity</span> × <span className="text-hi">integrity</span>)
          </code>
          <div className="flex flex-wrap gap-4 text-xs text-lo">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="size-3.5 text-mid" />
              Activity: min(1, trades ÷ minimum)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-profit" />
              Integrity: ×1.00 verified · ×0.85 review · ×0.50 flagged
            </span>
          </div>
        </div>
      </div>
    </Section>
  );
}
