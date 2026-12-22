"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { BadgeCheck, CalendarDays, Check, Copy, Download, Lock, Pencil, Play } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Section } from "@/components/ui/misc";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TierBadge } from "@/components/ui/TierBadge";
import { Avatar } from "@/components/shell/AccountMenu";
import type { MatchRecord } from "@/lib/account/record";
import type { PublicPlayer } from "@/lib/account/types";
import { cn } from "@/lib/cn";
import { colors } from "@/lib/design/tokens";
import { easeOut } from "@/lib/design/motion";
import { tierFor, tierProgress } from "@/lib/engine/elo";
import { FORMATS, type MatchFormatId } from "@/lib/engine/formats";
import { getMarket } from "@/lib/market/config";
import { formatMoney, formatPct, signClass } from "@/lib/market/format";
import { canvasToBlob, downloadBlob, renderScorecard } from "@/lib/share/flexCard";
import { VERIFIED_RULES } from "@/lib/leaderboard/data";
import { SITE_HOST } from "@/lib/brand";
import type { MarketMode } from "@/lib/types/domain";

type MarketFilter = "all" | MarketMode;
type ResultFilter = "all" | "W" | "D" | "L";

const PAGE = 25;
const axisTick = { fill: colors.lo, fontSize: 11, fontFamily: "var(--font-jetbrains)" };
const resultOf = (h: MatchRecord): Exclude<ResultFilter, "all"> => (h.outcome === 1 ? "W" : h.outcome === 0 ? "L" : "D");
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

function ChartTooltip({ active, payload, label, fmt }: { active?: boolean; payload?: { value: number }[]; label?: string | number; fmt: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-strong rounded-lg border border-line-strong px-2.5 py-1.5 text-xs">
      <div className="text-lo">Battle {label}</div>
      <div className="num text-hi">{fmt(payload[0].value)}</div>
    </div>
  );
}

