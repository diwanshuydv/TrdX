"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowDown, BadgeCheck, Flame, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Section, Tooltip } from "@/components/ui/misc";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TierBadge, TierCrest } from "@/components/ui/TierBadge";
import { cn } from "@/lib/cn";
import { easeOut } from "@/lib/design/motion";
import { TIERS, tierFor } from "@/lib/engine/elo";
import { COUNTRY_NAME, players, teams, type LeaderRow } from "@/lib/leaderboard/data";
import type { TierId } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

type Scope = "global" | "india" | "college";
type SortKey = "elo" | "composite" | "avgMaxDrawdown" | "winRate";

const PAGE = 25;

export function Leaderboard() {
  const mode = useAppStore((s) => s.mode);
  const user = useAppStore((s) => s.user);
  const history = useAppStore((s) => s.history);
  const account = useAppStore((s) => s.account);
  // Default scope follows the market mode until the user picks one explicitly.
  const [scopeSel, setScope] = useState<Scope | null>(null);
  const scope: Scope = scopeSel ?? (mode === "india" ? "india" : "global");
  const [tier, setTier] = useState<TierId | "all">("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("elo");
  const [limit, setLimit] = useState(PAGE);

  const me: LeaderRow | null = useMemo(() => {
    if (!account || !account.settings.showOnLeaderboard) return null;
    const avg = (f: (h: (typeof history)[number]) => number) => (history.length ? history.reduce((s, h) => s + f(h), 0) / history.length : 0);
    return {
      id: "you",
      handle: `${user.displayName} (you)`,
      profileHandle: account.handle,
      country: mode === "india" ? "IN" : "AE",
      college: user.college,
      elo: user.elo,
      tier: tierFor(user.elo).id,
      composite: Math.round(avg((h) => h.score)) || 0,
      avgMaxDrawdown: Number(avg((h) => h.maxDrawdownPct).toFixed(2)),
      winRate: user.gamesPlayed ? user.wins / user.gamesPlayed : 0,
      battles: user.gamesPlayed,
      verified: user.gamesPlayed >= 30 && avg((h) => h.maxDrawdownPct) < 6,
      streak: 0,
      you: true,
    };
  }, [account, history, user, mode]);

  const rows = useMemo(() => {
    let list = players().slice();
    if (me) list.push(me);
    if (scope === "india") list = list.filter((r) => r.country === "IN");
    if (tier !== "all") list = list.filter((r) => r.tier === tier);
    if (q.trim()) list = list.filter((r) => r.handle.toLowerCase().includes(q.trim().toLowerCase()) || r.college?.toLowerCase().includes(q.trim().toLowerCase()));
    const dir = sort === "avgMaxDrawdown" ? 1 : -1;
    list.sort((a, b) => dir * (a[sort] - b[sort]));
    return list;
  }, [me, scope, tier, q, sort]);

  const myRank = me ? rows.findIndex((r) => r.you) + 1 : 0;

  return (
    <Section
      title="Leaderboard"
      sub="Ratings come from ranked blind battles. Composite score, drawdown and the verified badge show how each trader got there."
      className="pt-12 pb-8"
    >
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedControl<Scope>
          label="Leaderboard scope"
          value={scope}
          onChange={(v) => {
            setScope(v);
            setLimit(PAGE);
          }}
          options={[
            { value: "global", label: "Global" },
            { value: "india", label: "India National" },
            { value: "college", label: "Inter-College Leagues" },
          ]}
        />
        {scope !== "college" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-lo" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search trader or college"
                aria-label="Search leaderboard"
                className="h-9 w-56 rounded-lg border border-line bg-white/[0.04] pr-3 pl-8 text-sm text-hi outline-none placeholder:text-faint focus:border-line-strong"
              />
            </div>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as TierId | "all")}
              aria-label="Filter by tier"
              className="h-9 rounded-lg border border-line bg-white/[0.04] px-3 text-sm text-hi outline-none focus:border-line-strong"
            >
              <option value="all">All tiers</option>
              {TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {scope === "college" ? (
        <CollegeTable />
      ) : (
        <>
          {me && myRank > 0 && (
            <div className="mb-3 flex items-center justify-between glass rounded-xl border border-line px-4 py-3 text-sm">
              <span className="text-mid">
                Your rank in this view: <span className="num font-medium text-hi">#{myRank}</span> of{" "}
                <span className="num">{rows.length}</span>
              </span>
              <TierBadge rating={me.elo} />
            </div>
          )}
          <div className="glass overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-white/[0.03]">
                <tr className="border-b border-line text-left text-[11px] text-lo">
                  <th className="px-4 py-3 font-medium">Rank</th>
                  <th className="px-4 py-3 font-medium">Trader</th>
                  <SortTh label="Elo" k="elo" sort={sort} setSort={setSort} />
                  <SortTh label="Composite" k="composite" sort={sort} setSort={setSort} />
                  <SortTh label="Avg max DD" k="avgMaxDrawdown" sort={sort} setSort={setSort} />
                  <SortTh label="Win rate" k="winRate" sort={sort} setSort={setSort} />
                  <th className="px-4 py-3 font-medium">Verified skill</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, limit).map((r, i) => (
                  <motion.tr
                    key={r.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25, delay: Math.min(i, 20) * 0.015, ease: easeOut }}
                    className={cn("border-b border-line last:border-b-0", r.you ? "bg-profit-soft" : i % 2 ? "bg-white/[0.015]" : "")}
                  >
                    <td className="px-4 py-2.5">
                      <span className={cn("num text-sm", i === 0 ? "text-gold" : i < 3 ? "text-hi" : "text-lo")}>#{i + 1}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <TierCrest tier={r.tier} size={22} />
                        <div className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-1.5 truncate font-medium text-hi">
                            {r.profileHandle ? (
                              <Link href={`/u/${r.profileHandle}`} className="underline-offset-4 hover:underline">
                                {r.handle}
                              </Link>
                            ) : (
                              r.handle
                            )}
                            {r.streak >= 4 && (
                              <Tooltip content={`${r.streak}-battle win streak`}>
                                <Flame className="size-3.5 text-gold" />
                              </Tooltip>
                            )}
                          </span>
                          <span className="truncate text-xs text-lo">
                            {COUNTRY_NAME[r.country] ?? r.country}
                            {r.college ? ` · ${r.college}` : ""}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="num px-4 py-2.5 text-hi">{r.elo}</td>
                    <td className="num px-4 py-2.5 text-mid">{r.composite}</td>
                    <td className={cn("num px-4 py-2.5", r.avgMaxDrawdown < 3 ? "text-profit" : r.avgMaxDrawdown > 6 ? "text-loss" : "text-mid")}>
                      {r.avgMaxDrawdown.toFixed(2)}%
                    </td>
                    <td className="num px-4 py-2.5 text-mid">{Math.round(r.winRate * 100)}%</td>
                    <td className="px-4 py-2.5">
                      {r.verified ? (
                        <Badge tone="profit" className="h-5 px-2 text-[10px]">
                          <BadgeCheck className="size-3" />
                          Verified
                        </Badge>
                      ) : (
                        <span className="num text-xs text-faint">{r.battles < 30 ? `${r.battles}/30 battles` : "DD > 6%"}</span>
                      )}
                    </td>
                  </motion.tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-lo">
                      No traders match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {limit < rows.length && (
            <button
              type="button"
              onClick={() => setLimit((l) => l + PAGE)}
              className="mx-auto mt-4 block rounded-lg border border-line px-4 py-2 text-sm text-mid hover:border-line-strong hover:text-hi"
            >
              Show more ({rows.length - limit} remaining)
            </button>
          )}
          <p className="mt-4 text-xs text-faint">
            Verified skill = 30+ ranked battles with average max drawdown under 6% and a clean integrity record.
          </p>
        </>
      )}
    </Section>
  );
}

function SortTh({ label, k, sort, setSort }: { label: string; k: SortKey; sort: SortKey; setSort: (k: SortKey) => void }) {
  const on = sort === k;
  return (
    <th className="px-4 py-3 font-medium" aria-sort={on ? (k === "avgMaxDrawdown" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => setSort(k)}
        className={cn("inline-flex items-center gap-1", on ? "text-hi" : "hover:text-mid")}
      >
        {label}
        {on && <ArrowDown className={cn("size-3", k === "avgMaxDrawdown" && "rotate-180")} />}
      </button>
    </th>
  );
}

function CollegeTable() {
  const list = teams();
  const college = useAppStore((s) => s.user.college);
  return (
    <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <div className="glass overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[620px] text-sm">
          <thead className="bg-white/[0.03]">
            <tr className="border-b border-line text-left text-[11px] text-lo">
              <th className="px-4 py-3 font-medium">Rank</th>
              <th className="px-4 py-3 font-medium">Team</th>
              <th className="px-4 py-3 font-medium">Team Elo</th>
              <th className="px-4 py-3 font-medium">Composite</th>
              <th className="px-4 py-3 font-medium">W–L</th>
              <th className="px-4 py-3 font-medium">Roster</th>
            </tr>
          </thead>
          <tbody>
            {list.map((t, i) => (
              <tr key={t.id} className={cn("border-b border-line last:border-b-0", t.name === college && "bg-profit-soft")}>
                <td className={cn("num px-4 py-3", i === 0 ? "text-gold" : "text-lo")}>#{i + 1}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="font-medium text-hi">{t.name}</span>
                    <span className="text-xs text-lo">{t.city}</span>
                  </div>
                </td>
                <td className="num px-4 py-3 text-hi">{t.teamElo}</td>
                <td className="num px-4 py-3 text-mid">{t.composite}</td>
                <td className="num px-4 py-3 text-mid">
                  {t.wins}–{t.losses}
                </td>
                <td className="num px-4 py-3 text-lo">{t.members}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-4 glass rounded-2xl border border-line p-5">
        <span className="text-[11px] font-medium text-lo">Season 3 · Inter-College League</span>
        <h3 className="text-lg font-medium tracking-tight">How team Elo works</h3>
        <ul className="flex flex-col gap-2.5 text-sm text-mid">
          <li>Each fixture pairs five traders from two campuses on the same blind scenario.</li>
          <li>Team result = sum of members&apos; Composite Arena Scores; the higher total wins the fixture.</li>
          <li>Team Elo updates after each fixture; the top 8 qualify for the national final.</li>
        </ul>
        <div className="mt-auto flex items-center gap-2 rounded-xl border border-line bg-canvas/50 p-3">
          {(["gold", "platinum", "diamond"] as TierId[]).map((t) => (
            <TierCrest key={t} tier={t} size={22} />
          ))}
          <span className="text-xs text-lo">Gold tier and above can represent their campus.</span>
        </div>
      </div>
    </div>
  );
}
