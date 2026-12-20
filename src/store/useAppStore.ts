"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { MatchFormatId } from "@/lib/engine/formats";
import type { Grade, MarketMode } from "@/lib/types/domain";

export type BillingPeriod = "monthly" | "annual";

export interface UserProfile {
  handle: string;
  displayName: string;
  college: string | null;
  elo: number;
  gamesPlayed: number;
  wins: number;
  isPro: boolean;
  /** Free blitz battles used today, keyed by local date (YYYY-MM-DD). */
  battlesUsed: { date: string; count: number };
}

export interface MatchRecord {
  matchId: string;
  playedAt: string;
  market: MarketMode;
  format: MatchFormatId;
  scenarioTitle: string;
  assetName: string;
  netPnl: number;
  netReturnPct: number;
  score: number;
  grade: Grade;
  outcome: 0 | 0.5 | 1;
  eloDelta: number;
  eloAfter: number;
  maxDrawdownPct: number;
  trades: number;
  wins: number;
  longTrades: number;
  longWins: number;
  shortTrades: number;
  shortWins: number;
  archetype: string;
  behaviorScore: number;
  integrity: "verified" | "review" | "flagged";
}

const HISTORY_LIMIT = 100;

interface AppState {
  mode: MarketMode;
  billing: BillingPeriod;
  blindMode: boolean;
  user: UserProfile;
  history: MatchRecord[];
  joinedTournaments: string[];
  /** True once persisted state has been read on the client. */
  hydrated: boolean;
  setMode: (mode: MarketMode) => void;
  toggleMode: () => void;
  setBilling: (b: BillingPeriod) => void;
  setBlindMode: (v: boolean) => void;
  setPro: (v: boolean) => void;
  applyRatingChange: (delta: number, won: boolean) => void;
  recordBattle: (today: string) => void;
  recordMatch: (r: MatchRecord) => void;
  toggleTournament: (id: string) => void;
  setHandle: (displayName: string, college: string | null) => void;
  setHydrated: () => void;
}

export const DEFAULT_USER: UserProfile = {
  handle: "you",
  displayName: "Guest Trader",
  college: null,
  elo: 1284,
  gamesPlayed: 12,
  wins: 7,
  isPro: false,
  battlesUsed: { date: "", count: 0 },
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      mode: "india",
      billing: "monthly",
      blindMode: true,
      user: DEFAULT_USER,
      history: [],
      joinedTournaments: [],
      hydrated: false,
      setMode: (mode) => {
        if (typeof document !== "undefined") document.documentElement.dataset.mode = mode;
        set({ mode });
      },
      toggleMode: () => get().setMode(get().mode === "india" ? "global" : "india"),
      setBilling: (billing) => set({ billing }),
      setBlindMode: (blindMode) => set({ blindMode }),
      setPro: (isPro) => set((s) => ({ user: { ...s.user, isPro } })),
      applyRatingChange: (delta, won) =>
        set((s) => ({
          user: {
            ...s.user,
            elo: Math.max(100, s.user.elo + delta),
            gamesPlayed: s.user.gamesPlayed + 1,
            wins: s.user.wins + (won ? 1 : 0),
          },
        })),
      recordBattle: (today) =>
        set((s) => {
          const prev = s.user.battlesUsed;
          const count = prev.date === today ? prev.count + 1 : 1;
          return { user: { ...s.user, battlesUsed: { date: today, count } } };
        }),
      recordMatch: (r) =>
        set((s) => {
          // A match id is recorded once, even if the result screen re-mounts.
          if (s.history.some((h) => h.matchId === r.matchId)) return {};
          return {
            history: [r, ...s.history].slice(0, HISTORY_LIMIT),
            user: {
              ...s.user,
              elo: r.eloAfter,
              gamesPlayed: s.user.gamesPlayed + 1,
              wins: s.user.wins + (r.outcome === 1 ? 1 : 0),
            },
          };
        }),
      toggleTournament: (id) =>
        set((s) => ({
          joinedTournaments: s.joinedTournaments.includes(id)
            ? s.joinedTournaments.filter((t) => t !== id)
            : [...s.joinedTournaments, id],
        })),
      setHandle: (displayName, college) => set((s) => ({ user: { ...s.user, displayName, college } })),
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "trdx-app",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated manually from <StoreHydrator> after mount so the server
      // render and the first client render always agree.
      skipHydration: true,
      partialize: (s) => ({
        mode: s.mode,
        billing: s.billing,
        blindMode: s.blindMode,
        user: s.user,
        history: s.history,
        joinedTournaments: s.joinedTournaments,
      }),
    },
  ),
);

/** Free battles left today for a non-Pro user. */
export function freeBattlesLeft(user: UserProfile, today: string, perDay: number): number {
  if (user.isPro) return Number.POSITIVE_INFINITY;
  const used = user.battlesUsed.date === today ? user.battlesUsed.count : 0;
  return Math.max(0, perDay - used);
}
