"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  BadgeCheck,
  Briefcase,
  Check,
  ChevronDown,
  Clock,
  GraduationCap,
  Landmark,
  Lock,
  Play,
  ShieldCheck,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Section } from "@/components/ui/misc";
import { ModeSwitcher } from "@/components/shell/ModeSwitcher";
import { cn } from "@/lib/cn";
import { easeOut, fade } from "@/lib/design/motion";
import { encodeMatchId, FORMATS, randomRoom, type MatchFormatId } from "@/lib/engine/formats";
import { formatMoney, formatNumber } from "@/lib/market/format";
import {
  GLOBAL_CASH,
  INDIA_LEAGUES,
  PIPELINE_RULES,
  PROP_CHALLENGES,
  type CashTournament,
  type League,
  type PropChallenge,
} from "@/lib/tournaments/data";
import type { MarketMode } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
  return now;
}

/** Countdown relative to the moment the page mounted. */
function Countdown({ minutes, mountedAt, now }: { minutes: number; mountedAt: number | null; now: number | null }) {
  if (mountedAt === null || now === null) return <span className="num text-xs text-lo">—</span>;
  const target = mountedAt + minutes * 60_000;
  const diff = target - now;
  if (diff <= 0)
    return (
      <Badge tone="live" dot className="h-5 px-2 text-[10px]">
        LIVE
      </Badge>
    );
  const s = Math.floor(diff / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return (
    <span className="num inline-flex items-center gap-1 text-xs text-mid">
      <Clock className="size-3 text-lo" />
      {d > 0 ? `${d}d ` : ""}
      {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(sec).padStart(2, "0")}
    </span>
  );
}

export function Tournaments({ pools }: { pools: Record<MarketMode, string[]> }) {
  const mode = useAppStore((s) => s.mode);
  const now = useNow();
  const [mountedAt, setMountedAt] = useState<number | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setMountedAt(Date.now()), 0);
    return () => window.clearTimeout(id);
  }, []);
  const router = useRouter();
  const qualifier = (format: MatchFormatId) => {
    const pool = pools[mode];
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    router.push(`/arena/play/${encodeMatchId(pool[bytes[0] % pool.length], format, randomRoom())}`);
  };

  return (
    <Section
      eyebrow={mode === "india" ? "Leagues & talent pipeline" : "Sponsored arenas & funded evaluations"}
      title={mode === "india" ? "Compete for your campus. Get noticed by desks." : "Compete for sponsor-funded prizes."}
      sub={
        mode === "india"
          ? "Skill-only leagues with zero entry fees and zero cash pools. Rewards are recognition, scorecards and career pathways."
          : "Free and subscriber-entry tournaments with prize pools funded entirely by partner brokers, ranked on the Composite Arena Score with anti-hedging enforcement."
      }
      className="pt-12 pb-8"
    >
      <div className="mb-8">
        <ModeSwitcher />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={fade} className="flex flex-col gap-12">
          {mode === "india" ? (
            <>
              <Pipeline />
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-semibold tracking-tight">Active leagues</h2>
                <div className="grid gap-4 lg:grid-cols-3">
                  {INDIA_LEAGUES.map((l, i) => (
                    <LeagueCard key={l.id} l={l} i={i} now={now} mountedAt={mountedAt} onPlay={() => qualifier(l.format)} />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-semibold tracking-tight">Broker-sponsored USD tournaments</h2>
                <div className="grid gap-4 lg:grid-cols-3">
                  {GLOBAL_CASH.map((t, i) => (
                    <CashCard key={t.id} t={t} i={i} now={now} mountedAt={mountedAt} onPlay={() => qualifier(t.format)} />
                  ))}
                </div>
                <FairPlayRules />
              </div>
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-semibold tracking-tight">Partner prop-evaluation challenges</h2>
                <div className="grid gap-4 lg:grid-cols-2">
                  {PROP_CHALLENGES.map((p) => (
                    <PropCard key={p.id} p={p} onPlay={() => qualifier("blitz")} />
                  ))}
                </div>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="mt-10 text-xs text-faint">
        Sponsor names shown are placeholders for illustration. {mode === "global" && "Prize eligibility requires identity verification and varies by jurisdiction. No purchase or deposit is ever required to enter a free tournament."}
      </p>
    </Section>
  );
}

function JoinButton({ id, locked }: { id: string; locked?: boolean }) {
  const joined = useAppStore((s) => s.joinedTournaments.includes(id));
  const toggle = useAppStore((s) => s.toggleTournament);
  if (locked) {
    return (
      <ButtonLink href="/pricing" size="sm" variant="gold" className="flex-1">
        <Lock className="size-3.5" />
        Pro entry
      </ButtonLink>
    );
  }
  return (
    <Button size="sm" variant={joined ? "secondary" : "primary"} onClick={() => toggle(id)} className="flex-1">
      {joined ? <Check className="size-3.5 text-profit" /> : null}
      {joined ? "Registered" : "Register"}
    </Button>
  );
}

function LeagueCard({ l, i, now, mountedAt, onPlay }: { l: League; i: number; now: number | null; mountedAt: number | null; onPlay: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: i * 0.06, ease: easeOut }}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5"
    >
      <div className="flex items-center justify-between">
        <Badge tone="info" className="h-5 px-2 text-[10px]">
          {l.kind === "team" ? <Users className="size-3" /> : <GraduationCap className="size-3" />}
          {l.kind === "team" ? "Team league" : "Individual"}
        </Badge>
        <Countdown minutes={l.startsInMinutes} now={now} mountedAt={mountedAt} />
      </div>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-[17px] font-semibold tracking-tight">{l.title}</h3>
        <p className="text-sm text-lo">{l.blurb}</p>
      </div>
      <div className="num flex flex-wrap gap-x-4 gap-y-1 text-xs text-lo">
        <span>{FORMATS[l.format].label}</span>
        <span>
          {formatNumber(l.teams)} {l.kind === "team" ? "teams" : "players"}
        </span>
        <span>{l.durationDays} days</span>
      </div>
      <ul className="flex flex-col gap-1.5 border-t border-line pt-3">
        {l.rewards.map((r) => (
          <li key={r} className="flex items-center gap-2 text-xs text-mid">
            <Trophy className="size-3 text-gold" />
            {r}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-3">
        <span className="text-[11px] text-faint">Presented by {l.sponsor}</span>
        <div className="flex gap-2">
          <JoinButton id={l.id} />
          <Button size="sm" variant="secondary" onClick={onPlay}>
            <Play className="size-3.5 fill-current" />
            Practice
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function CashCard({
  t,
  i,
  now,
  mountedAt,
  onPlay,
}: {
  t: CashTournament;
  i: number;
  now: number | null;
  mountedAt: number | null;
  onPlay: () => void;
}) {
  const isPro = useAppStore((s) => s.user.isPro);
  const locked = t.entry === "Pro subscribers" && !isPro;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: i * 0.06, ease: easeOut }}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5"
    >
      <div className="flex items-center justify-between">
        <Badge tone="neutral" className="h-5 px-2 text-[10px]">
          <Landmark className="size-3" />
          {t.sponsor}
        </Badge>
        <Countdown minutes={t.startsInMinutes} now={now} mountedAt={mountedAt} />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-[17px] font-semibold tracking-tight">{t.title}</h3>
        <span className="num text-3xl font-semibold text-hi">{formatMoney(t.pool, "USD")}</span>
        <span className="text-xs text-lo">Prize pool funded by {t.sponsor}</span>
      </div>
      <ul className="flex flex-col">
        {t.payout.map((p) => (
          <li key={p.place} className="flex justify-between border-b border-line py-1.5 text-xs last:border-b-0">
            <span className="text-mid">{p.place}</span>
            <span className="num text-hi">{formatMoney(t.pool * p.share, "USD")}</span>
          </li>
        ))}
      </ul>
      <div className="num flex flex-wrap gap-x-4 gap-y-1 text-xs text-lo">
        <span>{t.assets.join(" · ")}</span>
        <span>{FORMATS[t.format].label}</span>
        <span>min {t.minTrades} trades</span>
        <span>{formatNumber(t.registered)} registered</span>
      </div>
      <div className="mt-auto flex flex-col gap-3">
        <span className={cn("text-[11px]", t.entry === "Free" ? "text-profit" : "text-gold")}>Entry: {t.entry} · $100,000 virtual capital</span>
        <div className="flex gap-2">
          <JoinButton id={t.id} locked={locked} />
          <Button size="sm" variant="secondary" onClick={onPlay}>
            <Play className="size-3.5 fill-current" />
            Qualifier
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function FairPlayRules() {
  const [open, setOpen] = useState(false);
  const rules = [
    ["Composite ranking", "Leaderboards use the Composite Arena Score, never raw profit, so an all-in gamble can't buy first place."],
    ["Same-instrument hedging", "Holding offsetting positions on one instrument is flagged and halves your score multiplier."],
    ["Correlated-pair offsets", "Long one leg and short a correlated leg (|ρ| > 0.75, e.g. EUR/USD vs GBP/USD) counts as a synthetic hedge."],
    ["Mirror accounts", "Exposure that is strongly anti-correlated (ρ < −0.9) with another entrant's is reviewed as paired-account abuse."],
    ["Minimum activity", "At least 10 trades are needed for full activity credit. Sitting out can't protect a lead."],
  ];
  return (
    <div className="rounded-2xl border border-line">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-hi">
          <ShieldCheck className="size-4 text-profit" />
          Anti-hedging & fair-play rules
        </span>
        <ChevronDown className={cn("size-4 text-lo transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.25, ease: easeOut }} className="overflow-hidden">
            <ul className="grid gap-3 border-t border-line px-5 py-4 sm:grid-cols-2">
              {rules.map(([t, d]) => (
                <li key={t} className="flex flex-col gap-0.5">
                  <span className="text-sm text-hi">{t}</span>
                  <span className="text-xs leading-relaxed text-lo">{d}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Criterion({ label, value, target, pct, done }: { label: string; value: string; target: string; pct: number; done: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-canvas/50 p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-hi">
          {done ? <BadgeCheck className="size-4 text-profit" /> : <Target className="size-4 text-lo" />}
          {label}
        </span>
        <span className="num text-xs text-lo">target {target}</span>
      </div>
      <span className="num text-2xl font-semibold text-hi">{value}</span>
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

function Pipeline() {
  const user = useAppStore((s) => s.user);
  const history = useAppStore((s) => s.history);
  const hydrated = useAppStore((s) => s.hydrated);
  const [requested, setRequested] = useState(false);
  const india = history.filter((h) => h.market === "india");
  const avgDD = india.length ? india.reduce((s, h) => s + h.maxDrawdownPct, 0) / india.length : 0;
  const flagged = history.some((h) => h.integrity === "flagged");
  const eloOk = user.elo >= PIPELINE_RULES.minElo;
  const battlesOk = user.gamesPlayed >= PIPELINE_RULES.minBattles;
  const ddOk = india.length > 0 && avgDD < PIPELINE_RULES.maxAvgDrawdown;
  const eligible = eloOk && battlesOk && ddOk && !flagged;
  const met = [eloOk, battlesOk, ddOk, !flagged].filter(Boolean).length;

  return (
    <section className="overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-pop" aria-labelledby="pipeline">
      <div className="flex flex-col gap-4 border-b border-line p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-lo">
            <Briefcase className="size-3.5" />
            Prop-Desk Talent Pipeline
          </span>
          <h2 id="pipeline" className="text-2xl font-semibold tracking-tight">
            Your path to a desk interview
          </h2>
          <p className="max-w-2xl text-sm text-mid">
            Meet all four criteria to unlock a verified skill scorecard and fast-track interview invitations from partner registered prop trading desks.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <span className="num text-sm text-mid">{hydrated ? `${met} / 4 criteria met` : "—"}</span>
          <Button
            variant={eligible ? "gold" : "secondary"}
            disabled={!eligible || requested}
            onClick={() => setRequested(true)}
          >
            {eligible ? (requested ? "Scorecard sent to partner desks" : "Request interview fast-track") : (
              <>
                <Lock className="size-3.5" />
                Locked
              </>
            )}
          </Button>
        </div>
      </div>
      <div className="grid gap-3 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <Criterion
          label="Elo rating"
          value={hydrated ? String(user.elo) : "—"}
          target={`${PIPELINE_RULES.minElo}+`}
          pct={user.elo / PIPELINE_RULES.minElo}
          done={eloOk}
        />
        <Criterion
          label="Verified battles"
          value={hydrated ? String(user.gamesPlayed) : "—"}
          target={`${PIPELINE_RULES.minBattles}+`}
          pct={user.gamesPlayed / PIPELINE_RULES.minBattles}
          done={battlesOk}
        />
        <Criterion
          label="Avg max drawdown"
          value={india.length ? `${avgDD.toFixed(2)}%` : "No data"}
          target={`< ${PIPELINE_RULES.maxAvgDrawdown}%`}
          pct={india.length ? (avgDD < PIPELINE_RULES.maxAvgDrawdown ? 1 : PIPELINE_RULES.maxAvgDrawdown / avgDD) : 0}
          done={ddOk}
        />
        <Criterion label="Integrity record" value={flagged ? "Flagged" : "Clean"} target="no flags" pct={flagged ? 0.2 : 1} done={!flagged} />
      </div>
    </section>
  );
}

function PropCard({ p, onPlay }: { p: PropChallenge; onPlay: () => void }) {
  const history = useAppStore((s) => s.history);
  const g = history.filter((h) => h.market === "global").slice(0, p.minBattles * 2);
  const battles = g.length;
  const trades = g.reduce((s, h) => s + h.trades, 0);
  const ret = g.reduce((s, h) => s + h.netReturnPct, 0);
  const worstDD = g.reduce((m, h) => Math.max(m, h.maxDrawdownPct), 0);
  const rows = [
    { label: "Profit target", value: `${ret.toFixed(2)}%`, target: `${p.profitTargetPct}%`, pct: ret / p.profitTargetPct, ok: ret >= p.profitTargetPct },
    { label: "Max drawdown", value: `${worstDD.toFixed(2)}%`, target: `≤ ${p.maxDrawdownPct}%`, pct: battles ? 1 - worstDD / p.maxDrawdownPct : 0, ok: battles > 0 && worstDD <= p.maxDrawdownPct },
    { label: "Battles", value: `${battles}`, target: `${p.minBattles}`, pct: battles / p.minBattles, ok: battles >= p.minBattles },
    { label: "Trades", value: `${trades}`, target: `${p.minTrades}`, pct: trades / p.minTrades, ok: trades >= p.minTrades },
  ];
  const passed = rows.every((r) => r.ok);
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-lo">{p.sponsor}</span>
          <h3 className="text-[17px] font-semibold tracking-tight">{p.title}</h3>
        </div>
        <div className="flex flex-col items-end">
          <span className="num text-xl font-semibold text-hi">{formatMoney(p.account, "USD")}</span>
          <span className="text-[11px] text-lo">funded evaluation account</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-mid">{r.label}</span>
              <span className="num text-lo">
                {r.value} / {r.target}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/[0.05]">
              <div
                className={cn("h-full rounded-full transition-[width] duration-700", r.ok ? "bg-profit" : "bg-gold")}
                style={{ width: `${Math.max(0, Math.min(100, r.pct * 100))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-lo">
        Progress uses your last {p.minBattles * 2} Global-mode ranked battles, scored by the same composite engine.
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant={passed ? "gold" : "secondary"} disabled={!passed} className="flex-1">
          {passed ? "Claim evaluation" : "Keep climbing"}
        </Button>
        <Button size="sm" onClick={onPlay}>
          <Play className="size-3.5 fill-current" />
          Play a qualifying battle
        </Button>
      </div>
    </div>
  );
}
