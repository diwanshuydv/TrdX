"use client";

import { useSearchParams } from "next/navigation";
import type { MatchFormatId } from "@/lib/engine/formats";
import { Lobby, type LobbyPack } from "./Lobby";
import type { MarketMode } from "@/lib/types/domain";

const VALID: MatchFormatId[] = ["scalper", "blitz", "macro"];

/** Reads ?rematch=<format> so "New battle" from the results screen keeps the same format. */
export function LobbyWithParams({ packs }: { packs: Record<MarketMode, LobbyPack[]> }) {
  const r = useSearchParams().get("rematch");
  const initial = VALID.includes(r as MatchFormatId) ? (r as MatchFormatId) : "blitz";
  return <Lobby key={initial} packs={packs} initialFormat={initial} />;
}
