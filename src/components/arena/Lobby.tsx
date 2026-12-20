"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, EyeOff, Eye, Flame, Gauge, Link2, Lock, MessageCircle, Play, Swords, Timer, Users, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Kbd } from "@/components/ui/misc";
import { TierBadge } from "@/components/ui/TierBadge";
import { ModeSwitcher } from "@/components/shell/ModeSwitcher";
import { todayKey } from "@/lib/util/date";
import { cn } from "@/lib/cn";
import { easeOut, fade, spring } from "@/lib/design/motion";
import { encodeMatchId, FORMATS, parseMatchId, randomRoom, type MatchFormatId } from "@/lib/engine/formats";
import { formatPct, signClass } from "@/lib/market/format";
import type { Difficulty, MarketMode, ScenarioPack } from "@/lib/types/domain";
import { freeBattlesLeft, useAppStore } from "@/store/useAppStore";
import { useMarket } from "@/store/useMarket";

export interface LobbyPack extends ScenarioPack {
  scenarioIds: string[];
  difficulties: Difficulty[];
}

const FORMAT_ICON: Record<MatchFormatId, typeof Zap> = { scalper: Zap, blitz: Flame, macro: Gauge };
const DIFF_TONE: Record<Difficulty, "neutral" | "gold" | "loss"> = { Medium: "neutral", Hard: "gold", Extreme: "loss" };

function pick<T>(arr: T[]): T {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return arr[bytes[0] % arr.length];
}

