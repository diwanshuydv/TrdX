"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { BadgeCheck, Check, Play, ShieldCheck, Target, UserRound, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import { easeOut } from "@/lib/design/motion";
import { encodeMatchId, FORMATS, randomRoom, type MatchFormatId } from "@/lib/engine/formats";
import { VERIFIED_RULES } from "@/lib/leaderboard/data";
import { PLANNED_EVENTS, type PlannedEvent } from "@/lib/tournaments/data";
import type { MarketMode } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

const RULES: [string, string][] = [
  ["Composite ranking", "Players are ranked on the Composite Arena Score, never raw profit, so one all-in gamble can't buy first place."],
  ["Server scoring", "The server replays your orders and recomputes every fill, fee and stop before a rating moves."],
  ["Flip churn", "Repeatedly opening and closing within a bar or two is flagged and lowers your score."],
  ["Minimum activity", "Too few trades reduces your score, so sitting out can't protect a lead."],
];

export function Tournaments({ pools }: { pools: Record<MarketMode, string[]> }) {
  const mode = useAppStore((s) => s.mode);
  const router = useRouter();
  const practice = (format: MatchFormatId) => {
    const pool = pools[mode];
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    router.push(`/arena/play/${encodeMatchId(pool[bytes[0] % pool.length], format, randomRoom())}`);
  };

  return (
    <Section
      title="Tournaments are on the way"
      sub="None of these are open yet. Tell us which ones you want, and play the format now in a ranked battle."
      className="pt-12 pb-8"
    >
      <div className="flex flex-col gap-12">
        <div className="grid gap-4 lg:grid-cols-3">
          {PLANNED_EVENTS[mode].map((e, i) => (
            <EventCard key={e.id} e={e} i={i} onPlay={() => practice(e.format)} />
          ))}
        </div>
        <VerifiedProgress />
        <section aria-labelledby="rules" className="glass rounded-2xl border border-line">
          <h2 id="rules" className="flex items-center gap-2 border-b border-line px-5 py-4 text-sm font-medium text-hi">
            <ShieldCheck className="size-4 text-profit" />
            Fair-play rules
          </h2>
          <ul className="grid gap-4 px-5 py-4 sm:grid-cols-2">
            {RULES.map(([t, d]) => (
              <li key={t} className="flex flex-col gap-0.5">
                <span className="text-sm text-hi">{t}</span>
                <span className="text-xs leading-relaxed text-lo">{d}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Section>
  );
}

function EventCard({ e, i, onPlay }: { e: PlannedEvent; i: number; onPlay: () => void }) {
  const authed = useAppStore((s) => s.authStatus === "authed");
  const interested = useAppStore((s) => s.joinedTournaments.includes(e.id));
  const toggle = useAppStore((s) => s.toggleTournament);
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: i * 0.06, ease: easeOut }}
      className="glass flex flex-col gap-4 rounded-2xl border border-line p-5"
    >
      <div className="flex items-center justify-between">
        <Badge tone="neutral" className="h-5 px-2 text-[10px]">
          {e.kind === "team" ? <Users className="size-3" /> : <UserRound className="size-3" />}
          {e.kind === "team" ? "Teams" : "Individual"}
        </Badge>
        <span className="text-xs text-lo">Planned</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[17px] font-medium tracking-tight">{e.title}</h2>
        <p className="text-sm text-lo">{e.blurb}</p>
        <span className="num text-xs text-lo">{FORMATS[e.format].label}</span>
      </div>
      <div className="mt-auto flex gap-2">
        {authed && (
          <Button size="sm" variant="secondary" aria-pressed={interested} onClick={() => toggle(e.id)} className="flex-1">
            {interested && <Check className="size-3.5 text-profit" />}
            {interested ? "Interested" : "I'm interested"}
          </Button>
        )}
        <Button size="sm" onClick={onPlay} className="flex-1">
          <Play className="size-3.5 fill-current" />
          Play this format
        </Button>
      </div>
    </motion.div>
  );
}

function VerifiedProgress() {
  const authed = useAppStore((s) => s.authStatus === "authed");
  const history = useAppStore((s) => s.history);
  const battles = useAppStore((s) => s.user.gamesPlayed);
  if (!authed) return null;
  const { minBattles, maxAvgDrawdown } = VERIFIED_RULES;
  const avgDD = history.length ? history.reduce((s, h) => s + h.maxDrawdownPct, 0) / history.length : null;
  const flagged = history.some((h) => h.integrity === "flagged");
  const ddOk = avgDD !== null && avgDD < maxAvgDrawdown;

  return (
    <section className="glass overflow-hidden rounded-2xl border border-line" aria-labelledby="verified">
      <div className="flex flex-col gap-1.5 border-b border-line p-6">
        <h2 id="verified" className="text-2xl font-medium tracking-tight">
          Your verified badge
        </h2>
        <p className="max-w-2xl text-sm text-mid">Meet all three to get the verified badge on your profile and the leaderboard.</p>
      </div>
      <div className="grid gap-px bg-line sm:grid-cols-3">
        <Criterion label="Ranked battles" value={String(battles)} target={`${minBattles}+`} pct={battles / minBattles} done={battles >= minBattles} />
        <Criterion
          label="Average max drawdown"
          value={avgDD === null ? "No data" : `${avgDD.toFixed(2)}%`}
          target={`under ${maxAvgDrawdown}%`}
          pct={avgDD === null ? 0 : ddOk ? 1 : maxAvgDrawdown / avgDD}
          done={ddOk}
        />
        <Criterion label="Integrity record" value={flagged ? "Flagged" : "Clean"} target="no flags" pct={flagged ? 0.2 : 1} done={!flagged} />
      </div>
    </section>
  );
}

function Criterion({ label, value, target, pct, done }: { label: string; value: string; target: string; pct: number; done: boolean }) {
  return (
    <div className="flex flex-col gap-2 bg-canvas/40 p-6">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-hi">
          {done ? <BadgeCheck className="size-4 text-profit" /> : <Target className="size-4 text-lo" />}
          {label}
        </span>
        <span className="num text-xs text-lo">{target}</span>
      </div>
      <span className="num text-2xl font-medium text-hi">{value}</span>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
        <motion.div
          className={cn("h-full rounded-full", done ? "bg-profit" : "bg-gold")}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, pct * 100)}%` }}
          transition={{ duration: 0.8, ease: easeOut }}
        />
      </div>
    </div>
  );
}
