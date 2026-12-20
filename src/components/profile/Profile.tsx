"use client";

import { motion } from "motion/react";
import { BadgeCheck, Check, Copy, Download, Info, Pencil } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Section } from "@/components/ui/misc";
import { TierBadge, TierCrest } from "@/components/ui/TierBadge";
import { ModeSwitcher } from "@/components/shell/ModeSwitcher";
import { cn } from "@/lib/cn";
import { colors } from "@/lib/design/tokens";
import { easeOut } from "@/lib/design/motion";
import { tierFor, tierProgress } from "@/lib/engine/elo";
import { FORMATS, type MatchFormatId } from "@/lib/engine/formats";
import { COLLEGES } from "@/lib/leaderboard/data";
import { formatPct, signClass } from "@/lib/market/format";
import { sampleHistory } from "@/lib/profile/sample";
import { canvasToBlob, downloadBlob, renderScorecard } from "@/lib/share/flexCard";
import { PIPELINE_RULES } from "@/lib/tournaments/data";
import { useAppStore, type MatchRecord } from "@/store/useAppStore";
import { useMarket } from "@/store/useMarket";

const axisTick = { fill: colors.lo, fontSize: 11, fontFamily: "var(--font-jetbrains)" };

function ChartTooltip({ active, payload, label, fmt }: { active?: boolean; payload?: { value: number }[]; label?: string | number; fmt: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line-strong bg-surface-3 px-2.5 py-1.5 text-xs shadow-pop">
      <div className="text-lo">Battle {label}</div>
      <div className="num text-hi">{fmt(payload[0].value)}</div>
    </div>
  );
}

