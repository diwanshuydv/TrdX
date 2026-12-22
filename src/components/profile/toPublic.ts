import type { Account, PublicPlayer } from "@/lib/account/types";

export function toPublic(a: Account): PublicPlayer {
  return {
    handle: a.handle,
    displayName: a.displayName,
    college: a.college,
    country: a.country,
    bio: a.bio,
    elo: a.elo,
    peakElo: a.peakElo,
    gamesPlayed: a.gamesPlayed,
    wins: a.wins,
    isPro: a.isPro,
    createdAt: a.createdAt,
  };
}
