"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { api } from "@/lib/account/client";
import type { MatchRecord } from "@/lib/account/record";
import { DEFAULT_SETTINGS, STARTING_ELO, type Account, type AccountSettings } from "@/lib/account/types";
import type { MarketMode } from "@/lib/types/domain";

export type { MatchRecord } from "@/lib/account/record";

export type BillingPeriod = "monthly" | "annual";
export type AuthStatus = "loading" | "authed" | "guest";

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

/** Free-battle counter kept on this device, tied to the account that used it. */
interface LocalBattles {
  owner: string;
  date: string;
  count: number;
}

export interface SessionPayload {
  account: Account;
  history: MatchRecord[];
}

const HISTORY_LIMIT = 500;

interface AppState {
  mode: MarketMode;
  billing: BillingPeriod;
  blindMode: boolean;
  /** The signed-in account as the server last returned it. */
  account: Account | null;
  authStatus: AuthStatus;
  /** Profile fields the UI reads; mirrors `account`, or guest defaults when signed out. */
  user: UserProfile;
  history: MatchRecord[];
  joinedTournaments: string[];
  localBattles: LocalBattles;
  /** True once persisted state has been read on the client. */
  hydrated: boolean;
  setSession: (s: SessionPayload | null) => void;
  setAccount: (a: Account) => void;
  updateSettings: (patch: Partial<AccountSettings>) => Promise<void>;
  logout: () => Promise<void>;
  setMode: (mode: MarketMode) => void;
  toggleMode: () => void;
  setBilling: (b: BillingPeriod) => void;
  setBlindMode: (v: boolean) => void;
  setPro: (v: boolean) => void;
  recordBattle: (today: string) => void;
  recordMatch: (r: MatchRecord) => void;
  toggleTournament: (id: string) => void;
  setHydrated: () => void;
}

export const DEFAULT_USER: UserProfile = {
  handle: "guest",
  displayName: "Guest",
  college: null,
  elo: STARTING_ELO,
  gamesPlayed: 0,
  wins: 0,
  isPro: false,
  battlesUsed: { date: "", count: 0 },
};

function userFrom(a: Account, battles: LocalBattles): UserProfile {
  return {
    handle: a.handle,
    displayName: a.displayName,
    college: a.college,
    elo: a.elo,
    gamesPlayed: a.gamesPlayed,
    wins: a.wins,
    isPro: a.isPro,
    battlesUsed: battles.owner === a.id ? { date: battles.date, count: battles.count } : { date: "", count: 0 },
  };
}

function applyModeAttr(mode: MarketMode) {
  if (typeof document !== "undefined") document.documentElement.dataset.mode = mode;
}

