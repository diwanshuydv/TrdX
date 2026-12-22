import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Lobby, type LobbyPack } from "@/components/arena/Lobby";
import { LobbyWithParams } from "@/components/arena/LobbyWithParams";
import { listScripts, PACKS, publicIdFor } from "@/lib/engine/scenarios";
import type { MarketMode } from "@/lib/types/domain";

export const metadata: Metadata = {
  title: "Arena",
  description: "Quick-play blind replay battles, scenario packs and 1v1 friend duels.",
};

/** Packs per market with opaque scenario ids only: no event titles leave the server. */
function packsFor(market: MarketMode): LobbyPack[] {
  const byPack = new Map<string, LobbyPack>();
  for (const s of listScripts(market)) {
    const pack = PACKS[s.packId];
    const entry = byPack.get(pack.id) ?? { ...pack, scenarioIds: [], difficulties: [] };
    entry.scenarioIds.push(publicIdFor(s.id));
    if (!entry.difficulties.includes(s.difficulty)) entry.difficulties.push(s.difficulty);
    byPack.set(pack.id, entry);
  }
  return [...byPack.values()];
}

export default function ArenaPage() {
  const packs = { india: packsFor("india"), global: packsFor("global") };
  // The lobby waits for the account so the default format and free-battle count are the player's own.
  return (
    <RequireAuth>
      <Suspense fallback={<Lobby packs={packs} />}>
        <LobbyWithParams packs={packs} />
      </Suspense>
    </RequireAuth>
  );
}