export function Lobby({
  packs,
  initialFormat = "blitz",
}: {
  packs: Record<MarketMode, LobbyPack[]>;
  initialFormat?: MatchFormatId;
}) {
  const router = useRouter();
  const m = useMarket();
  const user = useAppStore((s) => s.user);
  const hydrated = useAppStore((s) => s.hydrated);
  const blind = useAppStore((s) => s.blindMode);
  const setBlind = useAppStore((s) => s.setBlindMode);
  const history = useAppStore((s) => s.history);
  // Pack selection is remembered per market, so switching modes never points at a foreign pack.
  const [packSel, setPackSel] = useState<{ mode: MarketMode; id: string } | null>(null);
  const [format, setFormat] = useState<MatchFormatId>(initialFormat);
  const marketPacks = packs[m.mode];
  const packId = packSel?.mode === m.mode ? packSel.id : null;
  const setPackId = (id: string | null) => setPackSel(id ? { mode: m.mode, id } : null);
  const pack = marketPacks.find((p) => p.id === packId) ?? null;

  const pool = useMemo(() => (pack ? pack.scenarioIds : marketPacks.flatMap((p) => p.scenarioIds)), [pack, marketPacks]);
  const left = hydrated ? freeBattlesLeft(user, todayKey(), m.freeBattlesPerDay) : m.freeBattlesPerDay;
  const recent = history.filter((h) => h.market === m.mode).slice(0, 5);

  const play = (f: MatchFormatId) => {
    router.push(`/arena/play/${encodeMatchId(pick(pool), f, randomRoom())}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-5 pt-10 pb-8 sm:px-8">
      {/* Header */}
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-lo">Arena lobby</span>
          <h1 className="text-4xl font-semibold tracking-[-0.03em]">Pick your battle.</h1>
          <p className="max-w-xl text-[15px] text-mid">
            Every match is a masked historical session against a live opponent ghost. Same tape, same clock, ranked on skill.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ModeSwitcher />
          {hydrated && <TierBadge rating={user.elo} />}
          <Badge tone={left > 0 ? "profit" : "gold"}>
            {user.isPro ? "Pro · unlimited" : `${left} / ${m.freeBattlesPerDay} free battles today`}
          </Badge>
        </div>
      </header>

      {/* Quick play */}
      <section aria-labelledby="quick-play" className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 id="quick-play" className="text-lg font-semibold tracking-tight">
            Quick-play blitz matchmaking
          </h2>
          <span className="text-xs text-lo">
            {pack ? (
              <>
                Pack: <span className="text-mid">{blind ? "Classified" : pack.title}</span>
              </>
            ) : (
              "Random scenario from all packs"
            )}
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {(Object.keys(FORMATS) as MatchFormatId[]).map((id, i) => {
            const f = FORMATS[id];
            const Icon = FORMAT_ICON[id];
            const flagship = id === "blitz";
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.05, ease: easeOut }}
                className={cn(
                  "group relative flex flex-col gap-5 overflow-hidden rounded-2xl border p-5 transition-colors",
                  flagship ? "border-line-strong bg-surface shadow-pop" : "border-line bg-surface/60 hover:border-line-strong",
                )}
              >
                {flagship && <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-profit/60 to-transparent" />}
                <div className="flex items-start justify-between">
                  <span className="flex size-10 items-center justify-center rounded-xl border border-line bg-surface-2">
                    <Icon className={cn("size-5", flagship ? "text-profit" : "text-mid")} />
                  </span>
                  <span className="num flex items-center gap-1 text-sm text-mid">
                    <Timer className="size-3.5 text-lo" />
                    {String(f.minutes).padStart(2, "0")}:00
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="flex items-center gap-2 text-[17px] font-semibold tracking-tight">
                    {f.label}
                    {flagship && <Badge tone="profit" className="h-5 px-2 text-[10px]">Ranked</Badge>}
                  </h3>
                  <p className="text-sm text-lo">{f.blurb}</p>
                </div>
                <div className="num flex gap-4 text-[11px] text-lo">
                  <span>{f.tradingBars} candles</span>
                  <span>1x–10x replay</span>
                  <span>{m.money(m.startingCapital, { compact: true })}</span>
                </div>
                <Button variant={flagship ? "primary" : "secondary"} onClick={() => play(id)} disabled={pool.length === 0}>
                  <Play className="size-4 fill-current" />
                  Find match
                </Button>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Packs */}
      <section aria-labelledby="packs" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="packs" className="text-lg font-semibold tracking-tight">
              Scenario packs
            </h2>
            <p className="text-sm text-lo">Narrow matchmaking to one kind of market. Events inside a pack always stay masked.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={blind}
            onClick={() => setBlind(!blind)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs text-mid hover:border-line-strong hover:text-hi"
          >
            {blind ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            Blind mode {blind ? "on" : "off"}
            <span className={cn("relative h-4 w-7 rounded-full transition-colors", blind ? "bg-profit" : "bg-surface-3")}>
              <motion.span layout transition={spring} className={cn("absolute top-0.5 size-3 rounded-full bg-white", blind ? "right-0.5" : "left-0.5")} />
            </span>
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <PackCard
            active={packId === null}
            onClick={() => setPackId(null)}
            title="Any pack"
            blurb="Maximum surprise. Matchmaking draws from every scenario."
            count={marketPacks.reduce((n, p) => n + p.scenarioIds.length, 0)}
            blind={false}
          />
          {marketPacks.map((p) => (
            <PackCard
              key={p.id}
              active={packId === p.id}
              onClick={() => setPackId(p.id)}
              title={p.title}
              blurb={p.blurb}
              count={p.scenarioIds.length}
              difficulties={p.difficulties}
              blind={blind}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <DuelGenerator pool={pool} format={format} setFormat={setFormat} />
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface/60 p-5" aria-labelledby="recent">
          <h2 id="recent" className="text-[15px] font-semibold tracking-tight">
            Recent battles
          </h2>
          {recent.length === 0 ? (
            <p className="text-sm text-lo">No battles in {m.label} mode yet. Your results and Elo changes will show up here.</p>
          ) : (
            <ul className="flex flex-col">
              {recent.map((h) => (
                <li key={h.matchId} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-b-0">
                  <span
                    className={cn(
                      "num flex size-7 items-center justify-center rounded-md text-xs font-semibold",
                      h.outcome === 1 ? "bg-profit-soft text-profit" : h.outcome === 0 ? "bg-loss-soft text-loss" : "bg-gold-soft text-gold",
                    )}
                  >
                    {h.outcome === 1 ? "W" : h.outcome === 0 ? "L" : "D"}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-hi">{h.scenarioTitle}</span>
                    <span className="text-xs text-lo">
                      {FORMATS[h.format].label} · score {h.score} ({h.grade})
                    </span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className={cn("num text-xs", signClass(h.netReturnPct))}>{formatPct(h.netReturnPct)}</span>
                    <span className={cn("num text-[11px]", signClass(h.eloDelta))}>
                      {h.eloDelta > 0 ? "+" : ""}
                      {h.eloDelta} Elo
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <ButtonLink href="/profile" variant="ghost" size="sm" className="self-start">
            Full analytics →
          </ButtonLink>
          <div className="mt-auto rounded-xl border border-line bg-canvas/50 p-3 text-xs text-lo">
            In the terminal: <Kbd>B</Kbd> buy · <Kbd>S</Kbd> sell · <Kbd>F</Kbd> flatten · <Kbd>Space</Kbd> pause
          </div>
        </section>
      </div>
    </div>
  );
}

function PackCard({
  active,
  onClick,
  title,
  blurb,
  count,
  difficulties,
  blind,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  blurb: string;
  count: number;
  difficulties?: Difficulty[];
  blind: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "relative flex flex-col gap-3 rounded-xl border p-4 text-left transition-colors",
        active ? "border-line-strong bg-surface shadow-card" : "border-line bg-surface/40 hover:border-line-strong",
      )}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-medium text-hi">
          {blind ? (
            <>
              <Lock className="size-3.5 text-lo" />
              <span className="tracking-[0.2em] text-mid">▒▒▒▒▒▒▒▒</span>
            </>
          ) : (
            title
          )}
        </span>
        {active && <Check className="size-4 text-profit" />}
      </div>
      <p className="text-xs leading-relaxed text-lo">{blind ? "Pack title masked. Turn blind mode off to choose by theme." : blurb}</p>
      <div className="mt-auto flex flex-wrap items-center gap-1.5">
        <span className="num text-[11px] text-faint">
          {count} scenario{count === 1 ? "" : "s"}
        </span>
        {difficulties?.map((d) => (
          <Badge key={d} tone={DIFF_TONE[d]} className="h-5 px-2 text-[10px]">
            {d}
          </Badge>
        ))}
      </div>
    </button>
  );
}

function DuelGenerator({
  pool,
  format,
  setFormat,
}: {
  pool: string[];
  format: MatchFormatId;
  setFormat: (f: MatchFormatId) => void;
}) {
  const router = useRouter();
  const user = useAppStore((s) => s.user);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [join, setJoin] = useState("");
  const [joinErr, setJoinErr] = useState<string | null>(null);

  const room = matchId ? parseMatchId(matchId)?.room.toUpperCase() : null;
  const message = link
    ? `⚔️ ${user.displayName} challenged you to a blind trading duel on TrdX: ${FORMATS[format].label}, same chart, same clock. Ticker hidden until the bell. Room ${room}: ${link}`
    : "";

  const generate = () => {
    if (pool.length === 0) return;
    const id = encodeMatchId(pick(pool), format, randomRoom());
    setMatchId(id);
    setLink(`${window.location.origin}/arena/play/${id}?duel=1`);
    setCopied(false);
  };

  const onJoin = () => {
    const raw = join.trim();
    const fromLink = raw.match(/arena\/play\/([a-z0-9-]+)/i)?.[1] ?? raw;
    const id = fromLink.toLowerCase();
    if (!parseMatchId(id)) {
      setJoinErr("That doesn't look like a duel link.");
      return;
    }
    router.push(`/arena/play/${id}?duel=1`);
  };

  return (
    <section id="duel" className="scroll-mt-24 overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-pop" aria-labelledby="duel-title">
      <div className="flex flex-col gap-1 border-b border-line p-5">
        <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-lo">
          <Users className="size-3.5" />
          1v1 friend duel
        </span>
        <h2 id="duel-title" className="text-xl font-semibold tracking-tight">
          Challenge a friend to the exact same tape.
        </h2>
        <p className="text-sm text-lo">Both players get the identical blind scenario and ghost. Duels never use your free allowance.</p>
      </div>

      <div className="grid gap-5 p-5 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Format</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(FORMATS) as MatchFormatId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setFormat(id);
                    setMatchId(null);
                    setLink(null);
                  }}
                  className={cn(
                    "num h-9 rounded-md border text-xs transition-colors",
                    format === id ? "border-line-strong bg-surface-3 text-hi" : "border-line text-lo hover:text-mid",
                  )}
                >
                  {FORMATS[id].minutes} min
                </button>
              ))}
            </div>
          </div>
          <Button onClick={generate}>
            <Swords className="size-4" />
            {matchId ? "Generate a new room" : "Generate duel room"}
          </Button>

          <AnimatePresence mode="wait">
            {link && (
              <motion.div key={matchId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={fade} className="flex flex-col gap-3">
                <div className="flex items-center justify-between rounded-xl border border-line bg-canvas px-4 py-3">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-lo">Room code</span>
                  <span className="num text-xl font-semibold tracking-[0.25em] text-hi">{room}</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas p-1.5 pl-3">
                  <Link2 className="size-3.5 shrink-0 text-lo" />
                  <span className="num min-w-0 flex-1 truncate text-xs text-mid">{link}</span>
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => {
                      void navigator.clipboard.writeText(link).then(() => {
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 1500);
                      });
                    }}
                  >
                    {copied ? <Check className="size-3.5 text-profit" /> : <Copy className="size-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1f8f4e] text-sm font-medium text-white hover:bg-[#23a058]"
                  >
                    <MessageCircle className="size-4" />
                    WhatsApp
                  </a>
                  <Button variant="secondary" onClick={() => router.push(`/arena/play/${matchId}?duel=1`)}>
                    <Play className="size-4 fill-current" />
                    Enter room
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-1 flex flex-col gap-2 border-t border-line pt-4">
            <label htmlFor="join" className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">
              Got a link? Join a duel
            </label>
            <div className="flex gap-2">
              <input
                id="join"
                value={join}
                onChange={(e) => {
                  setJoin(e.target.value);
                  setJoinErr(null);
                }}
                placeholder="Paste duel link"
                className="h-9 min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 text-sm text-hi outline-none placeholder:text-faint focus:border-line-strong"
              />
              <Button size="md" variant="secondary" onClick={onJoin} disabled={!join.trim()}>
                Join
              </Button>
            </div>
            {joinErr && <p className="text-xs text-loss">{joinErr}</p>}
          </div>
        </div>

        {/* WhatsApp preview */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-lo">Share preview</span>
          <div className="flex flex-1 flex-col justify-end rounded-xl border border-line bg-[#0b141a] p-4">
            <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-[#005c4b] p-1.5 shadow-sm">
              <div className="overflow-hidden rounded-md bg-[#025144]">
                <div className="flex aspect-[1.91/1] flex-col justify-between bg-[#080A0F] p-3">
                  <span className="text-[10px] font-semibold text-white">TrdX · Blind Duel</span>
                  <span className="num text-lg font-semibold text-[#10B981]">{FORMATS[format].label}</span>
                  <span className="flex items-center gap-1 text-[10px] text-[#A3ABBD]">
                    <EyeOff className="size-3" /> Ticker &amp; date hidden until the bell
                  </span>
                </div>
                <div className="px-2.5 py-2">
                  <p className="text-[11px] font-medium text-[#e9edef]">You&apos;ve been challenged to a trading duel</p>
                  <p className="text-[10px] text-[#8696a0]">trdx.app</p>
                </div>
              </div>
              <p className="px-1.5 pt-1.5 text-[12px] leading-snug text-[#e9edef] [overflow-wrap:anywhere]">
                {message || "⚔️ Generate a room to preview the invite your friend will receive."}
              </p>
              <p className="num px-1.5 text-right text-[10px] text-[#8fbfb3]">now ✓✓</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