/** Send an account change to the server, keeping the local copy in step. */
async function pushAccount(body: Record<string, unknown>) {
  if (useAppStore.getState().authStatus !== "authed") return;
  try {
    const { account } = await api<{ account: Account }>("/api/me", { method: "PATCH", body });
    useAppStore.getState().setAccount(account);
  } catch (err) {
    console.warn("[trdx] could not save account change", err);
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      mode: DEFAULT_SETTINGS.mode,
      billing: "monthly",
      blindMode: DEFAULT_SETTINGS.blindMode,
      account: null,
      authStatus: "loading",
      user: DEFAULT_USER,
      history: [],
      joinedTournaments: [],
      localBattles: { owner: "", date: "", count: 0 },
      hydrated: false,

      setSession: (s) => {
        if (!s) {
          set({ account: null, authStatus: "guest", user: DEFAULT_USER, history: [], joinedTournaments: [] });
          return;
        }
        const { account, history } = s;
        applyModeAttr(account.settings.mode);
        set({
          account,
          authStatus: "authed",
          user: userFrom(account, get().localBattles),
          history: history.slice(0, HISTORY_LIMIT),
          joinedTournaments: account.joinedTournaments,
          mode: account.settings.mode,
          blindMode: account.settings.blindMode,
        });
      },

      setAccount: (account) => {
        applyModeAttr(account.settings.mode);
        set({
          account,
          user: userFrom(account, get().localBattles),
          joinedTournaments: account.joinedTournaments,
          mode: account.settings.mode,
          blindMode: account.settings.blindMode,
        });
      },

      updateSettings: async (patch) => {
        const a = get().account;
        if (patch.mode) applyModeAttr(patch.mode);
        // Optimistic: the UI moves at once, the server copy follows.
        set((s) => ({
          ...(patch.mode ? { mode: patch.mode } : {}),
          ...(patch.blindMode !== undefined ? { blindMode: patch.blindMode } : {}),
          ...(a ? { account: { ...a, settings: { ...a.settings, ...patch } } } : {}),
          user: s.user,
        }));
        await pushAccount({ settings: patch });
      },

      logout: async () => {
        try {
          await api("/api/auth/logout", { method: "POST", body: {} });
        } finally {
          get().setSession(null);
        }
      },

      setMode: (mode) => void get().updateSettings({ mode }),
      toggleMode: () => get().setMode(get().mode === "india" ? "global" : "india"),
      setBilling: (billing) => set({ billing }),
      setBlindMode: (blindMode) => void get().updateSettings({ blindMode }),
      setPro: (isPro) => {
        set((s) => ({ user: { ...s.user, isPro } }));
        void pushAccount({ isPro });
      },

      recordBattle: (today) =>
        set((s) => {
          const owner = s.account?.id ?? "guest";
          const prev = s.localBattles;
          const count = prev.owner === owner && prev.date === today ? prev.count + 1 : 1;
          return {
            localBattles: { owner, date: today, count },
            user: { ...s.user, battlesUsed: { date: today, count } },
          };
        }),

      // The server has already saved the result; this mirrors it locally so the UI updates at once.
      recordMatch: (r) =>
        set((s) => {
          if (s.history.some((h) => h.matchId === r.matchId)) return {};
          const account = s.account
            ? {
                ...s.account,
                elo: r.eloAfter,
                peakElo: Math.max(s.account.peakElo, r.eloAfter),
                gamesPlayed: s.account.gamesPlayed + 1,
                wins: s.account.wins + (r.outcome === 1 ? 1 : 0),
              }
            : null;
          return {
            account,
            history: [r, ...s.history].slice(0, HISTORY_LIMIT),
            user: {
              ...s.user,
              elo: r.eloAfter,
              gamesPlayed: s.user.gamesPlayed + 1,
              wins: s.user.wins + (r.outcome === 1 ? 1 : 0),
            },
          };
        }),

      toggleTournament: (id) => {
        const cur = get().joinedTournaments;
        const next = cur.includes(id) ? cur.filter((t) => t !== id) : [...cur, id];
        set({ joinedTournaments: next });
        void pushAccount({ joinedTournaments: next });
      },

      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "trdx-app",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated manually from <StoreHydrator> after mount so the server
      // render and the first client render always agree.
      skipHydration: true,
      // Account data always comes from the server; only device preferences persist here.
      partialize: (s) => ({
        mode: s.mode,
        billing: s.billing,
        blindMode: s.blindMode,
        localBattles: s.localBattles,
      }),
      migrate: (persisted) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        const out: Partial<AppState> = {};
        if (p.mode === "india" || p.mode === "global") out.mode = p.mode;
        if (p.billing === "monthly" || p.billing === "annual") out.billing = p.billing;
        if (typeof p.blindMode === "boolean") out.blindMode = p.blindMode;
        return out as AppState;
      },
    },
  ),
);

/** Free battles left today for a non-Pro user. */
export function freeBattlesLeft(user: UserProfile, today: string, perDay: number): number {
  if (user.isPro) return Number.POSITIVE_INFINITY;
  const used = user.battlesUsed.date === today ? user.battlesUsed.count : 0;
  return Math.max(0, perDay - used);
}