export function Profile() {
  const m = useMarket();
  const user = useAppStore((s) => s.user);
  const allHistory = useAppStore((s) => s.history);
  const hydrated = useAppStore((s) => s.hydrated);
  const setHandle = useAppStore((s) => s.setHandle);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.displayName);
  const [college, setCollege] = useState(user.college ?? "");
  const [copied, setCopied] = useState(false);

  const own = useMemo(() => allHistory.filter((h) => h.market === m.mode), [allHistory, m.mode]);
  const isSample = own.length === 0;
  const history: MatchRecord[] = useMemo(
    () => (isSample ? sampleHistory(m.mode, user.elo) : own),
    [isSample, own, m.mode, user.elo],
  );
  const chrono = useMemo(() => history.slice().reverse(), [history]);

  const eloSeries = chrono.map((h, i) => ({ i: i + 1, elo: h.eloAfter }));
  const equitySeries = chrono.reduce<{ i: number; ret: number }[]>((acc, h, i) => {
    const prev = acc.length ? acc[acc.length - 1].ret : 0;
    acc.push({ i: i + 1, ret: Number((prev + h.netReturnPct).toFixed(2)) });
    return acc;
  }, []);

  const n = history.length;
  const avg = (f: (h: MatchRecord) => number) => (n ? history.reduce((s, h) => s + f(h), 0) / n : 0);
  const avgScore = Math.round(avg((h) => h.score));
  const avgRet = avg((h) => h.netReturnPct);
  const avgDD = avg((h) => h.maxDrawdownPct);
  const avgBehavior = Math.round(avg((h) => h.behaviorScore));
  const winRate = user.gamesPlayed ? user.wins / user.gamesPlayed : 0;
  const verified = user.gamesPlayed >= PIPELINE_RULES.minBattles && avgDD < PIPELINE_RULES.maxAvgDrawdown && !isSample;
  const tier = tierFor(user.elo);

  // Heatmap: direction × format win rate.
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

  const downloadCard = async () => {
    const canvas = await renderScorecard({
      name: user.displayName,
      tierLabel: tier.label,
      tierColor: tier.color,
      elo: user.elo,
      battles: user.gamesPlayed,
      winRate,
      avgScore,
      avgDrawdown: avgDD,
      behavior: avgBehavior,
      verified,
      market: m.label,
      url: "trdx.app",
    });
    downloadBlob(await canvasToBlob(canvas), "trdx-skill-scorecard.png");
  };

  const scorecardLink = () => `${window.location.origin}/profile?u=${encodeURIComponent(user.displayName.replace(/\s+/g, "").toLowerCase())}`;

  return (
    <Section className="pt-12 pb-8">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-5">
          <div className="relative flex size-16 items-center justify-center rounded-2xl border border-line-strong bg-surface-2 text-xl font-semibold">
            {user.displayName
              .split(" ")
              .map((p) => p[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
            <span className="absolute -right-2 -bottom-2">
              <TierCrest tier={tier.id} size={26} />
            </span>
          </div>
          {editing ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setHandle(name.trim() || "Guest Trader", college || null);
                setEditing(false);
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={28}
                aria-label="Display name"
                className="h-9 rounded-md border border-line bg-surface px-3 text-sm text-hi outline-none focus:border-line-strong"
              />
              <select
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                aria-label="College team"
                className="h-9 rounded-md border border-line bg-surface px-3 text-sm text-hi outline-none"
              >
                <option value="">No college team</option>
                {COLLEGES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <Button size="sm" type="submit">
                Save
              </Button>
            </form>
          ) : (
            <div className="flex flex-col gap-1.5">
              <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
                {hydrated ? user.displayName : "—"}
                <button
                  type="button"
                  onClick={() => {
                    setName(user.displayName);
                    setCollege(user.college ?? "");
                    setEditing(true);
                  }}
                  aria-label="Edit profile"
                  className="rounded p-1 text-lo hover:text-hi"
                >
                  <Pencil className="size-4" />
                </button>
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-sm text-lo">
                {hydrated && <TierBadge rating={user.elo} />}
                {user.college && <span>{user.college}</span>}
                {user.isPro && <Badge tone="gold">Pro</Badge>}
              </div>
            </div>
          )}
        </div>
        <ModeSwitcher />
      </div>

      {isSample && hydrated && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-info/20 bg-info-soft px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-mid">
            <Info className="size-4 text-info" />
            Showing sample placement history for {m.label} mode. Play a ranked battle to replace it with your own data.
          </span>
          <ButtonLink href="/arena" size="sm" variant="secondary">
            Play now
          </ButtonLink>
        </div>
      )}

      {/* KPIs */}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          { k: "Elo", v: String(user.elo), sub: `${Math.round(tierProgress(user.elo) * 100)}% through ${tier.label}` },
          { k: "Battles", v: String(user.gamesPlayed), sub: `${Math.round(winRate * 100)}% win rate` },
          { k: "Avg composite", v: String(avgScore), sub: `last ${n} in ${m.label}` },
          { k: "Avg return", v: formatPct(avgRet), sub: "per battle", tone: avgRet },
          { k: "Avg max drawdown", v: `${avgDD.toFixed(2)}%`, sub: avgDD < 6 ? "within pipeline limit" : "above 6% limit" },
        ].map((s, i) => (
          <motion.div
            key={s.k}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.04, ease: easeOut }}
            className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-4"
          >
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">{s.k}</span>
            <span className={cn("num text-2xl font-semibold", s.tone !== undefined ? signClass(s.tone) : "text-hi")}>{s.v}</span>
            <span className="text-xs text-lo">{s.sub}</span>
          </motion.div>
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
              <Line type="monotone" dataKey="elo" stroke={colors.gold} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: colors.surface, strokeWidth: 2 }} />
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
              <Area type="monotone" dataKey="ret" stroke={colors.profit} strokeWidth={2} fill="url(#eqFill)" activeDot={{ r: 4, stroke: colors.surface, strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Behaviour */}
      <div className="mb-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold tracking-tight">Behavioural heatmap</h3>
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
            <span className="h-2 w-28 rounded-full bg-gradient-to-r from-[rgba(16,185,129,0.06)] to-[rgba(16,185,129,0.85)]" />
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

        {/* Scorecard */}
        <div className="flex flex-col gap-4 rounded-2xl border border-line-strong bg-surface p-5 shadow-pop">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Verified skill scorecard</span>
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
            {[
              [`${PIPELINE_RULES.minBattles}+ ranked battles`, user.gamesPlayed >= PIPELINE_RULES.minBattles, `${user.gamesPlayed}`],
              [`Avg max drawdown < ${PIPELINE_RULES.maxAvgDrawdown}%`, !isSample && avgDD < PIPELINE_RULES.maxAvgDrawdown, isSample ? "—" : `${avgDD.toFixed(2)}%`],
              ["Clean integrity record", !history.some((h) => h.integrity === "flagged"), "✓"],
            ].map(([label, ok, val]) => (
              <li key={label as string} className="flex items-center justify-between">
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
          <div className="mt-auto grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void navigator.clipboard.writeText(scorecardLink()).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                });
              }}
            >
              {copied ? <Check className="size-3.5 text-profit" /> : <Copy className="size-3.5" />}
              {copied ? "Link copied" : "Copy share link"}
            </Button>
            <Button size="sm" onClick={() => void downloadCard()}>
              <Download className="size-3.5" />
              Download card
            </Button>
          </div>
        </div>
      </div>

      {/* History */}
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-surface">
            <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.1em] text-lo">
              {["Result", "Scenario", "Format", "Return", "Score", "Max DD", "Trades", "Elo", "Archetype"].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.slice(0, 20).map((h) => (
              <tr key={h.matchId} className="border-b border-line last:border-b-0">
                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      "num inline-flex size-6 items-center justify-center rounded text-xs font-semibold",
                      h.outcome === 1 ? "bg-profit-soft text-profit" : h.outcome === 0 ? "bg-loss-soft text-loss" : "bg-gold-soft text-gold",
                    )}
                  >
                    {h.outcome === 1 ? "W" : h.outcome === 0 ? "L" : "D"}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-col">
                    <span className="text-hi">{h.scenarioTitle}</span>
                    <span className="text-xs text-lo">{h.assetName}</span>
                  </div>
                </td>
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
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function ChartCard({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <div>
        <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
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
          style={{ backgroundColor: c.rate === null ? "rgba(255,255,255,0.03)" : `rgba(16,185,129,${0.06 + c.rate * 0.79})` }}
        >
          <span className={cn("num text-sm font-semibold", c.rate !== null && c.rate > 0.55 ? "text-canvas" : "text-hi")}>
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
