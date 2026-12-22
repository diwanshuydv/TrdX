"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowDown, BadgeCheck, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Section } from "@/components/ui/misc";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TierBadge, TierCrest } from "@/components/ui/TierBadge";
import { api } from "@/lib/account/client";
import { cn } from "@/lib/cn";
import { easeOut } from "@/lib/design/motion";
import { TIERS, tierFor } from "@/lib/engine/elo";
import { collegeStandings, VERIFIED_RULES, type LeaderRow } from "@/lib/leaderboard/data";
import type { MarketMode, TierId } from "@/lib/types/domain";
import { useAppStore } from "@/store/useAppStore";

type Scope = "all" | MarketMode | "college";
type SortKey = "elo" | "composite" | "avgMaxDrawdown" | "winRate";

const PAGE = 25;
const winRate = (r: LeaderRow) => (r.battles ? r.wins / r.battles : 0);
const sortValue = (r: LeaderRow, k: SortKey) => (k === "winRate" ? winRate(r) : r[k]);

export function Leaderboard() {
  const [data, setData] = useState<LeaderRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [scope, setScope] = useState<Scope>("all");
  const [tier, setTier] = useState<TierId | "all">("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("elo");
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    let live = true;
    api<{ rows: LeaderRow[] }>("/api/leaderboard")
      .then((d) => live && setData(d.rows))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = (data ?? []).slice();
    if (scope === "india" || scope === "global") list = list.filter((r) => r.market === scope);
    if (tier !== "all") list = list.filter((r) => tierFor(r.elo).id === tier);
    if (needle) list = list.filter((r) => r.name.toLowerCase().includes(needle) || r.college?.toLowerCase().includes(needle));
    const dir = sort === "avgMaxDrawdown" ? 1 : -1;
    return list.sort((a, b) => dir * (sortValue(a, sort) - sortValue(b, sort)));
  }, [data, scope, tier, q, sort]);

  const me = rows.find((r) => r.you) ?? null;
  const myRank = me ? rows.indexOf(me) + 1 : 0;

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
            { value: "all", label: "All traders" },
            { value: "india", label: "India market" },
            { value: "global", label: "Global market" },
            { value: "college", label: "College teams" },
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
        <CollegeTable rows={data} failed={failed} />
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
                    key={r.profileHandle ?? `${r.name}-${i}`}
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
                        <TierCrest tier={tierFor(r.elo).id} size={22} />
                        <div className="flex min-w-0 flex-col">
                          <span className="flex items-center gap-1.5 truncate font-medium text-hi">
                            {r.profileHandle ? (
                              <Link href={`/u/${r.profileHandle}`} className="underline-offset-4 hover:underline">
                                {r.name}
                              </Link>
                            ) : (
                              r.name
                            )}
                            {r.you && <span className="text-xs font-normal text-lo">you</span>}
                          </span>
                          <span className="truncate text-xs text-lo">
                            {r.college ?? (r.market === "india" ? "India market" : "Global market")}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="num px-4 py-2.5 text-hi">{r.elo}</td>
                    <td className="num px-4 py-2.5 text-mid">{r.composite}</td>
                    <td className={cn("num px-4 py-2.5", r.avgMaxDrawdown < 3 ? "text-profit" : r.avgMaxDrawdown > 6 ? "text-loss" : "text-mid")}>
                      {r.avgMaxDrawdown.toFixed(2)}%
                    </td>
                    <td className="num px-4 py-2.5 text-mid">{Math.round(winRate(r) * 100)}%</td>
                    <td className="px-4 py-2.5">
                      {r.verified ? (
                        <Badge tone="profit" className="h-5 px-2 text-[10px]">
                          <BadgeCheck className="size-3" />
                          Verified
                        </Badge>
                      ) : (
                        <span className="num text-xs text-faint">{r.battles < VERIFIED_RULES.minBattles ? `${r.battles}/${VERIFIED_RULES.minBattles} battles` : "Not met"}</span>
                      )}
                    </td>
                  </motion.tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-lo">
                      {emptyText(data, failed, "No traders match these filters.")}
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

function emptyText(data: LeaderRow[] | null, failed: boolean, filtered: string): string {
  if (failed) return "Could not load the leaderboard. Refresh to try again.";
  if (!data) return "Loading…";
  return data.length ? filtered : "Nobody has finished a ranked battle yet. The first one takes the top spot.";
}

function CollegeTable({ rows, failed }: { rows: LeaderRow[] | null; failed: boolean }) {
  const list = useMemo(() => collegeStandings(rows ?? []), [rows]);
  const college = useAppStore((s) => s.user.college);
  return (
    <>
      <div className="glass overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[620px] text-sm">
          <thead className="bg-white/[0.03]">
            <tr className="border-b border-line text-left text-[11px] text-lo">
              {["Rank", "Team", "Average Elo", "Composite", "Win rate", "Players"].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((t, i) => (
              <tr key={t.name} className={cn("border-b border-line last:border-b-0", t.name === college && "bg-profit-soft")}>
                <td className={cn("num px-4 py-3", i === 0 ? "text-gold" : "text-lo")}>#{i + 1}</td>
                <td className="px-4 py-3 font-medium text-hi">{t.name}</td>
                <td className="num px-4 py-3 text-hi">{t.avgElo}</td>
                <td className="num px-4 py-3 text-mid">{t.composite}</td>
                <td className="num px-4 py-3 text-mid">{t.battles ? Math.round((t.wins / t.battles) * 100) : 0}%</td>
                <td className="num px-4 py-3 text-lo">{t.members}</td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-lo">
                  {emptyText(rows, failed, "No listed player has joined a college team yet.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-faint">
        A team&apos;s rating is the average Elo of its listed players. Pick your team in{" "}
        <Link href="/settings#profile" className="text-lo underline-offset-4 hover:text-hi hover:underline">
          Settings
        </Link>
        .
      </p>
    </>
  );
}