/** Longest and current run of wins, oldest battle first. */
function streaks(chrono: MatchRecord[]) {
  let best = 0;
  let run = 0;
  for (const h of chrono) {
    run = h.outcome === 1 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { best, current: run };
}

export interface ProfileViewProps {
  player: PublicPlayer;
  history: MatchRecord[];
  isOwner: boolean;
  /** Owner only: whether the public link works for other people. */
  isPublic?: boolean;
  /** Market the filter starts on. */
  initialMarket?: MarketFilter;
}

export function ProfileView({ player, history: all, isOwner, isPublic = true, initialMarket = "all" }: ProfileViewProps) {
  const [market, setMarket] = useState<MarketFilter>(initialMarket);
  const [result, setResult] = useState<ResultFilter>("all");
  const [format, setFormat] = useState<MatchFormatId | "all">("all");
  const [limit, setLimit] = useState(PAGE);
  const [copied, setCopied] = useState(false);

  const history = useMemo(() => (market === "all" ? all : all.filter((h) => h.market === market)), [all, market]);
  const chrono = useMemo(() => history.slice().reverse(), [history]);
  const n = history.length;
  const tier = tierFor(player.elo);

  const eloSeries = chrono.map((h, i) => ({ i: i + 1, elo: h.eloAfter }));
  const equitySeries = chrono.reduce<{ i: number; ret: number }[]>((acc, h, i) => {
    const prev = acc.length ? acc[acc.length - 1].ret : 0;
    acc.push({ i: i + 1, ret: Number((prev + h.netReturnPct).toFixed(2)) });
    return acc;
  }, []);

  const avg = (f: (h: MatchRecord) => number) => (n ? history.reduce((s, h) => s + f(h), 0) / n : 0);
  const wins = history.filter((h) => h.outcome === 1).length;
  const draws = history.filter((h) => h.outcome === 0.5).length;
  const losses = n - wins - draws;
  const winRate = n ? wins / n : 0;
  const avgScore = Math.round(avg((h) => h.score));
  const avgRet = avg((h) => h.netReturnPct);
  const avgDD = avg((h) => h.maxDrawdownPct);
  const avgBehavior = Math.round(avg((h) => h.behaviorScore));
  const totalTrades = history.reduce((s, h) => s + h.trades, 0);
  const { best: bestStreak, current: curStreak } = streaks(chrono);
  const bestScore = n ? history.reduce((b, h) => (h.score > b.score ? h : b)) : null;
  const bestReturn = n ? history.reduce((b, h) => (h.netReturnPct > b.netReturnPct ? h : b)) : null;
  const flagged = history.some((h) => h.integrity === "flagged");
  const verified = player.gamesPlayed >= VERIFIED_RULES.minBattles && n > 0 && avgDD < VERIFIED_RULES.maxAvgDrawdown && !flagged;

  // Net P&L per market, since rupees and dollars don't add up.
  const pnlByMarket = (["india", "global"] as const)
    .filter((mk) => market === "all" || market === mk)
    .map((mk) => {
      const rows = all.filter((h) => h.market === mk);
      return { mk, n: rows.length, pnl: rows.reduce((s, h) => s + h.netPnl, 0) };
    })
    .filter((x) => x.n > 0);

  const heat = (["long", "short"] as const).map((dir) => ({
    dir,
    cells: (Object.keys(FORMATS) as MatchFormatId[]).map((f) => {
      const rows = history.filter((h) => h.format === f);
      const t = rows.reduce((s, h) => s + (dir === "long" ? h.longTrades : h.shortTrades), 0);
      const w = rows.reduce((s, h) => s + (dir === "long" ? h.longWins : h.shortWins), 0);
      return { f, trades: t, rate: t ? w / t : null };
    }),
  }));
  const formatStats = (Object.keys(FORMATS) as MatchFormatId[])
    .map((f) => {
      const rows = history.filter((h) => h.format === f);
      return { f, n: rows.length, score: rows.length ? rows.reduce((s, h) => s + h.score, 0) / rows.length : 0 };
    })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.score - a.score);
  const archetypes = Object.entries(
    history.reduce<Record<string, number>>((acc, h) => ((acc[h.archetype] = (acc[h.archetype] ?? 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1]);
  const longT = history.reduce((s, h) => s + h.longTrades, 0);
  const shortT = history.reduce((s, h) => s + h.shortTrades, 0);
  const longW = history.reduce((s, h) => s + h.longWins, 0);
  const shortW = history.reduce((s, h) => s + h.shortWins, 0);

  const rows = history.filter((h) => (result === "all" || resultOf(h) === result) && (format === "all" || h.format === format));

  const profileUrl = () => `${window.location.origin}/u/${player.handle}`;
  const downloadCard = async () => {
    const canvas = await renderScorecard({
      name: player.displayName,
      tierLabel: tier.label,
      tierColor: tier.color,
      elo: player.elo,
      battles: player.gamesPlayed,
      winRate: player.gamesPlayed ? player.wins / player.gamesPlayed : 0,
      avgScore,
      avgDrawdown: avgDD,
      behavior: avgBehavior,
      verified,
      market: market === "all" ? "All markets" : getMarket(market).label,
      url: `${SITE_HOST}/u/${player.handle}`,
    });
    downloadBlob(await canvasToBlob(canvas), `trdx-${player.handle}-scorecard.png`);
  };

  return (
    <Section className="pt-10 pb-8">
      {/* Identity */}
      <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-5">
          <Avatar name={player.displayName} elo={player.elo} size={72} className="rounded-2xl" />
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-3xl font-medium tracking-tight text-hi">{player.displayName}</h1>
              <span className="text-sm text-lo">@{player.handle}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-lo">
              <TierBadge rating={player.elo} />
              {player.isPro && <Badge tone="gold">Pro</Badge>}
              {verified && (
                <Badge tone="profit">
                  <BadgeCheck className="size-3" />
                  Verified
                </Badge>
              )}
              {player.college && <span>{player.college}</span>}
              {player.country && <span>· {player.country}</span>}
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3.5" />
                Joined {dateFmt.format(new Date(player.createdAt))}
              </span>
            </div>
            {player.bio && <p className="max-w-xl text-sm leading-relaxed text-mid">{player.bio}</p>}
          </div>
        </div>
        {isOwner && (
          <div className="flex flex-wrap items-center gap-2">
            {isPublic ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard.writeText(profileUrl()).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  });
                }}
              >
                {copied ? <Check className="size-3.5 text-profit" /> : <Copy className="size-3.5" />}
                {copied ? "Link copied" : "Copy profile link"}
              </Button>
            ) : (
              <span className="flex items-center gap-1.5 text-xs text-lo">
                <Lock className="size-3.5" />
                Profile is private
              </span>
            )}
            <ButtonLink href="/settings#profile" size="sm" variant="secondary">
              <Pencil className="size-3.5" />
              Edit profile
            </ButtonLink>
          </div>
        )}
      </div>

      {/* Market filter */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<MarketFilter>
          label="Records for market"
          value={market}
          onChange={(v) => {
            setMarket(v);
            setLimit(PAGE);
          }}
          options={[
            { value: "all", label: "All markets" },
            { value: "india", label: "India · ₹" },
            { value: "global", label: "Global · $" },
          ]}
          size="sm"
        />
        <span className="text-xs text-lo">
          {n} ranked {n === 1 ? "battle" : "battles"}
          {market !== "all" ? ` in ${getMarket(market).label}` : ""}
        </span>
      </div>

      {/* KPIs */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {[
          { k: "Elo", v: String(player.elo), sub: `Peak ${player.peakElo} · ${Math.round(tierProgress(player.elo) * 100)}% to next tier` },
          { k: "Record", v: `${wins}-${draws}-${losses}`, sub: "wins, draws, losses" },
          { k: "Win rate", v: n ? `${Math.round(winRate * 100)}%` : "—", sub: `${n} battles` },
          { k: "Avg composite", v: n ? String(avgScore) : "—", sub: "out of 1000" },
          { k: "Avg return", v: n ? formatPct(avgRet) : "—", sub: "per battle", tone: n ? avgRet : undefined },
          { k: "Avg max drawdown", v: n ? `${avgDD.toFixed(2)}%` : "—", sub: n ? (avgDD < VERIFIED_RULES.maxAvgDrawdown ? "within verified limit" : "above verified limit") : "no data" },
        ].map((s, i) => (
          <motion.div
            key={s.k}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.04, ease: easeOut }}
            className="glass flex flex-col gap-1 rounded-xl border border-line p-4"
          >
            <span className="text-[11px] font-medium text-lo">{s.k}</span>
            <span className={cn("num text-2xl font-medium", s.tone !== undefined ? signClass(s.tone) : "text-hi")}>{s.v}</span>
            <span className="text-xs text-lo">{s.sub}</span>
          </motion.div>
        ))}
      </div>

      {n === 0 ? (
        <div className="glass flex flex-col items-center gap-4 rounded-2xl border border-line px-6 py-16 text-center">
          <h2 className="text-lg font-medium text-hi">No ranked battles {market === "all" ? "yet" : `in ${getMarket(market).label} yet`}</h2>
          <p className="max-w-md text-sm text-mid">
            {isOwner
              ? "Every battle you finish is saved here: score, return, drawdown, rating change and the post-mortem archetype."
              : `${player.displayName} hasn't played a ranked battle here yet.`}
          </p>
          {isOwner && (
            <ButtonLink href="/arena">
              <Play className="size-4 fill-current" />
              Play your first battle
            </ButtonLink>
          )}
        </div>
      ) : (
        <>
          {/* Personal records */}
          <div
            className={cn(
              "glass mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line max-md:[&>*:last-child:nth-child(odd)]:col-span-2",
              pnlByMarket.length === 2 ? "md:grid-cols-3 lg:grid-cols-6" : pnlByMarket.length === 1 ? "md:grid-cols-5" : "md:grid-cols-4",
            )}
          >
            <RecordCell label="Best composite" value={`${bestScore!.score} ${bestScore!.grade}`} sub={bestScore!.scenarioTitle} />
            <RecordCell label="Best return" value={formatPct(bestReturn!.netReturnPct)} sub={bestReturn!.scenarioTitle} tone={bestReturn!.netReturnPct} />
            <RecordCell label="Longest win streak" value={String(bestStreak)} sub={curStreak ? `${curStreak} active now` : "no active streak"} />
            <RecordCell label="Trades placed" value={String(totalTrades)} sub={`${longT} long · ${shortT} short`} />
            {pnlByMarket.map((x) => (
              <RecordCell
                key={x.mk}
                label={`Net P&L · ${getMarket(x.mk).label}`}
                value={formatMoney(x.pnl, getMarket(x.mk).currency, { signed: true, compact: true })}
                sub={`over ${x.n} battles, paper capital`}
                tone={x.pnl}
              />
            ))}
          </div>

          {/* Charts */}
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <ChartCard title="Elo history" sub="Rating after each ranked battle">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={eloSeries} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="i" tick={axisTick} tickLine={false} axisLine={{ stroke: colors.line }} />
                  <YAxis domain={["dataMin - 20", "dataMax + 20"]} tick={axisTick} tickLine={false} axisLine={false} width={48} />
                  <Tooltip cursor={{ stroke: colors.lineStrong }} content={<ChartTooltip fmt={(v) => `${v} Elo`} />} />
                  <Line type="monotone" dataKey="elo" stroke={colors.gold} strokeWidth={2} dot={eloSeries.length < 3} activeDot={{ r: 4, stroke: colors.surface, strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Equity curve" sub="Cumulative net return across battles (%)">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={equitySeries} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
                  <defs>
                    <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={colors.profit} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={colors.profit} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="i" tick={axisTick} tickLine={false} axisLine={{ stroke: colors.line }} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => `${v}%`} />
                  <ReferenceLine y={0} stroke={colors.lineStrong} />
                  <Tooltip cursor={{ stroke: colors.lineStrong }} content={<ChartTooltip fmt={(v) => formatPct(v)} />} />
                  <Area type="monotone" dataKey="ret" stroke={colors.profit} strokeWidth={2} fill="url(#eqFill)" dot={equitySeries.length < 3} activeDot={{ r: 4, stroke: colors.surface, strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* Behaviour and scorecard */}
          <div className="mb-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <div className="glass rounded-2xl border border-line p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-medium tracking-tight">Behavioural heatmap</h3>
                  <p className="text-xs text-lo">Win rate by direction and session type</p>
                </div>
                <div className="num flex gap-4 text-xs text-lo">
                  <span>
                    Long <span className="text-hi">{longT ? Math.round((longW / longT) * 100) : 0}%</span>
                  </span>
                  <span>
                    Short <span className="text-hi">{shortT ? Math.round((shortW / shortT) * 100) : 0}%</span>
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-[64px_repeat(3,1fr)] gap-[2px] overflow-hidden rounded-lg text-xs">
                <span />
                {(Object.keys(FORMATS) as MatchFormatId[]).map((f) => (
                  <span key={f} className="px-2 pb-2 text-center text-lo">
                    {FORMATS[f].minutes}-min
                  </span>
                ))}
                {heat.map((row) => (
                  <HeatRow key={row.dir} dir={row.dir} cells={row.cells} />
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 text-[11px] text-lo">
                <span>0%</span>
                <span className="h-2 w-28 rounded-full bg-gradient-to-r from-[rgba(46,189,89,0.06)] to-[rgba(46,189,89,0.85)]" />
                <span>100% win rate</span>
              </div>
              {formatStats.length > 1 && (
                <p className="mt-4 text-sm text-mid">
                  Best session type: <span className="text-hi">{FORMATS[formatStats[0].f].label}</span> (avg score {Math.round(formatStats[0].score)}). Weakest:{" "}
                  <span className="text-hi">{FORMATS[formatStats[formatStats.length - 1].f].label}</span> (avg score{" "}
                  {Math.round(formatStats[formatStats.length - 1].score)}).
                </p>
              )}
            </div>

            <div className="glass flex flex-col gap-4 rounded-2xl border border-line-strong p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-lo">Verified skill scorecard</span>
                {verified ? (
                  <Badge tone="profit">
                    <BadgeCheck className="size-3" />
                    Verified
                  </Badge>
                ) : (
                  <Badge tone="gold">In progress</Badge>
                )}
              </div>
              <ul className="flex flex-col gap-2 text-sm">
                {(
                  [
                    [`${VERIFIED_RULES.minBattles}+ ranked battles`, player.gamesPlayed >= VERIFIED_RULES.minBattles, `${player.gamesPlayed}`],
                    [`Avg max drawdown < ${VERIFIED_RULES.maxAvgDrawdown}%`, avgDD < VERIFIED_RULES.maxAvgDrawdown, `${avgDD.toFixed(2)}%`],
                    ["Clean integrity record", !flagged, flagged ? "flagged" : "clean"],
                  ] as const
                ).map(([label, ok, val]) => (
                  <li key={label} className="flex items-center justify-between">
                    <span className={cn("flex items-center gap-2", ok ? "text-hi" : "text-lo")}>
                      {ok ? <Check className="size-3.5 text-profit" /> : <span className="size-3.5 rounded-full border border-line-strong" />}
                      {label}
                    </span>
                    <span className="num text-xs text-lo">{val}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-1.5 border-t border-line pt-3 text-xs">
                <span className="text-lo">Most frequent trading archetypes</span>
                <div className="flex flex-wrap gap-1.5">
                  {archetypes.slice(0, 4).map(([a, c]) => (
                    <span key={a} className="rounded-md border border-line px-2 py-0.5 text-mid">
                      {a} <span className="num text-faint">×{c}</span>
                    </span>
                  ))}
                </div>
              </div>
              {isOwner && (
                <Button size="sm" className="mt-auto" onClick={() => void downloadCard()}>
                  <Download className="size-3.5" />
                  Download scorecard image
                </Button>
              )}
            </div>
          </div>

          {/* Full battle history */}
          <div className="glass overflow-hidden rounded-2xl border border-line">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
              <h3 className="text-[15px] font-medium tracking-tight">Battle history</h3>
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl<ResultFilter>
                  label="Filter by result"
                  value={result}
                  onChange={(v) => {
                    setResult(v);
                    setLimit(PAGE);
                  }}
                  options={[
                    { value: "all", label: "All" },
                    { value: "W", label: "Wins" },
                    { value: "D", label: "Draws" },
                    { value: "L", label: "Losses" },
                  ]}
                  size="sm"
                />
                <SegmentedControl<MatchFormatId | "all">
                  label="Filter by session type"
                  value={format}
                  onChange={(v) => {
                    setFormat(v);
                    setLimit(PAGE);
                  }}
                  options={[
                    { value: "all", label: "Any length" },
                    ...(Object.keys(FORMATS) as MatchFormatId[]).map((f) => ({ value: f, label: `${FORMATS[f].minutes}m` })),
                  ]}
                  size="sm"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead className="bg-white/[0.03]">
                  <tr className="border-b border-line text-left text-[11px] text-lo">
                    {["Result", "Date", "Scenario", "Market", "Format", "Return", "Score", "Max DD", "Trades", "Elo", "Archetype"].map((h) => (
                      <th key={h} className="px-4 py-3 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, limit).map((h) => {
                    const r = resultOf(h);
                    return (
                      <tr key={h.matchId} className="border-b border-line last:border-b-0">
                        <td className="px-4 py-2.5">
                          <span
                            className={cn(
                              "num inline-flex size-6 items-center justify-center rounded text-xs font-medium",
                              r === "W" ? "bg-profit-soft text-profit" : r === "L" ? "bg-loss-soft text-loss" : "bg-gold-soft text-gold",
                            )}
                          >
                            {r}
                          </span>
                        </td>
                        <td className="num px-4 py-2.5 text-xs whitespace-nowrap text-lo">{shortDate.format(new Date(h.playedAt))}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-col">
                            <span className="text-hi">{h.scenarioTitle}</span>
                            <span className="text-xs text-lo">{h.assetName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-mid">{h.market === "india" ? "India" : "Global"}</td>
                        <td className="px-4 py-2.5 text-mid">{FORMATS[h.format].minutes}-min</td>
                        <td className={cn("num px-4 py-2.5", signClass(h.netReturnPct))}>{formatPct(h.netReturnPct)}</td>
                        <td className="num px-4 py-2.5 text-hi">
                          {h.score} <span className="text-gold">{h.grade}</span>
                        </td>
                        <td className="num px-4 py-2.5 text-mid">{h.maxDrawdownPct.toFixed(2)}%</td>
                        <td className="num px-4 py-2.5 text-mid">{h.trades}</td>
                        <td className={cn("num px-4 py-2.5", signClass(h.eloDelta))}>
                          {h.eloDelta > 0 ? "+" : ""}
                          {h.eloDelta}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-lo">{h.archetype}</td>
                      </tr>
                    );
                  })}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={11} className="px-4 py-10 text-center text-sm text-lo">
                        No battles match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {rows.length > limit && (
              <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-lo">
                <span>
                  Showing {limit} of {rows.length}
                </span>
                <Button size="xs" variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
                  Show more
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {!isOwner && (
        <p className="mt-8 text-center text-sm text-lo">
          Think you can beat {player.displayName}?{" "}
          <Link href="/signup" className="font-medium text-hi underline-offset-4 hover:underline">
            Create a free account
          </Link>
        </p>
      )}
    </Section>
  );
}

function RecordCell({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-canvas/40 p-4">
      <span className="text-[11px] font-medium text-lo">{label}</span>
      <span className={cn("num text-lg font-medium", tone !== undefined ? signClass(tone) : "text-hi")}>{value}</span>
      <span className="truncate text-xs text-lo" title={sub}>
        {sub}
      </span>
    </div>
  );
}

function ChartCard({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="glass flex flex-col gap-3 rounded-2xl border border-line p-5">
      <div>
        <h3 className="text-[15px] font-medium tracking-tight">{title}</h3>
        <p className="text-xs text-lo">{sub}</p>
      </div>
      <div className="h-56">{children}</div>
    </div>
  );
}

function HeatRow({ dir, cells }: { dir: "long" | "short"; cells: { f: MatchFormatId; trades: number; rate: number | null }[] }) {
  return (
    <>
      <span className="flex items-center px-2 text-lo capitalize">{dir}</span>
      {cells.map((c) => (
        <div
          key={c.f}
          title={c.rate === null ? "No trades" : `${Math.round(c.rate * 100)}% win rate over ${c.trades} trades`}
          className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-[4px]"
          style={{ backgroundColor: c.rate === null ? "rgba(255,255,255,0.03)" : `rgba(46,189,89,${0.06 + c.rate * 0.79})` }}
        >
          <span className={cn("num text-sm font-medium", c.rate !== null && c.rate > 0.55 ? "text-canvas" : "text-hi")}>
            {c.rate === null ? "—" : `${Math.round(c.rate * 100)}%`}
          </span>
          <span className={cn("num text-[10px]", c.rate !== null && c.rate > 0.55 ? "text-canvas/70" : "text-lo")}>
            {c.trades} trades
          </span>
        </div>
      ))}
    </>
  );
}
